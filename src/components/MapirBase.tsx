"use client";

import { useEffect, useRef, useState } from "react";
import type { Map, Marker } from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";

export type MapPoint = { latitude: number; longitude: number };
const STYLE = "/api/mapir/styles/main/mapir-xyz-style.json";

export function MapirBase({ center, zoom = 13, points = [], onPick, onCenterChange, className = "map-canvas", interactive = true, areaRadiusKm }: {
  center: MapPoint; zoom?: number; points?: Array<{ point: MapPoint; kind?: string; draggable?: boolean }>;
  onPick?: (latitude: number, longitude: number) => void; onCenterChange?: (latitude: number, longitude: number) => void; className?: string; interactive?: boolean; areaRadiusKm?: number;
}) {
  const host = useRef<HTMLDivElement>(null);
  const map = useRef<Map | null>(null);
  const markers = useRef<Marker[]>([]);
  const [ready, setReady] = useState(0);
  const [mapError, setMapError] = useState("");
  const callback = useRef(onPick);
  const centerCallback = useRef(onCenterChange);
  useEffect(() => { callback.current = onPick; }, [onPick]);
  useEffect(() => { centerCallback.current = onCenterChange; }, [onCenterChange]);
  useEffect(() => {
    if (!host.current) return;
    let active = true;
    let observer: ResizeObserver | undefined;
    import("maplibre-gl").then(async gl => {
      if (!active || !host.current) return;
      // Pass the API key through MapLibre's official request transformation.
      // This covers the style JSON, sprite, glyphs, TileJSON and .pbf requests.
      gl.setWorkerUrl("/maplibre-gl-worker.mjs");
      const instance = new gl.Map({
        container: host.current, style: STYLE, center: [center.longitude, center.latitude], zoom,
        attributionControl: {}, scrollZoom: interactive,
        transformRequest: (url) => {
          const request = new URL(url, window.location.href);
          if ((request.hostname === "map.ir" || request.hostname === "www.map.ir") && request.pathname.startsWith("/vector/")) {
            return { url: `${window.location.origin}/api/mapir/${request.pathname.slice("/vector/".length)}${request.search}` };
          }
          return { url };
        },
      });
      map.current = instance;
      setReady(value => value + 1);
      instance.on("error", event => {
        const detail = String(event.error?.message || "");
        const requestError = event.error as { status?: number; url?: string; statusText?: string } | undefined;
        const status = requestError?.status;
        const url = requestError?.url || "URL نامشخص";
        console.error("[map.ir] MapLibre request failed", { status, statusText: requestError?.statusText, url, message: detail });
        setMapError(status === 401 || status === 403 || /401|403|unauthorized|forbidden/i.test(detail)
          ? `دسترسی map.ir رد شد (HTTP ${status || 401})؛ ${url}`
          : status
            ? `درخواست نقشه ناموفق بود (HTTP ${status})؛ ${url}`
            : `خطای بارگذاری map.ir: ${detail || "شبکه یا WebGL"}؛ ${url}`);
      });
      instance.on("idle", () => { if (instance.areTilesLoaded()) setMapError(""); });
      if (interactive) instance.on("click", event => callback.current?.(event.lngLat.lat, event.lngLat.lng));
      instance.on("moveend", () => { const position = instance.getCenter(); centerCallback.current?.(position.lat, position.lng); });
      observer = new ResizeObserver(() => { instance.resize(); });
      observer.observe(host.current);
      instance.once("load", () => instance.resize());
      instance.addControl(new gl.NavigationControl({ showCompass: false }), "top-left");
    }).catch(() => setMapError("نمایش نقشه در این دستگاه ممکن نشد؛ صفحه را تازه‌سازی کنید."));
    return () => { active = false; observer?.disconnect(); map.current?.remove(); map.current = null; markers.current = []; };
  }, []); // Keep the map instance while coordinates change.
  useEffect(() => {
    const instance = map.current;
    if (!instance) return;
    instance.jumpTo({ center: [center.longitude, center.latitude], zoom });
  }, [center.latitude, center.longitude, zoom, ready]);
  useEffect(() => {
    const instance = map.current;
    if (!instance) return;
    markers.current.forEach(marker => marker.remove());
    markers.current = [];
    import("maplibre-gl").then(gl => {
      if (map.current !== instance) return;
      for (const { point, kind, draggable } of points) {
        const pin = document.createElement("span");
        pin.className = `mapir-pin mapir-pin--${kind || "origin"}`;
        const marker = new gl.Marker({ element: pin, draggable: !!draggable })
          .setLngLat([point.longitude, point.latitude]).addTo(instance);
        if (draggable) marker.on("dragend", () => { const p = marker.getLngLat(); callback.current?.(p.lat, p.lng); });
        markers.current.push(marker);
      }
    });
  }, [points, ready]);
  useEffect(() => {
    const instance = map.current;
    if (!instance || !areaRadiusKm) return;
    const draw = () => {
      if (!instance.isStyleLoaded()) return;
      const ring: number[][] = [];
      for (let i = 0; i <= 64; i++) {
        const angle = i * Math.PI / 32;
        ring.push([center.longitude + areaRadiusKm * Math.cos(angle) / (111.32 * Math.cos(center.latitude * Math.PI / 180)), center.latitude + areaRadiusKm * Math.sin(angle) / 111.32]);
      }
      const data = { type: "FeatureCollection", features: [{ type: "Feature", properties: {}, geometry: { type: "Polygon", coordinates: [ring] } }] } as import("geojson").FeatureCollection;
      const source = instance.getSource("khodrochare-area") as import("maplibre-gl").GeoJSONSource | undefined;
      if (source) source.setData(data);
      else {
        instance.addSource("khodrochare-area", { type: "geojson", data });
        instance.addLayer({ id: "khodrochare-area-fill", type: "fill", source: "khodrochare-area", paint: { "fill-color": "#ed6a20", "fill-opacity": .15 } });
        instance.addLayer({ id: "khodrochare-area-line", type: "line", source: "khodrochare-area", paint: { "line-color": "#ed6a20", "line-width": 2 } });
      }
    };
    if (instance.isStyleLoaded()) draw(); else instance.once("load", draw);
  }, [areaRadiusKm, center.latitude, center.longitude, ready]);
  useEffect(() => {
    const instance = map.current;
    if (!instance) return;
    const origin = points.find(item => item.kind === "origin")?.point;
    const destination = points.find(item => item.kind === "destination")?.point;
    const update = () => {
      if (!instance.isStyleLoaded()) return;
      const data = { type: "FeatureCollection", features: origin && destination ? [{ type: "Feature", properties: {}, geometry: { type: "LineString", coordinates: [[origin.longitude, origin.latitude], [destination.longitude, destination.latitude]] } }] : [] } as const;
      const source = instance.getSource("khodrochare-route") as import("maplibre-gl").GeoJSONSource | undefined;
      if (source) source.setData(data as import("geojson").FeatureCollection);
      else {
        instance.addSource("khodrochare-route", { type: "geojson", data: data as import("geojson").FeatureCollection });
        instance.addLayer({ id: "khodrochare-route-line", type: "line", source: "khodrochare-route", paint: { "line-color": "#ed6a20", "line-width": 5, "line-dasharray": [2, 2] } });
      }
    };
    if (instance.isStyleLoaded()) update(); else instance.once("load", update);
  }, [points, ready]);
  return <><div ref={host} className={className} role="application" aria-label="نقشه مپ" />{mapError && <p className="mapir-error" role="alert">{mapError}</p>}</>;
}

