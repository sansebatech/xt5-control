import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  ALARM_PREFS_KEY,
  DEFAULT_ALARM_PREFS,
  SIREN_DURATIONS_S,
  loadAlarmAlertPrefs,
  normalizeAlarmPrefs,
  saveAlarmAlertPrefs,
  toNativeAlarmPrefs,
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
    expect(DEFAULT_ALARM_PREFS).toEqual({
      siren: false,
      sirenSound: true,
      sirenVibrate: true,
      sirenDurationS: 120,
      bandTurns: false,
      notifyLost: true,
    });
  });

  it('guarda y recupera todos los ajustes de la sirena, banda y conexión', () => {
    saveAlarmAlertPrefs({
      siren: true,
      sirenSound: false,
      sirenVibrate: false,
      sirenDurationS: 30,
      bandTurns: true,
      notifyLost: false,
    });
    expect(loadAlarmAlertPrefs()).toEqual({
      siren: true,
      sirenSound: false,
      sirenVibrate: false,
      sirenDurationS: 30,
      bandTurns: true,
      notifyLost: false,
    });
    expect(toNativeAlarmPrefs(loadAlarmAlertPrefs())).toEqual({
      siren: true,
      sirenSound: false,
      sirenVibrate: false,
      sirenDurationS: 30,
      bandTurns: true,
      notifyLost: false,
    });
  });

  it('tolera valores inválidos o parciales', () => {
    localStorage.setItem(ALARM_PREFS_KEY, '{"siren":"sí","sirenDurationS":7}');
    expect(loadAlarmAlertPrefs()).toEqual(DEFAULT_ALARM_PREFS);
    expect(normalizeAlarmPrefs({ siren: true, bandTurns: true })).toEqual({
      ...DEFAULT_ALARM_PREFS,
      siren: true,
      bandTurns: true,
    });
  });

  it('solo acepta duraciones de sirena permitidas', () => {
    for (const value of SIREN_DURATIONS_S) {
      expect(normalizeAlarmPrefs({ sirenDurationS: value }).sirenDurationS).toBe(value);
    }
    expect(normalizeAlarmPrefs({ sirenDurationS: 45 }).sirenDurationS).toBe(120);
    expect(normalizeAlarmPrefs({ sirenDurationS: -1 }).sirenDurationS).toBe(120);
  });
});
