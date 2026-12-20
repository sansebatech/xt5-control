import { describe, expect, it } from 'vitest';
import {
  CAPTURED_DEMO_FRAMES,
  buildFrame,
  bytesToHex,
  crc16Modbus,
  extractFrames,
  hexToBytes,
  modeLimitLabel,
  modeName,
  parseFrame,
  verifyFrame,
} from './telemetry';

const capturedFrames = CAPTURED_DEMO_FRAMES.map((hex) => hexToBytes(hex));

describe('protocolo BLE del EROBOT', () => {
  it('calcula el CRC-16/MODBUS del heartbeat', () => {
    expect(crc16Modbus(hexToBytes('22 03 01 01'))).toBe(0x0c3a);
  });

  it('valida el CRC y los delimitadores de las tramas capturadas', () => {
    for (const frame of capturedFrames) {
      expect(verifyFrame(frame)).toBe(true);
    }

    const corrupted = capturedFrames[0].slice();
    corrupted[10] ^= 0xff;
    expect(verifyFrame(corrupted)).toBe(false);
    expect(verifyFrame(capturedFrames[0].slice(0, 8))).toBe(false);
    expect(verifyFrame([0x1b, 0xa1, ...capturedFrames[0].slice(2)])).toBe(false);
    expect(verifyFrame([...capturedFrames[0].slice(0, -1), 0x00])).toBe(false);
  });

  it('decodifica Info1, Info2 e Info3 con el mapeo confirmado en vivo', () => {
    const info1 = parseFrame(capturedFrames[0]);
    expect(info1.kind).toBe('info1');
    if (info1.kind === 'info1') {
      expect(info1.battery).toBe(87);
      expect(info1.speed).toBe(0);
      expect(info1.speedLimitKmh).toBe(50);
      expect(info1.temp1).toBe(35);
      expect(info1.temp2).toBe(33);
      expect(info1.mode).toBe(1); // byte 10 = 0x01 en la captura
      expect(info1.frontMotorOn).toBe(false);
      expect(info1.miles).toBe(false);
      expect(info1.lightsOn).toBe(false);
      expect(info1.locked).toBe(false);
      expect(info1.brake).toBe(false);
      expect(info1.cruise).toBe(false);
      expect(info1.kickStart).toBe(false);
      expect(info1.rawHex).toBe(CAPTURED_DEMO_FRAMES[0].toLowerCase());
    }

    const info2 = parseFrame(capturedFrames[1]);
    expect(info2.kind).toBe('info2');
    if (info2.kind === 'info2') {
      expect(info2.voltage).toBe(52.4);
      expect(info2.alarmLoad).toBe(0);
      expect(info2.alarmExtra).toBe(0);
      // Captura: bytes 8-9 = 2A 00 -> 42 km (coincide con el odómetro de la pantalla).
      expect(info2.odometerKm).toBe(42);
      // Bytes 14-15 = 15 0F -> 0x0F15 = 3861 -> 386,1 (valor sin explicar).
      expect(info2.auxReading).toBe(386.1);
    }

    const info3 = parseFrame(capturedFrames[2]);
    expect(info3.kind).toBe('info3');
    if (info3.kind === 'info3') {
      expect(info3.state).toBe(1);
    }
  });

  it('decodifica la señal de alarma capturada en la trama 0x21 (byte 4 y byte 11)', () => {
    const data = [0x00, 0x00, 0xe6, 0x14, 0xdc, 0x00, 0x00, 0x00, 0x2a, 0x00, 0x00, 0x02, 0x00, 0x00, 0x15, 0x0f, 0x00, 0x00, 0x00];
    const frame = buildFrame(0x21, data);
    const info2 = parseFrame(frame);
    expect(info2.kind).toBe('info2');
    if (info2.kind === 'info2') {
      expect(info2.voltage).toBe(53.5);
      expect(info2.alarmLoad).toBe(220);
      expect(info2.alarmExtra).toBe(2);
      expect(info2.odometerKm).toBe(42);
      expect(info2.auxReading).toBe(386.1);
    }
  });

  it('decodifica todos los estados de la trama 0x20 confirmados con el scooter', () => {
    const data = new Array<number>(18).fill(0);
    data[0] = 0x10; // luces encendidas
    data[1] = 0x4a; // freno 0x08 + cruise 0x40 + bit fijo 0x02
    data[3] = 100;
    data[7] = 25; // limitador encendido
    data[10] = 0x10 | 0x08 | 3; // motor delantero + millas + modo S
    data[11] = 0x80; // zero start desactivado (kick start)
    const parsed = parseFrame(buildFrame(0x20, data));
    expect(parsed.kind).toBe('info1');
    if (parsed.kind === 'info1') {
      expect(parsed.mode).toBe(3);
      expect(parsed.frontMotorOn).toBe(true);
      expect(parsed.miles).toBe(true);
      expect(parsed.lightsOn).toBe(true);
      expect(parsed.locked).toBe(false);
      expect(parsed.brake).toBe(true);
      expect(parsed.cruise).toBe(true);
      expect(parsed.kickStart).toBe(true);
      expect(parsed.speedLimitKmh).toBe(25);
    }

    // Bloqueado: byte 1 = 0x22 (0x20 bloqueo + bit fijo 0x02); byte 10 = 0 (Caminar).
    const lockedData = new Array<number>(18).fill(0);
    lockedData[1] = 0x22;
    lockedData[10] = 0x00;
    const locked = parseFrame(buildFrame(0x20, lockedData));
    expect(locked.kind).toBe('info1');
    if (locked.kind === 'info1') {
      expect(locked.locked).toBe(true);
      expect(locked.brake).toBe(false);
      expect(locked.cruise).toBe(false);
      expect(locked.mode).toBe(0);
    }
  });

  it('decodifica velocidad de 10 bits y batería desde una trama armada', () => {
    const data = new Array<number>(18).fill(0);
    data[3] = 64;
    data[4] = 972 & 0xff; // 97.2 km/h: byte bajo
    data[7] = 50;
    data[8] = (972 >> 8) & 0x03; // bits altos de la velocidad
    const frame = buildFrame(0x20, data);
    expect(verifyFrame(frame)).toBe(true);
    const parsed = parseFrame(frame);
    expect(parsed.kind).toBe('info1');
    if (parsed.kind === 'info1') {
      expect(parsed.battery).toBe(64);
      expect(parsed.speed).toBe(97.2);
      expect(parsed.speedLimitKmh).toBe(50);
    }
  });

  it('arma tramas idénticas a las capturadas', () => {
    expect(bytesToHex(buildFrame(0x22, [0x01], [0x03, 0x01]))).toBe(CAPTURED_DEMO_FRAMES[2].toLowerCase());
  });

  it('reensambla notificaciones partidas en trozos de 7 bytes', () => {
    const stream = capturedFrames.flat();
    let acc: number[] = [];
    const frames: number[][] = [];
    for (const byte of stream) {
      acc.push(byte);
      if (acc.length >= 7) {
        const out = extractFrames(acc);
        frames.push(...out.frames);
        acc = out.rest;
      }
    }
    const tail = extractFrames(acc);
    frames.push(...tail.frames);
    expect(frames).toHaveLength(3);
    expect(tail.rest).toEqual([]);
  });

  it('espera el resto de una trama incompleta y descarta basura previa', () => {
    const full = capturedFrames[0];
    const partial = extractFrames([0x00, 0xff, ...full.slice(0, -2)]);
    expect(partial.frames).toHaveLength(0);
    const done = extractFrames([...partial.rest, full[full.length - 2], full[full.length - 1]]);
    expect(done.frames).toHaveLength(1);
    expect(done.rest).toEqual([]);
  });

  it('se recupera de una trama con CRC roto', () => {
    const broken = capturedFrames[0].slice();
    broken[8] ^= 0x01;
    const input = [...capturedFrames[0], ...broken, ...capturedFrames[1]];
    const out = extractFrames(input);
    expect(out.frames).toHaveLength(2);
    expect(parseFrame(out.frames[1]).kind).toBe('info2');
  });

  it('ignora comandos desconocidos y nombra los modos', () => {
    const parsed = parseFrame(buildFrame(0x30, [1, 2, 3]));
    expect(parsed.kind).toBe('unknown');
    expect(modeName(0)).toBe('Caminar');
    expect(modeName(1)).toBe('Eco');
    expect(modeName(2)).toBe('D');
    expect(modeName(3)).toBe('S');
    expect(modeName(9)).toBe('Modo 9');
    expect(modeName(0, 'en')).toBe('Walk');
    expect(modeName(1, 'en')).toBe('Eco');
    expect(modeName(9, 'en')).toBe('Mode 9');
    expect(modeLimitLabel(0)).toBe('Hasta 6 km/h');
    expect(modeLimitLabel(1)).toBe('Hasta 10 km/h');
    expect(modeLimitLabel(2)).toBe('Hasta 15 km/h');
    expect(modeLimitLabel(3)).toBe('Hasta 50 km/h (25 con limitador)');
    expect(modeLimitLabel(1, 'en')).toBe('Up to 10 km/h');
    expect(modeLimitLabel(3, 'en')).toBe('Up to 50 km/h (25 with limiter)');
    expect(modeLimitLabel(9)).toBeNull();
  });
});
