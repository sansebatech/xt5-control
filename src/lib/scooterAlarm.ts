/**
 * Detección de la alarma del XT5 bloqueado.
 *
 * En las capturas reales (3 alarmas) la trama 0x21 trae en el byte 4 un valor que en reposo
 * es 0 y durante la alarma subió a 20, 70, 100 y 220, siempre con el scooter bloqueado y
 * quieto. El byte 11 subió a 1-2 en una de las alarmas. La trama 0x21 se recibe cada ~2 s,
 * así que se mantiene el episodio activo unos segundos para no cortar entre tramas.
 */

export interface ScooterAlarmInput {
  nowMs: number;
  connected: boolean;
  fresh: boolean;
  locked: boolean | null;
  speedKmh: number | null;
  alarmLoad: number | null;
}

export interface ScooterAlarmState {
  active: boolean;
  lastSignalAt: number;
  lastAlertAt: number;
}

export const ALARM_HOLD_MS = 8000;
export const ALARM_COOLDOWN_MS = 30000;

export function createScooterAlarmState(): ScooterAlarmState {
  return { active: false, lastSignalAt: 0, lastAlertAt: 0 };
}

export function updateScooterAlarm(
  prev: ScooterAlarmState,
  input: ScooterAlarmInput,
): { state: ScooterAlarmState; triggered: boolean; active: boolean } {
  const signal = Boolean(
    input.connected &&
      input.fresh &&
      input.locked === true &&
      input.speedKmh !== null &&
      input.speedKmh >= 0 &&
      input.speedKmh < 1 &&
      (input.alarmLoad ?? 0) > 0,
  );
  const wasActive = prev.active && input.nowMs - prev.lastSignalAt <= ALARM_HOLD_MS;
  if (signal) {
    let triggered = false;
    let lastAlertAt = prev.lastAlertAt;
    if (!wasActive && (prev.lastAlertAt === 0 || input.nowMs - prev.lastAlertAt >= ALARM_COOLDOWN_MS)) {
      triggered = true;
      lastAlertAt = input.nowMs;
    }
    return {
      state: { active: true, lastSignalAt: input.nowMs, lastAlertAt },
      triggered,
      active: true,
    };
  }
  return {
    state: { active: wasActive, lastSignalAt: prev.lastSignalAt, lastAlertAt: prev.lastAlertAt },
    triggered: false,
    active: wasActive,
  };
}
