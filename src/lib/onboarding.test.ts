import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  loadSetupDone,
  markSetupDone,
  parseWeightSetup,
  SETUP_DONE_KEY,
} from './onboarding';

function makeStorage() {
  const map = new Map<string, string>();
  return {
    getItem: (key: string) => (map.has(key) ? (map.get(key) as string) : null),
    setItem: (key: string, value: string) => void map.set(key, String(value)),
    removeItem: (key: string) => void map.delete(key),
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

describe('configuración inicial de peso y equipaje', () => {
  it('guarda el peso y equipaje con decimales y redondea', () => {
    expect(parseWeightSetup('78,4', '6')).toEqual({ ok: true, riderKg: 78, cargoKg: 6 });
    expect(parseWeightSetup(90, 0)).toEqual({ ok: true, riderKg: 90, cargoKg: 0 });
    expect(parseWeightSetup(115, 5)).toEqual({ ok: true, riderKg: 115, cargoKg: 5 });
  });

  it('rechaza valores vacíos, fuera de rango o que superan la carga máxima', () => {
    expect(parseWeightSetup('', '5').errorKey).toBe('setup.errorWeight');
    expect(parseWeightSetup('30', '5').errorKey).toBe('setup.errorWeight');
    expect(parseWeightSetup('140', '5').errorKey).toBe('setup.errorWeight');
    expect(parseWeightSetup('75', '-1').errorKey).toBe('setup.errorCargo');
    expect(parseWeightSetup('75', '35').errorKey).toBe('setup.errorCargo');
    expect(parseWeightSetup('110', '15').errorKey).toBe('setup.errorMax');
  });

  it('recuerda que la configuración inicial ya se completó', () => {
    expect(loadSetupDone()).toBe(false);
    markSetupDone();
    expect(storage.getItem(SETUP_DONE_KEY)).toBe('1');
    expect(loadSetupDone()).toBe(true);
  });
});
