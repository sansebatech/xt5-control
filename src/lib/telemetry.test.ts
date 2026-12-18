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

  it('decodifica Info1, Info2 e Info3', () => {
    const info1 = parseFrame(capturedFrames[0]);
    expect(info1.kind).toBe('info1');
    if (info1.kind === 'info1') {
      expect(info1.battery).toBe(87);
      expect(info1.speed).toBe(0);
      expect(info1.maxSpeed).toBe(50);
      expect(info1.temp1).toBe(35);
      expect(info1.temp2).toBe(33);
      expect(info1.field10_11).toBe(256);
      expect(info1.rawHex).toBe(CAPTURED_DEMO_FRAMES[0].toLowerCase());
    }

    const info2 = parseFrame(capturedFrames[1]);
    expect(info2.kind).toBe('info2');
    if (info2.kind === 'info2') {
      expect(info2.voltage).toBe(52.4);
      expect(info2.total).toBe(386.1);
      expect(info2.mode).toBe(2);
    }

    const info3 = parseFrame(capturedFrames[2]);
    expect(info3.kind).toBe('info3');
    if (info3.kind === 'info3') {
      expect(info3.state).toBe(1);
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
      expect(parsed.maxSpeed).toBe(50);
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
    expect(modeLimitLabel(0)).toBe('Hasta 6 km/h');
    expect(modeLimitLabel(1)).toBe('Hasta 10 km/h');
    expect(modeLimitLabel(2)).toBe('Hasta 15 km/h');
    expect(modeLimitLabel(3)).toBe('Hasta 50 km/h (25 con limitador)');
    expect(modeLimitLabel(9)).toBeNull();
  });
});
