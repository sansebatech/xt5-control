/** Preferencias locales de los avisos de alarma, conexión y giros del XT5. */

export const SIREN_DURATIONS_S = [15, 30, 60, 120] as const;
export type SirenDurationS = (typeof SIREN_DURATIONS_S)[number];

export interface AlarmAlertPrefs {
  /** Sirena repetida al detectar la alarma del XT5 (hasta silenciar o agotar la duración). */
  siren: boolean;
  /** Reproducir sonido durante la sirena. */
  sirenSound: boolean;
  /** Vibrar durante la sirena. */
  sirenVibrate: boolean;
  /** Cuánto dura la sirena antes de detenerse sola (segundos). */
  sirenDurationS: SirenDurationS;
  /** Notificaciones de giro para Amazfit Band 7 / Zepp (experimental: 1 aviso izquierda, 2 derecha). */
  bandTurns: boolean;
  /** Notificar y vibrar cuando se pierde la conexión Bluetooth con el EROBOT. */
  notifyLost: boolean;
}

export interface NativeAlarmAlertPrefs {
  siren: boolean;
  sirenSound: boolean;
  sirenVibrate: boolean;
  sirenDurationS: number;
  bandTurns: boolean;
  notifyLost: boolean;
}

export const ALARM_PREFS_KEY = 'xt5.alarmAlert.v1';

export const DEFAULT_ALARM_PREFS: AlarmAlertPrefs = {
  siren: false,
  sirenSound: true,
  sirenVibrate: true,
  sirenDurationS: 120,
  bandTurns: false,
  notifyLost: true,
};

export function isSirenDuration(value: unknown): value is SirenDurationS {
  return typeof value === 'number' && (SIREN_DURATIONS_S as readonly number[]).includes(value);
}

export function normalizeAlarmPrefs(value: unknown): AlarmAlertPrefs {
  const raw = value && typeof value === 'object' ? (value as Partial<AlarmAlertPrefs>) : {};
  return {
    siren: typeof raw.siren === 'boolean' ? raw.siren : DEFAULT_ALARM_PREFS.siren,
    sirenSound: typeof raw.sirenSound === 'boolean' ? raw.sirenSound : DEFAULT_ALARM_PREFS.sirenSound,
    sirenVibrate: typeof raw.sirenVibrate === 'boolean' ? raw.sirenVibrate : DEFAULT_ALARM_PREFS.sirenVibrate,
    sirenDurationS: isSirenDuration(raw.sirenDurationS) ? raw.sirenDurationS : DEFAULT_ALARM_PREFS.sirenDurationS,
    bandTurns: typeof raw.bandTurns === 'boolean' ? raw.bandTurns : DEFAULT_ALARM_PREFS.bandTurns,
    notifyLost: typeof raw.notifyLost === 'boolean' ? raw.notifyLost : DEFAULT_ALARM_PREFS.notifyLost,
  };
}

export function toNativeAlarmPrefs(prefs: AlarmAlertPrefs): NativeAlarmAlertPrefs {
  const p = normalizeAlarmPrefs(prefs);
  return {
    siren: p.siren,
    sirenSound: p.sirenSound,
    sirenVibrate: p.sirenVibrate,
    sirenDurationS: p.sirenDurationS,
    bandTurns: p.bandTurns,
    notifyLost: p.notifyLost,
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
