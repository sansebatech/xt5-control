import type { NativeTripSummary } from './native';
import { buildNativeTripCsv, buildNativeTripGpx, sanitizeFilename, type NativeTripFileLike } from './tripShare';
import { tripsCalibrationCsv } from './fieldTests';

export interface NativeTripFile extends NativeTripFileLike {
  id?: number;
  routeName?: string;
  startedAt?: number;
  [key: string]: unknown;
}

export interface ZipEntry {
  name: string;
  content: string | Uint8Array;
}

const encoder = new TextEncoder();

function escapeXml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

/** GPX 1.1 con un `<trk>` por viaje grabado. */
export function buildAllTripsGpx(trips: NativeTripFile[]): string {
  const tracks: string[] = [];
  for (const trip of Array.isArray(trips) ? trips : []) {
    const name = escapeXml(trip.routeName?.trim() || `Viaje ${trip.id ?? ''}`.trim());
    const startedAt = trip.startedAt || Date.now();
    const pts = (trip.track || [])
      .filter((p) => typeof p.lat === 'number' && typeof p.lon === 'number')
      .map((p) => {
        const time = new Date(startedAt + (p.t ?? 0) * 1000).toISOString();
        return `      <trkpt lat="${p.lat}" lon="${p.lon}"><time>${time}</time></trkpt>`;
      })
      .join('\n');
    tracks.push(`  <trk>\n    <name>${name}</name>\n    <type>e-scooter</type>\n    <trkseg>\n${pts}\n    </trkseg>\n  </trk>`);
  }
  return `<?xml version="1.0" encoding="UTF-8"?>
<gpx version="1.1" creator="XT5 Control" xmlns="http://www.topografix.com/GPX/1/1">
  <metadata><name>XT5 Control · viajes</name><time>${new Date().toISOString()}</time></metadata>
${tracks.join('\n')}
</gpx>
`;
}

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let i = 0; i < 256; i += 1) {
    let c = i;
    for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[i] = c >>> 0;
  }
  return table;
})();

export function crc32(bytes: Uint8Array): number {
  let crc = 0xffffffff;
  for (let i = 0; i < bytes.length; i += 1) crc = CRC_TABLE[(crc ^ bytes[i]) & 0xff] ^ (crc >>> 8);
  return (crc ^ 0xffffffff) >>> 0;
}

function dosDateTime(date: Date): { time: number; date: number } {
  const year = Math.max(1980, date.getFullYear());
  const time = (date.getHours() << 11) | (date.getMinutes() << 5) | Math.floor(date.getSeconds() / 2);
  const day = date.getDate();
  const month = date.getMonth() + 1;
  const dosDate = ((year - 1980) << 9) | (month << 5) | day;
  return { time, date: dosDate };
}

/** ZIP sin compresión (método store), suficiente para respaldos de viajes. */
export function buildZip(entries: ZipEntry[], now: Date = new Date()): Uint8Array {
  const { time, date } = dosDateTime(now);
  const prepared = entries.map((entry) => {
    const nameBytes = encoder.encode(entry.name);
    const data = typeof entry.content === 'string' ? encoder.encode(entry.content) : entry.content;
    return { nameBytes, data, crc: crc32(data) };
  });
  let localSize = 0;
  let centralSize = 0;
  for (const item of prepared) {
    localSize += 30 + item.nameBytes.length + item.data.length;
    centralSize += 46 + item.nameBytes.length;
  }
  const total = localSize + centralSize + 22;
  const out = new Uint8Array(total);
  const view = new DataView(out.buffer);
  let offset = 0;
  const offsets: number[] = [];

  for (const item of prepared) {
    offsets.push(offset);
    view.setUint32(offset, 0x04034b50, true);
    view.setUint16(offset + 4, 20, true);
    view.setUint16(offset + 6, 0x0800, true);
    view.setUint16(offset + 8, 0, true);
    view.setUint16(offset + 10, time, true);
    view.setUint16(offset + 12, date, true);
    view.setUint32(offset + 14, item.crc, true);
    view.setUint32(offset + 18, item.data.length, true);
    view.setUint32(offset + 22, item.data.length, true);
    view.setUint16(offset + 26, item.nameBytes.length, true);
    view.setUint16(offset + 28, 0, true);
    out.set(item.nameBytes, offset + 30);
    out.set(item.data, offset + 30 + item.nameBytes.length);
    offset += 30 + item.nameBytes.length + item.data.length;
  }

  const centralOffset = offset;
  prepared.forEach((item, index) => {
    view.setUint32(offset, 0x02014b50, true);
    view.setUint16(offset + 4, 20, true);
    view.setUint16(offset + 6, 20, true);
    view.setUint16(offset + 8, 0x0800, true);
    view.setUint16(offset + 10, 0, true);
    view.setUint16(offset + 12, time, true);
    view.setUint16(offset + 14, date, true);
    view.setUint32(offset + 16, item.crc, true);
    view.setUint32(offset + 20, item.data.length, true);
    view.setUint32(offset + 24, item.data.length, true);
    view.setUint16(offset + 28, item.nameBytes.length, true);
    view.setUint16(offset + 30, 0, true);
    view.setUint16(offset + 32, 0, true);
    view.setUint16(offset + 34, 0, true);
    view.setUint16(offset + 36, 0, true);
    view.setUint32(offset + 38, 0, true);
    view.setUint32(offset + 42, offsets[index], true);
    out.set(item.nameBytes, offset + 46);
    offset += 46 + item.nameBytes.length;
  });

  view.setUint32(offset, 0x06054b50, true);
  view.setUint16(offset + 4, 0, true);
  view.setUint16(offset + 6, 0, true);
  view.setUint16(offset + 8, prepared.length, true);
  view.setUint16(offset + 10, prepared.length, true);
  view.setUint32(offset + 12, centralSize, true);
  view.setUint32(offset + 16, centralOffset, true);
  view.setUint16(offset + 20, 0, true);
  return out;
}

/** CSV combinado de viajes nativos (mismos campos que Pruebas de campo). */
export function buildAllTripsCsv(trips: Array<NativeTripSummary | NativeTripFile>): string {
  return tripsCalibrationCsv(trips as NativeTripSummary[]);
}

/** ZIP con respaldo JSON, GPX y CSV por viaje + resúmenes combinados. */
export function buildTripsZip(
  files: NativeTripFile[],
  summaries: Array<NativeTripSummary | NativeTripFile>,
  now: Date = new Date(),
): Uint8Array {
  const entries: ZipEntry[] = [];
  entries.push({ name: 'viajes-resumen.csv', content: buildAllTripsCsv(summaries) });
  entries.push({ name: 'viajes-todos.gpx', content: buildAllTripsGpx(files) });
  for (const file of files) {
    const id = file.id ?? file.startedAt ?? 'viaje';
    const base = `${sanitizeFilename(file.routeName || `viaje-${id}`, `viaje-${id}`)}-${id}`;
    entries.push({ name: `viajes/${base}.json`, content: JSON.stringify(file) });
    entries.push({ name: `viajes/${base}.gpx`, content: buildNativeTripGpx(file) });
    entries.push({ name: `viajes/${base}-muestras.csv`, content: buildNativeTripCsv(file) });
  }
  return buildZip(entries, now);
}

export interface PreparedTripImport {
  filename: string;
  content: string;
  summary: NativeTripSummary;
}

/**
 * Valida un viaje de respaldo antes de mandarlo al APK: id numérico seguro,
 * JSON objeto, track acotado y nombre de archivo `trip-<id>.json`.
 */
export function prepareTripImport(raw: unknown): { ok: true; trip: PreparedTripImport } | { ok: false; reason: string } {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return { ok: false, reason: 'not_object' };
  const item = raw as Record<string, unknown>;
  const startedAt = Number(item.startedAt ?? item.id);
  if (!Number.isFinite(startedAt) || startedAt <= 0 || !Number.isInteger(startedAt)) {
    return { ok: false, reason: 'bad_id' };
  }
  const routeName = typeof item.routeName === 'string' ? item.routeName.trim().slice(0, 120) : '';
  const trackRaw = item.track;
  if (trackRaw !== undefined && !Array.isArray(trackRaw)) return { ok: false, reason: 'bad_track' };
  const track = Array.isArray(trackRaw) ? trackRaw.slice(0, 200_000) : [];
  for (const point of track) {
    if (!point || typeof point !== 'object') return { ok: false, reason: 'bad_track' };
    const p = point as Record<string, unknown>;
    if (p.lat !== undefined && !Number.isFinite(Number(p.lat))) return { ok: false, reason: 'bad_track' };
    if (p.lon !== undefined && !Number.isFinite(Number(p.lon))) return { ok: false, reason: 'bad_track' };
  }
  const clean: Record<string, unknown> = {
    ...item,
    id: startedAt,
    startedAt,
    routeName,
    track,
  };
  const content = JSON.stringify(clean);
  if (content.length > 4 * 1024 * 1024) return { ok: false, reason: 'too_large' };
  const summary = clean as unknown as NativeTripSummary;
  return { ok: true, trip: { filename: `trip-${startedAt}.json`, content, summary } };
}

export function prepareTripImports(files: unknown[]): {
  ready: PreparedTripImport[];
  skipped: Array<{ reason: string }>;
} {
  const ready: PreparedTripImport[] = [];
  const skipped: Array<{ reason: string }> = [];
  const seen = new Set<string>();
  for (const raw of Array.isArray(files) ? files : []) {
    const res = prepareTripImport(raw);
    if (!res.ok) {
      skipped.push({ reason: res.reason });
      continue;
    }
    if (seen.has(res.trip.filename)) {
      skipped.push({ reason: 'duplicate' });
      continue;
    }
    seen.add(res.trip.filename);
    ready.push(res.trip);
  }
  return { ready, skipped };
}
