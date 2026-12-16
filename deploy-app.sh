#!/usr/bin/env bash
set -Eeuo pipefail

APP_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$APP_DIR"

if [[ -n "$(git status --porcelain)" ]]; then
  echo "ERROR: working tree is not clean; refusing to overwrite server changes." >&2
  git status --short
  exit 2
fi

echo "[deploy] pulling fast-forward updates"
git pull --ff-only

echo "[deploy] installing lockfile dependencies"
npm ci

echo "[deploy] building Next.js production app"
npm run build

echo "[deploy] restarting PM2 process khodrochare-app"
pm2 restart khodrochare-app --update-env

BASE_URL="${APP_HEALTH_URL:-http://127.0.0.1:3000}"
STYLE_URL="${BASE_URL%/}/api/mapir/styles/main/mapir-xyz-style.json"
TMP_BODY="$(mktemp)"
trap 'rm -f "$TMP_BODY"' EXIT

echo "[map.ir] checking same-origin style proxy: $STYLE_URL"
HTTP_STATUS="$(curl --silent --show-error --max-time 30 -o "$TMP_BODY" -w '%{http_code}' "$STYLE_URL" || true)"
UPSTREAM_STATUS="$(curl --silent --show-error --max-time 30 -I "$STYLE_URL" 2>/dev/null | awk 'BEGIN{IGNORECASE=1} /^x-mapir-upstream-status:/ {gsub("\r", "", $2); print $2; exit}')"
CONTENT_TYPE="$(file -b --mime-type "$TMP_BODY" 2>/dev/null || true)"

if [[ "$HTTP_STATUS" != "200" ]]; then
  echo "[map.ir] FAIL: app proxy returned HTTP ${HTTP_STATUS:-unknown}; upstream HTTP ${UPSTREAM_STATUS:-unknown}; body type ${CONTENT_TYPE:-unknown}." >&2
  head -c 500 "$TMP_BODY" >&2 || true
  echo >&2
  exit 3
fi

if ! node -e 'const fs=require("fs"); const x=JSON.parse(fs.readFileSync(process.argv[1],"utf8")); if (!x || typeof x !== "object" || !x.version || !x.sources) process.exit(1)' "$TMP_BODY"; then
  echo "[map.ir] FAIL: HTTP 200 response is not a valid MapLibre style JSON; upstream HTTP ${UPSTREAM_STATUS:-unknown}." >&2
  head -c 500 "$TMP_BODY" >&2 || true
  echo >&2
  exit 4
fi

echo "[map.ir] OK: style JSON loaded; upstream HTTP ${UPSTREAM_STATUS:-not reported}; content-type ${CONTENT_TYPE:-unknown}."
echo "[deploy] complete at commit $(git rev-parse --short HEAD)"
