import { MODEL, XT5_SPECS, airDensity, capacityFactor, coldRollingFactor } from './scooter';

/**
 * Estimador rápido de autonomía para el XT5 usando el mismo modelo físico que
 * el planificador: llano, sin viento y a velocidad constante.
 * Las entradas son cosas fáciles de saber: batería restante, 1 o 2 motores,
 * velocidad aproximada, peso total y salud de batería.
 */

export type MotorCount = 1 | 2;

export interface CruiseRangeInput {
  speedKmh: number;
  motors: MotorCount;
  totalMassKg: number;
  batteryPct: number;
  batteryHealthPct: number;
  temperatureC?: number;
}

export interface CruiseRangeEstimate {
  requestedSpeedKmh: number;
  /** Velocidad que realmente se sostiene en llano con los motores elegidos. */
  effectiveSpeedKmh: number;
  limitedByMotor: boolean;
  maxSustainableSpeedKmh: number;
  /** Consumo de crucero derivado, en Wh/km. */
  consumptionWhPerKm: number;
  cruisePowerW: number;
  usableWh: number;
  availableWh: number;
  rangeKm: number;
  durationS: number;
}

const G = 9.81;
const DEFAULT_TEMP_C = 20;

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

/** Potencia nominal de los motores activos: 800 W por motor (XT5 Dual Pro). */
export function motorPeakPowerW(motors: MotorCount): number {
  return (XT5_SPECS.motorPowerW / 2) * motors;
}

/** Resistencia total en llano: rodadura + aerodinámica. */
function flatResistanceN(speedMs: number, totalMassKg: number, temperatureC: number): number {
  const crr = MODEL.crr * coldRollingFactor(temperatureC);
  const rho = airDensity(temperatureC);
  return totalMassKg * G * crr + 0.5 * rho * MODEL.cdaM2 * speedMs * speedMs;
}

/** Velocidad máxima sostenible en llano con la potencia disponible, tope 50 km/h. */
export function maxSustainableSpeedKmh(
  motors: MotorCount,
  totalMassKg: number,
  temperatureC = DEFAULT_TEMP_C,
): number {
  const mass = Math.max(1, totalMassKg);
  const maxMechW = motorPeakPowerW(motors) * MODEL.efficiency;
  const topMs = XT5_SPECS.topSpeedKmh / 3.6;
  if (flatResistanceN(topMs, mass, temperatureC) * topMs <= maxMechW) return XT5_SPECS.topSpeedKmh;

  let lo = 0;
  let hi = topMs;
  for (let i = 0; i < 32; i += 1) {
    const mid = (lo + hi) / 2;
    if (flatResistanceN(mid, mass, temperatureC) * mid > maxMechW) hi = mid;
    else lo = mid;
  }
  return lo * 3.6;
}

export function estimateCruiseRange(input: CruiseRangeInput): CruiseRangeEstimate {
  const temperatureC = input.temperatureC ?? DEFAULT_TEMP_C;
  const requestedSpeedKmh = clamp(
    Number.isFinite(input.speedKmh) ? input.speedKmh : 25,
    1,
    XT5_SPECS.topSpeedKmh,
  );
  const motors: MotorCount = input.motors === 1 ? 1 : 2;
  const totalMassKg = Math.max(1, input.totalMassKg);
  const batteryPct = clamp(Number.isFinite(input.batteryPct) ? input.batteryPct : 0, 0, 100);
  const healthPct = clamp(Number.isFinite(input.batteryHealthPct) ? input.batteryHealthPct : 100, 0, 100);

  const maxSustainable = maxSustainableSpeedKmh(motors, totalMassKg, temperatureC);
  const effectiveSpeedKmh = Math.min(requestedSpeedKmh, maxSustainable);
  const limitedByMotor = requestedSpeedKmh > maxSustainable + 0.05;

  const speedMs = effectiveSpeedKmh / 3.6;
  const mechW = flatResistanceN(speedMs, totalMassKg, temperatureC) * speedMs;
  const motorElectricW = mechW / MODEL.efficiency;
  const cruisePowerW = motorElectricW + MODEL.auxPowerW;
  const consumptionWhPerKm = cruisePowerW / effectiveSpeedKmh;

  const usableWh =
    XT5_SPECS.nominalWh * MODEL.usableFraction * (healthPct / 100) * capacityFactor(temperatureC);
  const availableWh = usableWh * (batteryPct / 100);
  const rangeKm = consumptionWhPerKm > 0 ? availableWh / consumptionWhPerKm : 0;
  const durationS = rangeKm > 0 && effectiveSpeedKmh > 0 ? (rangeKm / effectiveSpeedKmh) * 3600 : 0;

  return {
    requestedSpeedKmh,
    effectiveSpeedKmh,
    limitedByMotor,
    maxSustainableSpeedKmh: maxSustainable,
    consumptionWhPerKm,
    cruisePowerW,
    usableWh,
    availableWh,
    rangeKm,
    durationS,
  };
}
