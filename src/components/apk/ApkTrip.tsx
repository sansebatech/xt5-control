import { useEffect, useMemo, useState } from 'react';
import {
  Xt5Native,
  isNativeAndroid,
  type NativeBleStatus,
  type NativeTripLive,
  type NativeTripSummary,
} from '../../lib/native';

interface ApkTripProps {
  trip: NativeTripLive | null;
  lastTrip: NativeTripSummary | null;
  ble: NativeBleStatus | null;
  tripsCount: number;
  stopping: boolean;
  onStop: () => void;
  onGoRoute: () => void;
  onGoHome?: () => void;
  goingHome?: boolean;
  homeLabel?: string | null;
}

interface TrackPoint {
  t?: number;
  lat?: number;
  lon?: number;
  v?: number;
  b?: number;
  u?: number;
}

const nf1 = new Intl.NumberFormat('es-AR', { minimumFractionDigits: 1, maximumFractionDigits: 1 });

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
  return new Date(ts).toLocaleString('es-AR', {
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
  lat: -37.3287 - i * 0.00055 + Math.sin(i / 2) * 0.002,
  lon: -59.1369 + i * 0.00032 + Math.cos(i / 3) * 0.0016,
  v: Math.max(0, 14 + Math.sin(i / 2.2) * 10 + (i === 9 ? -12 : 0)),
  b: Math.max(40, 87 - i * 0.55),
}));

const PREVIEW_SUMMARY: NativeTripSummary = {
  id: 1,
  routeName: 'Plaza Independencia → Lago del Fuerte',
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

export function ApkTrip({
  trip,
  lastTrip,
  ble,
  tripsCount,
  stopping,
  onStop,
  onGoRoute,
  onGoHome,
  goingHome = false,
  homeLabel = null,
}: ApkTripProps) {
  const preview = !isNativeAndroid() && typeof window !== 'undefined' && new URLSearchParams(window.location.search).has('apk');
  const active = Boolean(trip?.active) || (preview && typeof window !== 'undefined' && new URLSearchParams(window.location.search).has('trip'));
  const summary = lastTrip ?? (preview ? PREVIEW_SUMMARY : null);
  const [track, setTrack] = useState<TrackPoint[]>(preview ? PREVIEW_TRACK : []);

  useEffect(() => {
    if (!isNativeAndroid() || !lastTrip) {
      if (preview) setTrack(PREVIEW_TRACK);
      return;
    }
    let cancelled = false;
    void (async () => {
      try {
        const res = await Xt5Native.getTripFile({ name: `trip-${lastTrip.id}.json` });
        const rawTrack = (res.trip as { track?: TrackPoint[] }).track;
        if (!cancelled) setTrack(Array.isArray(rawTrack) ? rawTrack : []);
      } catch {
        if (!cancelled) setTrack([]);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [lastTrip, preview]);

  useEffect(() => {
    if (!isNativeAndroid()) return undefined;
    void Xt5Native.setKeepAwake({ enabled: active }).catch(() => undefined);
    return () => {
      void Xt5Native.setKeepAwake({ enabled: false }).catch(() => undefined);
    };
  }, [active]);

  const chart = useMemo(() => buildChartPaths(track), [track]);
  const mapShape = useMemo(() => buildTrackMapPath(track), [track]);

  if (active && trip) {
    const elapsed = preview && !trip.active ? 872 : trip.elapsedS;
    const battery = trip.batteryPct;
    const remainingKm = trip.remainingM > 0 ? trip.remainingM / 1000 : 0;
    const traveledKm = trip.distanceM / 1000;
    const hasPlan = trip.plannedDistanceM > 0;
    const progress = hasPlan ? Math.min(1, trip.distanceM / trip.plannedDistanceM) : 0;
    const showPreview = preview && !trip.active;
    const shown = showPreview
      ? {
          ...trip,
          active: true,
          elapsedS: 872,
          batteryPct: 74,
          voltageV: 46.9,
          distanceM: 1650,
          remainingM: 3250,
          plannedDistanceM: 4900,
          plannedDurationS: 1268,
          plannedEndBatteryPct: 61,
          speedKmh: 0,
          maxSpeedKmh: 27.3,
          avgSpeedKmh: 12.1,
          hasFix: true,
          routeName: trip.routeName || 'Plaza Independencia → Lago del Fuerte',
        }
      : trip;
    const liveElapsed = showPreview ? 872 : elapsed;
    const liveBattery = showPreview ? 74 : battery;
    const liveSpeed = showPreview ? 0 : trip.speedKmh;
    const liveMax = showPreview ? 27.3 : trip.maxSpeedKmh;
    const liveTraveled = showPreview ? 1.65 : traveledKm;
    const liveRemaining = showPreview ? 3.25 : remainingKm;
    const liveProgress = showPreview ? 0.34 : progress;
    const liveArrive = shown.plannedEndBatteryPct;
    const gpsWaiting = !showPreview && ((!trip.hasFix && liveElapsed > 8) || (trip.hasFix && trip.gpsAgeMs > 60000));
    const bleLost = ble && ble.status !== 'connected' && !showPreview;
    return (
      <div className="apk-trip-live">
        <div className="apk-trip-top">
          <span className="apk-live-chip is-on"><i aria-hidden="true" />En viaje</span>
          <span className="apk-trip-time">{fmtDuration(liveElapsed)}</span>
        </div>

        <span className="apk-kicker">Batería real ahora</span>
        <div className="apk-batt-row apk-batt-row--trip">
          <div className={`apk-big ${liveBattery === null ? 'is-empty' : ''}`}>
            {liveBattery !== null ? Math.round(liveBattery) : '--'}
            <span>%</span>
          </div>
          <div className="apk-batt-side">
            <b>{shown.voltageV !== null ? `${nf1.format(shown.voltageV)} V` : '--'}</b>
            <small>{showPreview ? '21 °C' : bleLost ? 'Sin señal del scooter' : 'EROBOT conectado'}</small>
            <small>{showPreview ? 'Lago del Fuerte' : shown.routeName || 'Viaje en curso'}</small>
          </div>
        </div>
        <div className="apk-cells" aria-hidden="true">{cellsFromPct(liveBattery)}</div>

        {gpsWaiting ? <div className="apk-alert">Buscando señal GPS… el viaje sigue activo.</div> : null}
        {bleLost ? (
          <div className="apk-alert apk-alert--soft">Sin señal del scooter: el GPS sigue grabando el recorrido.</div>
        ) : null}

        {hasPlan || showPreview ? (
          <>
            <div className="apk-arrive-card">
              <div>
                <span className="apk-kicker">Llegás con</span>
                <strong>{liveArrive !== null ? Math.round(liveArrive) : '--'}<small>%</small></strong>
              </div>
              <div className="apk-arrive-info">
                Faltan <b>{nf1.format(liveRemaining)} km</b>
                {shown.plannedDurationS > 0
                  ? ` · ${Math.max(0, Math.ceil((shown.plannedDurationS - liveElapsed) / 60))} min`
                  : ''}
              </div>
            </div>

            <div className="apk-progress">
              <div className="apk-progress__line">
                <i style={{ width: `${liveProgress * 100}%` }} />
                <b style={{ left: `${liveProgress * 100}%` }} />
              </div>
              <div className="apk-progress__labels">
                <span>{showPreview ? 'Plaza Independencia' : 'Salida'}</span>
                <span>{showPreview ? 'Lago del Fuerte' : 'Destino'}</span>
              </div>
            </div>
          </>
        ) : null}

        <div className="apk-trip-facts">
          <div><span className="apk-kicker">Recorrido</span><b>{nf1.format(liveTraveled)} km</b></div>
          <div><span className="apk-kicker">Velocidad</span><b>{nf1.format(liveSpeed)} km/h</b></div>
          <div><span className="apk-kicker">Máxima</span><b>{nf1.format(liveMax)} km/h</b></div>
        </div>

        <div className="apk-trip-facts apk-trip-facts--muted">
          <div><span className="apk-kicker">Promedio</span><b>{nf1.format(liveElapsed > 1 ? liveTraveled / (liveElapsed / 3600) : 0)} km/h</b></div>
          <div><span className="apk-kicker">Paradas</span><b>{showPreview ? 1 : trip.stops}</b></div>
          <div><span className="apk-kicker">GPS</span><b>{showPreview ? 'OK' : trip.hasFix ? 'OK' : 'Buscando'}</b></div>
        </div>

        <div className="apk-garage-spacer" />

        <button type="button" className="apk-btn apk-btn--ink apk-btn--tall" onClick={onStop} disabled={stopping}>
          {stopping ? 'Guardando viaje…' : 'Terminar viaje'}
        </button>
        <p className="apk-micro">
          Sigue activo con la pantalla apagada y el teléfono guardado. Al terminar se guarda todo el recorrido.
        </p>
      </div>
    );
  }

  if (!summary) {
    return (
      <div className="apk-empty-trip">
        <span className="apk-kicker">Viajes</span>
        <h2>Todavía no hay viajes guardados</h2>
        <p>
          Planeá un recorrido y tocá <b>Comenzar viaje</b>, o iniciá un <b>viaje libre</b> desde el Garaje. Podés
          guardar el teléfono en la riñonera: el servicio sigue grabando GPS y batería con la pantalla apagada.
        </p>
        <button type="button" className="apk-btn apk-btn--primary apk-btn--tall" onClick={onGoRoute}>
          Planear un viaje
        </button>
        {onGoHome ? (
          <button
            type="button"
            className="apk-btn apk-btn--line apk-btn--small"
            style={{ marginTop: 10 }}
            onClick={onGoHome}
            disabled={goingHome}
          >
            {goingHome ? 'Buscando GPS y calculando…' : 'Volver a casa'}
          </button>
        ) : null}
      </div>
    );
  }

  const s = summary;
  const avg = s.avgSpeedKmh;
  const startPct = s.startBatteryPct;
  const endPct = s.endBatteryPct;
  const battText =
    startPct !== null && endPct !== null ? `${Math.round(startPct)}→${Math.round(endPct)}` : '--';
  const consumedText =
    startPct !== null && endPct !== null ? `${Math.round(Math.max(0, startPct - endPct))}%` : '--';
  return (
    <div className="apk-summary">
      <span className="apk-kicker apk-kicker--orange">
        Viaje terminado · {fmtDate(s.endedAt || s.startedAt)}
      </span>
      <h2 className="apk-summary-title">
        {s.routeName || 'Viaje libre'}
        <small>
          Guardado en el OPPO · {s.trackPoints} puntos GPS · {tripsCount > 0 ? `${tripsCount} viaje${tripsCount === 1 ? '' : 's'} en el archivo` : 'archivo local'}
        </small>
      </h2>

      <div className="apk-summary-map">
        {mapShape ? (
          <svg viewBox={`0 0 ${mapShape.width} ${mapShape.height}`} preserveAspectRatio="none" aria-label="Forma del recorrido grabado">
            <path d={mapShape.path} fill="none" stroke="var(--ap-line-strong)" strokeWidth="1" strokeDasharray="3 4" opacity="0.7" />
            <path d={mapShape.path} fill="none" stroke="var(--ap-orange)" strokeWidth="3.6" strokeLinecap="round" strokeLinejoin="round" />
            <circle cx={mapShape.start.x} cy={mapShape.start.y} r="5" fill="var(--ap-ink)" />
            <circle cx={mapShape.start.x} cy={mapShape.start.y} r="2" fill="var(--ap-surface)" />
            <rect x={mapShape.end.x - 5} y={mapShape.end.y - 5} width="10" height="10" rx="2" fill="var(--ap-orange)" stroke="var(--ap-ink)" strokeWidth="1.7" />
          </svg>
        ) : (
          <span className="apk-summary-map__empty">Sin puntos GPS de este viaje</span>
        )}
        <span className="apk-summary-map__tag">Recorrido grabado</span>
      </div>

      <div className="apk-summary-stats">
        <div><span className="apk-kicker">Distancia</span><b>{nf1.format(s.distanceM / 1000)} <small>km</small></b></div>
        <div><span className="apk-kicker">Tiempo</span><b>{fmtDuration(s.durationS)}</b></div>
        <div><span className="apk-kicker">Vel. promedio</span><b>{nf1.format(avg)} <small>km/h</small></b></div>
        <div><span className="apk-kicker">Vel. máxima</span><b>{nf1.format(s.maxSpeedKmh)} <small>km/h</small></b></div>
        <div><span className="apk-kicker">Batería</span><b>{battText}<small>%</small></b></div>
        <div className="is-good"><span className="apk-kicker">Consumo real</span><b>{s.consumptionWhKm !== null ? `${nf1.format(s.consumptionWhKm)} ` : '-- '}<small>Wh/km</small></b></div>
      </div>

      <div className="apk-summary-chart">
        <div className="apk-summary-chart__head">
          <span className="apk-kicker">Velocidad y batería minuto a minuto</span>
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
          <span className="apk-summary-map__empty">Sin muestras suficientes para el gráfico</span>
        )}
      </div>

      <div className="apk-summary-compare">
        {s.plannedEndBatteryPct !== null && endPct !== null ? (
          <>
            <span>
              Al salir el plan estimaba llegar con {Math.round(s.plannedEndBatteryPct)}% y llegaste con{' '}
              {Math.round(endPct)}% · usaste {consumedText}
            </span>
            <b>{Math.abs(Math.round(s.plannedEndBatteryPct - endPct)) > 3 ? 'revisar consumo' : '✓ plan cumplido'}</b>
          </>
        ) : (
          <>
            <span>Viaje libre · {consumedText} de batería usada</span>
            <b>{s.consumptionWhKm !== null ? `${nf1.format(s.consumptionWhKm)} Wh/km` : 'sin consumo'}</b>
          </>
        )}
      </div>

      <div className="apk-summary-facts">
        <div>
          <span>En movimiento</span>
          <b>{fmtDuration(s.movingS)}</b>
        </div>
        <div>
          <span>Detenido</span>
          <b>{fmtDuration(s.stoppedS)}</b>
        </div>
        <div>
          <span>Paradas</span>
          <b>{s.stops}</b>
        </div>
      </div>

      <div className="apk-summary-actions">
        <button type="button" className="apk-btn apk-btn--line apk-btn--small" onClick={onGoRoute}>
          Planear otro viaje
        </button>
        {onGoHome ? (
          <button
            type="button"
            className="apk-btn apk-btn--ink apk-btn--small"
            onClick={onGoHome}
            disabled={goingHome}
          >
            {goingHome ? 'Buscando GPS y calculando…' : homeLabel ? `Volver a casa (${homeLabel})` : 'Volver a casa'}
          </button>
        ) : null}
      </div>
      <p className="apk-micro">Guardado en el teléfono. La sincronización con la PC se agrega en la próxima etapa.</p>
    </div>
  );
}
