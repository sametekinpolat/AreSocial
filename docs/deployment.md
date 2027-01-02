# Deployment

How AreSocial reaches a server (#249, part of #32). Today there is one
environment, a closed beta at `https://aresocial.org`. It is the real site
(#616): every merge to `main` reaches its users. It started as a staging
server, so settings and files still say `staging`. A separate staging site
can come later (#32), with the same setup and its own server and secrets.

## Overview

| What | How |
| --- | --- |
| Web server, media worker | Docker images built by GitHub Actions, stored in GHCR |
| Database, queue, storage | Postgres 17, Redis 7 and SeaweedFS (S3) in the same Compose project |
| Antivirus | ClamAV (`clamd`), signatures update themselves |
| HTTPS and domains | Cloudflare Tunnel: no open ports, the server's IP stays hidden |
| Backups | Nightly `pg_dump`, 7 days on the server, optional copy off it |
| Android app | Built by hand on a developer machine (`build-apk.bat`), shared privately |

### Why this hosting, and what it costs

The media worker is a long-running process, so serverless hosting is out:
every part runs as a container on one VPS. Staging runs on an **existing
VPS (6 vCPU, 12 GB RAM, 100 GB disk) that it shares with other services**,
so it **adds no cost**. The stack needs about 3 GB of RAM, ClamAV included.
Everything else is on a free plan:

| Service | Plan | Limits that matter |
| --- | --- | --- |
| GitHub Actions, GHCR | Free for public repositories | none in practice |
| Cloudflare (DNS, Tunnel, caching) | Free | request bodies up to 100 MB (hence the 90 MB video cap) |
| Brevo (email) | Free | 300 emails a day |
| Off-server backups (optional) | Cloudflare R2 free tier | 10 GB |
| Android builds | Local machine, no EAS | none |

Moving to another provider or a bigger VPS later means copying
`/opt/aresocial` (with its `.env` and a backup) and pointing the GitHub
secrets at the new host. Nothing in the stack depends on this provider.

```
GitHub: merge to main → CI Pipeline (tests, then its deploy-staging job)
  build: images aresocial-web and aresocial-worker → ghcr.io
  deploy (over SSH): deploy.sh <commit>
    pull → migrate → start web + worker → health check → (rollback on failure)

Visitor → Cloudflare → tunnel → cloudflared ─┬─ web:3000              aresocial.org
                                             └─ seaweedfs:8333        media.aresocial.org
```

Everything lives in `/opt/aresocial` on the server: the files from `deploy/`
(copied there by every deploy), the `.env` with the secrets, and `backups/`.
The stack is its own Compose project (`aresocial`) with its own networks, and
it publishes no port on the host, so it doesn't clash with other containers
on the same server.

**Networks (#102).** The tunnel (`cloudflared`) shares a network only with
`web` and `seaweedfs`. Postgres, Redis, SeaweedFS and the job runner sit on
internal networks with no internet access; `web`, `worker`, `clamav` (for
signature updates) and `backup` (for rclone) also have an outbound one. So
a broken tunnel or web container can't reach more than it must, and the
databases can't call out. Storage offers only its S3 service to the other
containers (#450). The tunnel may point only to `web:3000` and
`seaweedfs:8333`.

**Antivirus.** The worker scans every upload with the `clamav` service
(`CLAMAV_HOST=clamav`, set in the compose file). A deploy waits for it to
be healthy before starting web and worker; on the very first start that
takes a few minutes while it downloads its signatures. A detection alerts
the global moderators in their notifications.

**Data exports (#390).** The worker builds "Download your data" ZIPs on the
`exports` volume, one at a time. The volume holds personal data only while an
export runs, and nothing is left in it afterwards, also after a crash. Don't
back it up. Keep at least 10 GB of the disk free: a ZIP can be up to
`DATA_EXPORT_MAX_MB` (3 GB), and the finished copy in storage needs the same
again for 7 days.

## Versions

- **Version** (`0.4.0`): set by hand in the root `package.json`, the only
  place for web and mobile. Run `scripts\bump-version.bat patch|minor|major`
  and commit. It stays `0.x` until 1.0 is decided; `major` asks first.
- **Build number** (`812`): the number of commits, counted on `main`. It only
  goes up, needs no bumping, and becomes the Android `versionCode`.

Web (under Settings), the app (account menu) and `GET /api/health` all show
`0.4.0 (812 · abc1234)`, so a screenshot tells you exactly which commit
someone was using. Images are tagged with the full commit SHA and with
`<version>-<build>`.

## How a deploy works

1. A pull request is merged into `main`.
2. **CI Pipeline** runs on that commit. Its last job, `deploy-staging`,
   runs only after every test has passed and calls
   `.github/workflows/deploy.yaml`. A failed CI never deploys. The browser and
   integration tests run in parts; one that fails, is cancelled or is skipped
   stops the deploy too.

   The deploy is part of the CI run on purpose: the repository's default
   branch is `development`, and a workflow triggered *after* another one
   (`workflow_run`) would count as running on `development`, which the
   `deploy` environment refuses.
3. **build**: both images are built and pushed, tagged with the commit SHA.
4. **deploy** (GitHub Environment `deploy`): copies `deploy/` to the server
   and runs `deploy.sh <sha>`, which
   - downloads every image and builds the backup image. **If that fails, the
     deploy stops** before any container changes;
   - starts Postgres, Redis and SeaweedFS if they aren't running or their
     settings changed, and waits until they are ready. If storage isn't ready within 3 minutes, the deploy
     stops here;
   - runs `prisma migrate deploy` and the storage setup as a one-off job. The
     setup creates missing buckets, then writes, reads and deletes a test file.
     **If that fails, the deploy stops** and the running version keeps serving;
   - starts the new web and worker containers;
   - checks `/api/health` (database and Redis) and `/api/health/media`
     (queue, workers, storage) from inside the network for up to 2 minutes.
     **If that fails, the previous version is started again** and the deploy
     is marked failed. The last lines web and worker logged are then in
     `/opt/aresocial/failed-deploy.log`, until the next good deploy. They are
     never printed, because GitHub's log is public;
   - removes app images older than the previous version.
5. The workflow checks that `https://aresocial.org/api/health`
   reports the new commit, and that storage answers at the public media
   address. If only the media check fails, the new version is live but
   uploads and images don't work: look at
   `docker logs aresocial-cloudflared-1` and `aresocial-seaweedfs-1`.

If Redis can't be reached, both health checks answer 503 within a few
seconds. The site itself keeps running; what works without Redis is listed in
[media/README.md](media/README.md#when-redis-is-down-448).

Pull requests that change `deploy/` or the workflow build the images
without pushing them, to catch a broken Dockerfile before it reaches `main`,
and download every pinned image.
They also run `deploy/storage-check.sh`, which starts the real storage service
on its own and checks it. It works on any machine with Docker, and removes
what it created.

**Migrations and rollbacks.** A rollback puts the old code back but not the
old schema. Keep migrations compatible with the version before: add columns
and tables first, and remove old ones in a later release.

### Roll back

Actions → **Deploy staging** → **Run workflow**, choose **main** under
"Use workflow from" (the default, `development`, is refused by the
environment), with **tag** set to the
commit SHA to go back to (it must have been deployed before, so its images
exist). The previous tag is also in `/opt/aresocial/.previous-tag`, and
`./deploy.sh <sha>` on the server does the same.

**To a version older than 0.3.1:** its worker doesn't start with the current
`docker-compose.yml` (#449). Put that version's file
(`git show <sha>:deploy/docker-compose.yml`) in `/opt/aresocial` first, and run
`./deploy.sh <sha>` there. The workflow would copy the current file again.

**To a version without the `exports` queue (#390):** it doesn't see exports that
were waiting there. They are marked failed after about two hours, and people can
ask again 24 hours after their request.

### When storage isn't ready (#450)

The deploy stops before web and worker change, so the site keeps running. But
storage itself may already have restarted with the new settings, so photos and
uploads can be down. Look at `docker logs aresocial-seaweedfs-1`. To go back,
put the `docker-compose.yml` of the last good deploy in `/opt/aresocial`
(`git show <sha>:deploy/docker-compose.yml`), then:

```sh
cd /opt/aresocial && export IMAGE_TAG=$(cat .deployed-tag)
docker compose up -d --wait seaweedfs
```

Rolling back the app doesn't change storage: it always runs with the current
`docker-compose.yml`.

### Pinned images and Actions

Every image from elsewhere has an exact version and digest, and every GitHub
Action a full commit with its version beside it (#498). So nothing changes
until a merged pull request changes it. `deploy-config.test.ts` fails when
something isn't pinned.

**Updates.** Dependabot (`.github/dependabot.yml`) opens pull requests against
`development` once a week. Nothing merges by itself. They reach the server with
the next merge to `main`.

| Update | Tested on the pull request | To know |
| --- | --- | --- |
| Actions | CI. `docker/login-action` runs only on `main` | Minor and patch versions come together, major versions in a second pull request |
| Node | The image builds | |
| Postgres, Redis | Integration and browser tests run on the same images, with a new database | The site has errors for some seconds while they restart. Merge at a quiet time |
| Postgres for the backup | The image builds | Comes as its own pull request; merge it together with the server's |
| ClamAV | Only downloaded | New uploads wait while it loads its signatures, which can take some minutes |
| cloudflared | Only downloaded | The site can't be reached for some seconds |
| SeaweedFS | The storage check | Follow [Update the storage version](#update-the-storage-version) first |

Dependabot waits three days before it proposes a new version. For an urgent
fix, change the version and the digest (shown on Docker Hub) by hand in a pull
request. It doesn't update two build tools, so look at them now and then: the
`# syntax` line in `deploy/Dockerfile` and the BuildKit image in `deploy.yaml`.

**Go back.** Revert the pull request and deploy again. Rolling back the app
doesn't do this: it always uses the current `docker-compose.yml`. For Postgres
this works within a major version, and for SeaweedFS see below.

**Major versions** of Postgres, Redis and Node are never proposed. A new
Postgres major version can't read the old data files: it needs a dump, a new
volume and a restore, with the site stopped, and the backup image must change
in the same pull request. Plan it as an issue of its own. For Node, change
`ci.yaml` too.

Old images stay on the server after an update. When space is short, remove the
old version by name with `docker rmi`.

### Update the storage version

SeaweedFS's options and files can differ between versions, so its pull request
needs more care than the others:

1. Read the release notes of every version in between.
2. Check the pull request. The storage check runs there, but with new files
   only, so also try the new version on a copy of existing files.
3. Copy the storage volume before the release: there is no other copy of the
   media.
4. Expect photos and uploads to be down for up to a minute while it restarts.

To undo it, put the old version back the same way. If the newer version changed
the files so that the older one can't read them, restore the copy.

### Add the demo content

Run **Deploy staging** by hand from **main** with **Add the demo content**
ticked. It creates
three communities with a few posts, written by demo accounts that can't sign
in. Running it again changes nothing.

### Logs and status

```sh
cd /opt/aresocial
export IMAGE_TAG=$(cat .deployed-tag)
docker compose ps
docker compose logs -f --tail=100 web worker
```

### Database settings and slow queries (#388)

Postgres gets its settings from `command` in `docker-compose.yml`:

| Setting | Value | Why |
| --- | --- | --- |
| `shared_buffers` | 256 MB | Memory for data that is read often. A quarter of the container's 1 GB; the default is 128 MB |
| `log_min_duration_statement` | 1 second | Logs every query that takes longer |
| `log_parameter_max_length` | 0 | Leaves the values out of those lines. They can be search terms, email addresses or messages |
| `log_error_verbosity` | terse | Logs a failed query with its error, without the extra detail lines, which can hold values too |

**Changing one restarts the database once**, on the next deploy. For those
seconds the site asks people to try again; nobody is signed out.

To see the slow queries of the last day (long ones continue on the next lines):

```sh
docker compose logs --no-log-prefix --since 24h postgres | grep -A 8 'duration:'
```

`$1`, `$2`… stand for the values. A value written into a query by hand, in
`psql` for example, is logged with it if the query is slow.

The app limits itself too (`apps/web/src/lib/database-pool.ts`):

| | Web server | Worker and scripts |
| --- | --- | --- |
| Connections at most | 20 | 5 |
| Wait for a free connection | 5 seconds | 30 seconds |
| Longest single query | 10 seconds | 5 minutes |

When the database doesn't answer the health check or requests are waiting for
a connection, the web server logs `[health] database connections:` with how
many are in use and how many requests are waiting. Many waiting requests and a
healthy database mean slow queries: look at those before raising a limit.
Migrations and backups connect on their own, without these limits.

### Communities without an owner who can act (#409)

The app no longer creates these, but older ones can exist. This only reads:

```sh
docker compose exec -T -e PGOPTIONS='-c default_transaction_read_only=on' postgres psql -U aresocial -d <database> <<'SQL'
SELECT c.name, c.status,
       CASE WHEN u."deletedAt" IS NULL THEN 'being deleted' ELSE 'deleted' END AS owner_account
FROM "Community" c
JOIN "User" u ON u.id = c."ownerId"
WHERE NOT c."isUserProfile" AND c."deletedAt" IS NULL AND u."deletionScheduledAt" IS NOT NULL
ORDER BY c.status, c.name;
SQL
```

- **`ACTIVE`:** as a global moderator, close the community and reopen it. Reopening gives it to its longest-serving moderator, or else its longest-standing member, and tells them. If nobody can take over, it stays closed.
- **`CLOSED`:** nothing to do. It gets a new owner when it is reopened.

## Secrets and settings

| Where | What |
| --- | --- |
| `/opt/aresocial/.env` on the server (`chmod 600`) | Every app secret: database password, `AUTH_SECRET`, SMTP, S3 keys, tunnel token… Template: `deploy/.env.staging.example` |
| GitHub → Settings → Environments → `deploy` → secrets | `STAGING_SSH_HOST`, `STAGING_SSH_PORT` (optional), `STAGING_SSH_USER`, `STAGING_SSH_KEY`, `STAGING_SSH_KNOWN_HOSTS` |
| GitHub → Settings → Secrets and variables → Actions → **Variables** | `STAGING_APP_URL`, `STAGING_MEDIA_BASE_URL`, `STAGING_S3_PUBLIC_ENDPOINT` (public; built into the web image) |
| The same page → **Secrets** → repository secrets | `NEXT_SERVER_ACTIONS_ENCRYPTION_KEY` (see below) |

The repository is public, and so are its Actions logs: hosts, users and keys
are secrets so they are masked, and nothing secret goes into an image. The one
exception is `NEXT_SERVER_ACTIONS_ENCRYPTION_KEY`, described below.

The web server and worker run with `DEPLOY_ENV=staging` and **refuse to
start when a required setting is missing**; the error names the process and
the missing settings. So does the storage setup in `jobs`, which stops the
deploy. Each checks only what it uses (`apps/web/src/lib/deploy-env.ts`):

| Required by | Settings |
| --- | --- |
| All three | `DATABASE_URL`, `REDIS_URL`, `S3_ENDPOINT`, `S3_REGION`, `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY`, the three `S3_*_BUCKET` names, `MEDIA_PUBLIC_BASE_URL` |
| Web server and worker | `NEXT_PUBLIC_APP_URL`, `SMTP_*` |
| Web server only | `AUTH_SECRET`, `AUTH_URL`, `MOBILE_JWT_KEYS`, `TWO_FACTOR_ENCRYPTION_KEY` |
| `jobs` only | `APP_ORIGIN` |

**Each container gets only the settings it uses** (#449). They are listed by
name under `environment` in `deploy/docker-compose.yml`; the values stay in
the one `.env`. A setting that isn't listed there never reaches the app, even
when it is in `.env`.

**Add or change a secret:** edit `/opt/aresocial/.env` on the server, then
restart what reads it:

```sh
cd /opt/aresocial && export IMAGE_TAG=$(cat .deployed-tag)
docker compose up -d --force-recreate web worker
```

A new variable also goes into `deploy/docker-compose.yml` (under each
container that uses it), `deploy/.env.staging.example` and
`apps/web/.env.example`. A *required* one goes into `deploy-env.ts` as well.
A unit test fails when a setting in the templates reaches no container.

**`TWO_FACTOR_ENCRYPTION_KEY`** (#348) encrypts every authenticator-app
secret. Set it once (32 random bytes, base64url; the command is in the
template) and never change it: with another key every user's authenticator
app stops working and they need a 2FA reset. Keep a copy with the database
backups' key material.

**`NEXT_SERVER_ACTIONS_ENCRYPTION_KEY`** (#460) keeps tabs that were open during a
deploy working. On the web, posting, commenting, voting and so on call server
actions by an id that depends on this key. With the same key in every build, an
action that didn't change keeps its id. If it did change, the tab says that
AreSocial was updated and offers a Reload button.

- **Where:** a GitHub Actions **repository** secret. The build job doesn't run in
  the `deploy` environment, so it can't read a secret from there. A build for `main`
  fails when it is missing or malformed. Pull requests and local builds use a
  random key.
- **Create it:** standard base64 of 32 bytes, not the base64url of the other keys:
  `node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"`
- **Replace it:** change the secret, then deploy a **new commit**. Running the same
  commit again can reuse the cached build with the old key. Tabs that are open
  then need one reload.
- **Each environment** with its own images needs its own key.
- **It ends up inside the web image,** so treat it as readable by anyone who can
  download the image. Next.js uses it to encrypt values that an action defined
  inside a component captures from around it. We have no such actions. Don't add
  one that captures something private.
- **Old tabs call newer code.** An action must keep checking its input. When its
  meaning changes but its arguments don't, give it a new name, so that old tabs
  ask for a reload instead of doing something else.

**`SUPPORT_EMAIL`** (#349, optional): an address people who can't get in
can write to. The two-factor step of sign-in, on the web and in the app (through
`GET /api/v1/config`), shows it under "Lost access?";
while it's empty, only the recovery-code advice shows.

**Public URLs** (`NEXT_PUBLIC_APP_URL`, `MEDIA_PUBLIC_BASE_URL`,
`S3_PUBLIC_ENDPOINT`) are also fixed when the web image is built (the
Content-Security-Policy and page metadata), which is why they are GitHub
variables too. Change both places, then redeploy.

## Session locations (#266)

Settings → Devices and the new sign-in email show an approximate place and
network for each session, looked up from its IP address in local files
(nothing is sent to a third party). The web server reads them from the
`geoip` volume; the worker's weekly `geoip-update` job refreshes them.

- **MaxMind GeoLite2 (default, free):** create a free MaxMind account, make
  a license key, and set `MAXMIND_ACCOUNT_ID` and `MAXMIND_LICENSE_KEY` in
  `/opt/aresocial/.env`. The licence requires replacing old copies within 30
  days of a release; the weekly job does that. The download redirects to
  `*.r2.cloudflarestorage.com`, so allow it if outbound traffic is filtered.
- **DB-IP Lite (free, no account):** download the City Lite and ASN Lite
  MMDB files from db-ip.com monthly and copy them into the volume as
  `GeoLite2-City.mmdb` and `GeoLite2-ASN.mmdb`. CC BY 4.0: pages that show
  locations need a "by DB-IP" link.
- **Neither:** everything works; every place shows as "Unknown location".

## Activity records (#267)

Every sign-up, post, post edit, comment, comment edit, upload, report,
invite and new community writes one `ContentOrigin` row: the account, the
IP address, the **source port**, the app (web or mobile), the session and
the user agent. Global moderators look them up, export them and put them on
legal hold under Moderation → Evidence → Activity records; each lookup asks
for a reason and is written to the access log. Rows are deleted after
`LEGAL_RECORD_RETENTION_DAYS` (default 730) by the worker's daily
`legal-records-expire` job, unless on legal hold. See
[docs/legal/records.md](legal/records.md).

**The source port needs the proxy's help.** Under carrier-grade NAT many
phones share one IP, so an IP alone often can't name a person; the app
reads the port from a header (`CLIENT_PORT_HEADER`, default
`x-client-port`) and only when `TRUSTED_PROXY_HOPS` is above 0. The proxy
that talks to the visitor must **set** (overwrite, never append) that header:

- **Cloudflare:** Rules → Transform Rules → *Modify Request Header* →
  create a rule for all incoming requests: *Set dynamic*, header
  `x-client-port`, value `cf.edge.client_port`. Free plans include it.
- **nginx:** `proxy_set_header X-Client-Port $remote_port;`
- **Caddy:** `header_up X-Client-Port {remote_port}`

Without it, everything works and the port column stays empty.

## Closed beta

- **University only (#274)**: sign-up takes addresses on
  `UNIVERSITY_EMAIL_DOMAINS` (default `istanbularel.edu.tr,arel.edu.tr`).
  GitHub and other providers never create accounts; members connect them in
  Settings. Test delivery to both domains before launch: some university
  mail filters quarantine outside senders.
- **Sign-up allowlist**: `BETA_ALLOWED_EMAILS` (addresses and `@domains`)
  is an extra filter after the university rule, and the only way for an
  address outside those domains to sign up. Existing accounts are not
  affected. Empty means every university address.
- **Not indexed**: `SITE_NOINDEX=1` sends `X-Robots-Tag: noindex, nofollow`.
- **APKs are never published** on GitHub: share them privately (below).

## Changing the domain

Every hostname comes from configuration:

Before the switch (the running site doesn't notice):

1. Cloudflare: add the domain, then the new hostnames to the tunnel (Public
   Hostnames). Keep the old ones.
2. Cloudflare, for the new domain: the `nosniff` rule for the media hostname,
   and a new cache purge token (both under
   [Cloudflare Tunnel](#2-cloudflare-tunnel)).
3. Brevo: verify the new sender domain if the from address changes.
4. Microsoft sign-in, if used: add the new redirect URI next to the old one.

The switch:

5. Back up the database (see [Backups](#backups)).
6. `/opt/aresocial/.env`: `NEXT_PUBLIC_APP_URL`, `AUTH_URL`, `APP_ORIGIN`,
   `S3_PUBLIC_ENDPOINT`, `MEDIA_PUBLIC_BASE_URL` (only the host changes: keep
   the bucket name at the end), `CLOUDFLARE_ZONE_ID`,
   `CLOUDFLARE_PURGE_TOKEN`, and `SMTP_FROM_EMAIL` if it changes.
7. GitHub variables `STAGING_*` (same values), then run the deploy workflow.
8. The GitHub OAuth app, if used: homepage and callback URL.
9. `apps/mobile/.env.staging`, then build a new APK. Old APKs keep calling
   the old address, so keep it working until testers have updated.

People using the website have to sign in again: cookies belong to the old
address.

Cloudflare's free certificate covers the domain and one level below it
(`example.com`, `*.example.com`), so `media.example.com` works and
`media.app.example.com` doesn't.

## Server setup (once)

Needs Docker Engine with the Compose plugin (v2.24 or newer).

### 1. A deploy user

```sh
sudo adduser --disabled-password --gecos "" deploy
sudo usermod -aG docker deploy
sudo mkdir -p /opt/aresocial/backups && sudo chown -R deploy:deploy /opt/aresocial
```

On your own machine, make a key used only for deploys and allow it:

```sh
ssh-keygen -t ed25519 -f aresocial_deploy -C "github-actions-deploy" -N ""
# Put aresocial_deploy.pub into /home/deploy/.ssh/authorized_keys on the server.
ssh-keyscan -p 22 <server> > known_hosts   # → STAGING_SSH_KNOWN_HOSTS
```

Store `aresocial_deploy` (the private key) as `STAGING_SSH_KEY`, then delete
it from your machine.

### 2. Cloudflare Tunnel

Cloudflare dashboard → Zero Trust → Networks → Tunnels → **Create a tunnel**
(type *Cloudflared*), name it `aresocial-staging`, and copy its token into
`CLOUDFLARE_TUNNEL_TOKEN`. Skip the install step; the stack runs
`cloudflared` itself. Add two **Public Hostnames**:

| Hostname | Service |
| --- | --- |
| `aresocial.org` | `http://web:3000` |
| `media.aresocial.org` | `http://seaweedfs:8333` |

Cloudflare creates the DNS records. Under the zone's **Speed / Caching**
nothing needs changing; media files get Cloudflare's caching for free.

Limits of the free plan: **request bodies over 100 MB are refused**, so
uploads are capped below that (videos at 90 MB; larger ones would need
multipart uploads).

**Purge removed media (#102, free).** When media is hidden or deleted, the
app asks Cloudflare to drop its cached copy. Create a token under My
Profile → API Tokens → Create Token → Custom, with only **Zone → Cache
Purge → Purge**, limited to the `aresocial.org` zone. Put it in
`CLOUDFLARE_PURGE_TOKEN`, and the zone's ID (zone Overview page, right
column) in `CLOUDFLARE_ZONE_ID`. Without them nothing is purged and a cached
copy stays until it expires.

**`nosniff` on media (#102, free).** Rules → Transform Rules → Modify
Response Header → for hostname `media.aresocial.org`, set
`X-Content-Type-Options` to `nosniff`.

### 3. Email (Brevo)

Brevo free plan: 300 emails a day. Put the plan's number in
`EMAIL_DAILY_LIMIT` and raise it when you move to a larger one. The website
and the worker count their emails together, per day in UTC, and log
`WARNING: … emails are used` at 70% and `ERROR: the daily email limit is
reached` at 100% (#406). Emails that never reached the mail server don't
count.

The rest of the day's emails is kept for what people need (#452):

| Emails | How they are sent |
|---|---|
| First sign-up email, email change, staff verification, two-factor code | At once. If it fails, the person is told |
| Password reset, resent sign-up link | By the worker, first. Dropped after 24 hours |
| Security and account notices | By the worker, second. Dropped after 7 days |
| Sign-in alerts | By the worker, last. From 70% of the limit they wait for the next day (UTC). Dropped after 7 days. At most 10 an hour for one account, then one that says there were more |

The worker tries 8 times over about an hour. If Brevo refuses an email once
the count is at the limit, that email waits for the next day. Its queue holds
addresses and ids, never a link or code. If Redis is down, the website sends
these emails itself, once. Move to a larger plan before a public launch: the
code only chooses which emails wait.

To check after a deploy: block outgoing SMTP for a minute, ask for a password
reset, unblock it, and the email arrives late with a working link.

1. Brevo → Senders, Domains → add `aresocial.org` and add the DKIM/DMARC
   records it shows in Cloudflare DNS (DNS only, not proxied).
2. Brevo → SMTP & API → SMTP: copy the login into `SMTP_USER` and create an
   SMTP key for `SMTP_PASSWORD`.
3. `SMTP_FROM_EMAIL` must use the verified domain.
4. `SMTP_PORT` is 587 (STARTTLS) or 465 (TLS). The connection must be encrypted.

### 4. Sign-in providers (optional)

Members link these in Settings → Sign-in methods and then sign in with them
(#147, #38); they never create accounts. Each one is optional: while its
keys are empty it is hidden from the sign-in page and Settings, and the
server refuses it. Use separate apps for local development and staging.

**GitHub.** GitHub → Settings → Developer settings → OAuth Apps → new app with homepage
`https://aresocial.org` and callback
`https://aresocial.org/api/auth/callback/github`. Put its ID
and secret into `AUTH_GITHUB_ID` and `AUTH_GITHUB_SECRET`.

**Microsoft.** In the [Azure portal](https://portal.azure.com) (any tenant
you control; university IT isn't needed):

1. Microsoft Entra ID → App registrations → New registration.
   - Supported account types: **Accounts in any organizational directory and
     personal Microsoft accounts** (multitenant + personal).
   - Redirect URI: platform **Web**,
     `https://aresocial.org/api/auth/callback/microsoft-entra-id`
     (locally `http://localhost:3000/api/auth/callback/microsoft-entra-id`).
2. Overview → copy the **Application (client) ID** into
   `AUTH_MICROSOFT_ENTRA_ID_ID`.
3. Certificates & secrets → New client secret → copy its **Value** (not its
   ID) into `AUTH_MICROSOFT_ENTRA_ID_SECRET`.
4. API permissions: the default `User.Read` can be removed; the app asks
   only for `openid profile email`, which need no admin consent.
5. Leave `AUTH_MICROSOFT_ENTRA_ID_ISSUER` unset, so any Microsoft account
   can link.

**The client secret expires** (24 months at most, often less). Put the expiry
date in the calendar, create the new secret before it runs out, update
`.env` and restart. An expired secret makes every Microsoft sign-in fail.

If a university tenant blocks users from approving outside apps, its
members see "Need admin approval" when they connect; they keep signing in
with their password.

### 5. The `.env`

Copy `deploy/.env.staging.example` to `/opt/aresocial/.env` (the first
deploy also copies it there as `.env.staging.example`), fill in every value,
and `chmod 600 .env`.

### 6. GitHub

- Environment `deploy` with the five `STAGING_SSH_*` secrets, limited to
  the `main` branch (Deployment branches).
- The three `STAGING_*` variables as **repository** variables (the image
  build doesn't run in the environment, so environment variables don't
  reach it).
- Merge to `main`, or run **Deploy staging** by hand from `main`. The first deploy
  creates the database, runs every migration and creates the buckets.
  Then run it once more with **Add the demo content**, and create the
  admin account with `docker compose run --rm jobs ./node_modules/.bin/tsx prisma/seed.ts`
  (it prints a one-time password).

## Monitoring

Someone must hear about it when something stops. The checks run on the server
from `crontab -e` and call an uptime service, such as Healthchecks.io, only
while all is well. The service alerts when the calls stop, so a server that is
down is noticed too.

| Check | Alerts when | Look at |
|---|---|---|
| `/api/health` | the site, the database or Redis is down | `docker compose ps`, then the logs |
| `/api/health/media` | no worker runs, or a queue, storage or the virus scanner is stuck | `problems` in the answer |
| `/api/health/jobs` | a repeating job hasn't succeeded for about two of its intervals: two days for a daily one, at least half an hour | `problems` in the answer, then the worker's log for that job |
| Disk space | less than 10 GB is free | `df -h`, `docker system df` |
| Nightly backup | it failed or didn't run (`BACKUP_PING_URL`) | [Backups](#backups) |

Create one check per line in the service: every 5 minutes, with 15 minutes of
grace so that a deploy doesn't alert, and once a day for the backup. Then add
these lines, each with its own address. Treat the addresses like passwords:
anyone who has one can report that all is well.

```sh
*/5 * * * * curl -fs -m 20 https://aresocial.org/api/health | grep -q '"healthy":true' && curl -fs -m 10 -o /dev/null https://hc-ping.com/<site>
*/5 * * * * echo "header = \"Authorization: Bearer $(sed -n 's/^MEDIA_HEALTH_TOKEN=//p' /opt/aresocial/.env)\"" | curl -fs -m 20 -K - https://aresocial.org/api/health/media | grep -q '"healthy":true' && curl -fs -m 10 -o /dev/null https://hc-ping.com/<media>
*/5 * * * * echo "header = \"Authorization: Bearer $(sed -n 's/^MEDIA_HEALTH_TOKEN=//p' /opt/aresocial/.env)\"" | curl -fs -m 20 -K - https://aresocial.org/api/health/jobs | grep -q '"healthy":true' && curl -fs -m 10 -o /dev/null https://hc-ping.com/<jobs>
*/5 * * * * [ "$(df --output=avail -BG /var/lib/docker | tail -1 | tr -dc 0-9)" -ge 10 ] && curl -fs -m 10 -o /dev/null https://hc-ping.com/<disk>
```

The lines look for `"healthy":true` and not only for a good status, because an
address that doesn't exist shows the "Page not found" page, which can come with
status 200. So a version without the check, after a rollback for example, alerts too.

To see the answer of a check, run its line by hand up to the address, with
`-sS` instead of `-fs`.

A deploy doesn't look at `/api/health/jobs`: a job that has failed for days
must not roll back the release that fixes it. After that release, the alert
ends with the job's next success. Final account deletion, the clean-up of
storage and of data exports go on after an error, and then fail if anything
is left, so one account that can't be deleted keeps the alert on.

**Test each alert once:** put a `#` before its line until the service alerts,
then remove it.

### Error reports

Unexpected errors in pages, the API, server actions and the worker's jobs are
in the container logs, which a deploy removes. With `ERROR_TRACKER_DSN` set,
the web server and the worker also send a short report to an error tracker,
which groups them and can send a message about a new kind. Empty: nothing is
sent.

**What a report holds:** what failed (a fixed label), the error's type and
code, the files, functions and lines of its stack, the version and commit, the
route's pattern (`/api/v1/posts/[id]`) or the job's name, a time and a random
id. Never the error's message, an address, headers, a request's content, an IP
address or anything about a person. The message is in the log.

**Limits:** one report a minute for each kind of error and 30 in all, per
process. A job is reported after its last try. When the tracker is slow or
down, reports are lost and the site goes on as usual.

**Turn it on:**

1. Settle the privacy side first: the tracker's company processes the data,
   and it may be stored in another country. Name it in the Privacy Policy.
2. Create a project for Node.js at Sentry, or at a service that takes its
   format, such as GlitchTip. At Sentry, choose where data is stored when you
   create the organization: it can't be changed later. Turn on the project's
   setting that doesn't store IP addresses.
3. Set the project's DSN as `ERROR_TRACKER_DSN` in `.env`, then run
   `export IMAGE_TAG=$(cat .deployed-tag) && docker compose up -d web worker`.
4. In the tracker, send an alert for each new kind of error, not for every one.

**Test it once:** this sends one error from the worker's container. It should
appear within a minute, with the label "test":

```sh
docker compose exec worker node --import tsx -e 'import("@/lib/report-error").then((m) => m.reportError("test", new Error("A test")))'
```

**When one arrives:** the label and the route or job say where to look, and the
code says what kind it is (`P2002` and the like are
[Prisma's](https://www.prisma.io/docs/orm/reference/error-reference)). Then
look for the same time in the log, which has the message:
`docker compose logs --since 1h web worker`. Stacks from the web server can
point to built files instead of the source; the worker's show the source.

## Backups

The `backup` container dumps the database every night at 03:00 (server
time) to `/opt/aresocial/backups/aresocial-<date>.dump` and keeps 7 days.

**Off the server:** create `/opt/aresocial/backup.env` from
`deploy/backup.env.example`. Any rclone remote works; Cloudflare R2 (10 GB
free) fits since the domain is already there. Each backup is then copied
there too.

- Backup now (e.g. before a risky migration): `./scripts/backup-now.sh`
- Restore: `./scripts/restore.sh backups/<file>.dump`. It stops web and
  worker, replaces the whole database and starts them again.

**Did last night's backup work?** A dump is checked before it gets its
`.dump` name, and any failed step, the off-server copy included, logs
`backup FAILED`. A good night ends with `done`:

```sh
cd /opt/aresocial && export IMAGE_TAG=$(cat .deployed-tag)
docker compose logs --since 24h backup
```

Older dumps are deleted only once a new one passed its check, and older
off-server copies only after a successful copy. The next try is the next
night. After fixing the cause (often a full disk), run `backup-now.sh`. If
only the copy failed, the dump is still in `backups/`.

**Get told when backups stop:** set `BACKUP_PING_URL` in `backup.env` to a
check at an uptime service that expects one call a day, then run
`docker compose up -d backup`. It is called only after everything succeeded,
so the service also notices a stopped container. A manual backup calls it too.

**Check one file** (reads all of it, touches no database; no output means
it is readable):

```sh
docker compose exec -T backup pg_restore --file=/dev/null /backups/<file>.dump
```

This doesn't prove that the data is right; only a restore does.

**Test a restore** without touching staging, into a throwaway database:

```sh
cd /opt/aresocial && export IMAGE_TAG=$(cat .deployed-tag)
docker compose exec -T postgres createdb -U aresocial restore_test
docker compose exec -T postgres pg_restore --no-owner -U aresocial -d restore_test < backups/<file>.dump
docker compose exec -T postgres psql -U aresocial -d restore_test -c 'SELECT count(*) FROM "User";'
docker compose exec -T postgres dropdb -U aresocial restore_test
```

## Android builds

APKs are built by hand on a Windows machine and shared privately (closed
beta: never as a GitHub release). There is no EAS and no over-the-air
update, so every app change means a new APK.

### One-time setup

1. Android Studio (for the SDK and its Java), and the repository's
   dependencies (`pnpm install`).
2. Create the **upload key**. Keep the file and both passwords in your
   password manager: if they are lost, testers must uninstall the app
   before they can install a newer build.

   ```powershell
   keytool -genkeypair -v -storetype PKCS12 -keystore $HOME\.android\aresocial-upload.jks -alias aresocial -keyalg RSA -keysize 2048 -validity 10000
   ```

   (`keytool` is in Android Studio's `jbr\bin` folder.)
3. Add to `%USERPROFILE%\.gradle\gradle.properties` (outside the repository):

   ```properties
   ARESOCIAL_UPLOAD_STORE_FILE=C:/Users/<you>/.android/aresocial-upload.jks
   ARESOCIAL_UPLOAD_STORE_PASSWORD=...
   ARESOCIAL_UPLOAD_KEY_ALIAS=aresocial
   ARESOCIAL_UPLOAD_KEY_PASSWORD=...
   ```

The config plugin `apps/mobile/plugins/with-release-signing.js` makes
release builds use this key; `expo prebuild` would otherwise sign them
with the debug key.

### Build

Double-click `scripts\build-apk.bat` (or run `pnpm apk:build`). It:

1. refuses unless you are on `main`, without uncommitted changes, and equal
   to `origin/main`, so the build number matches the staging server;
2. refuses unless the upload key is set up;
3. runs `expo prebuild --clean` and a release build against the API in
   `apps/mobile/.env.staging`;
4. writes `apps\mobile\dist\release\aresocial-<version>-<build>.apk` and opens the
   folder.

`build-apk.bat --skip-git-checks` builds whatever is checked out, named
`…-dev.apk`, for your own phone only. The one exception is an app that has
to go out before the server:

### App before server

Merging to `main` deploys the server at once. When a release sends something
older apps can't handle (see
[unknown values](api/README.md#unknown-values)), the app goes first:

1. On a clean `development`, equal to `origin/development`, run
   `pnpm apk:build --skip-git-checks` and share that APK. It is signed and
   talks to staging like any other; only the name ends in `-dev`. The app must
   still work with the server as it is now.
2. Wait until people have installed it.
3. Merge `development` into `main`.

The first release with `COMMUNITY_DELETED` notifications (#399) needs this:
apps from before #444 can't open their Alerts tab once they get one.

### Update or block old builds

An APK stays on a phone until its owner installs a new one. The app sends its
build with every request (#432), and three settings in the server's `.env`
say what happens:

| Setting | What it does |
|---|---|
| `ANDROID_LATEST_BUILD` | The newest build people can download. Older apps show a notice and a download button, and keep working |
| `ANDROID_DOWNLOAD_URL` | Where the button leads: an `https` address |
| `ANDROID_MIN_BUILD` | The oldest build that still works. Older apps show only "Update AreSocial". Empty: every build works |

After a change, restart the web container:

```sh
cd /opt/aresocial && export IMAGE_TAG=$(cat .deployed-tag)
docker compose up -d --force-recreate web
```

Then check `builds` in `https://aresocial.org/api/v1/config`. When it is empty
although the settings are filled in, one of them is wrong: `docker compose
logs web` says which (`[app-builds]`), and until it is fixed no build is
checked.

**The download address** is public in `/api/v1/config`, so a shared folder
must open only for the testers' accounts. Don't use a page the app opens
itself (such as `/settings` or `/communities`, `LINK_PREFIXES` in
`apps/mobile/app.config.js`): the button would lead back into the app.

**After every new APK:**

1. Merge to `main`. The server is updated at once and must still work with the
   apps people have.
2. Build the APK from that `main` and upload it. The script prints its build
   number.
3. Set `ANDROID_LATEST_BUILD` to it. Never use the server's own build number:
   it also goes up for changes without a new APK.

**Raise the minimum** only when an older app can't go on:

- **The server changed** in a way older apps don't understand. First release a
  server that works with both, then the APK, then raise the minimum, and only
  then remove the old behaviour.
- **A build is broken**, such as 0.4.0, which sent about 23 requests a second
  while it was open (#629). Set the minimum to the first build with the fix.

Do it after the APK can be downloaded, never in the same step as the release:
everyone would be blocked with nothing to install. Someone on mobile data may
not be able to update right away. Builds from before #432 (0.4.1 and older)
count as the oldest and can't show the update screen, so ask those people
directly first.

**Undo it:** lower `ANDROID_MIN_BUILD` or empty it, and restart the web
container. Blocked apps work again when their owner returns to them or taps
"Check again". Nobody is signed out.

**It is not a security measure.** Anyone can send any build number, so a hole
in the server is always fixed on the server. The minimum protects the people
who use a broken app.

**Which builds are in use:** app sessions used in the last 14 days, per
build. An empty build is an app from before #432. A blocked app doesn't
refresh its session, so it leaves this list after 14 days.

```sh
cd /opt/aresocial && export IMAGE_TAG=$(cat .deployed-tag)
docker compose exec -T -e PGOPTIONS='-c default_transaction_read_only=on' postgres psql -U aresocial -d <database> <<'SQL'
SELECT platform, "appBuild", count(*) AS sessions, count(DISTINCT "userId") AS people, max("lastUsedAt") AS last_used
FROM "MobileSession"
WHERE "revokedAt" IS NULL AND "lastUsedAt" > now() - interval '14 days'
GROUP BY platform, "appBuild"
ORDER BY platform, "appBuild" NULLS FIRST;
SQL
```

### Build numbers

The build number counts commits, and `main` has merge commits that
`development` doesn't. So an APK built from `development` (see "App before
server") can have a **lower** number than the last one from `main`, although
its code is newer. Phones then can't install it over the older app, and a
minimum could refuse it. Merge `main` into `development` first. The build
script warns when the number is too low.

### Moving to a store

- Set `ANDROID_DOWNLOAD_URL` to the Google Play page. Every installed app with
  this check then leads there, without a new APK.
- Set `ANDROID_LATEST_BUILD` only once the store offers that build: a review
  can take days.
- Give Google Play the upload key we already sign with as the app signing key.
  With another key, testers have to uninstall the app before they can install
  the Play version. Check Google's current steps when you do it.
- An iPhone app needs its own settings, added in `apps/web/src/lib/app-builds.ts`.
  The app and `/config` already keep the platforms apart.

### Dev app

For testing a branch with Expo's dev server (scan its QR code), build the
dev app instead: double-click `scripts\build-dev-apk.bat` (or run
`pnpm apk:build-dev`). It:

1. builds the branch you're on as it is, uncommitted changes included;
2. runs `expo prebuild --clean` and a debug build, signed with the debug
   key (no upload key needed);
3. writes `apps\mobile\dist\dev\aresocial-dev-<branch>-<commit>.apk` and opens
   the folder. `build-dev-apk.bat --install` installs it on the USB phone
   instead.

The dev app is **AreSocial Dev** (`org.aresocial.app.dev`, scheme
`aresocial-dev://`): it installs next to the staging app. It holds no app
code of its own; start the dev server (`scripts\dev.bat --no-update`) and
open it from there. Rebuild it only when native code changes (a new or
updated native package, `app.json` or `app.config.js`).

Pushes: Firebase only delivers to apps registered in its project. Add an
Android app `org.aresocial.app.dev` to the Firebase project once and
download `google-services.json` again (it then lists both apps). Until
then the dev app builds without pushes and says they aren't available.

### Install on your own phone

Plug the phone in over USB and double-click `scripts\install-apk.bat`
(or run `pnpm apk:install`). It installs the newest APK from
`apps\mobile\dist\release` and keeps the app's data (you stay signed in).

- Once per phone: Settings → About phone → tap **Build number** 7 times,
  then Developer options → **USB debugging**, and tap **Allow** when the
  phone asks about this computer.
- `install-apk.bat --replace`: uninstall first. Needed once if the phone has
  a build signed with another key; it signs you out of the app.
- `install-apk.bat --dev`: install the newest dev app from
  `apps\mobile\dist\dev` instead. It installs as AreSocial Dev, next to the
  staging app.
- `install-apk.bat --file <path>`: install a specific APK.

The app's package was `com.aresocial.app` until #616. Android sees
`org.aresocial.app` as another app: uninstall the old one by hand, or both
stay on the phone.

### Push notifications (#296)

The server sends pushes to Expo, which passes them to Firebase. Once:

1. Firebase project `aresocial` → Project settings → Your apps: the Android
   app `org.aresocial.app`. Download `google-services.json` into
   `apps/mobile/` on the machine that builds the APK. It isn't committed, and
   the build fails without it.
2. Firebase → Project settings → Service accounts → **Generate new private
   key**. In the Expo project, open Credentials → Android →
   `org.aresocial.app` and upload it as the **FCM V1 service account key**.
   This file is secret: don't keep it in the repository.
3. `apps/mobile/.env.staging` has the Expo project id
   (`EXPO_PUBLIC_EAS_PROJECT_ID`). Build a new APK after changing it.
4. Server `.env`: `PUSH_NOTIFICATIONS=expo`, then recreate the worker (or
   deploy).

Test on a real phone with the app closed. If nothing arrives, look for Expo
errors in the worker's logs.

### Open links in the app (#272)

Links to the site (shared posts, profiles, emails) open in the app when
it's installed. Android checks that the site allows it:

1. Print the upload key's fingerprint:

   ```powershell
   keytool -list -v -keystore $HOME\.android\aresocial-upload.jks -alias aresocial
   ```

2. Set `ANDROID_CERT_SHA256` in the server's `.env` to the `SHA256:` value
   (several keys: comma-separated), then redeploy. The site now serves
   `/.well-known/assetlinks.json`; without it links open in the browser.
3. Build the APK: builds whose `EXPO_PUBLIC_API_URL` is `https://` claim
   that host. Check on the phone with
   `adb shell pm get-app-links org.aresocial.app` (the host should say
   `verified`).

The dev app doesn't claim the site's links; its `aresocial-dev://` links
work for testing. iOS: set `IOS_APP_IDS` once there is an iOS build.

### Share

Put the APK in a private Drive/OneDrive folder shared only with the testers'
email addresses. They need to allow installing from that source once. A new
APK installs over the old one, as long as its [build number](#build-numbers)
is higher. Then [tell the server](#update-or-block-old-builds) about it. Later, Google
Play's internal testing track (invited testers, automatic updates) can
replace this.
