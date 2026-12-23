/*
 * Lectura directa del módulo EROBOT del Vortex XT5 por Web Bluetooth.
 * Solo lectura: misma trama y mismo mapeo que la app (src/lib/telemetry.ts).
 *
 * Trama: 1A A1 | cmd | 03 12 | datos... | CRC16 (big-endian) | 1F F1
 * CRC-16/MODBUS sobre cmd, header y datos.
 *
 * Se usa como script clásico en el sitio (window.XT5Ble) y en pruebas Node
 * (globalThis.XT5Ble) sin dependencias.
 */
(function (global) {
  'use strict';

  var SERVICE_UUID = '0000ff60-0000-1000-8000-00805f9b34fb';
  var NOTIFY_UUID = '0000ff61-0000-1000-8000-00805f9b34fb';
  var EROBOT_NAME_PREFIX = 'EROBOT';
  var MAX_RX_BUFFER = 4096;
  var RX_BUFFER_KEEP = 1024;

  function crc16Modbus(bytes) {
    var crc = 0xffff;
    for (var i = 0; i < bytes.length; i += 1) {
      crc ^= bytes[i] & 0xff;
      for (var j = 0; j < 8; j += 1) {
        crc = crc & 1 ? (crc >>> 1) ^ 0xa001 : crc >>> 1;
      }
    }
    return crc & 0xffff;
  }

  function verifyFrame(frame) {
    if (frame.length < 9) return false;
    if (frame[0] !== 0x1a || frame[1] !== 0xa1) return false;
    if (frame[frame.length - 2] !== 0x1f || frame[frame.length - 1] !== 0xf1) return false;
    var expected = ((frame[frame.length - 4] & 0xff) << 8) | (frame[frame.length - 3] & 0xff);
    var body = [];
    for (var i = 0; i < frame.length - 6; i += 1) body.push(frame[i + 2]);
    return crc16Modbus(body) === expected;
  }

  function bytesToHex(bytes) {
    var out = '';
    for (var i = 0; i < bytes.length; i += 1) {
      if (i > 0) out += ' ';
      out += (bytes[i] & 0xff).toString(16).padStart(2, '0');
    }
    return out;
  }

  function extractFrames(input) {
    var buf = Array.prototype.slice.call(input);
    var frames = [];

    while (buf.length >= 10) {
      var start = -1;
      for (var i = 0; i < buf.length - 1; i += 1) {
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

      var end = -1;
      for (var k = 2; k < buf.length - 1; k += 1) {
        if (buf[k] === 0x1f && buf[k + 1] === 0xf1) {
          end = k + 2;
          break;
        }
      }
      if (end < 0) break;

      var candidate = buf.slice(0, end);
      if (verifyFrame(candidate)) {
        frames.push(candidate);
        buf = buf.slice(end);
      } else {
        buf = buf.slice(1);
      }
    }

    return { frames: frames, rest: buf };
  }

  function parseFrame(frame) {
    var cmd = frame[2];
    var data = frame.slice(5, frame.length - 4);
    var base = { cmd: cmd, data: data, raw: frame.slice(), rawHex: bytesToHex(frame) };

    if (cmd === 0x20 && data.length >= 14) {
      var flagsB = data[1] || 0;
      var modeByte = data[10] || 0;
      var byte11 = data[11] || 0;
      return {
        cmd: base.cmd,
        data: base.data,
        raw: base.raw,
        rawHex: base.rawHex,
        kind: 'info1',
        battery: data[3],
        speed: (((data[8] & 0x03) << 8) | data[4]) / 10,
        speedLimitKmh: data[7],
        temp1: data[12],
        temp2: data[13],
        mode: modeByte & 0x03,
        frontMotorOn: (modeByte & 0x10) !== 0,
        miles: (modeByte & 0x08) !== 0,
        lightsOn: ((data[0] || 0) & 0x10) !== 0,
        locked: (flagsB & 0x20) !== 0,
        brake: (flagsB & 0x08) !== 0,
        cruise: (flagsB & 0x40) !== 0,
        kickStart: (byte11 & 0x80) !== 0,
      };
    }

    if (cmd === 0x21 && data.length >= 16) {
      return {
        cmd: base.cmd,
        data: base.data,
        raw: base.raw,
        rawHex: base.rawHex,
        kind: 'info2',
        voltage: ((data[3] << 8) | data[2]) / 100,
        alarmLoad: data[4] || 0,
        odometerKm: (data[8] || 0) | ((data[9] || 0) << 8),
        alarmExtra: data[11] || 0,
        auxReading: ((data[15] << 8) | data[14]) / 10,
      };
    }

    if (cmd === 0x22 && data.length >= 1) {
      return {
        cmd: base.cmd,
        data: base.data,
        raw: base.raw,
        rawHex: base.rawHex,
        kind: 'info3',
        state: data[0],
      };
    }

    return {
      cmd: base.cmd,
      data: base.data,
      raw: base.raw,
      rawHex: base.rawHex,
      kind: 'unknown',
    };
  }

  function modeName(mode, lang) {
    var names = lang === 'en' ? ['Walk', 'Eco', 'D', 'S'] : ['Caminar', 'Eco', 'D', 'S'];
    if (mode === 0 || mode === 1 || mode === 2 || mode === 3) return names[mode];
    return (lang === 'en' ? 'Mode ' : 'Modo ') + mode;
  }

  function isSupported() {
    return typeof navigator !== 'undefined' && Boolean(navigator.bluetooth);
  }

  /**
   * Pide un EROBOT al usuario y se suscribe a sus notificaciones.
   * Devuelve una promesa con { deviceName, disconnect }.
   * onFrame(parsed): cada trama válida (info1/info2/info3/unknown).
   * onDisconnect(): cuando el scooter se desconecta solo o por disconnect().
   */
  function connect(onFrame, onDisconnect) {
    if (!isSupported()) {
      var unsupported = new Error('Web Bluetooth no disponible');
      unsupported.name = 'NotSupportedError';
      return Promise.reject(unsupported);
    }
    var bt = navigator.bluetooth;
    var session = {
      device: null,
      characteristic: null,
      handler: null,
      buffer: [],
      closed: false,
      intentional: false,
      notifyDisconnect: function () {
        if (session.intentional || session.closed) return;
        session.closed = true;
        session.buffer = [];
        if (typeof onDisconnect === 'function') onDisconnect();
      },
      disconnect: function () {
        session.closed = true;
        session.intentional = true;
        session.buffer = [];
        var characteristic = session.characteristic;
        if (characteristic && session.handler) {
          try {
            characteristic.removeEventListener('characteristicvaluechanged', session.handler);
          } catch (e) {}
        }
        if (characteristic) {
          try {
            Promise.resolve(characteristic.stopNotifications()).catch(function () {});
          } catch (e) {}
        }
        session.characteristic = null;
        session.handler = null;
        try {
          if (session.device && session.device.gatt && session.device.gatt.connected) {
            session.device.gatt.disconnect();
          }
        } catch (e) {}
      },
    };

    function handleNotify(event) {
      var target = (event && event.target) || session.characteristic;
      var value = (target && target.value) || (session.characteristic && session.characteristic.value);
      if (!value) return;
      var bytes = [];
      for (var i = 0; i < value.byteLength; i += 1) bytes.push(value.getUint8(i));
      session.buffer = session.buffer.concat(bytes);
      if (session.buffer.length > MAX_RX_BUFFER) {
        session.buffer = session.buffer.slice(-RX_BUFFER_KEEP);
      }
      var result = extractFrames(session.buffer);
      session.buffer = result.rest;
      for (var f = 0; f < result.frames.length; f += 1) {
        if (typeof onFrame === 'function') onFrame(parseFrame(result.frames[f]));
      }
    }

    // requestDevice debe llamarse dentro del gesto del usuario: va primero, sin esperas.
    return bt
      .requestDevice({
        filters: [{ namePrefix: EROBOT_NAME_PREFIX }],
        optionalServices: [SERVICE_UUID],
      })
      .then(function (device) {
        session.device = device;
        device.addEventListener('gattserverdisconnected', session.notifyDisconnect);
        if (!device.gatt) {
          var noGatt = new Error('GATT no disponible');
          noGatt.name = 'NetworkError';
          throw noGatt;
        }
        return device.gatt.connect().then(function (server) {
          return server.getPrimaryService(SERVICE_UUID);
        });
      })
      .then(function (service) {
        return service.getCharacteristic(NOTIFY_UUID);
      })
      .then(function (characteristic) {
        session.characteristic = characteristic;
        session.handler = handleNotify;
        characteristic.addEventListener('characteristicvaluechanged', handleNotify);
        return characteristic.startNotifications().then(function () {
          return {
            deviceName: (session.device && session.device.name) || EROBOT_NAME_PREFIX,
            disconnect: session.disconnect,
          };
        });
      })
      .catch(function (error) {
        session.disconnect();
        throw error;
      });
  }

  var api = {
    SERVICE_UUID: SERVICE_UUID,
    NOTIFY_UUID: NOTIFY_UUID,
    EROBOT_NAME_PREFIX: EROBOT_NAME_PREFIX,
    crc16Modbus: crc16Modbus,
    verifyFrame: verifyFrame,
    bytesToHex: bytesToHex,
    extractFrames: extractFrames,
    parseFrame: parseFrame,
    modeName: modeName,
    isSupported: isSupported,
    connect: connect,
  };

  global.XT5Ble = api;
})(typeof globalThis !== 'undefined' ? globalThis : typeof window !== 'undefined' ? window : this);
