/**
 * Salud real de la batería a partir de los viajes guardados (APK / PC).
 * Todo es una ESTIMACIÓN honesta: consumo medio ponderado por km, autonomía
 * equivalente con 648 Wh útiles (720 Wh × 90 %) y salud del pack por caída de
 * voltaje bajo carga comparada con una curva OCV aproximada de 13 celdas.
 */

export const USEFUL_PACK_WH = 720 * 0.9; // 648 Wh útiles
const PACK_SERIES_CELLS = 13;
const CELL_EMPTY_V = 3.3;
const CELL_FULL_V = 4.2;
/** Caída de voltaje tolerada bajo carga moderada (≈0,18 V por celda). */
const SAG_ALLOWANCE_V = 2.4;
/** Puntos porcentuales de salud que se descuentan por cada volt de caída extra. */
const SAG_PENALTY_PER_V = 4;

export interface BatteryTripLike {
  id?: number;
  startedAt?: number;
  endedAt?: number;
  distanceM?: number;
  durationS?: number;
  avgSpeedKmh?: number;
  startBatteryPct?: number | null;
  endBatteryPct?: number | null;
  batteryUsedPct?: number | null;
  startVoltageV?: number | null;
  endVoltageV?: number | null;
  minVoltageV?: number | null;
  consumptionWhKm?: number | null;
}

export interface BatteryTrendPoint {
  id: number | string;
  at: number;
  whKm: number;
  rangeKm: number;
}

export interface BatteryHealthReport {
  totalTrips: number;
  totalKm: number;
  /** Viajes con consumo válido (distancia y Wh/km). */
  consumptionSamples: number;
  /** Consumo real promedio ponderado por distancia (Wh/km). */
  avgConsumptionWhKm: number | null;
  /** Autonomía equivalente = 648 Wh útiles ÷ consumo promedio. */
  equivalentRangeKm: number | null;
  /** Último viaje con consumo válido. */
  latestWhKm: number | null;
  trend: BatteryTrendPoint[];
  /** Salud estimada del pack (50–100 %), o null si no hay voltajes suficientes. */
  packHealthPct: number | null;
  healthSamples: number;
}

function num(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) ? value : null;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

/** Curva OCV aproximada del pack de 13 celdas (48 V nominal) según porcentaje de carga. */
export function packOcvV(pct: number): number {
  return PACK_SERIES_CELLS * (CELL_EMPTY_V + (CELL_FULL_V - CELL_EMPTY_V) * (clamp(pct, 0, 100) / 100));
}

/**
 * Salud estimada de un viaje: compara el voltaje mínimo bajo carga con el OCV
 * esperado al porcentaje más bajo alcanzado. Es conservadora: no premia por
 * encima de 100 % y castiga la caída extra de voltaje.
 */
export function estimateTripPackHealthPct(trip: BatteryTripLike): number | null {
  const minV = num(trip.minVoltageV);
  if (minV === null || minV <= 0) return null;
  const endPct = num(trip.endBatteryPct);
  const startPct = num(trip.startBatteryPct);
  const usedPct = num(trip.batteryUsedPct);
  let lowPct: number | null = endPct;
  if (lowPct === null && startPct !== null && usedPct !== null) lowPct = startPct - usedPct;
  if (lowPct === null) lowPct = startPct;
  if (lowPct === null) return null;

  const expectedOcv = packOcvV(lowPct);
  const sagV = Math.max(0, expectedOcv - minV);
  const penalty = Math.max(0, sagV - SAG_ALLOWANCE_V) * SAG_PENALTY_PER_V;
  return clamp(100 - penalty, 50, 100);
}

export function analyzeBatteryHealth(trips: BatteryTripLike[]): BatteryHealthReport {
  const list = Array.isArray(trips) ? trips.filter(Boolean) : [];
  const totalKm = list.reduce((sum, trip) => sum + Math.max(0, num(trip.distanceM) ?? 0) / 1000, 0);

  const withConsumption = list
    .map((trip) => {
      const distanceM = num(trip.distanceM) ?? 0;
      const whKm = num(trip.consumptionWhKm);
      if (whKm === null || whKm <= 0 || distanceM < 50) return null;
      const km = distanceM / 1000;
      const at = num(trip.endedAt) ?? num(trip.startedAt) ?? 0;
      return { trip, km, whKm, at };
    })
    .filter((item): item is { trip: BatteryTripLike; km: number; whKm: number; at: number } => item !== null)
    .sort((a, b) => a.at - b.at);

  const weightedKm = withConsumption.reduce((sum, item) => sum + item.km, 0);
  const weightedWh = withConsumption.reduce((sum, item) => sum + item.km * item.whKm, 0);
  const avgConsumptionWhKm = weightedKm > 0 ? weightedWh / weightedKm : null;
  const equivalentRangeKm =
    avgConsumptionWhKm !== null && avgConsumptionWhKm > 0 ? USEFUL_PACK_WH / avgConsumptionWhKm : null;

  const trend: BatteryTrendPoint[] = withConsumption.map((item) => ({
    id: item.trip.id ?? item.at,
    at: item.at,
    whKm: Number(item.whKm.toFixed(1)),
    rangeKm: Number((USEFUL_PACK_WH / item.whKm).toFixed(1)),
  }));

  let healthWeight = 0;
  let healthSum = 0;
  let healthSamples = 0;
  for (const trip of list) {
    const health = estimateTripPackHealthPct(trip);
    if (health === null) continue;
    const km = Math.max(0.2, (num(trip.distanceM) ?? 0) / 1000);
    healthWeight += km;
    healthSum += health * km;
    healthSamples += 1;
  }
  const packHealthPct = healthSamples > 0 && healthWeight > 0 ? Math.round(healthSum / healthWeight) : null;

  return {
    totalTrips: list.length,
    totalKm,
    consumptionSamples: withConsumption.length,
    avgConsumptionWhKm,
    equivalentRangeKm,
    latestWhKm: withConsumption.length > 0 ? withConsumption[withConsumption.length - 1].whKm : null,
    trend,
    packHealthPct,
    healthSamples,
  };
}
