"use client";
import { useCallback, useEffect, useRef, useState } from 'react';
import { api, errorMessage, type Place } from '@/lib/api';
import { LocationPickerMap, RouteLocationPickerMap } from './Maps';
export function MapAddressPicker({ label, onSelect }: { label: string; onSelect: (place: Place | null) => void }) {
  const [point, setPoint] = useState<{ latitude: number; longitude: number } | null>(null);
  const [address, setAddress] = useState('روی نقشه نقطه را انتخاب کنید.');
  const [error, setError] = useState('');
  const [retry, setRetry] = useState(0);
  const pick = useCallback((latitude: number, longitude: number) => { onSelect(null); setPoint({ latitude, longitude }); }, [onSelect]);
  useEffect(() => {
    if (!point) return;
    const controller = new AbortController();
    const timer = setTimeout(() => {
      setAddress('در حال شناسایی استان و خیابان…'); setError('');
      api<Place>('/locations/reverse', { method: 'POST', body: point, signal: controller.signal }).then(place => { if (!controller.signal.aborted) { setAddress(place.label); onSelect(place); } }).catch(error => { if (!controller.signal.aborted) { setError(errorMessage(error)); setAddress('نشانی شناسایی نشد.'); } });
    }, 500);
    return () => { clearTimeout(timer); controller.abort(); };
  }, [point, onSelect, retry]);
  return <section className="map-address-picker" aria-label={label}><LocationPickerMap onPick={pick} hideCoordinates autoSelectInitial={false} /><p className="map-address-label" role="status"><strong>{label}: </strong>{address}</p>{error && <p role="alert">{error} <button type="button" onClick={() => setRetry(n => n + 1)}>تلاش دوباره</button></p>}</section>;
}

export function RouteMapAddressPicker({ onOriginSelect, onDestinationSelect }: { onOriginSelect: (place: Place | null) => void; onDestinationSelect: (place: Place | null) => void }) {
  const [step, setStep] = useState<'origin' | 'destination'>('origin');
  const [originPoint, setOriginPoint] = useState<{ latitude: number; longitude: number } | null>(null);
  const [destinationPoint, setDestinationPoint] = useState<{ latitude: number; longitude: number } | null>(null);
  const [originAddress, setOriginAddress] = useState('مبدأ را روی نقشه انتخاب کنید');
  const [destinationAddress, setDestinationAddress] = useState('بعد از انتخاب مبدأ، مقصد را روی همان نقشه انتخاب کنید');
  const [error, setError] = useState('');
  const originRequest = useRef<AbortController | null>(null);
  const destinationRequest = useRef<AbortController | null>(null);
  useEffect(() => () => { originRequest.current?.abort(); destinationRequest.current?.abort(); }, []);

  const resolvePlace = useCallback(async (point: { latitude: number; longitude: number }, kind: 'origin' | 'destination') => {
    const request = kind === 'origin' ? originRequest : destinationRequest;
    request.current?.abort();
    const controller = new AbortController();
    request.current = controller;
    setError('');
    if (kind === 'origin') setOriginAddress('در حال شناسایی مبدأ…');
    else setDestinationAddress('در حال شناسایی مقصد…');
    try {
      const place = await api<Place>('/locations/reverse', { method: 'POST', body: point, signal: controller.signal });
      if (controller.signal.aborted) return;
      if (kind === 'origin') { setOriginAddress(place.label); onOriginSelect(place); }
      else { setDestinationAddress(place.label); onDestinationSelect(place); }
    } catch (cause) {
      if (controller.signal.aborted) return;
      setError(errorMessage(cause));
      if (kind === 'origin') setOriginAddress('نشانی مبدأ شناسایی نشد؛ دوباره از روی نقشه انتخاب کنید.');
      else setDestinationAddress('نشانی مقصد شناسایی نشد؛ دوباره از روی نقشه انتخاب کنید.');
    }
  }, [onOriginSelect, onDestinationSelect]);

  const pickPoint = useCallback((latitude: number, longitude: number) => {
    const point = { latitude, longitude };
    if (step === 'origin') {
      setOriginPoint(point);
      setDestinationPoint(null);
      setDestinationAddress('بعد از انتخاب مبدأ، مقصد را روی همان نقشه انتخاب کنید');
      onOriginSelect(null);
      onDestinationSelect(null);
      setStep('destination');
      void resolvePlace(point, 'origin');
      return;
    }
    setDestinationPoint(point);
    onDestinationSelect(null);
    void resolvePlace(point, 'destination');
  }, [step, resolvePlace, onOriginSelect, onDestinationSelect]);

  function editOrigin() {
    destinationRequest.current?.abort();
    setStep('origin');
    setDestinationPoint(null);
    setDestinationAddress('بعد از انتخاب مبدأ، مقصد را روی همان نقشه انتخاب کنید');
    onOriginSelect(null);
    onDestinationSelect(null);
  }

  return <section className="route-address-picker" aria-label="انتخاب مبدأ و مقصد حمل خودرو">
    <div className="route-step-tabs" role="group" aria-label="مرحله انتخاب مسیر">
      <button type="button" className={step === 'origin' ? 'is-active' : ''} onClick={editOrigin}>۱. مبدأ</button>
      <button type="button" className={step === 'destination' ? 'is-active' : ''} disabled={!originPoint} onClick={() => setStep('destination')}>۲. مقصد</button>
    </div>
    <p className="route-map-instruction" role="status">{step === 'origin' ? 'نقطه شروع حمل را روی نقشه بزنید.' : 'حالا مقصد حمل را روی همان نقشه بزنید.'}</p>
    <RouteLocationPickerMap origin={originPoint} destination={destinationPoint} onPick={pickPoint} />
    <div className="route-address-list">
      <p className={originPoint ? 'is-selected' : ''}><b>مبدأ</b><span>{originAddress}</span></p>
      <p className={destinationPoint ? 'is-selected' : ''}><b>مقصد</b><span>{destinationAddress}</span></p>
    </div>
    {error && <p className="route-map-error" role="alert">{error} اگر نقطه روی نقشه مشخص شده، برای تشخیص نشانی دوباره همان نقطه را انتخاب کنید.</p>}
  </section>;
}
