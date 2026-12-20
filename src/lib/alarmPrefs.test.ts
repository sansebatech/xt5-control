import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  ALARM_PREFS_KEY,
  DEFAULT_ALARM_PREFS,
  loadAlarmAlertPrefs,
  normalizeAlarmPrefs,
  saveAlarmAlertPrefs,
} from './alarmPrefs';

function memoryStorage() {
  const data = new Map<string, string>();
  return {
    getItem: (key: string) => (data.has(key) ? data.get(key)! : null),
    setItem: (key: string, value: string) => {
      data.set(key, String(value));
    },
    removeItem: (key: string) => {
      data.delete(key);
    },
    clear: () => data.clear(),
  };
}

describe('preferencias de avisos de alarma', () => {
  beforeEach(() => {
    vi.stubGlobal('localStorage', memoryStorage());
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('usa valores por defecto si no hay nada guardado', () => {
    localStorage.removeItem(ALARM_PREFS_KEY);
    expect(loadAlarmAlertPrefs()).toEqual(DEFAULT_ALARM_PREFS);
    expect(DEFAULT_ALARM_PREFS).toEqual({ siren: false, notifyLost: true });
  });

  it('guarda y recupera la sirena y el aviso de pérdida de conexión', () => {
    saveAlarmAlertPrefs({ siren: true, notifyLost: false });
    expect(loadAlarmAlertPrefs()).toEqual({ siren: true, notifyLost: false });
  });

  it('tolera valores inválidos o parciales', () => {
    localStorage.setItem(ALARM_PREFS_KEY, '{"siren":"sí"}');
    expect(loadAlarmAlertPrefs()).toEqual({ siren: false, notifyLost: true });
    expect(normalizeAlarmPrefs({ siren: true })).toEqual({ siren: true, notifyLost: true });
  });
});
