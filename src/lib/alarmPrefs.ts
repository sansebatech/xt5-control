/** Preferencias locales de los avisos de alarma y conexión del XT5. */

export interface AlarmAlertPrefs {
  /** Repetir sonido y vibración de alarma hasta tocar «Silenciar» (máx. 2 minutos). */
  siren: boolean;
  /** Notificar y vibrar cuando se pierde la conexión Bluetooth con el EROBOT. */
  notifyLost: boolean;
}

export const ALARM_PREFS_KEY = 'xt5.alarmAlert.v1';

export const DEFAULT_ALARM_PREFS: AlarmAlertPrefs = {
  siren: false,
  notifyLost: true,
};

export function normalizeAlarmPrefs(value: unknown): AlarmAlertPrefs {
  const raw = value && typeof value === 'object' ? (value as Partial<AlarmAlertPrefs>) : {};
  return {
    siren: typeof raw.siren === 'boolean' ? raw.siren : DEFAULT_ALARM_PREFS.siren,
    notifyLost: typeof raw.notifyLost === 'boolean' ? raw.notifyLost : DEFAULT_ALARM_PREFS.notifyLost,
  };
}

export function loadAlarmAlertPrefs(): AlarmAlertPrefs {
  try {
    const raw = localStorage.getItem(ALARM_PREFS_KEY);
    if (!raw) return { ...DEFAULT_ALARM_PREFS };
    return normalizeAlarmPrefs(JSON.parse(raw));
  } catch {
    return { ...DEFAULT_ALARM_PREFS };
  }
}

export function saveAlarmAlertPrefs(prefs: AlarmAlertPrefs): AlarmAlertPrefs {
  const next = normalizeAlarmPrefs(prefs);
  try {
    localStorage.setItem(ALARM_PREFS_KEY, JSON.stringify(next));
  } catch {
    // ignorar
  }
  return next;
}
