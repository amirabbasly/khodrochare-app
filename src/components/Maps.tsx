"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import "leaflet/dist/leaflet.css";
import { Icon } from "@/components/Icons";

const TEHRAN: [number, number] = [35.6892, 51.389];
const TILE_URL = "https://tile.openstreetmap.org/{z}/{x}/{y}.png";
const FALLBACK_TILE_URLS = ["https://tile.openstreetmap.de/{z}/{x}/{y}.png", "https://tile.openstreetmap.fr/hot/{z}/{x}/{y}.png"];
const TILE_ATTR = '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>';

type LeafletModule = typeof import("leaflet");

function addResilientTiles(L: LeafletModule, map: import("leaflet").Map) {
  const sources = [TILE_URL, ...FALLBACK_TILE_URLS];
  let source = 0;
  let failures = 0;
  let loaded = 0;
  let layer: import("leaflet").TileLayer | null = null;
  const attach = () => {
    layer = L.tileLayer(sources[source], { maxZoom: 19, attribution: TILE_ATTR });
    layer.on("tileload", () => { loaded += 1; });
    layer.on("tileerror", () => {
      failures += 1;
      if (loaded === 0 && failures >= 6 && source < sources.length - 1) {
        source += 1;
        failures = 0;
        loaded = 0;
        if (layer && map.hasLayer(layer)) map.removeLayer(layer);
        attach();
      }
    });
    layer.addTo(map);
  };
  attach();
  return () => { if (layer && map.hasLayer(layer)) map.removeLayer(layer); };
}

function observeMapSize(map: import("leaflet").Map, element: HTMLElement) {
  let frame = 0;
  const invalidate = () => {
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(() => map.invalidateSize({ pan: false, debounceMoveend: true }));
  };
  const observer = new ResizeObserver(invalidate);
  observer.observe(element);
  window.addEventListener("resize", invalidate, { passive: true });
  invalidate();
  return () => {
    cancelAnimationFrame(frame);
    observer.disconnect();
    window.removeEventListener("resize", invalidate);
  };
}

function brandPin(L: LeafletModule) {
  return L.divIcon({
    className: "leaflet-brand-pin",
    html: '<span class="leaflet-brand-pin-dot"></span>',
    iconSize: [30, 42],
    iconAnchor: [15, 40],
  });
}

function rescuerPin(L: LeafletModule) {
  return L.divIcon({
    className: "leaflet-rescuer-pin",
    html: '<span class="leaflet-rescuer-dot"></span>',
    iconSize: [26, 26],
    iconAnchor: [13, 13],
  });
}

export function LocationPickerMap({
  onPick,
  onToast,
  hideCoordinates = false,
  autoSelectInitial = true,
}: {
  hideCoordinates?: boolean;
  autoSelectInitial?: boolean;
  onPick?: (lat: number, lng: number) => void;
  onToast?: (message: string) => void;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<import("leaflet").Map | null>(null);
  const markerRef = useRef<import("leaflet").Marker | null>(null);
  const onPickRef=useRef(onPick);
  const onToastRef=useRef(onToast);
  useEffect(()=>{onPickRef.current=onPick;},[onPick]);
  useEffect(()=>{onToastRef.current=onToast;},[onToast]);
  const [locating, setLocating] = useState(false);
  const [coords, setCoords] = useState<{ lat: number; lng: number } | null>(null);

  const dropPin = useCallback(
    (L: LeafletModule, map: import("leaflet").Map, lat: number, lng: number) => {
      if (!markerRef.current) {
        markerRef.current = L.marker([lat, lng], { icon: brandPin(L), draggable: true }).addTo(map);
        markerRef.current.on("dragend", () => {
          const pos = markerRef.current?.getLatLng();
          if (pos) {
            setCoords({ lat: pos.lat, lng: pos.lng });
            onPickRef.current?.(pos.lat, pos.lng);
          }
        });
      } else {
        markerRef.current.setLatLng([lat, lng]);
      }
      setCoords({ lat, lng });
      onPickRef.current?.(lat, lng);
    },
    [],
  );

  useEffect(() => {
    let disposed = false;
    let clickHandler: ((e: import("leaflet").LeafletMouseEvent) => void) | null = null;
    let stopTiles: (() => void) | null = null;
    let stopObserving: (() => void) | null = null;

    async function init() {
      const L = (await import("leaflet")).default;
      if (disposed || !containerRef.current || mapRef.current) return;
      let initial = TEHRAN;
      try {
        const cached = JSON.parse(sessionStorage.getItem("khodrochare_location_v1") || "null");
        if (cached && Number.isFinite(cached.latitude) && Number.isFinite(cached.longitude) && Date.now() - Date.parse(cached.recordedAt) < 120000) initial = [cached.latitude, cached.longitude];
      } catch {}
      const map = L.map(containerRef.current, {
        center: initial,
        zoom: 12,
        zoomControl: true,
        attributionControl: false,
        preferCanvas: true,
      });
      stopTiles = addResilientTiles(L, map);
      clickHandler = (e) => dropPin(L, map, e.latlng.lat, e.latlng.lng);
      map.on("click", clickHandler);
      mapRef.current = map;
      if(autoSelectInitial)dropPin(L, map, initial[0], initial[1]);
      stopObserving = observeMapSize(map, containerRef.current);
      window.setTimeout(() => map.invalidateSize({ pan: false }), 220);
    }

    init().catch(() => { if (!disposed) onToastRef.current?.("نقشه بارگذاری نشد؛ اتصال اینترنت را بررسی کنید یا نقطه را دوباره انتخاب کنید."); });
    return () => {
      disposed = true;
      if (mapRef.current && clickHandler) mapRef.current.off("click", clickHandler);
      stopObserving?.();
      stopTiles?.();
      mapRef.current?.remove();
      mapRef.current = null;
      markerRef.current = null;
    };
  }, [dropPin,autoSelectInitial]);

  function locateMe() {
    if (!("geolocation" in navigator)) {
      onToast?.("دسترسی به موقعیت در این مرورگر ممکن نیست.");
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (position) => {
        const { latitude, longitude } = position.coords;
        const map = mapRef.current;
        if (map) {
          import("leaflet").then(({ default: L }) => {
            dropPin(L, map, latitude, longitude);
            map.setView([latitude, longitude], 15, { animate: true });
          });
        }
        setLocating(false);
      },
      () => {
        setLocating(false);
        onToast?.("موقعیت شما پیدا نشد؛ لطفاً دسترسی مکان را بررسی کنید یا روی نقشه نقطه‌گذاری کنید.");
      },
      { enableHighAccuracy: true, timeout: 9000, maximumAge: 15000 },
    );
  }

  return (
    <div className="map-field">
      <div ref={containerRef} className="map-canvas" />
      <div className="map-vpn-warning" role="note">
        <Icon name="shield" size={14} /> برای سرویس‌دهی بهتر، لطفاً فیلترشکن خود را خاموش کنید.
      </div>
      <button className="map-locate-btn" type="button" onClick={locateMe} disabled={locating}>
        <Icon name="pin" size={15} /> {locating ? "در حال یافتن موقعیت..." : "موقعیت منو پیدا کن"}
      </button>
      {!hideCoordinates && <span className="map-coords-chip" dir="ltr">
        {coords ? `${coords.lat.toFixed(5)}, ${coords.lng.toFixed(5)}` : "برای انتخاب، روی نقشه بزنید"}
      </span>}
    </div>
  );
}

function routePin(L: LeafletModule, kind: "origin" | "destination") {
  return L.divIcon({
    className: `leaflet-route-pin leaflet-route-pin--${kind}`,
    html: '<span class="leaflet-route-pin-dot"></span>',
    iconSize: [34, 46],
    iconAnchor: [17, 44],
  });
}

export function RouteLocationPickerMap({
  origin,
  destination,
  onPick,
}: {
  origin: { latitude: number; longitude: number } | null;
  destination: { latitude: number; longitude: number } | null;
  onPick: (latitude: number, longitude: number) => void;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<import("leaflet").Map | null>(null);
  const leafletRef = useRef<LeafletModule | null>(null);
  const originMarkerRef = useRef<import("leaflet").Marker | null>(null);
  const destinationMarkerRef = useRef<import("leaflet").Marker | null>(null);
  const routeRef = useRef<import("leaflet").Polyline | null>(null);
  const onPickRef = useRef(onPick);
  const pointsRef = useRef({ origin, destination });
  useEffect(() => { onPickRef.current = onPick; }, [onPick]);

  useEffect(() => {
    pointsRef.current = { origin, destination };
    const L = leafletRef.current;
    const map = mapRef.current;
    if (!L || !map) return;
    const syncMarker = (point: typeof origin, kind: "origin" | "destination") => {
      const markerRef = kind === "origin" ? originMarkerRef : destinationMarkerRef;
      if (!point) {
        if (markerRef.current) map.removeLayer(markerRef.current);
        markerRef.current = null;
        return;
      }
      const latLng: [number, number] = [point.latitude, point.longitude];
      if (!markerRef.current) markerRef.current = L.marker(latLng, { icon: routePin(L, kind), keyboard: false }).addTo(map);
      else markerRef.current.setLatLng(latLng);
    };
    syncMarker(origin, "origin");
    syncMarker(destination, "destination");
    if (origin && destination) {
      const points: [number, number][] = [[origin.latitude, origin.longitude], [destination.latitude, destination.longitude]];
      if (!routeRef.current) routeRef.current = L.polyline(points, { color: "#ed6a20", weight: 5, opacity: 0.85, dashArray: "10 8" }).addTo(map);
      else routeRef.current.setLatLngs(points);
    } else if (routeRef.current) {
      map.removeLayer(routeRef.current);
      routeRef.current = null;
    }
  }, [origin, destination]);

  useEffect(() => {
    let disposed = false;
    let stopTiles: (() => void) | null = null;
    let stopObserving: (() => void) | null = null;
    let clickHandler: ((event: import("leaflet").LeafletMouseEvent) => void) | null = null;
    async function init() {
      const L = (await import("leaflet")).default;
      if (disposed || !containerRef.current || mapRef.current) return;
      const firstPoint = pointsRef.current.origin ?? pointsRef.current.destination;
      const center: [number, number] = firstPoint ? [firstPoint.latitude, firstPoint.longitude] : TEHRAN;
      const map = L.map(containerRef.current, { center, zoom: 12, zoomControl: true, attributionControl: false, preferCanvas: true });
      leafletRef.current = L;
      mapRef.current = map;
      stopTiles = addResilientTiles(L, map);
      const addPoint = (point: typeof pointsRef.current.origin, kind: "origin" | "destination") => {
        if (!point) return null;
        return L.marker([point.latitude, point.longitude], { icon: routePin(L, kind), keyboard: false }).addTo(map);
      };
      originMarkerRef.current = addPoint(pointsRef.current.origin, "origin");
      destinationMarkerRef.current = addPoint(pointsRef.current.destination, "destination");
      if (pointsRef.current.origin && pointsRef.current.destination) {
        routeRef.current = L.polyline([
          [pointsRef.current.origin.latitude, pointsRef.current.origin.longitude],
          [pointsRef.current.destination.latitude, pointsRef.current.destination.longitude],
        ], { color: "#ed6a20", weight: 5, opacity: 0.85, dashArray: "10 8" }).addTo(map);
      }
      clickHandler = event => onPickRef.current(event.latlng.lat, event.latlng.lng);
      map.on("click", clickHandler);
      stopObserving = observeMapSize(map, containerRef.current);
      window.setTimeout(() => map.invalidateSize({ pan: false }), 220);
    }
    void init().catch(() => {});
    return () => {
      disposed = true;
      if (mapRef.current && clickHandler) mapRef.current.off("click", clickHandler);
      stopObserving?.();
      stopTiles?.();
      mapRef.current?.remove();
      mapRef.current = null;
      leafletRef.current = null;
      originMarkerRef.current = null;
      destinationMarkerRef.current = null;
      routeRef.current = null;
    };
  }, []);

  return <div ref={containerRef} className="map-canvas route-map-canvas" role="application" aria-label="نقشه انتخاب مبدأ و مقصد حمل خودرو" />;
}

export function TrackingMap({
  lat,
  lng,
  progress,
}: {
  lat: number;
  lng: number;
  progress: number;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<import("leaflet").Map | null>(null);
  const rescuerRef = useRef<import("leaflet").Marker | null>(null);
  const routeRef = useRef<import("leaflet").Polyline | null>(null);
  const startRef = useRef<[number, number]>([lat + 0.02, lng - 0.024]);

  useEffect(() => {
    let disposed = false;

    async function init() {
      const L = (await import("leaflet")).default;
      if (disposed || !containerRef.current || mapRef.current) return;
      const map = L.map(containerRef.current, {
        center: [lat, lng],
        zoom: 13,
        zoomControl: false,
        attributionControl: false,
        dragging: true,
        scrollWheelZoom: false,
        preferCanvas: true,
      });
      L.tileLayer(TILE_URL, { maxZoom: 19, attribution: TILE_ATTR, crossOrigin: true }).addTo(map);
      L.marker([lat, lng], { icon: brandPin(L) }).addTo(map);
      const start = startRef.current;
      routeRef.current = L.polyline([start, [lat, lng]], { color: "#f47725", weight: 3.5, dashArray: "7 9", opacity: 0.85 }).addTo(map);
      rescuerRef.current = L.marker(start, { icon: rescuerPin(L) }).addTo(map);
      map.fitBounds(L.latLngBounds([start, [lat, lng]]).pad(0.65));
      mapRef.current = map;
      window.setTimeout(() => map.invalidateSize(), 220);
    }

    init();
    return () => {
      disposed = true;
      mapRef.current?.remove();
      mapRef.current = null;
      rescuerRef.current = null;
      routeRef.current = null;
    };
  }, [lat, lng]);

  useEffect(() => {
    const start = startRef.current;
    const lat2 = start[0] + (lat - start[0]) * progress;
    const lng2 = start[1] + (lng - start[1]) * progress;
    rescuerRef.current?.setLatLng([lat2, lng2]);
  }, [progress, lat, lng]);

  return <div ref={containerRef} className="map-canvas" />;
}

export function UserPinMap({ lat, lng, driver }: { lat: number; lng: number; driver?: { latitude: number; longitude: number } | null }) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<import("leaflet").Map | null>(null);
  const driverRef = useRef<import("leaflet").Marker | null>(null);

  useEffect(() => {
    let disposed = false;
    let sizeTimer: ReturnType<typeof setTimeout> | undefined;

    async function init() {
      const L = await import("leaflet");
      if (disposed || !containerRef.current || mapRef.current) return;
      const map = new L.Map(containerRef.current, {
        center: [lat, lng],
        zoom: 15,
        zoomControl: false,
        attributionControl: false,
        preferCanvas: true,
      });
      L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", { maxZoom: 19 }).addTo(map);
      L.marker([lat, lng], { icon: brandPin(L) }).addTo(map);
      mapRef.current = map;
      sizeTimer = setTimeout(() => map.invalidateSize(), 220);
    }

    init();
    return () => {
      disposed = true;
      if (sizeTimer !== undefined) clearTimeout(sizeTimer);
      mapRef.current?.remove();
      mapRef.current = null;
      driverRef.current = null;
    };
  }, [lat, lng]);

  useEffect(() => {
    let cancelled = false;
    const update = async () => {
      const L = await import("leaflet");
      if (cancelled || !mapRef.current) return;
      if (driver) {
        if (driverRef.current) driverRef.current.setLatLng([driver.latitude, driver.longitude]);
        else driverRef.current = L.marker([driver.latitude, driver.longitude], { icon: rescuerPin(L) }).addTo(mapRef.current);
        mapRef.current.fitBounds([[lat, lng], [driver.latitude, driver.longitude]], { padding: [35, 35], maxZoom: 15 });
      } else {
        driverRef.current?.remove();
        driverRef.current = null;
      }
    };
    void update();
    const timer = window.setTimeout(update, 300);
    return () => { cancelled = true; window.clearTimeout(timer); };
  }, [lat, lng, driver]);

  return <div ref={containerRef} className="map-canvas" aria-label="موقعیت شما روی نقشه" />;
}
