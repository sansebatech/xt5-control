import type { ScooterSettings } from '../types';
import { MODEL, XT5_SPECS } from './scooter';
import { estimateCruiseRange } from './range';

export const DEFAULT_RESERVE_PCT = MODEL.reservePct;
export const MIN_RESERVE_PCT = 5;
export const MAX_RESERVE_PCT = 40;

export function clampReservePct(value: unknown): number {
  const n = Number(value);
  if (!Number.isFinite(n)) return DEFAULT_RESERVE_PCT;
  return Math.min(MAX_RESERVE_PCT, Math.max(MIN_RESERVE_PCT, Math.round(n)));
}

export function reservePctOf(settings: Partial<Pick<ScooterSettings, 'reservePct'>>): number {
  return settings.reservePct === undefined ? DEFAULT_RESERVE_PCT : clampReservePct(settings.reservePct);
}

export interface ReserveEvaluation {
  reservePct: number;
  endPct: number;
  /** true si la batería final alcanza para llegar (endPct >= 0). */
  feasible: boolean;
  /** true si queda por debajo de la reserva configurada. */
  belowReserve: boolean;
  /** Puntos porcentuales que faltan para llegar a la reserva (0 si cumple). */
  shortfallPct: number;
}

export function evaluateReserve(endPct: number, reservePctInput?: number): ReserveEvaluation {
  const reservePct = reservePctInput === undefined ? DEFAULT_RESERVE_PCT : clampReservePct(reservePctInput);
  const end = Number.isFinite(endPct) ? endPct : 0;
  const feasible = end >= 0;
  const belowReserve = end < reservePct;
  return {
    reservePct,
    endPct: end,
    feasible,
    belowReserve,
    shortfallPct: belowReserve ? Math.max(0, reservePct - end) : 0,
  };
}

export interface SavingsModeEstimate {
  speedKmh: number;
  consumptionWhPerKm: number;
  rangeKm: number;
  energyForRouteWh: number;
  batteryUsedPct: number;
  endBatteryPct: number;
  feasible: boolean;
  meetsReserve: boolean;
}

export interface SavingsComparison {
  distanceM: number;
  reservePct: number;
  currentSpeedCapKmh: number;
  currentEndBatteryPct: number;
  /** Estimaciones aproximadas en llano para 15, 25 y (si aplica) el tope actual. */
  modes: SavingsModeEstimate[];
  recommendation: 'ok' | 'slow-down';
}

function estimateMode(speedKmh: number, distanceM: number, settings: ScooterSettings, reservePct: number): SavingsModeEstimate {
  const totalMassKg = XT5_SPECS.scooterMassKg + settings.riderKg + settings.cargoKg;
  const cruise = estimateCruiseRange({
    speedKmh,
    motors: 2,
    totalMassKg,
    batteryPct: settings.batteryPct,
    batteryHealthPct: settings.batteryHealthPct,
    temperatureC: 20,
  });
  const km = Math.max(0, distanceM) / 1000;
  const energyForRouteWh = cruise.consumptionWhPerKm * km;
  const batteryUsedPct = cruise.usableWh > 0 ? (energyForRouteWh / cruise.usableWh) * 100 : 0;
  const endBatteryPct = settings.batteryPct - batteryUsedPct;
  return {
    speedKmh,
    consumptionWhPerKm: cruise.consumptionWhPerKm,
    rangeKm: cruise.rangeKm,
    energyForRouteWh,
    batteryUsedPct,
    endBatteryPct,
    feasible: endBatteryPct >= 0,
    meetsReserve: endBatteryPct >= reservePct,
  };
}

/**
 * Comparación aproximada de consumo entre modos (D 15, limitador 25 y el tope
 * actual si es distinto) usando el modelo físico en llano. Sirve para el
 * bloque "Ahorro" de los resultados offline.
 */
export function computeSavingsComparison(args: {
  distanceM: number;
  settings: ScooterSettings;
  /** Batería final real del cálculo, si ya se conoce. */
  endBatteryPct?: number;
}): SavingsComparison {
  const { distanceM, settings } = args;
  const reservePct = reservePctOf(settings);
  const cap = Number.isFinite(settings.speedCapKmh) ? settings.speedCapKmh : 25;
  const speeds = Array.from(new Set([15, 25, cap])).sort((a, b) => a - b);
  const modes = speeds.map((speed) => estimateMode(speed, distanceM, settings, reservePct));
  const currentMode = modes.find((mode) => mode.speedKmh === cap) ?? estimateMode(cap, distanceM, settings, reservePct);
  const currentEnd = args.endBatteryPct !== undefined && Number.isFinite(args.endBatteryPct) ? args.endBatteryPct : currentMode.endBatteryPct;
  const recommendation: SavingsComparison['recommendation'] = currentEnd < reservePct ? 'slow-down' : 'ok';
  return {
    distanceM: Math.max(0, distanceM),
    reservePct,
    currentSpeedCapKmh: cap,
    currentEndBatteryPct: currentEnd,
    modes,
    recommendation,
  };
}
