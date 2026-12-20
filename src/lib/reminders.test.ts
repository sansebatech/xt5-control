import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  buildReminders,
  estimateChargeMinutes,
  formatChargeDuration,
  parkingBatteryWarning,
} from './reminders';
import {
  AUTO_RECONNECT_KEY,
  loadAutoReconnectPrefs,
  saveAutoReconnectPrefs,
  shouldAutoReconnect,
} from './autoConnect';
import { BATTERYSTATS_COMMAND, gpsPolicyFor, loadLowPowerPrefs, saveLowPowerPrefs } from './lowPower';

function makeStorage() {
  const map = new Map<string, string>();
  return {
    getItem: (k: string) => (map.has(k) ? (map.get(k) as string) : null),
    setItem: (k: string, v: string) => void map.set(k, String(v)),
    removeItem: (k: string) => void map.delete(k),
  };
}

beforeEach(() => {
  vi.stubGlobal('localStorage', makeStorage());
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('reminders', () => {
  it('avisa batería baja al estacionar', () => {
    expect(parkingBatteryWarning({ lat: -34, lon: -58, accuracyM: 5, savedAt: 1, batteryPct: 12 })).toEqual({
      low: true,
      pct: 12,
    });
    expect(parkingBatteryWarning({ lat: -34, lon: -58, accuracyM: 5, savedAt: 1, batteryPct: 55 }).low).toBe(false);
    expect(parkingBatteryWarning(null).low).toBe(false);
  });

  it('estima el tiempo de carga al 100 % y lo formatea', () => {
    // 720 Wh * 0.72 = 518.4 Wh / 100 W = 5.184 h = 311 min
    expect(estimateChargeMinutes(28)).toBe(311);
    expect(estimateChargeMinutes(100)).toBe(0);
    expect(estimateChargeMinutes(null)).toBeNull();
    expect(formatChargeDuration(125, 'es')).toBe('2 h 5 min');
    expect(formatChargeDuration(45, 'en')).toBe('45 min');
    expect(formatChargeDuration(120, 'en')).toBe('2 h');
  });

  it('arma recordatorios de carga y mantenimiento según odómetro', () => {
    const reminders = buildReminders({
      parking: { lat: -34, lon: -58, accuracyM: 5, savedAt: 1, batteryPct: 10 },
      batteryPct: 50,
      odometerKm: 330,
      maintenance: [
        { id: 'm1', title: 'Cubiertas', type: 'tires', odometerKm: 160, date: '2026-01-01', note: '' },
        { id: 'm2', title: 'Pastillas', type: 'brakes', odometerKm: 20, date: '2026-01-01', note: '' },
      ],
    });
    expect(reminders.map((r) => r.kind)).toEqual(['battery-low', 'charge', 'maintenance', 'maintenance']);
    // 160 + 150 = 310 => cubiertas vencidas por 20 km; 20 + 300 = 320 => frenos vencidos por 10 km
    expect(reminders[2].vars.km).toBe(20);
    expect(reminders[3].key).toBe('reminders.maintOverdue.brakes');
    expect(reminders[3].vars.km).toBe(10);
  });

  it('no inventa recordatorios de mantenimiento sin servicios registrados', () => {
    const reminders = buildReminders({
      parking: null,
      batteryPct: 100,
      odometerKm: 500,
      maintenance: [],
    });
    expect(reminders).toEqual([]);
  });
});

describe('autoConnect', () => {
  it('persiste la intención de reconexión', () => {
    expect(loadAutoReconnectPrefs().enabled).toBe(false);
    saveAutoReconnectPrefs(true, 1234);
    expect(loadAutoReconnectPrefs()).toEqual({ enabled: true, updatedAt: 1234 });
    expect(JSON.parse(localStorage.getItem(AUTO_RECONNECT_KEY) as string).enabled).toBe(true);
    saveAutoReconnectPrefs(false);
    expect(loadAutoReconnectPrefs().enabled).toBe(false);
  });

  it('reintenta solo si el usuario quiere, no es demo y no hay conexión en curso', () => {
    const base = { prefs: { enabled: true, updatedAt: 1 }, status: 'disconnected', demo: false, manuallyStopped: false, native: true };
    expect(shouldAutoReconnect(base)).toBe(true);
    expect(shouldAutoReconnect({ ...base, prefs: { enabled: false, updatedAt: 1 } })).toBe(false);
    expect(shouldAutoReconnect({ ...base, demo: true })).toBe(false);
    expect(shouldAutoReconnect({ ...base, manuallyStopped: true })).toBe(false);
    expect(shouldAutoReconnect({ ...base, status: 'connecting' })).toBe(false);
    expect(shouldAutoReconnect({ ...base, status: 'reconnecting' })).toBe(false);
    expect(shouldAutoReconnect({ ...base, status: 'connected' })).toBe(false);
  });
});

describe('lowPower', () => {
  it('elige la frecuencia GPS adaptativa según modo y movimiento', () => {
    expect(gpsPolicyFor({ lowPower: false, moving: true }).gpsIntervalMs).toBe(1000);
    expect(gpsPolicyFor({ lowPower: true, moving: true })).toMatchObject({ gpsIntervalMs: 1500, gpsDistanceM: 2.5 });
    expect(gpsPolicyFor({ lowPower: true, moving: false })).toMatchObject({ gpsIntervalMs: 5000, gpsDistanceM: 6 });
  });

  it('persiste la preferencia de bajo consumo', () => {
    expect(loadLowPowerPrefs().enabled).toBe(false);
    saveLowPowerPrefs({ enabled: true });
    expect(loadLowPowerPrefs().enabled).toBe(true);
    expect(BATTERYSTATS_COMMAND).toContain('batterystats');
  });
});
