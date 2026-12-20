import { describe, expect, it } from 'vitest';
import {
  ALARM_COOLDOWN_MS,
  ALARM_HOLD_MS,
  createScooterAlarmState,
  updateScooterAlarm,
  type ScooterAlarmInput,
} from './scooterAlarm';

const base: ScooterAlarmInput = {
  nowMs: 10_000,
  connected: true,
  fresh: true,
  locked: true,
  speedKmh: 0,
  alarmLoad: 0,
};

describe('detección de alarma del XT5', () => {
  it('no dispara con la trama en reposo (byte 4 en 0)', () => {
    const res = updateScooterAlarm(createScooterAlarmState(), base);
    expect(res.triggered).toBe(false);
    expect(res.active).toBe(false);
  });

  it('dispara con el scooter bloqueado, quieto y byte 4 activo (valores capturados)', () => {
    for (const load of [20, 70, 100, 220]) {
      const res = updateScooterAlarm(createScooterAlarmState(), { ...base, alarmLoad: load });
      expect(res.triggered).toBe(true);
      expect(res.active).toBe(true);
    }
  });

  it('no repite el aviso mientras dura la alarma y mantiene el episodio entre tramas', () => {
    let state = createScooterAlarmState();
    let res = updateScooterAlarm(state, { ...base, nowMs: 1000, alarmLoad: 20 });
    expect(res.triggered).toBe(true);
    state = res.state;
    res = updateScooterAlarm(state, { ...base, nowMs: 3000, alarmLoad: 0 });
    expect(res.triggered).toBe(false);
    expect(res.active).toBe(true);
    res = updateScooterAlarm(res.state, { ...base, nowMs: 5000, alarmLoad: 220 });
    expect(res.triggered).toBe(false);
    state = res.state;
    res = updateScooterAlarm(state, { ...base, nowMs: 5000 + ALARM_HOLD_MS + 1, alarmLoad: 0 });
    expect(res.active).toBe(false);
  });

  it('respeta el tiempo de espera entre alarmas nuevas', () => {
    let res = updateScooterAlarm(createScooterAlarmState(), { ...base, nowMs: 1000, alarmLoad: 100 });
    expect(res.triggered).toBe(true);
    const ended = updateScooterAlarm(res.state, { ...base, nowMs: 1000 + ALARM_HOLD_MS + 100, alarmLoad: 0 });
    expect(ended.active).toBe(false);
    const early = updateScooterAlarm(ended.state, { ...base, nowMs: 15000, alarmLoad: 100 });
    expect(early.triggered).toBe(false);
    const later = updateScooterAlarm(early.state, { ...base, nowMs: 1000 + ALARM_COOLDOWN_MS + 1, alarmLoad: 100 });
    expect(later.triggered).toBe(true);
  });

  it('no dispara si el scooter está desbloqueado, en movimiento o sin conexión', () => {
    const cases: Array<Partial<ScooterAlarmInput>> = [
      { locked: false },
      { speedKmh: 2 },
      { speedKmh: null },
      { connected: false },
      { fresh: false },
      { locked: null },
    ];
    for (const patch of cases) {
      const res = updateScooterAlarm(createScooterAlarmState(), { ...base, alarmLoad: 100, ...patch });
      expect(res.triggered).toBe(false);
    }
  });
});
