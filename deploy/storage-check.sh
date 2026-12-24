#!/usr/bin/env bash
# Starts only the storage service from docker-compose.yml, as its own throwaway
# project, and checks it (#450). Runs on pull requests that change deploy/, and
# by hand: ./deploy/storage-check.sh. It removes everything it created.
#
#  - it becomes healthy, and files can then be written
#  - S3 answers on both networks, and nothing else accepts connections
#  - files are still there after a restart
set -euo pipefail
cd "$(dirname "$0")"

PROJECT=aresocial-storage-check
BUCKETS="check-uploads check-media check-vault"
# Values for this throwaway stack only; the other services never start.
export S3_ACCESS_KEY_ID=check S3_SECRET_ACCESS_KEY=check-secret S3_MEDIA_BUCKET=check-media
export IMAGE_REPO=unused IMAGE_TAG=unused POSTGRES_PASSWORD=unused CLOUDFLARE_TUNNEL_TOKEN=unused

compose() { docker compose -p "$PROJECT" "$@"; }
inside() { compose exec -T seaweedfs "$@"; }
s3() { inside curl -sS -m 5 --aws-sigv4 aws:amz:us-east-1:s3 --user "$S3_ACCESS_KEY_ID:$S3_SECRET_ACCESS_KEY" "$@"; }
fail() { echo "FAILED: $*" >&2; compose logs --tail=30 seaweedfs >&2 || true; exit 1; }
# Files can be written a few seconds after the health check passes.
retry() { for _ in $(seq 1 30); do if "$@" 2>/dev/null; then return 0; fi; sleep 1; done; return 1; }
put() { [ "$(s3 -X PUT ${2:+--data-binary "$2"} -o /dev/null -w '%{http_code}' "http://127.0.0.1:8333/$1")" = 200 ]; }
has() { [ "$(s3 "http://127.0.0.1:8333/$1")" = "$2" ]; }

trap 'compose down -v --timeout 5 >/dev/null 2>&1' EXIT

compose up -d --wait --wait-timeout 180 seaweedfs || fail "storage didn't become healthy"
for bucket in $BUCKETS; do
  retry put "$bucket" || fail "can't create $bucket"
  retry put "$bucket/file" "in $bucket" || fail "can't write to $bucket"
done
echo "ok: healthy, and files can be written"

# 18333 belongs to the S3 service and can't be turned off on its own.
open=$(inside netstat -tln | awk '$1 ~ /^tcp/ && $4 !~ /^(127\.|::1:|::ffff:127\.)/ { sub(/.*:/, "", $4); print $4 }' | sort -un | xargs)
[ "$open" = "8333 18333" ] || fail "expected only S3 to listen on the networks, but these ports do: $open"
for network in edge data; do
  docker run --rm --network "${PROJECT}_$network" --entrypoint curl "$(compose images -q seaweedfs)" \
    -fsS -m 5 -o /dev/null http://seaweedfs:8333/healthz || fail "S3 doesn't answer on the $network network"
done
echo "ok: S3 answers on both networks, and nothing else does"

compose restart -t 10 seaweedfs
compose up -d --wait --wait-timeout 180 seaweedfs || fail "storage didn't come back after a restart"
for bucket in $BUCKETS; do
  retry has "$bucket/file" "in $bucket" || fail "the file in $bucket is gone after a restart"
done
echo "ok: files are still there after a restart"
