#!/usr/bin/env bash
# Deploys one image tag on the server (#249). Run by the GitHub deploy
# workflow over SSH, or by hand from /opt/aresocial:
#   ./deploy.sh <tag>            deploy (or roll back to) that tag
#   ./deploy.sh <tag> --seed     and add the demo content afterwards
#
# Order: download all images, start the databases and storage, migrate and set up storage (a
# failure stops here and the running version keeps serving), start the new web
# and worker, check health. If that fails, the previous tag is put back.
# Migrations are not undone by a rollback, so they must keep working with
# the previous version (add first, remove in a later release).
set -euo pipefail
cd "$(dirname "$0")"

TAG="${1:?usage: deploy.sh <tag> [--seed]}"
SEED="${2:-}"
STATE_FILE=.deployed-tag
# What web and worker logged when a deploy failed. This script's own output
# ends up in GitHub's log, which is public, so container logs stay here.
FAILED_LOG=failed-deploy.log
PREVIOUS="$(cat "$STATE_FILE" 2>/dev/null || true)"

compose() { docker compose "$@"; }
log() { echo "[deploy $(date +%H:%M:%S)] $*"; }

# Waits up to 2 minutes for the app to answer healthy from inside the network.
healthy() {
  local check='
    const base = "http://127.0.0.1:3000";
    const token = process.env.MEDIA_HEALTH_TOKEN;
    const get = (path, headers = {}) => fetch(base + path, { headers }).then(async (r) => [r.status, await r.text()]);
    (async () => {
      const [status, body] = await get("/api/health");
      if (status !== 200) throw new Error("/api/health " + status + " " + body);
      if (token) {
        const [mStatus, mBody] = await get("/api/health/media", { authorization: "Bearer " + token });
        if (mStatus !== 200) throw new Error("/api/health/media " + mStatus + " " + mBody);
      }
      console.log(body);
    })().catch((e) => { console.error(e.message); process.exit(1); });'
  for _ in $(seq 1 24); do
    if compose exec -T web node -e "$check"; then return 0; fi
    sleep 5
  done
  return 1
}

log "deploying $TAG (running: ${PREVIOUS:-nothing})"
export IMAGE_TAG="$TAG"

# Everything that needs a download comes first, so a registry that can't be
# reached stops the deploy before any container changes (#498). Tags and digests
# here never move, so an image that is already on the server isn't asked for again.
log "downloading images"
if ! { compose --profile jobs pull --policy missing web worker jobs postgres redis seaweedfs clamav cloudflared \
  && compose build backup; }; then
  log "an image couldn't be downloaded or built: nothing changed, ${PREVIOUS:-nothing} is running"
  exit 1
fi

log "starting databases, storage, antivirus and the tunnel"
compose up -d --wait postgres redis
compose up -d cloudflared
# The app can't work without storage, so nothing else changes until it is
# ready (#450). Instant when it's already running.
if ! compose up -d --wait --wait-timeout 180 seaweedfs; then
  log "storage isn't ready: web and worker didn't change (${PREVIOUS:-nothing} is running)"
  exit 1
fi
# Uploads are scanned (#102) and the media health check fails while clamd is
# down, so wait for it. Instant when it's already running; on the very first
# start it downloads its signatures, which takes a few minutes (the image's
# own health check, clamdcheck.sh).
if ! compose up -d --wait --wait-timeout 600 clamav; then
  log "clamav isn't healthy: nothing else changed, ${PREVIOUS:-the old version} keeps running"
  exit 1
fi

log "running migrations and storage setup"
if ! compose run --rm jobs; then
  log "migrations or storage setup FAILED: nothing else changed, ${PREVIOUS:-the old version} keeps running"
  exit 1
fi

log "starting web and worker"
compose up -d web worker

if ! healthy; then
  log "health check FAILED"
  # Before the rollback, which removes these containers and their logs.
  rm -f "$FAILED_LOG"
  (umask 077 && compose logs --no-color --tail=200 web worker > "$FAILED_LOG" 2>&1) || true
  log "the logs of web and worker are on the server, in $FAILED_LOG"
  if [ -n "$PREVIOUS" ]; then
    log "rolling back to $PREVIOUS"
    IMAGE_TAG="$PREVIOUS" compose up -d web worker
    IMAGE_TAG="$PREVIOUS" healthy || log "the previous version isn't healthy either"
  fi
  exit 1
fi

rm -f "$FAILED_LOG"
echo "$TAG" > "$STATE_FILE"
[ -n "$PREVIOUS" ] && [ "$PREVIOUS" != "$TAG" ] && echo "$PREVIOUS" > .previous-tag

log "starting backups"
compose up -d backup

if [ "$SEED" = "--seed" ]; then
  log "adding demo content"
  compose run --rm jobs node --import tsx prisma/seed-demo.ts
fi

# Keep the running and the previous tag, remove older app images.
keep="$TAG ${PREVIOUS:-}"
docker images --format '{{.Repository}}:{{.Tag}}' \
  | grep -E '/aresocial-(web|worker):' \
  | while read -r image; do
      case " $keep " in *" ${image##*:} "*) ;; *) docker rmi "$image" >/dev/null 2>&1 || true ;; esac
    done

log "done: $TAG is live"
