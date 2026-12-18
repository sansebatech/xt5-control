/**
 * Protocolo BLE del módulo EROBOT del Vortex XT5 / MAXWHEEL S50 Pro.
 * Port en TypeScript del parser de vortex-xt5-telemetry: solo lectura.
 *
 * Trama: 1A A1 | cmd | 03 12 | datos... | CRC16 (big-endian) | 1F F1
 * El CRC es CRC-16/MODBUS sobre cmd, header y datos.
 */

export const SERVICE_UUID = '0000ff60-0000-1000-8000-00805f9b34fb';
export const NOTIFY_UUID = '0000ff61-0000-1000-8000-00805f9b34fb';
/** El módulo expone escritura en FF62, pero esta unidad ignora los comandos. */
export const WRITE_UUID = '0000ff62-0000-1000-8000-00805f9b34fb';
export const EROBOT_NAME_PREFIX = 'EROBOT';

export type FrameKind = 'info1' | 'info2' | 'info3' | 'unknown';

interface BaseParsedFrame {
  cmd: number;
  data: number[];
  raw: number[];
  rawHex: string;
}

export interface Info1Frame extends BaseParsedFrame {
  kind: 'info1';
  /** Trama 0x20, byte 1: batería en %. */
  battery: number;
  /** Trama 0x20, 10 bits (d[8]&3)<<8 | d[4], ÷10: velocidad en km/h. */
  speed: number;
  /** Trama 0x20, byte 7: límite de velocidad configurado en el XT5 (km/h). */
  maxSpeed: number;
  /** Campo crudo sin etiqueta confirmada (coincide con battery en las capturas). */
  field3: number;
  /** Trama 0x20, bytes 12-13: temperaturas aproximadas en °C. */
  temp1: number;
  temp2: number;
  /** Bytes 10-11 sin etiqueta confirmada; se conserva el valor crudo. */
  field10_11: number;
}

export interface Info2Frame extends BaseParsedFrame {
  kind: 'info2';
  /** Trama 0x21, bytes 2-3 little-endian, ÷100: voltaje en V. */
  voltage: number;
  /** Trama 0x21, bytes 14-15 little-endian, ÷10: odómetro total en km. */
  total: number;
  /** Trama 0x21, byte 8 & 3: 0 Walk · 1 Eco · 2 D · 3 S. */
  mode: number;
}

export interface Info3Frame extends BaseParsedFrame {
  kind: 'info3';
  /** Trama 0x22, byte 0: código de estado. */
  state: number;
}

export interface UnknownFrame extends BaseParsedFrame {
  kind: 'unknown';
}

export type ParsedFrame = Info1Frame | Info2Frame | Info3Frame | UnknownFrame;

export function crc16Modbus(bytes: ArrayLike<number>): number {
  let crc = 0xffff;
  for (let i = 0; i < bytes.length; i += 1) {
    crc ^= bytes[i] & 0xff;
    for (let j = 0; j < 8; j += 1) {
      crc = crc & 1 ? (crc >>> 1) ^ 0xa001 : crc >>> 1;
    }
  }
  return crc & 0xffff;
}

export function verifyFrame(frame: ArrayLike<number>): boolean {
  if (frame.length < 9) return false;
  if (frame[0] !== 0x1a || frame[1] !== 0xa1) return false;
  if (frame[frame.length - 2] !== 0x1f || frame[frame.length - 1] !== 0xf1) return false;
  const expected = ((frame[frame.length - 4] & 0xff) << 8) | (frame[frame.length - 3] & 0xff);
  const body = Array.from({ length: frame.length - 6 }, (_, i) => frame[i + 2]);
  return crc16Modbus(body) === expected;
}

export function bytesToHex(bytes: ArrayLike<number>): string {
  let out = '';
  for (let i = 0; i < bytes.length; i += 1) {
    if (i > 0) out += ' ';
    out += (bytes[i] & 0xff).toString(16).padStart(2, '0');
  }
  return out;
}

export function hexToBytes(hex: string): number[] {
  return hex
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .map((token) => parseInt(token, 16));
}

/**
 * Arma una trama válida con el mismo formato que emite el EROBOT.
 * Se usa para la demo y para probar el parser sin el monopatín conectado.
 */
export function buildFrame(cmd: number, data: number[], header: [number, number] = [0x03, 0x12]): number[] {
  const body = [cmd, header[0], header[1], ...data].map((byte) => byte & 0xff);
  const crc = crc16Modbus(body);
  return [0x1a, 0xa1, ...body, (crc >> 8) & 0xff, crc & 0xff, 0x1f, 0xf1];
}

/**
 * Alimenta un buffer con notificaciones BLE arbitrarias y devuelve las tramas
 * completas que pasan la verificación de CRC, más el resto sin completar.
 */
export function extractFrames(input: ArrayLike<number>): { frames: number[][]; rest: number[] } {
  let buf = Array.from(input);
  const frames: number[][] = [];

  while (buf.length >= 10) {
    let start = -1;
    for (let i = 0; i < buf.length - 1; i += 1) {
      if (buf[i] === 0x1a && buf[i + 1] === 0xa1) {
        start = i;
        break;
      }
    }
    if (start < 0) {
      buf = buf.slice(Math.max(0, buf.length - 1));
      break;
    }
    if (start > 0) buf = buf.slice(start);

    let end = -1;
    for (let i = 2; i < buf.length - 1; i += 1) {
      if (buf[i] === 0x1f && buf[i + 1] === 0xf1) {
        end = i + 2;
        break;
      }
    }
    if (end < 0) break;

    const candidate = buf.slice(0, end);
    if (verifyFrame(candidate)) {
      frames.push(candidate);
      buf = buf.slice(end);
    } else {
      buf = buf.slice(1);
    }
  }

  return { frames, rest: buf };
}

export interface ModeMeta {
  name: string;
  maxSpeedKmh: number;
  /** Velocidad máxima con el limitador encendido, si aplica. */
  limiterKmh?: number;
}

/** Topes de velocidad por modo confirmados en el XT5. */
export const MODE_META: Record<number, ModeMeta> = {
  0: { name: 'Caminar', maxSpeedKmh: 6 },
  1: { name: 'Eco', maxSpeedKmh: 10 },
  2: { name: 'D', maxSpeedKmh: 15 },
  3: { name: 'S', maxSpeedKmh: 50, limiterKmh: 25 },
};

export function modeName(value: number): string {
  return MODE_META[value]?.name ?? `Modo ${value}`;
}

export function modeLimitLabel(value: number): string | null {
  const meta = MODE_META[value];
  if (!meta) return null;
  if (meta.limiterKmh !== undefined) {
    return `Hasta ${meta.maxSpeedKmh} km/h (${meta.limiterKmh} con limitador)`;
  }
  return `Hasta ${meta.maxSpeedKmh} km/h`;
}

export function parseFrame(frame: number[]): ParsedFrame {
  const cmd = frame[2];
  const data = frame.slice(5, frame.length - 4);
  const base: BaseParsedFrame = {
    cmd,
    data,
    raw: frame.slice(),
    rawHex: bytesToHex(frame),
  };

  if (cmd === 0x20 && data.length >= 14) {
    const speed = (((data[8] & 0x03) << 8) | data[4]) / 10;
    return {
      ...base,
      kind: 'info1',
      battery: data[3],
      speed,
      maxSpeed: data[7],
      field3: data[3],
      temp1: data[12],
      temp2: data[13],
      field10_11: ((data[10] & 0xff) << 8) | data[11],
    };
  }

  if (cmd === 0x21 && data.length >= 16) {
    return {
      ...base,
      kind: 'info2',
      voltage: ((data[3] << 8) | data[2]) / 100,
      total: ((data[15] << 8) | data[14]) / 10,
      mode: data[8] & 0x03,
    };
  }

  if (cmd === 0x22 && data.length >= 1) {
    return { ...base, kind: 'info3', state: data[0] };
  }

  return { ...base, kind: 'unknown' };
}

/** Tramas de ejemplo capturadas del monopatín (batería 87 %, 52,4 V, modo D). */
export const CAPTURED_DEMO_FRAMES = [
  '1A A1 20 03 12 00 02 00 57 00 00 00 32 00 00 01 00 23 21 08 01 10 08 E9 A2 1F F1',
  '1A A1 21 03 12 00 00 78 14 00 00 00 00 2A 00 00 00 00 00 15 0F 00 00 00 46 08 1F F1',
  '1A A1 22 03 01 01 0C 3A 1F F1',
] as const;
