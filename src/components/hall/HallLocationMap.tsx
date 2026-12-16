"use client";
import { useMemo, useState } from "react";
import { MapirBase, type MapPoint } from "../MapirBase";
import { type HallLocation } from "./types";
const DEFAULT: MapPoint = { latitude: 35.6892, longitude: 51.389 };
export const areaCenter = (value: HallLocation): [number, number] => [Number((Math.round(value.latitude / .02) * .02).toFixed(2)), Number((Math.round(value.longitude / .02) * .02).toFixed(2))];
export function HallLocationMap({ value, onPick, readOnly = false }: { value?: HallLocation; onPick?: (latitude: number, longitude: number) => void; readOnly?: boolean }) {
  const [locating, setLocating] = useState(false);
  const [error, setError] = useState("");
  const [viewCenter, setViewCenter] = useState<MapPoint | null>(null);
  const center = value ? (value.visibility === "AREA" && readOnly ? { latitude: areaCenter(value)[0], longitude: areaCenter(value)[1] } : { latitude: value.latitude, longitude: value.longitude }) : DEFAULT;
  const points = useMemo(() => value && (value.visibility === "EXACT" || !readOnly) ? [{ point: { latitude: value.latitude, longitude: value.longitude }, kind: "origin", draggable: !readOnly }] : [], [value?.latitude, value?.longitude, value?.visibility, readOnly]);
  const locate = () => {
    if (!navigator.geolocation) { setError("موقعیت مکانی در دسترس نیست."); return; }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(p => { onPick?.(p.coords.latitude, p.coords.longitude); setLocating(false); },
      () => { setError("موقعیت پیدا نشد؛ روی نقشه نقطه بگذارید."); setLocating(false); }, { enableHighAccuracy: true, timeout: 15000 });
  };
  return <div className="ch-location-map-wrap">{error && <p className="ch-error" role="alert">{error}</p>}
    <MapirBase center={center} points={points} onPick={readOnly ? undefined : onPick} onCenterChange={(latitude, longitude) => setViewCenter({ latitude, longitude })} interactive={!readOnly} areaRadiusKm={readOnly && value?.visibility === "AREA" ? 2 : undefined} className="ch-location-map" />
    {!readOnly && <div className="ch-map-actions"><button type="button" className="ch-secondary" disabled={locating} onClick={locate}>{locating ? "در حال دریافت موقعیت..." : "موقعیت فعلی من"}</button><button type="button" className="ch-secondary" onClick={() => onPick?.((viewCenter || center).latitude, (viewCenter || center).longitude)}>انتخاب مرکز نقشه</button></div>}
  </div>;
}
