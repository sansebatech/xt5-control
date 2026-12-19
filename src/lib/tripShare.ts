import type { Lang } from './i18n';
import { formatEtaClock } from './eta';

export interface NativeTripSummaryLike {
  id?: number;
  routeName?: string;
  startedAt?: number;
  endedAt?: number;
  durationS?: number;
  movingS?: number;
  stoppedS?: number;
  distanceM?: number;
  avgSpeedKmh?: number;
  maxSpeedKmh?: number;
  stops?: number;
  startBatteryPct?: number | null;
  endBatteryPct?: number | null;
  batteryUsedPct?: number | null;
  consumptionWhKm?: number | null;
  plannedEndBatteryPct?: number | null;
  trackPoints?: number;
}

export interface NativeTripFileLike extends NativeTripSummaryLike {
  track?: Array<{ t?: number; lat?: number; lon?: number; v?: number; b?: number; u?: number }>;
}

function nf1(value: number, lang: Lang): string {
  try {
    return new Intl.NumberFormat(lang === 'en' ? 'en-US' : 'es-AR', {
      minimumFractionDigits: 1,
      maximumFractionDigits: 1,
    }).format(value);
  } catch {
    return value.toFixed(1);
  }
}

function fmtDur(totalSeconds: number): string {
  const s = Math.max(0, Math.round(totalSeconds || 0));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  if (h > 0) return `${h}:${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')}`;
  return `${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')}`;
}

function fmtDate(ts: number, lang: Lang): string {
  if (!ts) return '';
  try {
    return new Date(ts).toLocaleString(lang === 'en' ? 'en-GB' : 'es-AR', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    });
  } catch {
    return new Date(ts).toISOString();
  }
}

/** Texto lindo para compartir un viaje (WhatsApp, notas, etc.). */
export function buildTripShareText(trip: NativeTripSummaryLike, lang: Lang = 'es'): string {
  const route = trip.routeName?.trim() || (lang === 'en' ? 'Free trip' : 'Viaje libre');
  const lines: string[] = [];
  lines.push(`🛴 XT5 Control · ${route}`);
  if (trip.startedAt) lines.push(`${lang === 'en' ? 'Date' : 'Fecha'}: ${fmtDate(trip.endedAt || trip.startedAt, lang)}`);
  const km = (trip.distanceM ?? 0) / 1000;
  lines.push(`${lang === 'en' ? 'Distance' : 'Distancia'}: ${nf1(km, lang)} km`);
  lines.push(`${lang === 'en' ? 'Time' : 'Tiempo'}: ${fmtDur(trip.durationS ?? 0)}`);
  lines.push(
    `${lang === 'en' ? 'Speed' : 'Velocidad'}: ${nf1(trip.avgSpeedKmh ?? 0, lang)} km/h ${lang === 'en' ? 'avg' : 'prom'} · ${nf1(trip.maxSpeedKmh ?? 0, lang)} km/h ${lang === 'en' ? 'max' : 'máx'}`,
  );
  const startPct = trip.startBatteryPct;
  const endPct = trip.endBatteryPct;
  if (typeof startPct === 'number' && typeof endPct === 'number') {
    const used = typeof trip.batteryUsedPct === 'number' ? trip.batteryUsedPct : Math.max(0, startPct - endPct);
    lines.push(
      `${lang === 'en' ? 'Battery' : 'Batería'}: ${Math.round(startPct)}% → ${Math.round(endPct)}% (${Math.round(used)}%)`,
    );
  }
  if (typeof trip.consumptionWhKm === 'number' && trip.consumptionWhKm > 0) {
    lines.push(`${lang === 'en' ? 'Consumption' : 'Consumo'}: ${nf1(trip.consumptionWhKm, lang)} Wh/km`);
  }
  if (trip.plannedEndBatteryPct !== null && trip.plannedEndBatteryPct !== undefined && typeof endPct === 'number') {
    lines.push(
      lang === 'en'
        ? `Plan estimated ${Math.round(trip.plannedEndBatteryPct)}% · actual ${Math.round(endPct)}%`
        : `Plan estimaba ${Math.round(trip.plannedEndBatteryPct)}% · real ${Math.round(endPct)}%`,
    );
  }
  lines.push('— XT5 Control');
  return lines.join('\n');
}

function escapeXml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

/** GPX 1.1 de un viaje nativo grabado por el APK (track con tiempos relativos). */
export function buildNativeTripGpx(trip: NativeTripFileLike): string {
  const name = escapeXml(trip.routeName?.trim() || `Viaje ${trip.id ?? ''}`.trim());
  const startedAt = trip.startedAt || Date.now();
  const pts = (trip.track || [])
    .filter((p) => typeof p.lat === 'number' && typeof p.lon === 'number')
    .map((p) => {
      const time = new Date(startedAt + (p.t ?? 0) * 1000).toISOString();
      const ext = `<extensions><speed>${Number(p.v ?? 0).toFixed(1)}</speed>${p.b !== undefined ? `<battery>${p.b}</battery>` : ''}</extensions>`;
      return `      <trkpt lat="${p.lat}" lon="${p.lon}"><time>${time}</time>${ext}</trkpt>`;
    })
    .join('\n');
  return `<?xml version="1.0" encoding="UTF-8"?>
<gpx version="1.1" creator="XT5 Control" xmlns="http://www.topografix.com/GPX/1/1">
  <metadata><name>${name}</name><time>${new Date(startedAt).toISOString()}</time></metadata>
  <trk>
    <name>${name}</name>
    <trkseg>
${pts}
    </trkseg>
  </trk>
</gpx>
`;
}

/** CSV de muestras del track grabado por el APK. */
export function buildNativeTripCsv(trip: NativeTripFileLike): string {
  const rows = ['t_s,lat,lon,speed_kmh,battery_pct,voltage_v'];
  for (const p of trip.track || []) {
    rows.push([p.t ?? '', p.lat ?? '', p.lon ?? '', p.v ?? '', p.b ?? '', p.u ?? ''].join(','));
  }
  return rows.join('\n');
}

/** Nombre de archivo seguro (sin acentos, espacios ni caracteres inválidos). */
export function sanitizeFilename(name: string, fallback = 'viaje'): string {
  const clean = String(name || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9._-]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^[-.]+|[-.]+$/g, '')
    .slice(0, 60);
  return clean || fallback;
}

export function tripExportFilename(trip: NativeTripSummaryLike, ext: 'gpx' | 'csv'): string {
  const date = trip.startedAt ? new Date(trip.startedAt).toISOString().slice(0, 10) : new Date().toISOString().slice(0, 10);
  const base = sanitizeFilename(trip.routeName || `viaje-${trip.id ?? 'libre'}`, `viaje-${trip.id ?? 'libre'}`);
  return `${base}-${date}.${ext}`;
}

export function formatClockShort(ts: number): string {
  return formatEtaClock(ts);
}
