# Map stack

The customer app and driver app use Leaflet with OpenStreetMap raster tiles, matching the previous map implementation. The operator panel's service-area map uses Leaflet; its request-location map keeps its previous OpenStreetMap tile viewer.

Map.ir credentials are no longer required for these web maps. After pulling the map rollback, run `npm ci`, `npm run build`, and restart the corresponding PM2 process for each app. The customer app deployment helper checks the app response after restarting `khodrochare-app`.

The customer app keeps its resilient OpenStreetMap tile fallback sources. Driver and operator maps use their existing OpenStreetMap endpoints. Geolocation, click-to-select, draggable pins, origin/destination markers, route display, coverage circles, and map sizing behavior are preserved by the Leaflet components.
