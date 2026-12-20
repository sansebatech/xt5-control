import { parseFrame, type FrameKind } from './telemetry';

export interface TelemetrySnapshot {
  battery: number | null;
  speedKmh: number | null;
  voltageV: number | null;
  odometerKm: number | null;
  /** Bytes 14-15 de la trama 0x21 ÷10: valor sin explicar. */
  auxReading: number | null;
  /** Byte 4 de la trama 0x21: señal de alarma del XT5 bloqueado (0 en reposo). */
  alarmLoad: number | null;
  /** Byte 11 de la trama 0x21: valor auxiliar observado en algunas alarmas. */
  alarmExtra: number | null;
  mode: number | null;
  speedLimitKmh: number | null;
  temp1C: number | null;
  temp2C: number | null;
  state: number | null;
  lightsOn: boolean | null;
  locked: boolean | null;
  brake: boolean | null;
  frontMotorOn: boolean | null;
  cruise: boolean | null;
  /** true = zero start desactivado y arranque pateando (kick start). */
  kickStart: boolean | null;
  miles: boolean | null;
  rawInfo1: string | null;
  rawInfo2: string | null;
  rawInfo3: string | null;
  updatedAt: number | null;
}

export interface TelemetrySample {
  t: number;
  batteryPct: number | null;
  speedKmh: number | null;
  voltageV: number | null;
  odometerKm: number | null;
  mode: number | null;
  state: number | null;
}

export interface TelemetryChartPoint {
  t: number;
  speedKmh: number;
  batteryPct: number;
}

export interface TelemetryLogRow {
  t: number;
  cmd: number;
  kind: FrameKind;
  hex: string;
}

export interface ByteChange {
  t: number;
  cmd: number;
  index: number;
  from: number | null;
  to: number | null;
}

export interface FrameDiagnostics {
  cmd: number;
  count: number;
  lastAt: number;
  /** Últimos bytes de payload recibidos para este comando. */
  payload: number[];
  /** Bytes que cambiaron respecto de la trama anterior del mismo comando. */
  changedIndexes: number[];
  previousValues: Array<number | null>;
}

export interface TelemetryStore {
  latest: TelemetrySnapshot;
  /** Últimos puntos de la trama Info1 para el gráfico de velocidad y batería. */
  history: TelemetryChartPoint[];
  samples: TelemetrySample[];
  logRows: TelemetryLogRow[];
  /** Estadísticas y últimos bytes por comando, para detectar qué cambia en vivo. */
  diagnostics: Record<number, FrameDiagnostics>;
  recentChanges: ByteChange[];
}

export const TELEMETRY_LIMITS = {
  history: 240,
  log: 600,
  samples: 10000,
  changes: 80,
} as const;

export function createEmptySnapshot(): TelemetrySnapshot {
  return {
    battery: null,
    speedKmh: null,
    voltageV: null,
    odometerKm: null,
    auxReading: null,
    alarmLoad: null,
    alarmExtra: null,
    mode: null,
    speedLimitKmh: null,
    temp1C: null,
    temp2C: null,
    state: null,
    lightsOn: null,
    locked: null,
    brake: null,
    frontMotorOn: null,
    cruise: null,
    kickStart: null,
    miles: null,
    rawInfo1: null,
    rawInfo2: null,
    rawInfo3: null,
    updatedAt: null,
  };
}

export function createEmptyStore(): TelemetryStore {
  return {
    latest: createEmptySnapshot(),
    history: [],
    samples: [],
    logRows: [],
    diagnostics: {},
    recentChanges: [],
  };
}

/**
 * Aplica una tanda de tramas crudas al estado de telemetría.
 * Todas las tramas alimentan el registro y el diagnóstico de cambios; solo las
 * conocidas (0x20, 0x21, 0x22) actualizan los valores decodificados.
 */
export function applyTelemetryFrames(store: TelemetryStore, frames: number[][], now: number): TelemetryStore {
  if (frames.length === 0) return store;

  let latest = store.latest;
  let latestCopied = false;
  let history = store.history;
  let samples = store.samples;
  let logRows = store.logRows;
  let diagnostics = store.diagnostics;
  let diagnosticsCopied = false;
  let recentChanges = store.recentChanges;

  for (const frame of frames) {
    const parsed = parseFrame(frame);

    if (!diagnosticsCopied) {
      diagnostics = { ...store.diagnostics };
      diagnosticsCopied = true;
    }
    const prevFrame = diagnostics[parsed.cmd];
    const payload = parsed.data.slice();
    const changedIndexes: number[] = [];
    const previousValues: Array<number | null> = [];

    if (prevFrame) {
      const maxLen = Math.max(prevFrame.payload.length, payload.length);
      const changes: ByteChange[] = [];
      for (let i = 0; i < maxLen; i += 1) {
        const from = i < prevFrame.payload.length ? prevFrame.payload[i] : null;
        const to = i < payload.length ? payload[i] : null;
        if (from !== to) {
          changedIndexes.push(i);
          previousValues.push(from);
          changes.push({ t: now, cmd: parsed.cmd, index: i, from, to });
        }
      }
      if (changes.length > 0) {
        recentChanges = [...recentChanges, ...changes].slice(-TELEMETRY_LIMITS.changes);
      }
    }

    diagnostics[parsed.cmd] = {
      cmd: parsed.cmd,
      count: (prevFrame?.count ?? 0) + 1,
      lastAt: now,
      payload,
      changedIndexes,
      previousValues,
    };

    logRows = [...logRows, { t: now, cmd: parsed.cmd, kind: parsed.kind, hex: parsed.rawHex }].slice(
      -TELEMETRY_LIMITS.log,
    );

    if (parsed.kind === 'unknown') continue;

    if (!latestCopied) {
      latest = { ...store.latest };
      latestCopied = true;
    }

    if (parsed.kind === 'info1') {
      latest.battery = parsed.battery;
      latest.speedKmh = parsed.speed;
      latest.speedLimitKmh = parsed.speedLimitKmh;
      latest.temp1C = parsed.temp1;
      latest.temp2C = parsed.temp2;
      latest.mode = parsed.mode;
      latest.frontMotorOn = parsed.frontMotorOn;
      latest.miles = parsed.miles;
      latest.lightsOn = parsed.lightsOn;
      latest.locked = parsed.locked;
      latest.brake = parsed.brake;
      latest.cruise = parsed.cruise;
      latest.kickStart = parsed.kickStart;
      latest.rawInfo1 = parsed.rawHex;
      history = [...history, { t: now, speedKmh: parsed.speed, batteryPct: parsed.battery }].slice(
        -TELEMETRY_LIMITS.history,
      );
    } else if (parsed.kind === 'info2') {
      latest.voltageV = parsed.voltage;
      latest.odometerKm = parsed.odometerKm;
      latest.auxReading = parsed.auxReading;
      latest.alarmLoad = parsed.alarmLoad;
      latest.alarmExtra = parsed.alarmExtra;
      latest.rawInfo2 = parsed.rawHex;
    } else {
      latest.state = parsed.state;
      latest.rawInfo3 = parsed.rawHex;
    }

    latest.updatedAt = now;
    samples = [
      ...samples,
      {
        t: now,
        batteryPct: latest.battery,
        speedKmh: latest.speedKmh,
        voltageV: latest.voltageV,
        odometerKm: latest.odometerKm,
        mode: latest.mode,
        state: latest.state,
      },
    ].slice(-TELEMETRY_LIMITS.samples);
  }

  if (!diagnosticsCopied) return store;
  return {
    latest: latestCopied ? latest : store.latest,
    history,
    samples,
    logRows,
    diagnostics,
    recentChanges,
  };
}

/** Exporta todas las tramas crudas recibidas (para compartir una captura). */
export function logRowsToCsv(rows: TelemetryLogRow[]): string {
  const header = 'timestamp_iso,cmd,kind,frame_hex';
  const lines = rows.map((row) =>
    [
      new Date(row.t).toISOString(),
      `0x${row.cmd.toString(16).padStart(2, '0')}`,
      row.kind,
      row.hex,
    ].join(','),
  );
  return [header, ...lines].join('\n') + '\n';
}

/** Mismo formato CSV que exportaba vortex-xt5-telemetry. */
export function samplesToCsv(samples: TelemetrySample[]): string {
  const header = 'timestamp_iso,battery_pct,speed_kmh,voltage_v,total_km,mode,state';
  const lines = samples.map((sample) =>
    [
      new Date(sample.t).toISOString(),
      sample.batteryPct ?? '',
      sample.speedKmh != null ? sample.speedKmh.toFixed(1) : '',
      sample.voltageV != null ? sample.voltageV.toFixed(2) : '',
      sample.odometerKm != null ? sample.odometerKm.toFixed(1) : '',
      sample.mode != null ? sample.mode : '',
      sample.state != null ? sample.state : '',
    ].join(','),
  );
  return [header, ...lines].join('\n') + '\n';
}

export interface RideStats {
  distanceKm: number;
  energyWh: number;
  batteryDropPct: number;
  durationS: number;
  /** Solo se informa con al menos 1 km rodado y 2 % de caída de batería. */
  observedWhPerKm: number | null;
}

/**
 * Consumo observado aproximado a partir del odómetro y la caída de batería.
 * La batería llega en pasos de 1 %, así que sirve como referencia gruesa.
 */
export function computeRideStats(samples: TelemetrySample[], nominalWh = 720): RideStats {
  let distanceKm = 0;
  let batteryDropPct = 0;
  let firstT: number | null = null;
  let lastT: number | null = null;

  for (let i = 0; i < samples.length; i += 1) {
    const sample = samples[i];
    if (firstT === null) firstT = sample.t;
    lastT = sample.t;
    if (i === 0) continue;

    const prev = samples[i - 1];
    if (sample.odometerKm != null && prev.odometerKm != null) {
      const delta = sample.odometerKm - prev.odometerKm;
      // Saltos negativos (reinicio) o positivos enormes no cuentan como recorrido.
      if (delta > 0 && delta < 5) distanceKm += delta;
    }
    if (sample.batteryPct != null && prev.batteryPct != null) {
      const drop = prev.batteryPct - sample.batteryPct;
      if (drop > 0) batteryDropPct += drop;
    }
  }

  const energyWh = (batteryDropPct / 100) * nominalWh;
  const durationS = firstT !== null && lastT !== null ? Math.max(0, (lastT - firstT) / 1000) : 0;
  const observedWhPerKm = distanceKm >= 1 && batteryDropPct >= 2 ? energyWh / distanceKm : null;

  return { distanceKm, energyWh, batteryDropPct, durationS, observedWhPerKm };
}

export function estimateRangeKm(batteryPct: number, consumptionWhPerKm: number, capacityWh: number): number | null {
  if (![batteryPct, consumptionWhPerKm, capacityWh].every(Number.isFinite)) return null;
  if (consumptionWhPerKm <= 0 || capacityWh <= 0) return null;
  const pct = Math.min(100, Math.max(0, batteryPct));
  return (capacityWh * (pct / 100)) / consumptionWhPerKm;
}
