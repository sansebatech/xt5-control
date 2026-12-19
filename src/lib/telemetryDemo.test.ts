import { describe, expect, it } from 'vitest';
import { extractFrames, parseFrame, verifyFrame } from './telemetry';
import { createDemoRide, stepDemoRide, DEMO_START_BATTERY_PCT, DEMO_TICK_MS } from './telemetryDemo';
import { applyTelemetryFrames, createEmptyStore } from './telemetryStore';

describe('demo de telemetría', () => {
  it('genera tramas válidas que el parser y el store pueden consumir', () => {
    let ride = createDemoRide();
    let store = createEmptyStore();
    const allFrames: number[][] = [];
    const t0 = Date.parse('2026-12-18T12:00:00.000Z');

    for (let tick = 0; tick < 180; tick += 1) {
      const step = stepDemoRide(ride, DEMO_TICK_MS / 1000);
      ride = step.state;
      for (const frame of step.frames) {
        expect(verifyFrame(frame)).toBe(true);
        allFrames.push(frame);
      }
      // También pasa por el extractor de stream como si llegaran por notificaciones.
      const out = extractFrames(step.frames.flat());
      expect(out.frames).toHaveLength(step.frames.length);
      expect(out.rest).toEqual([]);
      store = applyTelemetryFrames(store, step.frames, t0 + tick * DEMO_TICK_MS);
    }

    expect(allFrames.length).toBeGreaterThan(360);
    expect(store.latest.battery).not.toBeNull();
    expect(store.latest.battery!).toBeLessThanOrEqual(DEMO_START_BATTERY_PCT);
    expect(store.latest.battery!).toBeGreaterThanOrEqual(5);
    expect(store.latest.speedKmh!).toBeGreaterThanOrEqual(0);
    expect(store.latest.speedKmh!).toBeLessThanOrEqual(50);
    expect(store.latest.voltageV!).toBeGreaterThan(42);
    expect(store.latest.voltageV!).toBeLessThan(54.6);
    expect(store.latest.odometerKm!).toBeGreaterThan(41);
    expect(store.latest.mode).toBe(3);
    expect(store.latest.state).toBe(1);
    expect(store.history.length).toBe(180);
    expect(parseFrame(allFrames[0]).kind).toBe('info1');
  });

  it('arranca en Caminar (modo 0) y cambia a S a los 2 s', () => {
    const step1 = stepDemoRide(createDemoRide(), 1);
    const firstInfo1 = parseFrame(step1.frames[0]);
    expect(firstInfo1.kind).toBe('info1');
    if (firstInfo1.kind === 'info1') expect(firstInfo1.mode).toBe(0);

    const step2 = stepDemoRide(step1.state, 1);
    const secondInfo1 = parseFrame(step2.frames[0]);
    expect(secondInfo1.kind).toBe('info1');
    if (secondInfo1.kind === 'info1') expect(secondInfo1.mode).toBe(3);
  });

  it('la batería baja con el uso y el odómetro avanza', () => {
    let ride = createDemoRide();
    const first = parseFrame(stepDemoRide(ride, 1).frames[0]);
    for (let i = 0; i < 600; i += 1) {
      ride = stepDemoRide(ride, 1).state;
    }
    const lastFrames = stepDemoRide(ride, 1).frames;
    const lastInfo1 = parseFrame(lastFrames[0]);
    const lastInfo2 = parseFrame(lastFrames[1]);
    expect(first.kind).toBe('info1');
    expect(lastInfo1.kind).toBe('info1');
    expect(lastInfo2.kind).toBe('info2');
    if (lastInfo1.kind === 'info1' && lastInfo2.kind === 'info2') {
      expect(lastInfo1.battery).toBeLessThanOrEqual(DEMO_START_BATTERY_PCT);
      expect(lastInfo2.odometerKm).toBeGreaterThan(42);
      expect(ride.distanceKm).toBeGreaterThan(1);
    }
  });
});
