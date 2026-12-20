/**
 * Protocolo BLE del módulo EROBOT del Vortex XT5 / MAXWHEEL S50 Pro.
 * Basado en vortex-xt5-telemetry y corregido con una prueba en vivo del XT5: solo lectura.
 *
 * Trama: 1A A1 | cmd | 03 12 | datos... | CRC16 (big-endian) | 1F F1
 * El CRC es CRC-16/MODBUS sobre cmd, header y datos.
 * Los índices de bytes de abajo son sobre el payload (data) de cada trama.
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
  /** Byte 3: batería en %. */
  battery: number;
  /** Bytes 4 y 8 (bits 0-1), 10 bits ÷10: velocidad en km/h. */
  speed: number;
  /** Byte 7: límite configurado en km/h (50 normal, 25 con limitador). */
  speedLimitKmh: number;
  /** Bytes 12-13: temperaturas aproximadas en °C. */
  temp1: number;
  temp2: number;
  /** Byte 10, bits 0-1: 0 Caminar · 1 Eco · 2 D · 3 S. */
  mode: number;
  /** Byte 10, bit 0x10: motor delantero encendido (tracción dual). */
  frontMotorOn: boolean;
  /** Byte 10, bit 0x08: pantalla en millas. */
  miles: boolean;
  /** Byte 0, bit 0x10: luces encendidas (sensor automático o manual). */
  lightsOn: boolean;
  /** Byte 1, bit 0x20: scooter bloqueado (requiere tag NFC). */
  locked: boolean;
  /** Byte 1, bit 0x08: freno apretado. */
  brake: boolean;
  /** Byte 1, bit 0x40 (duplicado en byte 11): control de crucero activo. */
  cruise: boolean;
  /** Byte 11, bit 0x80: zero start desactivado / kick start activado. */
  kickStart: boolean;
}

export interface Info2Frame extends BaseParsedFrame {
  kind: 'info2';
  /** Bytes 2-3 little-endian, ÷100: voltaje en V. */
  voltage: number;
  /** Byte 4: 0 en reposo; sube durante la alarma del XT5 bloqueado (20–220 observado). */
  alarmLoad: number;
  /** Bytes 8-9 little-endian, en km: odómetro total (coincide con la pantalla). */
  odometerKm: number;
  /** Byte 11: 0 en reposo; en algunas alarmas subió 1, 2. */
  alarmExtra: number;
  /** Bytes 14-15 little-endian, ÷10: valor sin explicar (386,1 en la unidad probada). */
  auxReading: number;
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

export function modeName(value: number, lang: 'es' | 'en' = 'es'): string {
  const meta = MODE_META[value];
  if (!meta) return lang === 'en' ? `Mode ${value}` : `Modo ${value}`;
  if (lang === 'en' && value === 0) return 'Walk';
  return meta.name;
}

export function modeLimitLabel(value: number, lang: 'es' | 'en' = 'es'): string | null {
  const meta = MODE_META[value];
  if (!meta) return null;
  if (lang === 'en') {
    return meta.limiterKmh !== undefined
      ? `Up to ${meta.maxSpeedKmh} km/h (${meta.limiterKmh} with limiter)`
      : `Up to ${meta.maxSpeedKmh} km/h`;
  }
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
    const flagsB = data[1] ?? 0;
    const modeByte = data[10] ?? 0;
    const byte11 = data[11] ?? 0;
    return {
      ...base,
      kind: 'info1',
      battery: data[3],
      speed,
      speedLimitKmh: data[7],
      temp1: data[12],
      temp2: data[13],
      // Mapeo confirmado en vivo con el XT5 (no coincide con el byte 8 de 0x21).
      mode: modeByte & 0x03,
      frontMotorOn: (modeByte & 0x10) !== 0,
      miles: (modeByte & 0x08) !== 0,
      lightsOn: ((data[0] ?? 0) & 0x10) !== 0,
      locked: (flagsB & 0x20) !== 0,
      brake: (flagsB & 0x08) !== 0,
      cruise: (flagsB & 0x40) !== 0,
      kickStart: (byte11 & 0x80) !== 0,
    };
  }

  if (cmd === 0x21 && data.length >= 16) {
    return {
      ...base,
      kind: 'info2',
      voltage: ((data[3] << 8) | data[2]) / 100,
      alarmLoad: data[4] ?? 0,
      odometerKm: (data[8] ?? 0) | ((data[9] ?? 0) << 8),
      alarmExtra: data[11] ?? 0,
      auxReading: ((data[15] << 8) | data[14]) / 10,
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
