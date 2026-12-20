import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Xt5Native,
  isNativeAndroid,
  type NativeBleStatus,
  type NativeTripLive,
  type NativeTripSummary,
} from '../../lib/native';
import { formatEtaClock, computeStopEtas, estimateStopArrivalsFromTrack, type ActivePlan, type TrackPointLike } from '../../lib/eta';
import { getLang, t } from '../../lib/i18n';
import { buildNativeTripCsv, buildNativeTripGpx, buildTripShareText, tripExportFilename, type NativeTripFileLike } from '../../lib/tripShare';
import { saveTextFile, shareText as shareTextOp } from '../../lib/fileOps';
import { TrackMap } from '../TrackMap';
import { MapView, type MapRoute } from '../MapView';
import { Icon } from '../Icons';
import type { MarkerSpec } from '../../types';

interface ApkTripProps {
  trip: NativeTripLive | null;
  lastTrip: NativeTripSummary | null;
  trips?: NativeTripSummary[];
  ble: NativeBleStatus | null;
  tripsCount: number;
  stopping: boolean;
  onStop: () => void;
  onGoRoute: () => void;
  onGoHome?: () => void;
  goingHome?: boolean;
  homeLabel?: string | null;
  activePlan?: ActivePlan | null;
  onRepeatTrip?: (file: NativeTripFileLike) => void;
  onDeleteTrip?: (id: number) => Promise<boolean | void> | boolean | void;
  /** Mapa ampliado del viaje activo (controlado desde App para que Atrás lo cierre). */
  mapOpen?: boolean;
  onOpenMap?: () => void;
  onCloseMap?: () => void;
}

interface TrackPoint {
  t?: number;
  lat?: number;
  lon?: number;
  v?: number;
  b?: number;
  u?: number;
}

const nf1 = {
  format: (value: number) =>
    new Intl.NumberFormat(getLang() === 'en' ? 'en-US' : 'es-AR', {
      minimumFractionDigits: 1,
      maximumFractionDigits: 1,
    }).format(value),
};

function fmtDuration(totalSeconds: number): string {
  const s = Math.max(0, Math.round(totalSeconds));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  if (h > 0) return `${h}:${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')}`;
  return `${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')}`;
}

function fmtDate(ts: number): string {
  if (!ts) return '';
  return new Date(ts).toLocaleString(getLang() === 'en' ? 'en-GB' : 'es-AR', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
}

const PREVIEW_TRACK: TrackPoint[] = Array.from({ length: 26 }, (_, i) => ({
  t: i * 45,
  lat: -34.6100 - i * 0.00045 + Math.sin(i / 2) * 0.0016,
  lon: -58.3950 + i * 0.00038 + Math.cos(i / 3) * 0.0014,
  v: Math.max(0, 14 + Math.sin(i / 2.2) * 10 + (i === 9 ? -12 : 0)),
  b: Math.max(40, 87 - i * 0.55),
}));

const PREVIEW_PLANNED: Array<[number, number]> = Array.from({ length: 15 }, (_, i) => {
  const t = i / 14;
  return [-58.395 + 0.0091 * t, -34.61 - 0.0112 * t + Math.sin(t * Math.PI) * 0.0018];
});

const PREVIEW_SUMMARY: NativeTripSummary = {
  id: 1,
  routeName: 'Recorrido de ejemplo',
  startedAt: Date.now() - 3600_000,
  endedAt: Date.now() - 2400_000,
  durationS: 1268,
  movingS: 1152,
  stoppedS: 116,
  distanceM: 4900,
  avgSpeedKmh: 13.9,
  maxSpeedKmh: 27.3,
  stops: 2,
  startBatteryPct: 87,
  endBatteryPct: 74,
  batteryUsedPct: 13,
  startVoltageV: 48.6,
  endVoltageV: 47.1,
  minVoltageV: 46.2,
  consumptionWhKm: 17.2,
  plannedDistanceM: 4900,
  plannedDurationS: 1268,
  plannedEndBatteryPct: 74,
  trackPoints: PREVIEW_TRACK.length,
  routeGeometry: PREVIEW_PLANNED,
  legs: [
    {
      index: 0,
      name: 'Parada 1',
      kind: 'stop',
      distanceM: 2300,
      durationS: 640,
      startBatteryPct: 87,
      endBatteryPct: 79,
      batteryUsedPct: 8,
      consumptionWhKm: 22.5,
    },
    {
      index: 1,
      name: 'Destino',
      kind: 'end',
      distanceM: 2600,
      durationS: 628,
      startBatteryPct: 79,
      endBatteryPct: 74,
      batteryUsedPct: 5,
      consumptionWhKm: 12.5,
    },
  ],
};

const PREVIEW_LIVE: NativeTripLive = {
  active: true,
  startedAt: Date.now() - 872_000,
  elapsedS: 872,
  routeName: 'Recorrido de ejemplo',
  plannedDistanceM: 4900,
  plannedDurationS: 1268,
  plannedEndBatteryPct: 61,
  distanceM: 1650,
  remainingM: 3250,
  avgSpeedKmh: 12.1,
  recentAvgSpeedKmh: 12.6,
  maxSpeedKmh: 27.3,
  speedKmh: 9.5,
  movingS: 700,
  stoppedS: 172,
  batteryPct: 74,
  startBatteryPct: 87,
  voltageV: 46.9,
  stops: 1,
  trackPoints: 20,
  hasFix: true,
  gpsAgeMs: 1200,
  gpsStarted: true,
  selfTest: false,
  lockedMoveAlertAt: 0,
  lockedMoveCount: 0,
  lat: -34.611,
  lon: -58.391,
  rerouteCount: 0,
  lastRerouteAt: 0,
  offRoute: false,
  rerouting: false,
  remainingDurationS: 300,
  plannedAvgSpeedKmh: 13.9,
};

const PREVIEW_PLAN: ActivePlan = {
  planId: 'preview-plan',
  routeName: 'Recorrido de ejemplo',
  startedAt: Date.now() - 872_000,
  plannedDistanceM: 4900,
  plannedDurationS: 1268,
  plannedEndBatteryPct: 61,
  stops: [
    { name: 'Parada 1', atM: 2300, kind: 'stop' },
    { name: 'Destino', atM: 4900, kind: 'end' },
  ],
};

function cellsFromPct(pct: number | null) {
  return Array.from({ length: 10 }, (_, index) => {
    const fill = pct === null ? 0 : Math.min(100, Math.max(0, (pct - index * 10) * 10));
    return (
      <span className="apk-cell" key={index}>
        <i style={{ width: `${fill}%` }} />
      </span>
    );
  });
}

function buildChartPaths(points: TrackPoint[]) {
  const usable = points.filter((p) => typeof p.v === 'number');
  if (usable.length < 2) return null;
  const maxV = Math.max(10, ...usable.map((p) => p.v ?? 0));
  const width = 284;
  const height = 108;
  const top = 8;
  const bottom = 90;
  const n = usable.length;
  const x = (i: number) => 4 + (i / (n - 1)) * (width - 8);
  const speedY = (v: number) => bottom - (Math.min(maxV, Math.max(0, v)) / maxV) * (bottom - top);
  let speedPath = '';
  let areaPath = '';
  let battPath = '';
  usable.forEach((p, i) => {
    const px = x(i).toFixed(1);
    const py = speedY(p.v ?? 0).toFixed(1);
    speedPath += `${i === 0 ? 'M' : 'L'}${px} ${py} `;
    areaPath = `${speedPath}L${px} ${bottom} L${x(0).toFixed(1)} ${bottom} Z`;
    if (typeof p.b === 'number') {
      const by = bottom - (Math.max(0, Math.min(100, p.b)) / 100) * (bottom - top);
      battPath += `${battPath ? 'L' : 'M'}${px} ${by.toFixed(1)} `;
    }
  });
  return { speedPath, areaPath, battPath, width, height, bottom, top };
}

function buildTrackMapPath(points: TrackPoint[]) {
  const coords = points.filter(
    (p): p is TrackPoint & { lat: number; lon: number } => typeof p.lat === 'number' && typeof p.lon === 'number',
  );
  if (coords.length < 2) return null;
  let minLat = Infinity;
  let maxLat = -Infinity;
  let minLon = Infinity;
  let maxLon = -Infinity;
  coords.forEach((p) => {
    minLat = Math.min(minLat, p.lat);
    maxLat = Math.max(maxLat, p.lat);
    minLon = Math.min(minLon, p.lon);
    maxLon = Math.max(maxLon, p.lon);
  });
  const padLat = Math.max(0.0002, (maxLat - minLat) * 0.14);
  const padLon = Math.max(0.0002, (maxLon - minLon) * 0.12);
  const scaleLat = (lat: number) => ((maxLat + padLat - lat) / (maxLat - minLat + padLat * 2));
  const scaleLon = (lon: number) => ((lon - (minLon - padLon)) / (maxLon - minLon + padLon * 2));
  const width = 284;
  const height = 138;
  const pts = coords.map((p) => ({
    x: 8 + scaleLon(p.lon) * (width - 16),
    y: 8 + scaleLat(p.lat) * (height - 16),
  }));
  const path = pts.map((p, i) => `${i === 0 ? 'M' : 'L'}${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' ');
  return { path, start: pts[0], end: pts[pts.length - 1], width, height };
}

function buildLiveRouteMap(
  route: Array<[number, number]> | undefined,
  track: TrackPoint[],
  current: { lat: number | null; lon: number | null } | null,
  stops: Array<{ lat: number; lon: number; kind: string }> | undefined,
) {
  const routeCoords: Array<[number, number]> = Array.isArray(route)
    ? route.filter((p): p is [number, number] => Array.isArray(p) && Number.isFinite(p[0]) && Number.isFinite(p[1]))
    : [];
  const trackCoords = track
    .filter((p): p is TrackPoint & { lat: number; lon: number } => typeof p.lat === 'number' && typeof p.lon === 'number')
    .map((p) => [p.lon, p.lat] as [number, number]);
  const stopCoords = (stops ?? [])
    .filter((s) => Number.isFinite(s.lon) && Number.isFinite(s.lat))
    .map((s) => [s.lon, s.lat] as [number, number]);
  const all = [...routeCoords, ...trackCoords, ...stopCoords];
  if (current && typeof current.lat === 'number' && typeof current.lon === 'number') all.push([current.lon, current.lat]);
  if (all.length < 2) return null;
  let minLat = Infinity;
  let maxLat = -Infinity;
  let minLon = Infinity;
  let maxLon = -Infinity;
  for (const [lon, lat] of all) {
    minLat = Math.min(minLat, lat);
    maxLat = Math.max(maxLat, lat);
    minLon = Math.min(minLon, lon);
    maxLon = Math.max(maxLon, lon);
  }
  const padLat = Math.max(0.0004, (maxLat - minLat) * 0.16);
  const padLon = Math.max(0.0004, (maxLon - minLon) * 0.16);
  const width = 284;
  const height = 148;
  const project = ([lon, lat]: [number, number]) => ({
    x: 10 + ((lon - (minLon - padLon)) / (maxLon - minLon + padLon * 2)) * (width - 20),
    y: 10 + ((maxLat + padLat - lat) / (maxLat - minLat + padLat * 2)) * (height - 20),
  });
  const toPath = (coords: Array<[number, number]>) =>
    coords
      .map((coord, i) => {
        const p = project(coord);
        return `${i === 0 ? 'M' : 'L'}${p.x.toFixed(1)} ${p.y.toFixed(1)}`;
      })
      .join(' ');
  return {
    width,
    height,
    routePath: routeCoords.length >= 2 ? toPath(routeCoords) : null,
    trackPath: trackCoords.length >= 2 ? toPath(trackCoords) : null,
    stops: stopCoords.map((coord) => ({ ...project(coord) })),
    current:
      current && typeof current.lat === 'number' && typeof current.lon === 'number'
        ? project([current.lon, current.lat])
        : null,
  };
}

export function ApkTrip({
  trip,
  lastTrip,
  trips = [],
  ble,
  tripsCount,
  stopping,
  onStop,
  onGoRoute,
  onGoHome,
  goingHome = false,
  homeLabel = null,
  activePlan = null,
  onRepeatTrip,
  onDeleteTrip,
  mapOpen,
  onOpenMap,
  onCloseMap,
}: ApkTripProps) {
  const preview = !isNativeAndroid() && typeof window !== 'undefined' && new URLSearchParams(window.location.search).has('apk');
  const previewTrip = preview && typeof window !== 'undefined' && new URLSearchParams(window.location.search).has('trip');
  const previewEn = getLang() === 'en';
  const previewSummaryValue: NativeTripSummary = previewEn
    ? {
        ...PREVIEW_SUMMARY,
        routeName: 'Example ride',
        legs: (PREVIEW_SUMMARY.legs ?? []).map((leg, i) => ({ ...leg, name: i === 0 ? 'Stop 1' : 'Destination' })),
      }
    : PREVIEW_SUMMARY;
  const previewLiveValue: NativeTripLive = previewEn ? { ...PREVIEW_LIVE, routeName: 'Example ride' } : PREVIEW_LIVE;
  const previewPlanValue: ActivePlan = previewEn
    ? {
        ...PREVIEW_PLAN,
        routeName: 'Example ride',
        stops: PREVIEW_PLAN.stops.map((stop, i) => ({ ...stop, name: i === 0 ? 'Stop 1' : 'Destination' })),
      }
    : PREVIEW_PLAN;
  const liveTrip = trip ?? (previewTrip ? previewLiveValue : null);
  const active = Boolean(liveTrip?.active) || previewTrip;
  const [selectedTripId, setSelectedTripId] = useState<number | null>(null);
  const [showConsumption, setShowConsumption] = useState(false);
  const [mapOpenLocal, setMapOpenLocal] = useState(false);
  const mapIsOpen = mapOpen ?? mapOpenLocal;
  const openLiveMap = onOpenMap ?? (() => setMapOpenLocal(true));
  const closeLiveMap = onCloseMap ?? (() => setMapOpenLocal(false));

  const allTrips = useMemo<NativeTripSummary[]>(() => {
    if (preview) return [previewSummaryValue];
    const byId = new Map<number, NativeTripSummary>();
    for (const item of trips) {
      if (item && typeof item.id === 'number') byId.set(item.id, item);
    }
    if (lastTrip && typeof lastTrip.id === 'number') byId.set(lastTrip.id, lastTrip);
    return [...byId.values()].sort((a, b) => (b.startedAt || 0) - (a.startedAt || 0));
  }, [preview, previewSummaryValue, trips, lastTrip]);

  const summary = active
    ? null
    : preview
      ? previewSummaryValue
      : selectedTripId !== null
        ? allTrips.find((item) => item.id === selectedTripId) ?? null
        : null;

  const [now, setNow] = useState(() => Date.now());
  const [track, setTrack] = useState<TrackPoint[]>(preview ? PREVIEW_TRACK : []);
  const [tripFile, setTripFile] = useState<NativeTripFileLike | null>(
    preview ? { ...previewSummaryValue, track: PREVIEW_TRACK } : null,
  );
  const [actionMsg, setActionMsg] = useState<string | null>(null);
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deletingTrip, setDeletingTrip] = useState(false);
  const prevEtasRef = useRef<Array<number | null> | null>(null);
  const prevActiveRef = useRef(active);
  const lastBeforeTripRef = useRef<number | null>(active ? lastTrip?.id ?? null : null);

  useEffect(() => {
    const wasActive = prevActiveRef.current;
    prevActiveRef.current = active;
    if (!wasActive && active) {
      lastBeforeTripRef.current = lastTrip?.id ?? null;
      return;
    }
    if (wasActive && !active) {
      // Si se guardó un viaje nuevo, mostrar su resumen; si se descartó, volver a la lista.
      if (lastTrip && lastTrip.id !== lastBeforeTripRef.current) {
        setSelectedTripId(lastTrip.id);
        setShowConsumption(false);
      } else {
        setSelectedTripId(null);
      }
    }
  }, [active, lastTrip]);

  useEffect(() => {
    setConfirmDelete(false);
    setActionMsg(null);
    setShowConsumption(false);
  }, [selectedTripId]);

  useEffect(() => {
    if (!isNativeAndroid() || !summary) {
      if (preview) {
        setTrack(PREVIEW_TRACK);
        setTripFile({ ...previewSummaryValue, track: PREVIEW_TRACK });
      } else {
        setTrack([]);
        setTripFile(null);
      }
      return;
    }
    let cancelled = false;
    void (async () => {
      try {
        const res = await Xt5Native.getTripFile({ name: `trip-${summary.id}.json` });
        const file = res.trip as unknown as NativeTripFileLike;
        const rawTrack = file?.track;
        if (!cancelled) {
          setTrack(Array.isArray(rawTrack) ? rawTrack : []);
          setTripFile(file ?? null);
        }
      } catch {
        if (!cancelled) {
          setTrack([]);
          setTripFile(null);
        }
      }
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [summary?.id, preview, previewEn]);

  useEffect(() => {
    if (!isNativeAndroid()) return undefined;
    void Xt5Native.setKeepAwake({ enabled: active }).catch(() => undefined);
    return () => {
      void Xt5Native.setKeepAwake({ enabled: false }).catch(() => undefined);
    };
  }, [active]);

  // Reloj de ETA: se refresca cada segundo mientras hay viaje activo.
  useEffect(() => {
    if (!active) return undefined;
    setNow(Date.now());
    const id = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [active]);

  const planForTrip = useMemo<ActivePlan | null>(() => {
    if (!active || !liveTrip) return null;
    const nativeStops = liveTrip.routeStops;
    if (Array.isArray(nativeStops) && nativeStops.length > 0) {
      const lastStop = nativeStops[nativeStops.length - 1];
      return {
        planId: `native-${liveTrip.startedAt}-${liveTrip.rerouteCount ?? 0}-${Math.round(lastStop.atM)}`,
        routeName: liveTrip.routeName || 'Recorrido',
        startedAt: liveTrip.startedAt,
        plannedDistanceM: liveTrip.plannedDistanceM,
        plannedDurationS: liveTrip.plannedDurationS,
        plannedEndBatteryPct: liveTrip.plannedEndBatteryPct,
        stops: nativeStops.map((stop) => ({
          name: stop.name,
          kind: stop.kind,
          atM: stop.atM,
        })),
      };
    }
    if (activePlan) return activePlan;
    if (preview) return previewPlanValue;
    if (liveTrip.plannedDistanceM > 0) {
      return {
        planId: `native-${liveTrip.startedAt}`,
        routeName: liveTrip.routeName || 'Recorrido',
        startedAt: liveTrip.startedAt,
        plannedDistanceM: liveTrip.plannedDistanceM,
        plannedDurationS: liveTrip.plannedDurationS,
        plannedEndBatteryPct: liveTrip.plannedEndBatteryPct,
        stops: [
          {
            name: liveTrip.routeName || t('trip.etaDestination'),
            atM: liveTrip.plannedDistanceM,
            kind: 'end',
          },
        ],
      };
    }
    return null;
  }, [active, liveTrip, activePlan, preview]);

  useEffect(() => {
    prevEtasRef.current = null;
  }, [planForTrip?.planId]);

  const stopLive = useMemo(() => {
    if (!active || !liveTrip || !planForTrip) return null;
    return computeStopEtas(
      planForTrip,
      liveTrip.distanceM,
      {
        speedKmh: liveTrip.speedKmh,
        recentAvgSpeedKmh: liveTrip.recentAvgSpeedKmh,
        avgSpeedKmh: liveTrip.avgSpeedKmh,
      },
      now,
      prevEtasRef.current,
    );
  }, [active, liveTrip, planForTrip, now]);

  useEffect(() => {
    if (stopLive) prevEtasRef.current = stopLive.etaAtMs;
  }, [stopLive]);

  const chart = useMemo(() => buildChartPaths(track), [track]);
  const mapShape = useMemo(() => buildTrackMapPath(track), [track]);
  const summaryMapPoints = useMemo(() => {
    const raw = ((tripFile?.track as TrackPoint[] | undefined) ?? track) || [];
    const out: Array<[number, number]> = [];
    for (const p of raw) {
      if (typeof p?.lat === 'number' && typeof p?.lon === 'number' && Number.isFinite(p.lat) && Number.isFinite(p.lon)) {
        out.push([p.lon, p.lat]);
      }
    }
    return out;
  }, [tripFile, track]);
  const summaryPlannedPoints = useMemo(() => {
    const raw =
      ((tripFile as { routeGeometry?: unknown } | null)?.routeGeometry as unknown) ??
      (summary as { routeGeometry?: unknown } | null)?.routeGeometry;
    if (!Array.isArray(raw)) return [] as Array<[number, number]>;
    const out: Array<[number, number]> = [];
    for (const p of raw) {
      if (Array.isArray(p) && Number.isFinite(Number(p[0])) && Number.isFinite(Number(p[1]))) {
        out.push([Number(p[0]), Number(p[1])]);
      }
    }
    return out;
  }, [tripFile, summary]);
  const liveRouteShape = useMemo(
    () =>
      buildLiveRouteMap(
        liveTrip?.routeGeometry,
        track,
        liveTrip ? { lat: liveTrip.lat, lon: liveTrip.lon } : null,
        liveTrip?.routeStops,
      ),
    [liveTrip?.routeGeometry, liveTrip?.lat, liveTrip?.lon, liveTrip?.routeStops, track],
  );

  const liveMapCoords = useMemo<Array<[number, number]>>(() => {
    const raw = liveTrip?.routeGeometry;
    if (!Array.isArray(raw)) return [];
    const out: Array<[number, number]> = [];
    for (const p of raw) {
      if (Array.isArray(p) && Number.isFinite(Number(p[0])) && Number.isFinite(Number(p[1]))) {
        out.push([Number(p[0]), Number(p[1])]);
      }
    }
    return out;
  }, [liveTrip?.routeGeometry]);

  const liveMapTrackPoints = useMemo<Array<[number, number]>>(() => {
    const out: Array<[number, number]> = [];
    for (const p of track) {
      if (typeof p?.lat === 'number' && typeof p?.lon === 'number' && Number.isFinite(p.lat) && Number.isFinite(p.lon)) {
        out.push([p.lon, p.lat]);
      }
    }
    return out;
  }, [track]);

  const liveMapRoutes = useMemo<MapRoute[]>(() => {
    if (liveMapCoords.length < 2) return [];
    const routes: MapRoute[] = [];
    if (liveMapTrackPoints.length >= 2) {
      routes.push({ optionId: 'live-track', geometry: liveMapTrackPoints, segments: [] });
    }
    routes.push({
      optionId: 'live-route',
      geometry: liveMapCoords,
      segments: [{ geometry: liveMapCoords, band: 'fast' }],
    });
    return routes;
  }, [liveMapCoords, liveMapTrackPoints]);

  const liveMapMarkers = useMemo<MarkerSpec[]>(() => {
    const stops = liveTrip?.routeStops;
    if (!Array.isArray(stops)) return [];
    return stops.map((stop, index) => ({
      id: `live-stop-${index}-${stop.lat}-${stop.lon}`,
      text: stop.kind === 'end' ? 'B' : String(index + 1),
      name: stop.name,
      lon: stop.lon,
      lat: stop.lat,
      kind: stop.kind === 'end' ? 'end' : 'stop',
    }));
  }, [liveTrip?.routeStops]);

  useEffect(() => {
    if (!mapIsOpen) return undefined;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') closeLiveMap();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [mapIsOpen, closeLiveMap]);

  const handleShareTrip = async () => {
    if (!summary) return;
    setBusyAction('share');
    setActionMsg(null);
    try {
      const text = buildTripShareText(summary, getLang());
      const res = await shareTextOp(text, t('summary.share'));
      if (res.shared) setActionMsg(res.via === 'clipboard' ? t('summary.copied') : null);
      else setActionMsg(t('summary.shareError'));
    } catch {
      setActionMsg(t('summary.shareError'));
    } finally {
      setBusyAction(null);
    }
  };

  const handleExportTrip = async (format: 'gpx' | 'csv') => {
    if (!summary) return;
    setBusyAction(format);
    setActionMsg(null);
    try {
      const file: NativeTripFileLike = tripFile ?? { ...summary, track };
      const content = format === 'gpx' ? buildNativeTripGpx(file) : buildNativeTripCsv(file);
      const filename = tripExportFilename(summary, format);
      const mime = format === 'gpx' ? 'application/gpx+xml' : 'text/csv';
      const res = await saveTextFile(filename, content, mime);
      setActionMsg(res.saved ? t('summary.exported', { name: filename }) : t('summary.exportError'));
    } catch {
      setActionMsg(t('summary.exportError'));
    } finally {
      setBusyAction(null);
    }
  };

  if (active && liveTrip) {
    const cur = liveTrip;
    const elapsed = cur.elapsedS;
    const liveElapsed = elapsed;
    const liveBattery = cur.batteryPct;
    const liveSpeed = cur.speedKmh;
    const liveMax = cur.maxSpeedKmh;
    const liveTraveled = cur.distanceM / 1000;
    const liveRemaining = cur.remainingM > 0 ? cur.remainingM / 1000 : 0;
    const hasPlan = cur.plannedDistanceM > 0;
    const liveProgress = hasPlan ? Math.min(1, cur.distanceM / cur.plannedDistanceM) : 0;
    const liveArrive = cur.plannedEndBatteryPct;
    const gpsWaiting = (!cur.hasFix && liveElapsed > 8) || (cur.hasFix && cur.gpsAgeMs > 60000);
    const bleLost = ble && ble.status !== 'connected' && !previewTrip;
    const anyKept = stopLive?.stops.some((stop) => stop.source === 'kept' && stop.remainingM > 200) ?? false;
    const moving = cur.speedKmh > 1;
    const mapDestination = liveMapMarkers.length > 0 ? liveMapMarkers[liveMapMarkers.length - 1].name : cur.routeName || t('trip.currentTrip');
    return (
      <div className="apk-trip-live">
        <div className="apk-trip-top">
          <span className="apk-live-chip is-on"><i aria-hidden="true" />{t('trip.inProgress')}</span>
          <span className="apk-trip-time">{fmtDuration(liveElapsed)}</span>
        </div>

        <span className="apk-kicker">{t('trip.batteryNow')}</span>
        <div className="apk-batt-row apk-batt-row--trip">
          <div className={`apk-big ${liveBattery === null ? 'is-empty' : ''}`}>
            {liveBattery !== null ? Math.round(liveBattery) : '--'}
            <span>%</span>
          </div>
          <div className="apk-batt-side">
            <b>{cur.voltageV !== null ? `${nf1.format(cur.voltageV)} V` : '--'}</b>
            <small>
              {previewTrip ? '21 °C' : bleLost ? t('trip.scooterSignalLost') : t('trip.erobotConnected')}
            </small>
            <small>{previewTrip ? 'Destino' : cur.routeName || t('trip.currentTrip')}</small>
          </div>
        </div>
        <div className="apk-cells" aria-hidden="true">{cellsFromPct(liveBattery)}</div>

        {gpsWaiting ? <div className="apk-alert">{t('trip.gpsWaiting')}</div> : null}
        {bleLost ? <div className="apk-alert apk-alert--soft">{t('trip.bleLost')}</div> : null}
        {(cur.rerouting || cur.offRoute) && !previewTrip ? (
          <div className="apk-alert apk-alert--soft" role="status">
            <b>{cur.rerouting ? t('trip.rerouting') : t('trip.offRoute')}</b>
          </div>
        ) : null}
        {!cur.offRoute && !cur.rerouting && (cur.rerouteCount ?? 0) > 0 && !previewTrip ? (
          <div className="apk-alert apk-alert--soft" role="status">
            {t('trip.rerouted', {
              count: cur.rerouteCount,
              s: cur.rerouteCount === 1 ? t('trip.rerouteTimes') : t('trip.rerouteTimesPlural'),
            })}
          </div>
        ) : null}
        {cur.lockedMoveCount > 0 ? (
          <div className="apk-alert apk-alert--danger" role="alert">
            <b>{t('trip.lockedMoveAlert')}</b>
            <small>{t('trip.lockedMoveNote')}</small>
          </div>
        ) : null}

        {hasPlan ? (
          <>
            <div className="apk-arrive-card">
              <div>
                <span className="apk-kicker">{t('trip.arriveWith')}</span>
                <strong>{liveArrive !== null ? Math.round(liveArrive) : '--'}<small>%</small></strong>
              </div>
              <div className="apk-arrive-info">
                {t('trip.remaining', { km: nf1.format(liveRemaining) })}
                {cur.plannedDurationS > 0
                  ? ` · ${t('trip.minLeft', { min: Math.max(0, Math.ceil((cur.plannedDurationS - liveElapsed) / 60)) })}`
                  : ''}
              </div>
            </div>

            <div className="apk-progress">
              <div className="apk-progress__line">
                <i style={{ width: `${liveProgress * 100}%` }} />
                <b style={{ left: `${liveProgress * 100}%` }} />
              </div>
              <div className="apk-progress__labels">
                <span>{previewTrip ? 'Inicio' : t('trip.startLabel')}</span>
                <span>{previewTrip ? 'Destino' : t('trip.endLabel')}</span>
              </div>
            </div>
          </>
        ) : null}

        {liveRouteShape && ((cur.routeGeometry?.length ?? 0) >= 2 || previewTrip) ? (
          <div className="apk-summary-map apk-live-map">
            <button
              type="button"
              className="apk-live-map__tap"
              onClick={openLiveMap}
              aria-label={t('trip.openMapAria')}
            >
              <svg viewBox={`0 0 ${liveRouteShape.width} ${liveRouteShape.height}`} preserveAspectRatio="none" aria-hidden="true">
                {liveRouteShape.trackPath ? (
                  <path d={liveRouteShape.trackPath} fill="none" stroke="var(--ap-line-strong)" strokeWidth="1.4" strokeDasharray="3 4" opacity="0.75" />
                ) : null}
                {liveRouteShape.routePath ? (
                  <path d={liveRouteShape.routePath} fill="none" stroke="var(--ap-orange)" strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round" />
                ) : null}
                {liveRouteShape.stops.map((stop, index) => (
                  <rect key={index} x={stop.x - 4} y={stop.y - 4} width="8" height="8" rx="2" fill="var(--ap-orange)" stroke="var(--ap-ink)" strokeWidth="1.4" />
                ))}
                {liveRouteShape.current ? (
                  <circle cx={liveRouteShape.current.x} cy={liveRouteShape.current.y} r="5" fill="var(--ap-ink)" stroke="var(--ap-surface)" strokeWidth="2.4" />
                ) : null}
              </svg>
              <span className="apk-summary-map__tag">
                {t('trip.liveMap')}
                {(cur.rerouteCount ?? 0) > 0 ? ` · ${t('trip.rerouted', { count: cur.rerouteCount, s: cur.rerouteCount === 1 ? t('trip.rerouteTimes') : t('trip.rerouteTimesPlural') })}` : ''}
              </span>
              <span className="apk-live-map__hint">
                <Icon name="expand" size={13} />
                {t('trip.openMap')}
              </span>
            </button>
          </div>
        ) : null}

        {stopLive && stopLive.stops.length > 0 ? (
          <section className="apk-eta-card" aria-label={t('trip.etaTitle')}>
            <div className="apk-eta-head">
              <span className="apk-kicker">{t('trip.etaTitle')}</span>
              <span className="apk-eta-head__sub">{moving ? t('trip.speed') : t('trip.stopped')}</span>
            </div>
            <ol className="apk-eta-list">
              {stopLive.stops.map((stop) => {
                const arrived = stop.status === 'arrived';
                const passed = stop.status === 'passed';
                const remainingText =
                  arrived || passed
                    ? arrived
                      ? t('trip.etaArrived')
                      : t('trip.etaPassed')
                    : stop.status === 'near'
                      ? `${t('trip.etaNear')} · ${t('trip.etaRemaining', { km: nf1.format(Math.max(0, stop.remainingM) / 1000) })}`
                      : t('trip.etaRemaining', { km: nf1.format(Math.max(0, stop.remainingM) / 1000) });
                const etaText = stop.etaAtMs !== null ? formatEtaClock(stop.etaAtMs) : '--:--';
                return (
                  <li key={stop.index} className={`apk-eta-stop is-${stop.status} ${stop.kind === 'end' ? 'is-end' : ''}`}>
                    <div className="apk-eta-stop__main">
                      <span className="apk-eta-stop__kind">
                        {stop.kind === 'end' ? t('trip.etaDestination') : t('trip.etaStop', { n: stop.index + 1 })}
                      </span>
                      <b>{stop.name}</b>
                      <small>{remainingText}</small>
                    </div>
                    <div className="apk-eta-stop__time">
                      <strong>{etaText}</strong>
                      <span>
                        {arrived || passed
                          ? remainingText
                          : stop.etaAtMs !== null
                            ? t('trip.etaAt', { time: etaText })
                            : t('trip.etaNoSpeed')}
                      </span>
                    </div>
                  </li>
                );
              })}
            </ol>
            {anyKept ? <p className="apk-eta-note">{t('trip.etaStopped')}</p> : null}
          </section>
        ) : null}

        <div className="apk-trip-facts">
          <div><span className="apk-kicker">{t('trip.route')}</span><b>{nf1.format(liveTraveled)} km</b></div>
          <div><span className="apk-kicker">{t('trip.speed')}</span><b>{nf1.format(liveSpeed)} km/h</b></div>
          <div><span className="apk-kicker">{t('trip.max')}</span><b>{nf1.format(liveMax)} km/h</b></div>
        </div>

        <div className="apk-trip-facts apk-trip-facts--muted">
          <div><span className="apk-kicker">{t('trip.avg')}</span><b>{nf1.format(liveElapsed > 1 ? liveTraveled / (liveElapsed / 3600) : 0)} km/h</b></div>
          <div><span className="apk-kicker">{t('trip.stops')}</span><b>{cur.stops}</b></div>
          <div><span className="apk-kicker">{t('trip.gps')}</span><b>{cur.hasFix ? t('trip.gpsOk') : t('trip.gpsSearching')}</b></div>
        </div>

        <div className="apk-garage-spacer" />

        <button type="button" className="apk-btn apk-btn--ink apk-btn--tall" onClick={onStop} disabled={stopping}>
          {stopping ? t('trip.saving') : t('trip.finish')}
        </button>
        <p className="apk-micro">{t('trip.keepRunning')}</p>
        {mapIsOpen && typeof document !== 'undefined'
          ? createPortal(
              <div className="apk-live-map-overlay" role="dialog" aria-modal="true" aria-label={t('trip.mapOverlayTitle')}>
                <header className="apk-live-map-overlay__head">
                  <button type="button" className="apk-live-map-overlay__back" onClick={closeLiveMap}>
                    <Icon name="arrowLeft" size={18} />
                    <span>{t('trip.mapBack')}</span>
                  </button>
                  <div className="apk-live-map-overlay__title">
                    <span className="apk-kicker">{t('trip.mapOverlayTitle')}</span>
                    <b>{mapDestination}</b>
                  </div>
                  <div className="apk-live-map-overlay__status">
                    {hasPlan ? <span>{t('trip.remaining', { km: nf1.format(liveRemaining) })}</span> : <span>{nf1.format(liveTraveled)} km</span>}
                    {liveBattery !== null ? <span>{Math.round(liveBattery)} %</span> : null}
                  </div>
                </header>
                <div className="apk-live-map-overlay__body">
                  <MapView
                    markers={liveMapMarkers}
                    routes={liveMapRoutes}
                    selectedRouteId="live-route"
                    pickMode={null}
                    onMapClick={() => undefined}
                    onCancelPick={() => undefined}
                    fitKey={`live-${cur.startedAt}-${cur.rerouteCount ?? 0}`}
                    legendVisible={false}
                    userLocation={cur.hasFix && cur.lat !== null && cur.lon !== null ? { lon: cur.lon, lat: cur.lat } : null}
                    autoLocate={false}
                    hideExpand
                  />
                </div>
                <footer className="apk-live-map-overlay__foot">
                  <span>{t('trip.mapHint')}</span>
                </footer>
              </div>,
              document.querySelector('.cc-app') ?? document.body,
            )
          : null}
      </div>
    );
  }

  if (!summary) {
    if (allTrips.length > 0) {
      return (
        <div className="apk-trip-list">
          <span className="apk-kicker apk-kicker--orange">{t('summary.kickerTrips')}</span>
          <h2 className="apk-trip-list__title">{t('trips.listTitle')}</h2>
          <p className="apk-trip-list__lead">{t('trips.listLead')}</p>
          <p className="apk-trip-list__count">
            {t('trips.count', { count: allTrips.length, s: allTrips.length === 1 ? '' : 's' })}
          </p>
          <ul className="apk-trip-list__items">
            {allTrips.map((item) => {
              const name = item.routeName || t('summary.freeTrip');
              const batt =
                item.startBatteryPct !== null && item.endBatteryPct !== null
                  ? `${Math.round(item.startBatteryPct)}→${Math.round(item.endBatteryPct)} %`
                  : '--';
              const wh = item.consumptionWhKm !== null ? `${nf1.format(item.consumptionWhKm)} Wh/km` : t('summary.noConsumption');
              return (
                <li key={item.id}>
                  <button
                    type="button"
                    className="apk-trip-card"
                    onClick={() => {
                      setSelectedTripId(item.id);
                      setShowConsumption(false);
                    }}
                    aria-label={t('trips.openAria', { name })}
                  >
                    <span className="apk-trip-card__head">
                      <strong>{name}</strong>
                      <small>{fmtDate(item.startedAt || item.endedAt)}</small>
                    </span>
                    <span className="apk-trip-card__stats">
                      <span><b>{nf1.format(item.distanceM / 1000)} km</b><small>{t('summary.distance')}</small></span>
                      <span><b>{fmtDuration(item.durationS)}</b><small>{t('summary.time')}</small></span>
                      <span><b>{batt}</b><small>{t('summary.battery')}</small></span>
                      <span><b>{wh}</b><small>{t('summary.realConsumption')}</small></span>
                    </span>
                    <span className="apk-trip-card__go" aria-hidden="true">
                      <Icon name="arrowRight" size={17} />
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
          <div className="apk-trip-list__actions">
            <button type="button" className="apk-btn apk-btn--primary apk-btn--small" onClick={onGoRoute}>
              {t('summary.planAnother')}
            </button>
            {onGoHome ? (
              <button
                type="button"
                className="apk-btn apk-btn--line apk-btn--small"
                onClick={onGoHome}
                disabled={goingHome}
              >
                {goingHome ? t('fav.calculating') : t('fav.goHome')}
              </button>
            ) : null}
          </div>
        </div>
      );
    }
    return (
      <div className="apk-empty-trip">
        <span className="apk-kicker">{t('summary.kickerTrips')}</span>
        <h2>{t('summary.noTripsTitle')}</h2>
        <p>{isNativeAndroid() ? t('summary.noTripsText') : t('summary.webNoRecording')}</p>
        <button type="button" className="apk-btn apk-btn--primary apk-btn--tall" onClick={onGoRoute}>
          {t('summary.planTrip')}
        </button>
        {onGoHome ? (
          <button
            type="button"
            className="apk-btn apk-btn--line apk-btn--small"
            style={{ marginTop: 10 }}
            onClick={onGoHome}
            disabled={goingHome}
          >
            {goingHome ? t('fav.calculating') : t('fav.goHome')}
          </button>
        ) : null}
      </div>
    );
  }

  const s = summary;
  const avg = s.avgSpeedKmh;

  const handleDeleteTrip = async () => {
    if (!onDeleteTrip || deletingTrip) return;
    setDeletingTrip(true);
    try {
      const ok = await onDeleteTrip(s.id);
      if (ok === false) setActionMsg(t('summary.deleteError'));
      else {
        setConfirmDelete(false);
        setActionMsg(null);
        setSelectedTripId(null);
      }
    } finally {
      setDeletingTrip(false);
    }
  };
  const startPct = s.startBatteryPct;
  const endPct = s.endBatteryPct;
  const battText =
    startPct !== null && endPct !== null ? `${Math.round(startPct)}→${Math.round(endPct)}` : '--';
  const consumedText =
    startPct !== null && endPct !== null ? `${Math.round(Math.max(0, startPct - endPct))}%` : '--';
  const usedPctNum = startPct !== null && endPct !== null ? Math.max(0, startPct - endPct) : null;
  const energyUsedWh = usedPctNum !== null ? (usedPctNum / 100) * 648 : null;
  const equivalentRangeKm =
    s.consumptionWhKm !== null && s.consumptionWhKm > 0 ? 648 / s.consumptionWhKm : null;
  const plannedPct = s.plannedDistanceM > 0 ? Math.round((s.distanceM / s.plannedDistanceM) * 100) : null;
  const stopsReal =
    activePlan && s.startedAt && Math.abs(s.startedAt - activePlan.startedAt) < 6 * 3600 * 1000
      ? estimateStopArrivalsFromTrack((tripFile?.track as TrackPointLike[] | undefined) ?? track, activePlan.stops, s.startedAt)
      : null;
  return (
    <div className="apk-summary">
      {!preview ? (
        <button type="button" className="apk-summary-back" onClick={() => setSelectedTripId(null)}>
          <Icon name="arrowLeft" size={16} />
          <span>{t('trips.backToList')}</span>
        </button>
      ) : null}
      <span className="apk-kicker apk-kicker--orange">
        {t('summary.kicker', { date: fmtDate(s.endedAt || s.startedAt) })}
      </span>
      <h2 className="apk-summary-title">
        {s.routeName || t('summary.freeTrip')}
        <small>
          {t('summary.savedMeta', {
            points: s.trackPoints,
            trips:
              tripsCount > 0
                ? t('summary.tripsCount', { count: tripsCount, s: tripsCount === 1 ? '' : 's' })
                : t('summary.localArchive'),
          })}
        </small>
      </h2>

      <div className="apk-summary-map">
        {mapShape ? (
          <svg viewBox={`0 0 ${mapShape.width} ${mapShape.height}`} preserveAspectRatio="none" aria-label={t('summary.mapAria')}>
            <path d={mapShape.path} fill="none" stroke="var(--ap-line-strong)" strokeWidth="1" strokeDasharray="3 4" opacity="0.7" />
            <path d={mapShape.path} fill="none" stroke="var(--ap-orange)" strokeWidth="3.6" strokeLinecap="round" strokeLinejoin="round" />
            <circle cx={mapShape.start.x} cy={mapShape.start.y} r="5" fill="var(--ap-ink)" />
            <circle cx={mapShape.start.x} cy={mapShape.start.y} r="2" fill="var(--ap-surface)" />
            <rect x={mapShape.end.x - 5} y={mapShape.end.y - 5} width="10" height="10" rx="2" fill="var(--ap-orange)" stroke="var(--ap-ink)" strokeWidth="1.7" />
          </svg>
        ) : (
          <span className="apk-summary-map__empty">{t('summary.noTrack')}</span>
        )}
        {summaryMapPoints.length >= 2 ? (
          <>
            <TrackMap
              points={summaryMapPoints}
              plannedPoints={summaryPlannedPoints}
              ariaLabel={t('summary.mapAria')}
              recordedLabel={t('summary.layerRecorded')}
              plannedLabel={t('summary.layerPlan')}
              onActivate={openLiveMap}
              openMapAria={t('summary.openMapAria')}
            />
            <span className="apk-summary-map__expand" aria-hidden="true">
              <Icon name="expand" size={13} />
              {t('trip.openMap')}
            </span>
          </>
        ) : null}
        <span className="apk-summary-map__tag">{t('summary.recordedTrack')}</span>
      </div>

      <div className="apk-summary-stats">
        <div><span className="apk-kicker">{t('summary.distance')}</span><b>{nf1.format(s.distanceM / 1000)} <small>km</small></b></div>
        <div><span className="apk-kicker">{t('summary.time')}</span><b>{fmtDuration(s.durationS)}</b></div>
        <div><span className="apk-kicker">{t('summary.avgSpeed')}</span><b>{nf1.format(avg)} <small>km/h</small></b></div>
        <div><span className="apk-kicker">{t('summary.maxSpeed')}</span><b>{nf1.format(s.maxSpeedKmh)} <small>km/h</small></b></div>
        <div><span className="apk-kicker">{t('summary.battery')}</span><b>{battText}<small>%</small></b></div>
        <div className="is-good"><span className="apk-kicker">{t('summary.realConsumption')}</span><b>{s.consumptionWhKm !== null ? `${nf1.format(s.consumptionWhKm)} ` : '-- '}<small>Wh/km</small></b></div>
      </div>

      <div className="apk-summary-extra">
        <span className="apk-kicker">{t('summary.extraTitle')}</span>
        <div className="apk-summary-extra__grid">
          {s.plannedDistanceM > 0 ? (
            <div>
              <span>{t('summary.plannedDistance')}</span>
              <b>
                {nf1.format(s.plannedDistanceM / 1000)} km
                {plannedPct !== null ? <small> · {t('summary.completedPct', { pct: plannedPct })}</small> : null}
              </b>
            </div>
          ) : null}
          {s.plannedDurationS > 0 ? (
            <div><span>{t('summary.plannedTime')}</span><b>{fmtDuration(s.plannedDurationS)}</b></div>
          ) : null}
          {s.plannedEndBatteryPct !== null ? (
            <div><span>{t('summary.plannedArrivalBattery')}</span><b>{Math.round(s.plannedEndBatteryPct)} %</b></div>
          ) : null}
          {s.startVoltageV !== null || s.endVoltageV !== null ? (
            <div>
              <span>{t('summary.startVoltage')} / {t('summary.endVoltage')}</span>
              <b>
                {s.startVoltageV !== null ? `${nf1.format(s.startVoltageV)} V` : '--'} →{' '}
                {s.endVoltageV !== null ? `${nf1.format(s.endVoltageV)} V` : '--'}
              </b>
            </div>
          ) : null}
          {s.minVoltageV !== null ? (
            <div><span>{t('summary.minVoltage')}</span><b>{nf1.format(s.minVoltageV)} V</b></div>
          ) : null}
          <div>
            <span>{t('summary.reroutes')}</span>
            <b>{s.rerouteCount ?? 0}</b>
          </div>
        </div>
      </div>

      {stopsReal && stopsReal.length > 0 ? (
        <div className="apk-summary-stops">
          <span className="apk-kicker">{t('summary.stopsTitle')}</span>
          <ul>
            {stopsReal.map((stop, index) => (
              <li key={`${stop.name}-${index}`}>
                <span>{stop.name}</span>
                <b>
                  {stop.passAtMs !== null
                    ? t('summary.stopArrival', { time: formatEtaClock(stop.passAtMs) })
                    : t('summary.stopNotRecorded')}
                </b>
              </li>
            ))}
          </ul>
          {s.endedAt ? (
            <small>{t('summary.finalEtaReal', { time: formatEtaClock(s.endedAt) })}</small>
          ) : null}
        </div>
      ) : null}

      {Array.isArray(s.legs) && s.legs.length > 0 ? (
        <div className="apk-summary-stops apk-summary-legs">
          <span className="apk-kicker">{t('summary.legsTitle')}</span>
          <ul>
            {s.legs.map((leg, index) => {
              const km = (leg.distanceM || 0) / 1000;
              const wh = typeof leg.consumptionWhKm === 'number' && leg.consumptionWhKm > 0 ? leg.consumptionWhKm : null;
              const used = typeof leg.batteryUsedPct === 'number' && leg.batteryUsedPct > 0 ? leg.batteryUsedPct : 0;
              return (
                <li key={`leg-${leg.index ?? index}`}>
                  <span>{leg.name || t('summary.legFallback', { n: index + 1 })}</span>
                  <b>
                    {wh !== null
                      ? t('summary.legMeta', { km: nf1.format(km), wh: nf1.format(wh), used: nf1.format(used) })
                      : `${nf1.format(km)} km${used > 0 ? ` · −${nf1.format(used)} %` : ''}`}
                  </b>
                </li>
              );
            })}
          </ul>
        </div>
      ) : null}

      <div className="apk-summary-chart">
        <div className="apk-summary-chart__head">
          <span className="apk-kicker">{t('summary.chartTitle')}</span>
          <span className="apk-legend"><i />km/h <i className="batt" />%</span>
        </div>
        {chart ? (
          <svg viewBox={`0 0 ${chart.width} ${chart.height}`} width="100%" height={chart.height} fill="none" aria-hidden="true">
            <path d={`M0 ${chart.top} H${chart.width} M0 40 H${chart.width} M0 66 H${chart.width} M0 ${chart.bottom} H${chart.width}`} stroke="var(--ap-line)" />
            <path d={chart.areaPath} fill="var(--ap-orange-soft-bg)" />
            <path d={chart.speedPath} stroke="var(--ap-orange)" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
            {chart.battPath ? <path d={chart.battPath} stroke="var(--ap-ink)" strokeWidth="1.9" strokeLinecap="round" strokeDasharray="5 4" opacity="0.55" /> : null}
          </svg>
        ) : (
          <span className="apk-summary-map__empty">{t('summary.chartEmpty')}</span>
        )}
      </div>

      <button
        type="button"
        className="apk-summary-compare apk-summary-compare--action"
        onClick={() => setShowConsumption((value) => !value)}
        aria-expanded={showConsumption}
        aria-controls="apk-consumption-detail"
      >
        {s.plannedEndBatteryPct !== null && endPct !== null ? (
          <span>
            {t('summary.planCompare', {
              planned: Math.round(s.plannedEndBatteryPct),
              actual: Math.round(endPct),
              used: consumedText,
            })}
            {Math.abs(Math.round(s.plannedEndBatteryPct - endPct)) > 3 ? ` · ${t('summary.planMismatch')}` : ` · ${t('summary.planOk')}`}
          </span>
        ) : (
          <span>
            {t('summary.freeUsed', { used: consumedText })}
            {s.consumptionWhKm !== null ? ` · ${nf1.format(s.consumptionWhKm)} Wh/km` : ''}
          </span>
        )}
        <b>
          {showConsumption ? t('summary.hideConsumption') : t('summary.viewConsumption')}
          <Icon name={showConsumption ? 'chevronUp' : 'chevronDown'} size={14} />
        </b>
      </button>

      {showConsumption ? (
        <div className="apk-consumption-detail" id="apk-consumption-detail">
          <span className="apk-kicker">{t('summary.consumptionDetailTitle')}</span>
          {s.consumptionWhKm !== null ? (
            <div className="apk-consumption-grid">
              <div>
                <span>{t('summary.realConsumption')}</span>
                <b>{nf1.format(s.consumptionWhKm)} <small>Wh/km</small></b>
              </div>
              <div>
                <span>{t('summary.battery')}</span>
                <b>{battText !== '--' ? `${battText} %` : '--'}</b>
              </div>
              <div>
                <span>{t('summary.energyUsed')}</span>
                <b>{energyUsedWh !== null ? nf1.format(energyUsedWh) : '--'} <small>Wh</small></b>
              </div>
              <div>
                <span>{t('summary.equivalentRangeReal')}</span>
                <b>{equivalentRangeKm !== null ? nf1.format(equivalentRangeKm) : '--'} <small>km</small></b>
              </div>
              <div>
                <span>{t('summary.distance')}</span>
                <b>{nf1.format(s.distanceM / 1000)} <small>km</small></b>
              </div>
              <div>
                <span>{t('summary.moving')} / {t('summary.stopped')}</span>
                <b>{fmtDuration(s.movingS)} / {fmtDuration(s.stoppedS)}</b>
              </div>
            </div>
          ) : (
            <p className="apk-consumption-nodata">{t('summary.consumptionNoData')}</p>
          )}
          <p className="apk-consumption-note">{t('summary.consumptionDetailHint')}</p>
        </div>
      ) : null}

      <div className="apk-summary-facts">
        <div>
          <span>{t('summary.moving')}</span>
          <b>{fmtDuration(s.movingS)}</b>
        </div>
        <div>
          <span>{t('summary.stopped')}</span>
          <b>{fmtDuration(s.stoppedS)}</b>
        </div>
        <div>
          <span>{t('summary.stops')}</span>
          <b>{s.stops}</b>
        </div>
      </div>

      <div className="apk-summary-actions apk-summary-actions--share">
        <button type="button" className="apk-btn apk-btn--primary apk-btn--small" onClick={() => void handleShareTrip()} disabled={busyAction !== null}>
          {t('summary.share')}
        </button>
        <button type="button" className="apk-btn apk-btn--line apk-btn--small" onClick={() => void handleExportTrip('gpx')} disabled={busyAction !== null}>
          {busyAction === 'gpx' ? '…' : t('summary.exportGpx')}
        </button>
        <button type="button" className="apk-btn apk-btn--line apk-btn--small" onClick={() => void handleExportTrip('csv')} disabled={busyAction !== null}>
          {busyAction === 'csv' ? '…' : t('summary.exportCsv')}
        </button>
      </div>
      {actionMsg ? <p className="apk-summary-msg" role="status">{actionMsg}</p> : null}

      <div className="apk-summary-actions">
        {onRepeatTrip && tripFile ? (
          <button type="button" className="apk-btn apk-btn--ink apk-btn--small" onClick={() => onRepeatTrip(tripFile)}>
            {t('trip.repeat')}
          </button>
        ) : null}
        <button type="button" className="apk-btn apk-btn--line apk-btn--small" onClick={onGoRoute}>
          {t('summary.planAnother')}
        </button>
        {onGoHome ? (
          <button
            type="button"
            className="apk-btn apk-btn--ink apk-btn--small"
            onClick={onGoHome}
            disabled={goingHome}
          >
            {goingHome ? t('fav.calculating') : homeLabel ? t('summary.goHomeLabel', { label: homeLabel }) : t('fav.goHome')}
          </button>
        ) : null}
      </div>
      {onDeleteTrip && isNativeAndroid() ? (
        confirmDelete ? (
          <div className="apk-summary-delete" role="group" aria-label={t('summary.deleteConfirmTitle')}>
            <p className="apk-summary-delete__text">
              <b>{t('summary.deleteConfirmTitle')}</b>
              <span>{t('summary.deleteConfirmBody')}</span>
            </p>
            <div className="apk-summary-actions">
              <button type="button" className="apk-btn apk-btn--line apk-btn--small" onClick={() => setConfirmDelete(false)} disabled={deletingTrip}>
                {t('summary.deleteCancel')}
              </button>
              <button type="button" className="apk-btn apk-btn--primary apk-btn--small" onClick={() => void handleDeleteTrip()} disabled={deletingTrip}>
                {deletingTrip ? t('summary.deleting') : t('summary.deleteConfirm')}
              </button>
            </div>
          </div>
        ) : (
          <div className="apk-summary-actions apk-summary-actions--danger">
            <button type="button" className="apk-text-btn apk-text-btn--danger" onClick={() => setConfirmDelete(true)}>
              {t('summary.deleteTrip')}
            </button>
          </div>
        )
      ) : null}
      <p className="apk-micro">{t('summary.savedMicro')}</p>
      {mapIsOpen && typeof document !== 'undefined'
        ? createPortal(
            <div
              className="apk-live-map-overlay apk-trip-map-overlay"
              role="dialog"
              aria-modal="true"
              aria-label={t('summary.tripMapTitle')}
            >
              <header className="apk-live-map-overlay__head">
                <button type="button" className="apk-live-map-overlay__back" onClick={closeLiveMap}>
                  <Icon name="arrowLeft" size={18} />
                  <span>{t('trip.mapBack')}</span>
                </button>
                <div className="apk-live-map-overlay__title">
                  <span className="apk-kicker">{t('summary.tripMapTitle')}</span>
                  <b>{s.routeName || t('summary.freeTrip')}</b>
                </div>
                <div className="apk-live-map-overlay__status">
                  <span>{nf1.format(s.distanceM / 1000)} km</span>
                </div>
              </header>
              <div className="apk-live-map-overlay__body apk-trip-map-overlay__body">
                <TrackMap
                  className="apk-trip-map-overlay__map"
                  points={summaryMapPoints}
                  plannedPoints={summaryPlannedPoints}
                  ariaLabel={t('summary.mapAria')}
                  recordedLabel={t('summary.layerRecorded')}
                  plannedLabel={t('summary.layerPlan')}
                  interactive
                />
              </div>
              <footer className="apk-live-map-overlay__foot">
                <span>{t('summary.mapOverlayHint')}</span>
                <small>{t('summary.mapAttribution')}</small>
              </footer>
            </div>,
            document.querySelector('.cc-app') ?? document.body,
          )
        : null}
    </div>
  );
}
