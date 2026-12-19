import { useCallback, useEffect, useRef, useState } from 'react';
import { EROBOT_NAME_PREFIX, NOTIFY_UUID, SERVICE_UUID, extractFrames } from '../lib/telemetry';
import { Xt5Native, isNativeAndroid, type NativeBleStatus } from '../lib/native';
import { t } from '../lib/i18n';
import {
  applyTelemetryFrames,
  createEmptyStore,
  logRowsToCsv,
  samplesToCsv,
  type TelemetryStore,
} from '../lib/telemetryStore';
import {
  DEMO_TICK_MS,
  createDemoRide,
  stepDemoRide,
  type DemoRideState,
} from '../lib/telemetryDemo';

export type TelemetryStatus = 'unsupported' | 'disconnected' | 'connecting' | 'connected' | 'error';

export interface TelemetryController {
  status: TelemetryStatus;
  supported: boolean;
  deviceName: string | null;
  /** true cuando los datos vienen del simulador y no de un EROBOT real. */
  demo: boolean;
  error: string | null;
  store: TelemetryStore;
  /** Batería redondeada y reciente (0-100) solo si hay conexión activa; si no, null. */
  liveBatteryPct: number | null;
  connect: () => void;
  connectAny: () => void;
  disconnect: () => void;
  startDemo: () => void;
  clear: () => void;
  exportCsv: () => void;
  exportCapture: () => void;
}

const LIVE_FRESHNESS_MS = 20_000;
const MAX_RX_BUFFER = 4096;
const RX_BUFFER_KEEP = 2048;

function bluetoothAvailable(): boolean {
  return typeof navigator !== 'undefined' && Boolean(navigator.bluetooth);
}

function errorMessage(error: unknown): string {
  if (error instanceof Error && error.message) return error.message;
  if (error && typeof error === 'object' && 'message' in error) {
    const message = (error as { message?: unknown }).message;
    if (typeof message === 'string' && message) return message;
  }
  return t('ble.errorConnection');
}

function clampBatteryPercent(value: number): number {
  return Math.min(100, Math.max(0, Math.round(value)));
}

export function useTelemetry(): TelemetryController {
  const [status, setStatus] = useState<TelemetryStatus>(() =>
    isNativeAndroid() ? 'disconnected' : bluetoothAvailable() ? 'disconnected' : 'unsupported',
  );
  const [deviceName, setDeviceName] = useState<string | null>(null);
  const [demo, setDemo] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [store, setStore] = useState<TelemetryStore>(createEmptyStore);
  const [nowMs, setNowMs] = useState(() => Date.now());

  const deviceRef = useRef<BluetoothDevice | null>(null);
  const characteristicRef = useRef<BluetoothRemoteGATTCharacteristic | null>(null);
  const disconnectHandlerRef = useRef<((event: Event) => void) | null>(null);
  const notifyHandlerRef = useRef<((event: Event) => void) | null>(null);
  const rxBufferRef = useRef<number[]>([]);
  const demoRideRef = useRef<DemoRideState>(createDemoRide());
  const demoTimerRef = useRef<number | null>(null);
  const demoRef = useRef(false);

  const ingestFrames = useCallback((frames: number[][]) => {
    if (frames.length === 0) return;
    const now = Date.now();
    setStore((prev) => applyTelemetryFrames(prev, frames, now));
    setNowMs(now);
  }, []);

  const handleNotification = useCallback(
    (event: Event) => {
      const target = event.target as BluetoothRemoteGATTCharacteristic | null;
      const value = target?.value ?? characteristicRef.current?.value;
      if (!value) return;
      const bytes: number[] = [];
      for (let i = 0; i < value.byteLength; i += 1) bytes.push(value.getUint8(i));
      rxBufferRef.current = rxBufferRef.current.concat(bytes);
      if (rxBufferRef.current.length > MAX_RX_BUFFER) {
        rxBufferRef.current = rxBufferRef.current.slice(-RX_BUFFER_KEEP);
      }
      const { frames, rest } = extractFrames(rxBufferRef.current);
      rxBufferRef.current = rest;
      ingestFrames(frames);
    },
    [ingestFrames],
  );

  const stopDemoTimer = useCallback(() => {
    if (demoTimerRef.current !== null) {
      window.clearInterval(demoTimerRef.current);
      demoTimerRef.current = null;
    }
  }, []);

  const detachDevice = useCallback(() => {
    const characteristic = characteristicRef.current;
    const notifyHandler = notifyHandlerRef.current;
    if (characteristic) {
      if (notifyHandler) {
        try {
          characteristic.removeEventListener('characteristicvaluechanged', notifyHandler);
        } catch {
          // La característica puede haberse ido con el dispositivo.
        }
      }
      try {
        void Promise.resolve(characteristic.stopNotifications()).catch(() => undefined);
      } catch {
        // Si ya está desconectado, no hace falta frenar notificaciones.
      }
    }
    const device = deviceRef.current;
    const disconnectHandler = disconnectHandlerRef.current;
    if (device && disconnectHandler) {
      try {
        device.removeEventListener('gattserverdisconnected', disconnectHandler);
      } catch {
        // Ignorar.
      }
    }
    characteristicRef.current = null;
    deviceRef.current = null;
    disconnectHandlerRef.current = null;
    notifyHandlerRef.current = null;
    rxBufferRef.current = [];
  }, []);

  const connectInternal = useCallback(
    async (showAll: boolean) => {
      if (isNativeAndroid()) {
        stopDemoTimer();
        demoRef.current = false;
        setDemo(false);
        setError(null);
        setDeviceName(null);
        setStatus('connecting');
        try {
          const perm = await Xt5Native.ensurePermissions();
          if (!perm.granted) {
            setError(t('ble.errorPermissions'));
            setStatus('error');
            return;
          }
          if (!perm.bluetoothEnabled) {
            setError(t('ble.errorBluetoothOff'));
            setStatus('error');
            return;
          }
          await Xt5Native.connect({ scanAll: showAll });
        } catch (err) {
          setError(errorMessage(err));
          setStatus('error');
        }
        return;
      }

      const bluetooth = typeof navigator !== 'undefined' ? navigator.bluetooth : undefined;
      if (!bluetooth) {
        setStatus('unsupported');
        return;
      }

      // Si había una demo o una conexión previa, se cierran antes de abrir el selector.
      stopDemoTimer();
      demoRef.current = false;
        setDemo(false);
      const previous = deviceRef.current;
      detachDevice();
      if (previous?.gatt?.connected) {
        try {
          previous.gatt.disconnect();
        } catch {
          // Ignorar.
        }
      }

      setError(null);
      setDeviceName(null);
      setStatus('connecting');

      try {
        const options: RequestDeviceOptions = showAll
          ? { acceptAllDevices: true, optionalServices: [SERVICE_UUID] }
          : { filters: [{ namePrefix: EROBOT_NAME_PREFIX }], optionalServices: [SERVICE_UUID] };
        const selected = await bluetooth.requestDevice(options);
        deviceRef.current = selected;

        const handleGattDisconnected = () => {
          if (deviceRef.current !== selected) return;
          characteristicRef.current = null;
          deviceRef.current = null;
          disconnectHandlerRef.current = null;
          notifyHandlerRef.current = null;
          rxBufferRef.current = [];
          setDeviceName(null);
          demoRef.current = false;
        setDemo(false);
          setStatus('disconnected');
        };
        disconnectHandlerRef.current = handleGattDisconnected;
        selected.addEventListener('gattserverdisconnected', handleGattDisconnected);

        if (!selected.gatt) throw new Error(t('ble.errorGatt'));
        const server = await selected.gatt.connect();
        const service = await server.getPrimaryService(SERVICE_UUID);
        const characteristic = await service.getCharacteristic(NOTIFY_UUID);
        characteristicRef.current = characteristic;
        rxBufferRef.current = [];
        notifyHandlerRef.current = handleNotification;
        characteristic.addEventListener('characteristicvaluechanged', handleNotification);
        await characteristic.startNotifications();

        setDeviceName(selected.name || EROBOT_NAME_PREFIX);
        demoRef.current = false;
        setDemo(false);
        setStatus('connected');
      } catch (err) {
        const name = err && typeof err === 'object' && 'name' in err ? (err as { name?: string }).name : undefined;
        if (name === 'NotFoundError') {
          // El usuario cerró el diálogo o no eligió dispositivo: no es un error.
          setDeviceName(null);
          setStatus('disconnected');
          return;
        }
        const failed = deviceRef.current;
        detachDevice();
        if (failed?.gatt?.connected) {
          try {
            failed.gatt.disconnect();
          } catch {
            // Ignorar.
          }
        }
        setDeviceName(null);
        demoRef.current = false;
        setDemo(false);
        setError(errorMessage(err));
        setStatus('error');
      }
    },
    [detachDevice, handleNotification, stopDemoTimer],
  );

  const connect = useCallback(() => {
    void connectInternal(false);
  }, [connectInternal]);

  const connectAny = useCallback(() => {
    void connectInternal(true);
  }, [connectInternal]);

  const disconnect = useCallback(() => {
    stopDemoTimer();
    if (isNativeAndroid()) {
      if (!demo) {
        void Xt5Native.disconnect().catch(() => undefined);
      }
      demoRef.current = false;
        setDemo(false);
      setDeviceName(null);
      setError(null);
      setStatus('disconnected');
      return;
    }
    const current = deviceRef.current;
    detachDevice();
    if (current?.gatt?.connected) {
      try {
        current.gatt.disconnect();
      } catch {
        // Ignorar.
      }
    }
    demoRef.current = false;
        setDemo(false);
    setDeviceName(null);
    setError(null);
    setStatus(isNativeAndroid() ? 'disconnected' : bluetoothAvailable() ? 'disconnected' : 'unsupported');
  }, [detachDevice, demo, stopDemoTimer]);

  const startDemo = useCallback(() => {
    stopDemoTimer();
    demoRef.current = true;
    if (isNativeAndroid()) {
      void Xt5Native.disconnect().catch(() => undefined);
    }
    const previous = deviceRef.current;
    detachDevice();
    if (previous?.gatt?.connected) {
      try {
        previous.gatt.disconnect();
      } catch {
        // Ignorar.
      }
    }
    setError(null);
    setStore(createEmptyStore());
    demoRideRef.current = createDemoRide();
    setDeviceName('Demo');
    demoRef.current = true;
    setDemo(true);
    setStatus('connected');
    setNowMs(Date.now());

    const emitDemoFrames = () => {
      const step = stepDemoRide(demoRideRef.current, DEMO_TICK_MS / 1000);
      demoRideRef.current = step.state;
      ingestFrames(step.frames);
    };
    emitDemoFrames();
    demoTimerRef.current = window.setInterval(emitDemoFrames, DEMO_TICK_MS);
  }, [detachDevice, ingestFrames, stopDemoTimer]);

  const clear = useCallback(() => {
    setStore(createEmptyStore());
  }, []);

  const downloadCsv = useCallback((csv: string, prefix: string) => {
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${prefix}-${new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-')}.csv`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }, []);

  const exportCsv = useCallback(() => {
    if (store.samples.length === 0) return;
    downloadCsv(samplesToCsv(store.samples), 'xt5-control-telemetria');
  }, [downloadCsv, store.samples]);

  const exportCapture = useCallback(() => {
    if (store.logRows.length === 0) return;
    downloadCsv(logRowsToCsv(store.logRows), 'xt5-control-captura');
  }, [downloadCsv, store.logRows]);

  // Refresca el reloj para saber si la última trama sigue siendo reciente.
  useEffect(() => {
    if (status !== 'connected') return;
    setNowMs(Date.now());
    const timer = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [status]);

  // Conexión nativa Android (servicio BLE propio) mediante el plugin Xt5Native.
  useEffect(() => {
    if (!isNativeAndroid()) return undefined;
    let disposed = false;
    const handles: Array<{ remove: () => Promise<void> }> = [];

    void (async () => {
      try {
        const framesHandle = await Xt5Native.addListener('bleFrames', (raw) => {
          if (disposed) return;
          const data = raw as { frames?: number[][] };
          if (data.frames && data.frames.length > 0) ingestFrames(data.frames);
        });
        handles.push(framesHandle);

        const statusHandle = await Xt5Native.addListener('bleStatus', (raw) => {
          if (disposed || demoRef.current) return;
          const data = raw as NativeBleStatus;
          if (data.status === 'connected') {
            setDeviceName(data.deviceName || 'EROBOT');
            demoRef.current = false;
        setDemo(false);
            setError(null);
            setStatus('connected');
          } else if (data.status === 'error') {
            setError(data.error || t('ble.errorConnection'));
            setDeviceName(null);
            setStatus('error');
          } else if (data.status === 'disconnected') {
            setDeviceName(null);
            setStatus('disconnected');
          } else {
            setDeviceName(data.deviceName || null);
            setStatus('connecting');
          }
        });
        handles.push(statusHandle);

        const st = await Xt5Native.getStatus();
        if (disposed) return;
        if (st.ble.status === 'connected') {
          setDeviceName(st.ble.deviceName || 'EROBOT');
          setStatus('connected');
        } else if (st.ble.status === 'error') {
          setError(st.ble.error || t('ble.errorConnection'));
          setStatus('error');
        }
      } catch {
        // Si el plugin no está disponible, seguimos con la demo.
      }
    })();

    return () => {
      disposed = true;
      handles.forEach((h) => void h.remove().catch(() => undefined));
    };
  }, [ingestFrames]);

  // Al desmontar la app se corta la conexión y la demo.
  useEffect(() => {
    return () => {
      stopDemoTimer();
      if (isNativeAndroid()) return;
      const current = deviceRef.current;
      detachDevice();
      if (current?.gatt?.connected) {
        try {
          current.gatt.disconnect();
        } catch {
          // Ignorar.
        }
      }
    };
  }, [detachDevice, stopDemoTimer]);

  const lastUpdate = store.latest.updatedAt;
  const fresh = status === 'connected' && lastUpdate !== null && nowMs - lastUpdate <= LIVE_FRESHNESS_MS;
  const liveBatteryPct =
    fresh && store.latest.battery !== null ? clampBatteryPercent(store.latest.battery) : null;

  return {
    status,
    supported: status !== 'unsupported',
    deviceName,
    demo,
    error,
    store,
    liveBatteryPct,
    connect,
    connectAny,
    disconnect,
    startDemo,
    clear,
    exportCsv,
    exportCapture,
  };
}
