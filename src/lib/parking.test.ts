import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  PARKING_KEY,
  clearParking,
  formatParkingElapsed,
  isParkingBatteryLow,
  loadParking,
  loadParkingPrefs,
  normalizeParking,
  parkingAgeMinutes,
  parkingDirectionsUrl,
  parkingWatchOptions,
  saveParking,
  saveParkingPrefs,
} from './parking';

function makeStorage() {
  const map = new Map<string, string>();
  return {
    getItem: (key: string) => (map.has(key) ? (map.get(key) as string) : null),
    setItem: (key: string, value: string) => {
      map.set(key, String(value));
    },
    removeItem: (key: string) => {
      map.delete(key);
    },
  };
}

let storage: ReturnType<typeof makeStorage>;

beforeEach(() => {
  storage = makeStorage();
  vi.stubGlobal('localStorage', storage);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('parking', () => {
  it('guarda, carga y borra la ubicación exacta del scooter', () => {
    const saved = saveParking({
      lat: -37.321987,
      lon: -59.133123,
      accuracyM: 6.24,
      savedAt: 1_700_000_000_000,
      name: 'Plaza',
      address: 'Av. Siempre Viva 742',
      batteryPct: 73.4,
    });
    expect(saved).not.toBeNull();
    expect(saved?.lat).toBe(-37.321987);
    expect(saved?.lon).toBe(-59.133123);
    expect(saved?.accuracyM).toBe(6.2);
    expect(saved?.batteryPct).toBe(73);
    expect(JSON.parse(storage.getItem(PARKING_KEY) as string).name).toBe('Plaza');

    const loaded = loadParking();
    expect(loaded).toEqual(saved);

    clearParking();
    expect(loadParking()).toBeNull();
    expect(storage.getItem(PARKING_KEY)).toBeNull();
  });

  it('valida coordenadas, tiempo y precisión', () => {
    expect(normalizeParking(null)).toBeNull();
    expect(normalizeParking({ lat: 0, lon: 0, accuracyM: 5, savedAt: 1 })).toBeNull();
    expect(normalizeParking({ lat: 120, lon: 10, accuracyM: 5, savedAt: 1 })).toBeNull();
    expect(normalizeParking({ lat: -34, lon: 10, accuracyM: 5, savedAt: 0 })).toBeNull();
    expect(normalizeParking({ lat: -34, lon: 10, accuracyM: -3, savedAt: 1 })?.accuracyM).toBe(0);
    expect(normalizeParking({ lat: -34, lon: 10, savedAt: 1 })?.accuracyM).toBe(0);
    expect(saveParking({ lat: 91, lon: 0, accuracyM: 1 })).toBeNull();
  });

  it('formatea el tiempo transcurrido en español e inglés', () => {
    const now = 1_700_000_000_000;
    expect(formatParkingElapsed(now - 20_000, now, 'es')).toBe('recién');
    expect(formatParkingElapsed(now - 5 * 60_000, now, 'es')).toBe('hace 5 min');
    expect(formatParkingElapsed(now - 130 * 60_000, now, 'es')).toBe('hace 2 h 10 min');
    expect(formatParkingElapsed(now - 26 * 3600_000, now, 'es')).toBe('hace 1 d 2 h');
    expect(formatParkingElapsed(now - 20_000, now, 'en')).toBe('just now');
    expect(formatParkingElapsed(now - 5 * 60_000, now, 'en')).toBe('5 min ago');
    expect(formatParkingElapsed(now - 125 * 60_000, now, 'en')).toBe('2 h 5 min ago');
    expect(parkingAgeMinutes(now - 7 * 60_000, now)).toBe(7);
    expect(parkingAgeMinutes(now + 60_000, now)).toBe(0);
  });

  it('arma enlaces de mapa y cómo llegar', () => {
    expect(parkingDirectionsUrl({ lat: -34.6, lon: -58.4 })).toContain('destination=-34.6,-58.4');
    expect(parkingDirectionsUrl({ lat: -34.6, lon: -58.4 })).toContain('travelmode=two-wheeler');
  });

  it('avisa batería baja al estacionar solo con lectura baja', () => {
    expect(isParkingBatteryLow({ batteryPct: 15 })).toBe(true);
    expect(isParkingBatteryLow({ batteryPct: 20 })).toBe(true);
    expect(isParkingBatteryLow({ batteryPct: 21 })).toBe(false);
    expect(isParkingBatteryLow({ batteryPct: null })).toBe(false);
    expect(isParkingBatteryLow(null)).toBe(false);
  });

  it('vigilancia opcional: solo se arma si la preferencia está activada', () => {
    expect(loadParkingPrefs()).toEqual({ armWatch: false });
    const timing = {
      notifyUnlock: true,
      notifyDisconnect: true,
      notifyVoltage: true,
      notifyRssi: false,
      disconnectDelayS: 12,
      voltageDropV: 0.3,
      rssiThresholdDbm: -88,
    };
    expect(parkingWatchOptions({ armWatch: false }, timing, 'es')).toBeNull();
    saveParkingPrefs({ armWatch: true });
    expect(loadParkingPrefs().armWatch).toBe(true);
    expect(parkingWatchOptions({ armWatch: true }, timing, 'en')).toMatchObject({ lang: 'en', notifyRssi: false });
  });
});
