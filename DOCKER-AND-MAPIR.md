# Deployment and map diagnostics

The production app currently runs as a PM2-managed Next.js process. Do not put a second Docker/PM2 supervisor around it: `pm2 restart` inside a container cannot restart the host's existing PM2 app, and running both would create competing app instances. Use the host deployment script below from `/var/www/khodrochare-app`.

Before first deployment, add the Map.ir credential to the app's server-side `.env`:

```env
MAPIR_API_KEY=your_mapir_key
```

Do not paste the key into chat or commit it. `NEXT_PUBLIC_MAPIR_API_KEY` remains accepted as a temporary backwards-compatible fallback, but should be removed after migrating to `MAPIR_API_KEY` so it is not embedded in browser JavaScript.

Run:

```bash
cd /var/www/khodrochare-app
bash deploy-app.sh
```

The script refuses to pull if the server has local modifications, then performs `git pull --ff-only`, `npm ci`, `npm run build`, restarts only `khodrochare-app` with updated environment, and checks the app's same-origin Map.ir style proxy. It exits nonzero and prints the app/upstream status if the style cannot be fetched or parsed. If the app listens on a different local port, set `APP_HEALTH_URL`, for example `APP_HEALTH_URL=http://127.0.0.1:3001 bash deploy-app.sh`.

The browser should now request `/api/mapir/styles/main/mapir-xyz-style.json` from the app domain. The proxy sends the Map.ir key server-side and forwards style, sprite, glyph and vector tile resources. In DevTools Network, inspect this same-origin request: HTTP 200 with valid style JSON confirms the initial map style path; 502 means the app server cannot reach Map.ir; 401/403 means Map.ir rejected the key or the domain/key permissions; 503 means `MAPIR_API_KEY` is missing from the running PM2 environment. Tile requests are reached only after the style is parsed successfully.
