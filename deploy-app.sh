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
STYLE_URL="${BASE_URL%/}/api/mapir/styles/main/mapir-xyz-style.json"
TMP_BODY="$(mktemp)"
trap 'rm -f "$TMP_BODY"' EXIT

echo "[map.ir] checking same-origin style proxy: $STYLE_URL"
HTTP_STATUS="$(curl --silent --show-error --max-time 30 -o "$TMP_BODY" -w '%{http_code}' "$STYLE_URL" || true)"
UPSTREAM_STATUS="$(curl --silent --show-error --max-time 30 -I "$STYLE_URL" 2>/dev/null | awk 'BEGIN{IGNORECASE=1} /^x-mapir-upstream-status:/ {gsub("\r", "", $2); print $2; exit}')"
CONTENT_TYPE="$(file -b --mime-type "$TMP_BODY" 2>/dev/null || true)"

if [[ "$HTTP_STATUS" != "200" ]]; then
  echo "[map.ir] FAIL: app proxy returned HTTP ${HTTP_STATUS:-unknown}; upstream HTTP ${UPSTREAM_STATUS:-unknown}; body type ${CONTENT_TYPE:-unknown}." >&2
  echo "[diagnostic] built commit=$CURRENT_REV; PM2 cwd=${PM2_CWD_REAL:-unknown}; PM2 port=${PM2_PORT:-default}; health URL=$BASE_URL" >&2
  if [[ -f .next/server/app-paths-manifest.json ]] && grep -q 'api/mapir/\[\.\.\.path\]' .next/server/app-paths-manifest.json; then
    echo "[diagnostic] local build contains the map proxy route; check PM2 cwd/port or reverse-proxy routing." >&2
  else
    echo "[diagnostic] local build does not contain the map proxy route; verify the pulled commit and build output." >&2
  fi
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
