import type { NativeTripSummary } from './native';
import { USEFUL_PACK_WH } from './batteryHealth';

/**
 * Calibración de autonomía con viajes reales (APK) o filas importadas del CSV
 * de Pruebas de campo. No modifica el modelo físico: mide el consumo real
 * promedio ponderado por distancia, lo compara con el estimado y aplica un
 * factor de corrección acotado con una banda de incertidumbre.
 */

export const CALIBRATION_IMPORT_KEY = 'xt5.calibrationImport.v1';

export interface CalibrationRow {
  distanceM: number;
  consumptionWhKm: number;
  startedAt?: number;
}

export interface RangeCalibrationReport {
  /** Muestras válidas usadas (viajes + filas CSV sin duplicar). */
  samples: number;
  /** Km totales que ponderan el promedio. */
  totalKm: number;
  /** Consumo observado promedio ponderado por distancia (Wh/km). */
  observedWhKm: number | null;
  minWhKm: number | null;
  maxWhKm: number | null;
  /** Desvío estándar ponderado (Wh/km). */
  stdDevWhKm: number | null;
  /** Incertidumbre relativa (%) = desvío / promedio. */
  uncertaintyPct: number | null;
  /** Consumo estimado por el modelo para las condiciones de referencia. */
  modelWhKm: number | null;
  /** observed / model (acotado 0.5–2.0). */
  consumptionFactor: number | null;
  /** Consumo corregido del modelo (Wh/km), o el observado si no hay modelo. */
  calibratedWhKm: number | null;
  /** Autonomía equivalente con 648 Wh útiles y el consumo observado. */
  equivalentRangeKm: number | null;
  /** Factor de corrección de autonomía = modelWh / observed (acotado 0.5–2.0). */
  rangeFactor: number | null;
  /** Rango corregido para la estimación del modelo y su banda. */
  calibratedRangeKm: number | null;
  rangeLowKm: number | null;
  rangeHighKm: number | null;
}

function num(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) ? value : null;
}

function round1(value: number): number {
  return Math.round(value * 10) / 10;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

/** Parsea el CSV exportado por `tripsCalibrationCsv` (o filas simples distance_m,consumption_wh_km). */
export function parseCalibrationCsv(text: string): CalibrationRow[] {
  if (typeof text !== 'string' || !text.trim()) return [];
  const lines = text
    .replace(/^\uFEFF/, '')
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);
  if (lines.length < 2) return [];
  const split = (line: string): string[] => {
    const cells: string[] = [];
    let current = '';
    let quoted = false;
    for (let i = 0; i < line.length; i += 1) {
      const ch = line[i];
      if (quoted) {
        if (ch === '"') {
          if (line[i + 1] === '"') {
            current += '"';
            i += 1;
          } else quoted = false;
        } else current += ch;
      } else if (ch === '"') quoted = true;
      else if (ch === ',') {
        cells.push(current);
        current = '';
      } else current += ch;
    }
    cells.push(current);
    return cells;
  };
  const header = split(lines[0]).map((h) => h.toLowerCase().trim());
  const idxWh = header.findIndex((h) => h === 'consumption_wh_km' || h === 'consumptionwhkm' || h === 'wh_km');
  const idxDist = header.findIndex((h) => h === 'distance_m' || h === 'distancem' || h === 'dist_m');
  const idxStart = header.findIndex((h) => h === 'started_at' || h === 'startedat');
  if (idxWh < 0) return [];
  const rows: CalibrationRow[] = [];
  for (const line of lines.slice(1)) {
    const cells = split(line);
    const wh = Number(cells[idxWh]);
    const dist = idxDist >= 0 ? Number(cells[idxDist]) : 1000;
    if (!Number.isFinite(wh) || wh <= 0) continue;
    if (!Number.isFinite(dist) || dist < 50) continue;
    const row: CalibrationRow = { distanceM: dist, consumptionWhKm: wh };
    if (idxStart >= 0 && cells[idxStart]) {
      const t = Date.parse(cells[idxStart]);
      if (Number.isFinite(t)) row.startedAt = t;
    }
    rows.push(row);
  }
  return rows;
}

export function loadImportedCalibrationRows(): CalibrationRow[] {
  try {
    if (typeof localStorage === 'undefined') return [];
    const raw = localStorage.getItem(CALIBRATION_IMPORT_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is CalibrationRow =>
        Boolean(item) &&
        typeof (item as CalibrationRow).distanceM === 'number' &&
        typeof (item as CalibrationRow).consumptionWhKm === 'number' &&
        (item as CalibrationRow).distanceM >= 50 &&
        (item as CalibrationRow).consumptionWhKm > 0,
    );
  } catch {
    return [];
  }
}

export function saveImportedCalibrationRows(rows: CalibrationRow[]): boolean {
  try {
    if (typeof localStorage === 'undefined') return false;
    localStorage.setItem(CALIBRATION_IMPORT_KEY, JSON.stringify(rows.slice(0, 500)));
    return true;
  } catch {
    return false;
  }
}

export function clearImportedCalibrationRows(): void {
  try {
    if (typeof localStorage === 'undefined') return;
    localStorage.removeItem(CALIBRATION_IMPORT_KEY);
  } catch {
    // ignorar
  }
}

interface WeightedSample {
  whKm: number;
  km: number;
}

function collectSamples(trips: NativeTripSummary[], imported: CalibrationRow[]): WeightedSample[] {
  const samples: WeightedSample[] = [];
  const seenTrips = new Set<string>();
  for (const trip of Array.isArray(trips) ? trips : []) {
    const wh = num(trip?.consumptionWhKm);
    const dist = num(trip?.distanceM);
    if (wh === null || wh <= 0 || dist === null || dist < 50) continue;
    const startedAt = num(trip.startedAt) ?? 0;
    seenTrips.add(`${startedAt}|${Math.round(dist)}|${round1(wh)}`);
    samples.push({ whKm: wh, km: dist / 1000 });
  }
  for (const row of Array.isArray(imported) ? imported : []) {
    const wh = num(row?.consumptionWhKm);
    const dist = num(row?.distanceM);
    if (wh === null || wh <= 0 || dist === null || dist < 50) continue;
    const key = `${row.startedAt ?? 0}|${Math.round(dist)}|${round1(wh)}`;
    if (row.startedAt && seenTrips.has(key)) continue;
    samples.push({ whKm: wh, km: dist / 1000 });
  }
  return samples;
}

export function analyzeRangeCalibration(
  trips: NativeTripSummary[],
  imported: CalibrationRow[] = [],
  model?: { modelWhKm?: number | null; modelRangeKm?: number | null },
): RangeCalibrationReport {
  const samples = collectSamples(trips, imported);
  const totalKm = samples.reduce((sum, s) => sum + s.km, 0);
  const empty: RangeCalibrationReport = {
    samples: 0,
    totalKm: 0,
    observedWhKm: null,
    minWhKm: null,
    maxWhKm: null,
    stdDevWhKm: null,
    uncertaintyPct: null,
    modelWhKm: null,
    consumptionFactor: null,
    calibratedWhKm: null,
    equivalentRangeKm: null,
    rangeFactor: null,
    calibratedRangeKm: null,
    rangeLowKm: null,
    rangeHighKm: null,
  };
  if (samples.length === 0 || totalKm <= 0) return empty;

  const observedWhKm = samples.reduce((sum, s) => sum + s.whKm * s.km, 0) / totalKm;
  const values = samples.map((s) => s.whKm);
  const minWhKm = Math.min(...values);
  const maxWhKm = Math.max(...values);
  const variance = samples.reduce((sum, s) => sum + s.km * (s.whKm - observedWhKm) ** 2, 0) / totalKm;
  const stdDevWhKm = Math.sqrt(Math.max(0, variance));
  const uncertaintyPct = observedWhKm > 0 ? (stdDevWhKm / observedWhKm) * 100 : null;

  const modelWhKm = num(model?.modelWhKm);
  const consumptionFactor =
    modelWhKm !== null && modelWhKm > 0 ? clamp(observedWhKm / modelWhKm, 0.5, 2) : null;
  const rangeFactor =
    modelWhKm !== null && modelWhKm > 0 ? clamp(modelWhKm / observedWhKm, 0.5, 2) : null;
  const equivalentRangeKm = observedWhKm > 0 ? USEFUL_PACK_WH / observedWhKm : null;

  let calibratedRangeKm: number | null = null;
  let rangeLowKm: number | null = null;
  let rangeHighKm: number | null = null;
  const modelRangeKm = num(model?.modelRangeKm);
  if (modelRangeKm !== null && rangeFactor !== null) {
    calibratedRangeKm = round1(modelRangeKm * rangeFactor);
    const spread = Math.max(0.05, uncertaintyPct !== null ? uncertaintyPct / 100 : 0.05);
    rangeLowKm = round1(Math.max(0, calibratedRangeKm * (1 - spread)));
    rangeHighKm = round1(calibratedRangeKm * (1 + spread));
  }

  return {
    samples: samples.length,
    totalKm: Math.round(totalKm * 10) / 10,
    observedWhKm: Math.round(observedWhKm * 100) / 100,
    minWhKm: Math.round(minWhKm * 100) / 100,
    maxWhKm: Math.round(maxWhKm * 100) / 100,
    stdDevWhKm: Math.round(stdDevWhKm * 100) / 100,
    uncertaintyPct: uncertaintyPct !== null ? Math.round(uncertaintyPct * 10) / 10 : null,
    modelWhKm: modelWhKm !== null ? Math.round(modelWhKm * 100) / 100 : null,
    consumptionFactor,
    calibratedWhKm: modelWhKm !== null ? Math.round(modelWhKm * (consumptionFactor ?? 1) * 100) / 100 : Math.round(observedWhKm * 100) / 100,
    equivalentRangeKm: equivalentRangeKm !== null ? round1(equivalentRangeKm) : null,
    rangeFactor,
    calibratedRangeKm,
    rangeLowKm,
    rangeHighKm,
  };
}

/** Aplica la calibración a una autonomía estimada por el modelo físico. */
export function calibrateModelRange(
  modelRangeKm: number,
  report: RangeCalibrationReport,
): { rangeKm: number; lowKm: number; highKm: number; calibrated: boolean } {
  const base = Math.max(0, Number.isFinite(modelRangeKm) ? modelRangeKm : 0);
  if (!report.rangeFactor || report.observedWhKm === null) {
    return { rangeKm: base, lowKm: base, highKm: base, calibrated: false };
  }
  const rangeKm = base * report.rangeFactor;
  const spread = Math.max(0.05, (report.uncertaintyPct ?? 5) / 100);
  return {
    rangeKm,
    lowKm: Math.max(0, rangeKm * (1 - spread)),
    highKm: rangeKm * (1 + spread),
    calibrated: true,
  };
}
