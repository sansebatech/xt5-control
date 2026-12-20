/** Modo de bajo consumo medible: preferencias y política adaptativa de GPS/BLE. */

export const LOW_POWER_KEY = 'xt5.lowPower.v1';

export interface LowPowerPrefs {
  enabled: boolean;
}

export const DEFAULT_LOW_POWER_PREFS: LowPowerPrefs = { enabled: false };

export function loadLowPowerPrefs(): LowPowerPrefs {
  try {
    if (typeof localStorage === 'undefined') return { ...DEFAULT_LOW_POWER_PREFS };
    const raw = localStorage.getItem(LOW_POWER_KEY);
    if (!raw) return { ...DEFAULT_LOW_POWER_PREFS };
    const parsed = JSON.parse(raw) as Partial<LowPowerPrefs>;
    return { enabled: parsed?.enabled === true };
  } catch {
    return { ...DEFAULT_LOW_POWER_PREFS };
  }
}

export function saveLowPowerPrefs(prefs: LowPowerPrefs): void {
  try {
    if (typeof localStorage === 'undefined') return;
    localStorage.setItem(LOW_POWER_KEY, JSON.stringify({ enabled: prefs.enabled === true }));
  } catch {
    // ignorar
  }
}

/**
 * Política de frecuencia (idéntica a la que usa el servicio nativo en
 * Xt5LowPower.java): en modo normal GPS 1 Hz en movimiento; en bajo consumo
 * 1,5 s en movimiento y 5 s detenido, y escaneo BLE de bajo consumo fuera de viaje.
 */
export const LOW_POWER_POLICY = {
  normal: { gpsIntervalMs: 1000, gpsDistanceM: 1.5, networkIntervalMs: 4000, networkDistanceM: 8 },
  lowMoving: { gpsIntervalMs: 1500, gpsDistanceM: 2.5, networkIntervalMs: 8000, networkDistanceM: 15 },
  lowStopped: { gpsIntervalMs: 5000, gpsDistanceM: 6, networkIntervalMs: 15000, networkDistanceM: 25 },
  bleIdleScanMode: 'low_power' as const,
  bleActiveScanMode: 'low_latency' as const,
  bleScanWindowMs: 512,
  bleScanRestMs: 2048,
} as const;

export interface GpsPolicyInput {
  lowPower: boolean;
  /** true si el viaje está activo y en movimiento (velocidad > 0,8 km/h). */
  moving: boolean;
}

export function gpsPolicyFor(input: GpsPolicyInput): {
  gpsIntervalMs: number;
  gpsDistanceM: number;
  networkIntervalMs: number;
  networkDistanceM: number;
} {
  if (!input.lowPower) return { ...LOW_POWER_POLICY.normal };
  return input.moving ? { ...LOW_POWER_POLICY.lowMoving } : { ...LOW_POWER_POLICY.lowStopped };
}

/** Comando sugerido para medir consumo real con adb cuando haya teléfono. */
export const BATTERYSTATS_COMMAND =
  'adb shell dumpsys batterystats --reset && adb shell dumpsys batterystats > batterystats.txt';
