import { describe, expect, it } from 'vitest';
import { CAPTURED_DEMO_FRAMES, buildFrame, crc16Modbus, hexToBytes } from './telemetry';
import {
  TELEMETRY_LIMITS,
  applyTelemetryFrames,
  computeRideStats,
  createEmptyStore,
  estimateRangeKm,
  logRowsToCsv,
  samplesToCsv,
  type TelemetrySample,
} from './telemetryStore';

const capturedFrames = CAPTURED_DEMO_FRAMES.map((hex) => hexToBytes(hex));
const T0 = Date.parse('2026-12-18T12:00:00.000Z');

function crc16FromBody(body: number[]): number {
  return crc16Modbus(body);
}

describe('estado de telemetría', () => {
  it('actualiza el snapshot con Info1, Info2 e Info3', () => {
    const store = applyTelemetryFrames(createEmptyStore(), capturedFrames, T0);
    expect(store.latest.battery).toBe(87);
    expect(store.latest.speedKmh).toBe(0);
    expect(store.latest.speedLimitKmh).toBe(50);
    expect(store.latest.temp1C).toBe(35);
    expect(store.latest.temp2C).toBe(33);
    expect(store.latest.voltageV).toBe(52.4);
    expect(store.latest.odometerKm).toBe(42);
    expect(store.latest.auxReading).toBe(386.1);
    expect(store.latest.alarmLoad).toBe(0);
    expect(store.latest.alarmExtra).toBe(0);
    expect(store.latest.mode).toBe(1);
    expect(store.latest.frontMotorOn).toBe(false);
    expect(store.latest.miles).toBe(false);
    expect(store.latest.lightsOn).toBe(false);
    expect(store.latest.locked).toBe(false);
    expect(store.latest.brake).toBe(false);
    expect(store.latest.cruise).toBe(false);
    expect(store.latest.kickStart).toBe(false);
    expect(store.latest.state).toBe(1);
    expect(store.latest.updatedAt).toBe(T0);
    expect(store.latest.rawInfo1).toBe(CAPTURED_DEMO_FRAMES[0].toLowerCase());
    expect(store.history).toHaveLength(1);
    expect(store.samples).toHaveLength(3);
    expect(store.logRows).toHaveLength(3);
    expect(store.samples[2]).toMatchObject({
      t: T0,
      batteryPct: 87,
      speedKmh: 0,
      voltageV: 52.4,
      odometerKm: 42,
      mode: 1,
      state: 1,
    });
  });

  it('registra tramas desconocidas en diagnóstico sin tocar los valores decodificados', () => {
    const empty = createEmptyStore();
    const unknown = buildFrame(0x30, [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16]);
    const store = applyTelemetryFrames(empty, [unknown], T0);
    expect(store.latest).toEqual(empty.latest);
    expect(store.samples).toHaveLength(0);
    expect(store.logRows).toHaveLength(1);
    expect(store.diagnostics[0x30]?.count).toBe(1);
    expect(store.diagnostics[0x30]?.payload).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16]);
  });

  it('detecta qué byte cambió entre dos tramas del mismo comando', () => {
    const first = applyTelemetryFrames(createEmptyStore(), capturedFrames, T0);
    expect(first.diagnostics[0x20]?.count).toBe(1);
    expect(first.diagnostics[0x20]?.changedIndexes).toEqual([]);
    expect(first.recentChanges).toEqual([]);

    const modified = capturedFrames[0].slice();
    modified[6] = 0x42; // payload byte 1 (frame[5] es el byte 0): enciende cruise (0x40)
    const frame2 = [...modified];
    const crcBody = frame2.slice(2, frame2.length - 4);
    // Recalcular CRC para que la trama modificada sea válida.
    const crc = crc16FromBody(crcBody);
    frame2[frame2.length - 4] = (crc >> 8) & 0xff;
    frame2[frame2.length - 3] = crc & 0xff;

    const second = applyTelemetryFrames(first, [frame2], T0 + 1000);
    expect(second.diagnostics[0x20]?.count).toBe(2);
    expect(second.diagnostics[0x20]?.changedIndexes).toEqual([1]);
    expect(second.diagnostics[0x20]?.previousValues).toEqual([0x02]);
    expect(second.diagnostics[0x20]?.payload[1]).toBe(0x42);
    expect(second.recentChanges).toHaveLength(1);
    expect(second.recentChanges[0]).toMatchObject({ cmd: 0x20, index: 1, from: 0x02, to: 0x42, t: T0 + 1000 });
    expect(second.latest.cruise).toBe(true);
    expect(second.latest.locked).toBe(false);

    // Sin cambios en la siguiente trama, se limpia el resaltado del último frame.
    const third = applyTelemetryFrames(second, [frame2], T0 + 2000);
    expect(third.diagnostics[0x20]?.count).toBe(3);
    expect(third.diagnostics[0x20]?.changedIndexes).toEqual([]);
    expect(third.recentChanges).toHaveLength(1);
  });

  it('exporta la captura de tramas crudas', () => {
    const store = applyTelemetryFrames(createEmptyStore(), capturedFrames, T0);
    const csv = logRowsToCsv(store.logRows);
    const lines = csv.trim().split('\n');
    expect(lines[0]).toBe('timestamp_iso,cmd,kind,frame_hex');
    expect(lines).toHaveLength(4);
    expect(lines[1]).toBe(
      `2026-12-18T12:00:00.000Z,0x20,info1,${CAPTURED_DEMO_FRAMES[0].toLowerCase()}`,
    );
  });

  it('respeta los límites de historial y registro', () => {
    let store = createEmptyStore();
    const info1 = capturedFrames[0];
    const total = Math.max(TELEMETRY_LIMITS.history, TELEMETRY_LIMITS.log) + 20;
    for (let i = 0; i < total; i += 1) {
      store = applyTelemetryFrames(store, [info1], T0 + i * 1000);
    }
    expect(store.history).toHaveLength(TELEMETRY_LIMITS.history);
    expect(store.logRows).toHaveLength(TELEMETRY_LIMITS.log);
    expect(store.samples).toHaveLength(total);
    expect(store.history[store.history.length - 1].t).toBe(T0 + (total - 1) * 1000);
  });
});

describe('exportación y autonomía', () => {
  it('exporta el CSV con el mismo formato que la app de telemetría', () => {
    const store = applyTelemetryFrames(createEmptyStore(), capturedFrames, T0);
    const csv = samplesToCsv(store.samples);
    const lines = csv.trim().split('\n');
    expect(lines[0]).toBe('timestamp_iso,battery_pct,speed_kmh,voltage_v,total_km,mode,state');
    expect(lines).toHaveLength(4);
    // Cada trama agrega una muestra con los campos conocidos hasta ese momento.
    expect(lines[1]).toBe('2026-12-18T12:00:00.000Z,87,0.0,,,1,');
    expect(lines[2]).toBe('2026-12-18T12:00:00.000Z,87,0.0,52.40,42.0,1,');
    expect(lines[3]).toBe('2026-12-18T12:00:00.000Z,87,0.0,52.40,42.0,1,1');
  });

  it('estima autonomía con capacidad efectiva y consumo', () => {
    expect(estimateRangeKm(87, 18, 720)).toBeCloseTo(34.8, 5);
    expect(estimateRangeKm(50, 20, 720 * 0.8)).toBeCloseTo(14.4, 5);
    expect(estimateRangeKm(150, 18, 720)).toBeCloseTo(40, 5);
    expect(estimateRangeKm(50, 0, 720)).toBeNull();
    expect(estimateRangeKm(Number.NaN, 18, 720)).toBeNull();
  });
});

describe('consumo observado', () => {
  function sample(t: number, batteryPct: number | null, odometerKm: number | null): TelemetrySample {
    return { t, batteryPct, speedKmh: 20, voltageV: 50, odometerKm, mode: 2, state: 1 };
  }

  it('calcula el consumo con caída de batería y avance de odómetro', () => {
    const samples = [
      sample(T0, 87, 386.1),
      sample(T0 + 60000, 86, 386.6),
      sample(T0 + 120000, 85, 387.2),
    ];
    const stats = computeRideStats(samples, 720);
    expect(stats.distanceKm).toBeCloseTo(1.1, 5);
    expect(stats.batteryDropPct).toBe(2);
    expect(stats.energyWh).toBeCloseTo(14.4, 5);
    expect(stats.observedWhPerKm).toBeCloseTo(14.4 / 1.1, 5);
    expect(stats.durationS).toBe(120);
  });

  it('ignora cargas, saltos de odómetro y recorridos demasiado cortos', () => {
    const samples = [
      sample(T0, 50, 386.1),
      sample(T0 + 1000, 51, 386.3), // sube la batería: no cuenta como consumo
      sample(T0 + 2000, 49, 386.5),
      sample(T0 + 3000, 49, 386.6),
      sample(T0 + 4000, 49, 10.0), // el odómetro salta atrás: no suma distancia
    ];
    const stats = computeRideStats(samples, 720);
    expect(stats.distanceKm).toBeCloseTo(0.5, 5);
    expect(stats.batteryDropPct).toBe(2);
    expect(stats.observedWhPerKm).toBeNull();
  });
});
