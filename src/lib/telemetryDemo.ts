import { XT5_SPECS } from './scooter';
import { buildFrame } from './telemetry';

/**
 * Simulador de un viaje en XT5 para probar la telemetría sin el monopatín.
 * Genera tramas con el mismo formato y CRC que el EROBOT y las alimenta por
 * el mismo camino que las notificaciones reales.
 */

export interface DemoRideState {
  elapsedS: number;
  distanceKm: number;
  energyUsedWh: number;
}

export const DEMO_START_ODOMETER_KM = 386.1;
export const DEMO_START_BATTERY_PCT = 87;
export const DEMO_MAX_SPEED_KMH = 50;
export const DEMO_TICK_MS = 1000;

const DEMO_CYCLE_S = 90;
const DEMO_CONSUMPTION_WH_PER_KM = 18;
const DEMO_AUX_POWER_W = 30;

export function createDemoRide(): DemoRideState {
  return { elapsedS: 0, distanceKm: 0, energyUsedWh: 0 };
}

/** Perfil de velocidad del viaje simulado: acelera, cruza, frena en un semáforo y retoma. */
export function demoSpeedKmh(tS: number): number {
  const t = ((tS % DEMO_CYCLE_S) + DEMO_CYCLE_S) % DEMO_CYCLE_S;
  if (t < 5) return (t / 5) * 22;
  if (t < 30) return 22 + 2 * Math.sin(t * 0.5);
  if (t < 35) return Math.max(0, 22 * (1 - (t - 30) / 5));
  if (t < 39) return 0;
  if (t < 45) return ((t - 39) / 6) * 26;
  if (t < 70) return 26 + 1.5 * Math.sin(t * 0.4);
  if (t < 76) return Math.max(0, 26 * (1 - (t - 70) / 6));
  return 0;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

export function stepDemoRide(prev: DemoRideState, dtS: number): { state: DemoRideState; frames: number[][] } {
  const dt = Math.max(0, dtS);
  const elapsedS = prev.elapsedS + dt;
  const speedKmh = demoSpeedKmh(elapsedS);
  const distanceKm = prev.distanceKm + (speedKmh * dt) / 3600;
  const deltaKm = distanceKm - prev.distanceKm;
  const energyUsedWh =
    prev.energyUsedWh + deltaKm * DEMO_CONSUMPTION_WH_PER_KM + (DEMO_AUX_POWER_W * dt) / 3600;

  const rawBatteryPct = DEMO_START_BATTERY_PCT - (energyUsedWh / XT5_SPECS.nominalWh) * 100;
  const batteryPct = clamp(rawBatteryPct, 5, 100);
  const battery = Math.round(batteryPct);

  const temp1 = 29 + Math.round(speedKmh / 6);
  const temp2 = 28 + Math.round(speedKmh / 10);

  // Info1 (0x20): batería, velocidad 10 bits, límite, temperaturas y estados.
  const info1 = new Array<number>(18).fill(0);
  const speedRaw = Math.round(speedKmh * 10);
  info1[0] = 0x00; // luces apagadas
  info1[1] = 0x02; // desbloqueado, sin freno, sin cruise (bit fijo 0x02)
  info1[2] = 0x00;
  info1[3] = battery;
  info1[4] = speedRaw & 0xff;
  info1[7] = DEMO_MAX_SPEED_KMH;
  info1[8] = (speedRaw >> 8) & 0x03;
  // El XT5 arranca en Caminar (0); a los 2 s la demo pasa a S para simular el viaje.
  info1[10] = elapsedS <= 1.5 ? 0x00 : 0x03;
  info1[11] = 0x00; // zero start activado, sin cruise espejado
  info1[12] = temp1;
  info1[13] = temp2;
  info1[14] = 0x08;
  info1[15] = 0x01;
  info1[16] = 0x10;
  info1[17] = 0x08;

  // Info2 (0x21): voltaje y lectura acumulada; el byte 8 queda fijo como en el XT5 real.
  const info2 = new Array<number>(19).fill(0);
  const voltageRaw = Math.round((42 + (batteryPct / 100) * (54.6 - 42)) * 100);
  const odometerRaw = Math.round((DEMO_START_ODOMETER_KM + distanceKm) * 10);
  info2[2] = voltageRaw & 0xff;
  info2[3] = (voltageRaw >> 8) & 0xff;
  info2[8] = 0x2a;
  info2[14] = odometerRaw & 0xff;
  info2[15] = (odometerRaw >> 8) & 0xff;

  const frames: number[][] = [buildFrame(0x20, info1), buildFrame(0x21, info2)];
  // El heartbeat Info3 se emite al arrancar (para poblar "Estado" enseguida) y luego cada 5 s.
  if (Math.round(elapsedS) <= 1 || Math.round(elapsedS) % 5 === 0) {
    frames.push(buildFrame(0x22, [0x01], [0x03, 0x01]));
  }

  return {
    state: { elapsedS, distanceKm, energyUsedWh },
    frames,
  };
}
