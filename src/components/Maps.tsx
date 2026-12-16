"use client";
import { useCallback, useEffect, useMemo, useState } from "react";
import { MapirBase, type MapPoint } from "./MapirBase";
const TEHRAN: MapPoint = { latitude: 35.6892, longitude: 51.389 };
export function LocationPickerMap({ onPick, onToast, hideCoordinates = false, autoSelectInitial = true }: {
  onPick?: (lat: number, lng: number) => void; onToast?: (message: string) => void;
  hideCoordinates?: boolean; autoSelectInitial?: boolean;
}) {
  const [point, setPoint] = useState<MapPoint | null>(() => autoSelectInitial ? TEHRAN : null);
  const [locating, setLocating] = useState(false);
  useEffect(() => { if (autoSelectInitial) onPick?.(TEHRAN.latitude, TEHRAN.longitude); }, []);
  const choose = useCallback((latitude: number, longitude: number) => { setPoint({ latitude, longitude }); onPick?.(latitude, longitude); }, [onPick]);
  const markers = useMemo(() => point ? [{ point, kind: "origin", draggable: true }] : [], [point]);
  const locate = () => {
    if (!navigator.geolocation) { onToast?.("موقعیت مکانی در این دستگاه در دسترس نیست."); return; }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(position => { choose(position.coords.latitude, position.coords.longitude); setLocating(false); },
      () => { onToast?.("موقعیت شما پیدا نشد؛ نقطه را روی نقشه انتخاب کنید."); setLocating(false); }, { enableHighAccuracy: true, timeout: 9000 });
  };
  return <div className="map-field"><MapirBase center={point || TEHRAN} points={markers} onPick={choose} />
    <button className="map-locate-btn" type="button" onClick={locate} disabled={locating}>{locating ? "در حال یافتن موقعیت..." : "موقعیت منو پیدا کن"}</button>
    {!hideCoordinates && <span className="map-coords-chip" dir="ltr">{point ? `${point.latitude.toFixed(5)}, ${point.longitude.toFixed(5)}` : "روی نقشه نقطه بگذارید"}</span>}
  </div>;
}
export function RouteLocationPickerMap({ origin, destination, onPick }: {
  origin: MapPoint | null; destination: MapPoint | null; onPick: (latitude: number, longitude: number) => void;
}) {
  const points = useMemo(() => [origin && { point: origin, kind: "origin" }, destination && { point: destination, kind: "destination" }].filter(Boolean) as Array<{point: MapPoint; kind: string}>, [origin, destination]);
  return <MapirBase center={origin || destination || TEHRAN} points={points} onPick={onPick} className="map-canvas route-map-canvas" />;
}
export function TrackingMap({ lat, lng, progress }: { lat: number; lng: number; progress: number }) {
  const start = useMemo(() => ({ latitude: lat + .02, longitude: lng - .024 }), [lat, lng]);
  const points = useMemo(() => [{ point: { latitude: lat, longitude: lng }, kind: "origin" }, { point: { latitude: start.latitude + (lat - start.latitude) * progress, longitude: start.longitude + (lng - start.longitude) * progress }, kind: "driver" }], [lat, lng, progress, start]);
  return <MapirBase center={{ latitude: lat, longitude: lng }} points={points} interactive={false} />;
}
export function UserPinMap({ lat, lng, driver }: { lat: number; lng: number; driver?: MapPoint | null }) {
  const points = useMemo(() => [{ point: { latitude: lat, longitude: lng }, kind: "origin" }, ...(driver ? [{ point: driver, kind: "driver" }] : [])], [lat, lng, driver]);
  return <MapirBase center={{ latitude: lat, longitude: lng }} points={points} interactive={false} />;
}
