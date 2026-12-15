#!/usr/bin/env bash
# One database backup right now, e.g. before a risky migration (#249).
set -euo pipefail
cd "$(dirname "$0")/.."
export IMAGE_TAG="$(cat .deployed-tag)"
docker compose run --rm backup once
