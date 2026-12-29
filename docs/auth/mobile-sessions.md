# Mobile sign-in sessions

How the mobile app signs in (#160). The web keeps using Auth.js with cookie sessions; the app uses its own tokens, built on the same account rules.

## Endpoints

All under `/api/v1/auth`, JSON in and out. Errors are `{ "error": { "code", "message" } }` (types in `packages/shared/src/api.ts`).

| Endpoint | Body / header | Result |
|---|---|---|
| `POST /login` | `identifier`, `password`, `deviceName`, `platform` (`ios` / `android`) | `status: "signed_in"`, `user`, `onboarding`, `accessToken`, `accessTokenExpiresAt`, `refreshToken` |
| `POST /refresh` | `refreshToken` | `onboarding` and a new `accessToken` and `refreshToken` |
| `POST /logout` | `refreshToken` | 204. Ends this device's session; works with an expired access token |
| `POST /logout-all` | `Authorization: Bearer <access token>` | 204. Ends every session of the account, web included |

Error codes the app should handle: `INVALID` (400), `UNAUTHORIZED` (401: sign in again, or refresh first), `EMAIL_NOT_VERIFIED` (403), `ONBOARDING_REQUIRED` (403), `RATE_LIMITED` (429), `INTERNAL` (500).

`status` leaves room for a second step: once two-factor authentication (#37) exists, login can answer with a different status and a challenge instead of tokens.

## Tokens

**Access token:** a JWT valid for 15 minutes (`MOBILE_AUTH_LIMITS.accessTokenMinutes`), sent as `Authorization: Bearer`.

- Signed with HS256 using `MOBILE_JWT_KEYS`, never with the web's `AUTH_SECRET`.
- Claims: `sub` (user id), `sid` (session id), `sv` (sessionVersion), `aud: "mobile"`, `iss: "aresocial"`, `iat`, `exp`. The header carries the key id (`kid`).
- Checked for signature, key id, algorithm, issuer, audience and expiry (`apps/web/src/lib/mobile-auth/tokens.ts`).

**Refresh token:** `<session id>.<32 random bytes, base64url>`.

- The server stores only a SHA-256 hash of it, in `MobileSession.refreshTokenHash`. A database leak doesn't hand out working tokens.
- **Every refresh replaces it.** The app must store the new one each time, in secure storage (`expo-secure-store`), never in plain storage or logs.
- **Reuse ends the session.** A refresh token that names a real session but doesn't match its current hash was already used: either the app or a thief holds an old copy. The session ends (`TOKEN_REUSE`), so both copies stop working, and the event is logged with ids only.
- **Except a retry after a lost reply (#208).** Mobile networks lose replies: the server rotates the token, the answer never arrives (a tunnel, the app suspended, or killed before secure storage finished writing), and the app comes back with the token it sent. The session keeps the hash of the token the current one replaced (`previousRefreshTokenHash`, `rotatedAt`), and that token is accepted **once**, within `REFRESH_REUSE_GRACE_MS` (24 hours), and only while the current token has never been used (a normal refresh moves "previous" on). It gets a fresh pair, and the token it replaced stops working. If a thief is the one retrying, the app's own token no longer matches, so its next refresh ends the session as `TOKEN_REUSE`: theft is still caught, one step later, and the thief gets at most one 15-minute access token. Any older token is reuse as before.
- Two refreshes racing with the same token: the first wins, and the second is read again and passes as that one-time retry, so a duplicate refresh from the app doesn't sign it out. The app still sends one refresh at a time (#162).

## How long sessions last

Like other social apps, **a session lasts until it is ended.** There is no idle or absolute expiry. A session ends on:

| Event | `revokedReason` |
|---|---|
| Logout from the app | `LOGOUT` |
| Log out everywhere (also ends every web session at once, #266) | `LOGOUT_ALL` |
| Sign out from Settings → Devices (web or app) | `REVOKED` |
| "Sign out all" in Settings → Devices (keeps the session asking) | `LOGOUT_ALL` |
| Password reset or change | `PASSWORD_CHANGED` |
| Refresh-token reuse | `TOKEN_REUSE` |
| Account deletion | `ACCOUNT_DELETION`; the row is kept for the legal retention period (#266, #267) |

Ended rows are never deleted by these events: they keep the sign-in address (`signInIp`, never overwritten), the last address (`lastIp`) and its city, country and network, for the legal retention period.

`MobileSession.appBuild` is the app build at the last sign-in or refresh (#432), so a query can tell which builds are in use ([deployment](../deployment.md#android-builds)). A build that is too old gets `426 UPDATE_REQUIRED` for its refresh. That ends nothing: the session goes on after the update.

Browsers work the same way since #266: each web sign-in creates a `WebSession` row whose id rides in the JWT as `sid`, and every server `auth()` call looks it up by primary key (`checkWebSession` in `services/sessions.ts`), so ending a browser session works on its next request. Web sessions also end after 30 days unused. Settings → Devices lists both kinds (`listSessions`), and so does `GET /api/v1/me/sessions`.

Ended sessions are kept, not deleted: their sign-in IP, last IP, place and network are part of the activity records kept for legal requests ([docs/legal/records.md](../legal/records.md)). The worker's daily `legal-records-expire` job deletes a session row `LEGAL_RECORD_RETENTION_DAYS` (default 730) after it ended (signed out, or last used), unless the account is on legal hold. Users get their own in "Download your data" (`sessions.json`); global moderators see an account's sign-ins in Evidence → Activity records.

Because sessions don't expire, users need to see and end them: every new web or mobile sign-in sends an email ("New sign-in from <device>") with the place, network, IP and time, a link to **Settings → Account → Devices**, and a **"This wasn't me"** link (#266, `services/not-me.ts`). That link holds a single-use token (only its SHA-256 hash is stored on the session row) valid for 14 days. It opens `/security/not-me`, which works signed out and changes nothing until its button is pressed (mail scanners open links). The button ends every web and mobile session (`NOT_ME`), raises `sessionVersion`, turns the password off (#396), spends every such link of the account, cancels its other emailed links (pending contact, university and staff addresses, earlier password resets; `services/account-tokens.ts`, #395) and emails a new password reset link. No email is sent right after sign-up, or when connecting a provider in Settings keeps the browser's session.

## Signing out in the app (#372)

Signing out never waits for the network:

1. The refresh token goes on a list of pending sign-outs in secure storage (`apps/mobile/src/lib/pending-sign-outs.ts`).
2. The session's tokens are cleared and the signed-out app shows.
3. The app sends `POST /logout` in the background. It takes the token off the list only when the API answers 204. After anything else (no connection, `RATE_LIMITED`, a 5xx, or a Wi-Fi login page answering in our place) it tries again: at launch, on return to the app, after a sign-in, and every minute while the app is open.

The list is only used to end sessions, never to sign in. If the app is closed between steps 1 and 2, the next launch finishes the sign-out. A token that was replaced meanwhile still ends its session, with `TOKEN_REUSE` as the reason instead of `LOGOUT`.

**Requests still running.** The API client numbers its sessions, and every sign-in and sign-out starts a new number. Whatever began under an older one can't store or clear tokens and is never sent again with another account's token. It fails with `SessionChangedError`, which has no message, and the app skips the error handler that would undo a change in the cache. A request that had already reached the server still counts there.

**Pushes.** Ending the session on the server deletes its push token. The phone also unregisters itself and clears the alerts already shown (`stopPushes` in `apps/mobile/src/lib/push.ts`), and the next account's registration waits up to 10 seconds for that.

**What stays on the phone (#430).** When a session ends, for whatever reason, `providers/session.tsx` deletes the recent searches and empties an open search screen. A guest's searches stay, also after signing in. "Pushes off" and the answered push question in Alerts stay too, but hold the account's id and count only for that account. The theme and the trusted-device token also stay. Anything new saved on the phone needs one of these two rules: deleted with the session, or tied to the account.

**Known limit on Android:** the phone can only unregister while it has a connection. After signing out offline, if the phone comes back online while the app stays closed, that account's pushes can still arrive until someone opens the app.

## Every request

`authenticateBearer()` (`apps/web/src/lib/services/mobile-auth.ts`) runs on every API request:

1. Verifies the access token.
2. Loads the session by primary key, with the user's `sessionVersion`.
3. Refuses it if the session has ended, belongs to someone else, or its version doesn't match the account's (a password change ends it on the spot). The phone that changed the password (`PUT /api/v1/me/password`, #269) moves to the new version instead; an access token it signed before the change is refused as expired, without ending the session, and the app refreshes.
4. Refuses with `ONBOARDING_REQUIRED` until onboarding is complete, unless the route allows it. This mirrors the web's onboarding redirects.

That's one indexed lookup per request, so ending a session takes effect immediately instead of when the access token expires. A Redis cache can be added if load ever needs it.

The live streams (`/api/v1/stream`, and `/api/stream` on the web) stay open after that check, so they look the session up again right before sending any event (`sessionStillActive` in `services/sessions.ts`, #458). Once the session has ended, however it ended, nothing more is sent and the stream closes. The same happens when the lookup fails or takes longer than 5 seconds: the client reconnects and loads what it missed. An idle stream of an ended session sends nothing, and closes within 5 minutes.

`/api/v1` reads only the `Authorization` header, never cookies, so a signed-in browser can't be used by another site to call it (no cross-site request forgery).

## Shared password check

`verifyPasswordLogin()` (`apps/web/src/lib/services/login.ts`) is used by both the web (`authorize()` in `auth.ts`) and the mobile login:

- **No timing leak:** bcrypt runs on every attempt, against a throwaway hash when no account matches, so "no such account" takes as long as "wrong password".
- **Per-account limit:** 10 failures per hour per account (`loginAccountRateLimit`), counted by account id, or by the identifier when no account matches, so made-up accounts behave exactly like real ones. A successful sign-in or a password reset clears it.
- **Limits per network (#406):** 120 attempts per minute (`loginRateLimit`) and 50 wrong passwords per 10 minutes for any account (`loginFailureRateLimit`). They are checked here, so no way of logging in misses them. A successful sign-in clears neither. The two-factor step has its own 120 a minute (`loginCodeRateLimit`). Guesses sent at the same moment can't get more than 50 answers: past the limit, right and wrong passwords get the same refusal.
- **Successful sign-ins:** 20 per 10 minutes per account (`loginSuccessRateLimit`), because each one sends an alert email.
- Email verification is checked only after the password is right, so it reveals nothing to someone guessing.

Without Redis, the limits count in the memory of each server process instead (#199).

## Keys and rotation

`MOBILE_JWT_KEYS` is a comma-separated list of `kid:secret` pairs:

```
MOBILE_JWT_KEYS=k2:<new secret>,k1:<old secret>
```

- The **first** key signs new tokens; the others are only accepted for checking.
- Each secret needs at least 32 bytes and must differ from `AUTH_SECRET`. Generate one with:
  `node -e "console.log(require('crypto').randomBytes(32).toString('base64url'))"`
- Without valid keys, the mobile endpoints answer 500 and log the reason; the web is unaffected.

To rotate:

1. Add the new key **first**: `k2:<new>,k1:<old>`, and deploy.
2. Wait 15 minutes: by then every access token signed with `k1` has expired.
3. Remove `k1` and deploy.

Refresh tokens don't depend on the signing key, so rotation never signs anyone out. If a key leaks, remove it at once: tokens signed with it stop working, and apps get new ones on their next refresh.

## Threat model

| Threat | Protection |
|---|---|
| Guessing a password | Per-IP and per-account limits; same answer and timing for real and made-up accounts |
| Stolen access token | Works for at most 15 minutes, and stops at once when the session ends |
| Stolen refresh token | Rotation: the first time either copy is used after the other, the session ends. The user also gets the new-device email when a stolen password is used to sign in |
| Database leak | Refresh tokens are stored as hashes; access tokens are signed with keys kept outside the database |
| Signing-key leak | Keys are separate from the web secret and can be rotated without signing users out |
| Lost phone | Settings → Devices signs it out; a password change ends every mobile session |
| Token in logs or URLs | Tokens travel only in the `Authorization` header and JSON bodies; logs carry session and user ids only; responses are `Cache-Control: no-store` |
| Cross-site requests | `/api/v1` ignores cookies |
| Untrusted device names | Control characters are stripped, length is limited, and the name is HTML-escaped in emails |
