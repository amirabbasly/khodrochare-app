#!/usr/bin/env bash
set -Eeuo pipefail

APP_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd -P)"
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

PM2_INFO="$(pm2 jlist | node -e 'let s="";process.stdin.on("data",d=>s+=d).on("end",()=>{const p=JSON.parse(s).find(x=>x.name==="khodrochare-app");if(!p)process.exit(1);const e=p.pm2_env||{};console.log(`${e.pm_cwd||""}\t${e.PORT||e.env?.PORT||""}`)})')"
PM2_CWD="${PM2_INFO%%$'\t'*}"
PM2_PORT="${PM2_INFO#*$'\t'}"
PM2_CWD_REAL="$(cd "$PM2_CWD" 2>/dev/null && pwd -P || true)"
CURRENT_REV="$(git rev-parse --short HEAD)"
echo "[deploy] code commit=$CURRENT_REV; PM2 cwd=${PM2_CWD:-unknown}; PM2 port=${PM2_PORT:-default}"
if [[ -n "$PM2_CWD_REAL" && "$PM2_CWD_REAL" != "$APP_DIR" ]]; then
  echo "ERROR: PM2 serves a different directory than the one just built." >&2
  echo "Built: $APP_DIR; PM2: $PM2_CWD_REAL" >&2
  exit 5
fi

BASE_URL="${APP_HEALTH_URL:-http://127.0.0.1:${PM2_PORT:-3000}}"
TMP_BODY="$(mktemp)"
trap 'rm -f "$TMP_BODY"' EXIT

echo "[health] checking app response: ${BASE_URL%/}/"
HTTP_STATUS="$(curl --silent --show-error --max-time 30 -o "$TMP_BODY" -w '%{http_code}' "${BASE_URL%/}/" || true)"
CONTENT_TYPE="$(file -b --mime-type "$TMP_BODY" 2>/dev/null || true)"

if [[ "$HTTP_STATUS" != "200" ]]; then
  echo "[health] FAIL: app returned HTTP ${HTTP_STATUS:-unknown}; body type ${CONTENT_TYPE:-unknown}." >&2
  echo "[diagnostic] built commit=$CURRENT_REV; PM2 cwd=${PM2_CWD_REAL:-unknown}; PM2 port=${PM2_PORT:-default}; health URL=$BASE_URL" >&2
  head -c 500 "$TMP_BODY" >&2 || true
  echo >&2
  exit 3
fi

echo "[health] OK: app returned HTTP 200 ($CONTENT_TYPE)."
echo "[deploy] complete at commit $(git rev-parse --short HEAD)"
