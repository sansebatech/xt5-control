import { useCallback, useEffect, useRef, useState } from 'react';
import { EROBOT_NAME_PREFIX, NOTIFY_UUID, SERVICE_UUID, extractFrames } from '../lib/telemetry';
import { Xt5Native, isNativeAndroid, type NativeBleStatus } from '../lib/native';
import { loadAutoReconnectPrefs, saveAutoReconnectPrefs, shouldAutoReconnect } from '../lib/autoConnect';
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

export type TelemetryStatus = 'unsupported' | 'disconnected' | 'connecting' | 'reconnecting' | 'connected' | 'error';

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
const WEB_RECONNECT_BASE_MS = 1200;
const WEB_RECONNECT_MAX_MS = 12_000;
const NATIVE_RETRY_BASE_MS = 3000;
const NATIVE_RETRY_MAX_MS = 20_000;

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
  /** true mientras el usuario quiere estar conectado (permite reconectar solo). */
  const wantRef = useRef(false);
  const webReconnectTimerRef = useRef<number | null>(null);
  const webReconnectAttemptRef = useRef(0);
  const nativeRetryTimerRef = useRef<number | null>(null);
  const nativeRetryAttemptRef = useRef(0);
  const handleNotificationRef = useRef<(event: Event) => void>(() => undefined);
  const statusRef = useRef<TelemetryStatus>(status);
  statusRef.current = status;
  /** true si el usuario desconectó a mano: no se reconecta solo hasta que vuelva a conectar. */
  const manuallyStoppedRef = useRef(false);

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
  handleNotificationRef.current = handleNotification;

  const stopDemoTimer = useCallback(() => {
    if (demoTimerRef.current !== null) {
      window.clearInterval(demoTimerRef.current);
      demoTimerRef.current = null;
    }
  }, []);

  const clearWebReconnectTimer = useCallback(() => {
    if (webReconnectTimerRef.current !== null) {
      window.clearTimeout(webReconnectTimerRef.current);
      webReconnectTimerRef.current = null;
    }
  }, []);

  const clearNativeRetryTimer = useCallback(() => {
    if (nativeRetryTimerRef.current !== null) {
      window.clearTimeout(nativeRetryTimerRef.current);
      nativeRetryTimerRef.current = null;
    }
  }, []);

  /** Suelta la característica de notificaciones (sin tocar el dispositivo recordado). */
  const detachCharacteristic = useCallback(() => {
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
    characteristicRef.current = null;
    notifyHandlerRef.current = null;
    rxBufferRef.current = [];
  }, []);

  /** Suelta todo lo de Web Bluetooth, incluido el dispositivo recordado. */
  const detachDevice = useCallback(() => {
    detachCharacteristic();
    const device = deviceRef.current;
    const disconnectHandler = disconnectHandlerRef.current;
    if (device && disconnectHandler) {
      try {
        device.removeEventListener('gattserverdisconnected', disconnectHandler);
      } catch {
        // Ignorar.
      }
    }
    deviceRef.current = null;
    disconnectHandlerRef.current = null;
  }, [detachCharacteristic]);

  const scheduleNativeRetry = useCallback(() => {
    if (isNativeAndroid() === false || !wantRef.current || demoRef.current) return;
    clearNativeRetryTimer();
    const attempt = nativeRetryAttemptRef.current;
    const delay = Math.min(NATIVE_RETRY_MAX_MS, NATIVE_RETRY_BASE_MS * 2 ** Math.min(attempt, 4));
    nativeRetryAttemptRef.current = attempt + 1;
    if (!isNativeAndroid()) return;
    nativeRetryTimerRef.current = window.setTimeout(() => {
      nativeRetryTimerRef.current = null;
      if (!wantRef.current || demoRef.current) return;
      void Xt5Native.connect({ scanAll: false }).catch(() => {
        scheduleNativeRetry();
      });
    }, delay);
  }, [clearNativeRetryTimer]);

  const scheduleWebReconnect = useCallback(() => {
    const device = deviceRef.current;
    if (!wantRef.current || demoRef.current || !device?.gatt) return;
    clearWebReconnectTimer();
    const attempt = webReconnectAttemptRef.current;
    const delay = Math.min(WEB_RECONNECT_MAX_MS, WEB_RECONNECT_BASE_MS * 2 ** Math.min(attempt, 4));
    webReconnectAttemptRef.current = attempt + 1;
    setStatus('reconnecting');
    webReconnectTimerRef.current = window.setTimeout(() => {
      webReconnectTimerRef.current = null;
      const current = deviceRef.current;
      if (!wantRef.current || demoRef.current || !current?.gatt) return;
      void (async () => {
        try {
          const server = await current.gatt!.connect();
          const service = await server.getPrimaryService(SERVICE_UUID);
          const characteristic = await service.getCharacteristic(NOTIFY_UUID);
          if (!wantRef.current || deviceRef.current !== current) {
            try {
              current.gatt!.disconnect();
            } catch {
              // Ignorar.
            }
            return;
          }
          characteristicRef.current = characteristic;
          rxBufferRef.current = [];
          notifyHandlerRef.current = handleNotificationRef.current;
          characteristic.addEventListener('characteristicvaluechanged', handleNotificationRef.current);
          await characteristic.startNotifications();
          webReconnectAttemptRef.current = 0;
          saveAutoReconnectPrefs(true);
          setDeviceName(current.name || EROBOT_NAME_PREFIX);
          setError(null);
          setStatus('connected');
        } catch {
          detachCharacteristic();
          if (wantRef.current && !demoRef.current && deviceRef.current === current) {
            scheduleWebReconnect();
          }
        }
      })();
    }, delay);
  }, [clearWebReconnectTimer, detachCharacteristic]);

  const attachWebDevice = useCallback(
    async (selected: BluetoothDevice) => {
      deviceRef.current = selected;
      wantRef.current = true;

      const handleGattDisconnected = () => {
        if (deviceRef.current !== selected) return;
        // Se cayó la conexión: olvidamos la característica pero seguimos intentando solos.
        detachCharacteristic();
        if (!wantRef.current || demoRef.current) {
          setDeviceName(null);
          setStatus('disconnected');
          return;
        }
        setDeviceName(selected.name || EROBOT_NAME_PREFIX);
        webReconnectAttemptRef.current = 0;
        scheduleWebReconnect();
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

      saveAutoReconnectPrefs(true);
      setDeviceName(selected.name || EROBOT_NAME_PREFIX);
      demoRef.current = false;
      setDemo(false);
      setError(null);
      setStatus('connected');
    },
    [detachCharacteristic, handleNotification, scheduleWebReconnect],
  );

  /** Reintenta con un dispositivo ya autorizado (Web Bluetooth getDevices) sin pedir gesto. */
  const tryWebAutoConnect = useCallback(async () => {
    const bluetooth = (typeof navigator !== 'undefined' ? navigator.bluetooth : undefined) as
      | (Bluetooth & { getDevices?: () => Promise<BluetoothDevice[]> })
      | undefined;
    if (!bluetooth || typeof bluetooth.getDevices !== 'function') return;
    try {
      const devices = await bluetooth.getDevices();
      const prefix = EROBOT_NAME_PREFIX.toUpperCase();
      const selected = devices.find((device) => (device.name || '').toUpperCase().startsWith(prefix));
      if (!selected) return;
      stopDemoTimer();
      demoRef.current = false;
      setDemo(false);
      setError(null);
      setDeviceName(selected.name || null);
      setStatus('connecting');
      webReconnectAttemptRef.current = 0;
      try {
        await attachWebDevice(selected);
      } catch (err) {
        wantRef.current = false;
        detachCharacteristic();
        detachDevice();
        if (selected.gatt?.connected) {
          try {
            selected.gatt.disconnect();
          } catch {
            // Ignorar.
          }
        }
        setDeviceName(null);
        setError(errorMessage(err));
        setStatus('error');
      }
    } catch {
      // Sin permiso persistente: seguimos esperando una conexión manual.
    }
  }, [attachWebDevice, detachCharacteristic, detachDevice, stopDemoTimer]);

  const connectInternal = useCallback(
    async (showAll: boolean) => {
      if (demoRef.current) setStore(createEmptyStore());
      if (isNativeAndroid()) {
        stopDemoTimer();
        clearNativeRetryTimer();
        demoRef.current = false;
        setDemo(false);
        setError(null);
        setStatus('connecting');
        manuallyStoppedRef.current = false;
        wantRef.current = true;
        try {
          const perm = await Xt5Native.ensurePermissions();
          if (!perm.granted) {
            wantRef.current = false;
            setError(t('ble.errorPermissions'));
            setStatus('error');
            return;
          }
          if (!perm.bluetoothEnabled) {
            wantRef.current = false;
            setError(t('ble.errorBluetoothOff'));
            setStatus('error');
            return;
          }
          setDeviceName(null);
          nativeRetryAttemptRef.current = 0;
          await Xt5Native.connect({ scanAll: showAll });
        } catch (err) {
          setError(errorMessage(err));
          setStatus('error');
          // Falló el arranque de la conexión: reintentamos solos con espera creciente.
          scheduleNativeRetry();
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
      wantRef.current = false;
      clearWebReconnectTimer();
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
      manuallyStoppedRef.current = false;
      webReconnectAttemptRef.current = 0;

      try {
        const options: RequestDeviceOptions = showAll
          ? { acceptAllDevices: true, optionalServices: [SERVICE_UUID] }
          : { filters: [{ namePrefix: EROBOT_NAME_PREFIX }], optionalServices: [SERVICE_UUID] };
        const selected = await bluetooth.requestDevice(options);
        await attachWebDevice(selected);
      } catch (err) {
        wantRef.current = false;
        clearWebReconnectTimer();
        const name = err && typeof err === 'object' && 'name' in err ? (err as { name?: string }).name : undefined;
        const failed = deviceRef.current;
        detachDevice();
        if (failed?.gatt?.connected) {
          try {
            failed.gatt.disconnect();
          } catch {
            // Ignorar.
          }
        }
        if (name === 'NotFoundError') {
          // El usuario cerró el diálogo o no eligió dispositivo: no es un error.
          setDeviceName(null);
          setStatus('disconnected');
          return;
        }
        setDeviceName(null);
        demoRef.current = false;
        setDemo(false);
        setError(errorMessage(err));
        setStatus('error');
      }
    },
    [
      attachWebDevice,
      clearNativeRetryTimer,
      clearWebReconnectTimer,
      detachCharacteristic,
      detachDevice,
      scheduleNativeRetry,
      scheduleWebReconnect,
      stopDemoTimer,
    ],
  );

  const connect = useCallback(() => {
    void connectInternal(false);
  }, [connectInternal]);

  const connectAny = useCallback(() => {
    void connectInternal(true);
  }, [connectInternal]);

  const disconnect = useCallback(() => {
    if (demoRef.current) setStore(createEmptyStore());
    stopDemoTimer();
    wantRef.current = false;
    clearWebReconnectTimer();
    clearNativeRetryTimer();
    if (!demoRef.current) {
      manuallyStoppedRef.current = true;
      saveAutoReconnectPrefs(false);
    }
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
  }, [clearNativeRetryTimer, clearWebReconnectTimer, detachDevice, demo, stopDemoTimer]);

  const startDemo = useCallback(() => {
    stopDemoTimer();
    clearWebReconnectTimer();
    clearNativeRetryTimer();
    wantRef.current = false;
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
  }, [clearNativeRetryTimer, clearWebReconnectTimer, detachDevice, ingestFrames, stopDemoTimer]);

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

  // Reconexión automática al abrir o volver a primer plano si el usuario dejó
  // la conexión activa (no aplica tras desconectar a mano ni en modo demo).
  const autoReconnect = useCallback(() => {
    if (demoRef.current || wantRef.current) return;
    const prefs = loadAutoReconnectPrefs();
    const statusNow = statusRef.current;
    if (
      !shouldAutoReconnect({
        prefs,
        status: statusNow,
        demo: demoRef.current,
        manuallyStopped: manuallyStoppedRef.current,
        native: isNativeAndroid(),
      })
    ) {
      return;
    }
    if (isNativeAndroid()) {
      void connectInternal(false);
    } else {
      void tryWebAutoConnect();
    }
  }, [connectInternal, tryWebAutoConnect]);

  useEffect(() => {
    autoReconnect();
    const onVisible = () => {
      if (document.visibilityState === 'visible') autoReconnect();
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => document.removeEventListener('visibilitychange', onVisible);
  }, [autoReconnect]);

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
            nativeRetryAttemptRef.current = 0;
            clearNativeRetryTimer();
            setDeviceName(data.deviceName || 'EROBOT');
            demoRef.current = false;
            setDemo(false);
            setError(null);
            saveAutoReconnectPrefs(true);
            setStatus('connected');
          } else if (data.status === 'reconnecting' || data.status === 'connecting' || data.status === 'scanning') {
            setDeviceName(data.deviceName || null);
            // El cliente nativo reintenta solo; desde JS solo mostramos el estado.
            setStatus(data.status === 'connecting' || data.status === 'scanning' ? 'connecting' : 'reconnecting');
          } else if (data.status === 'error') {
            setError(data.error || t('ble.errorConnection'));
            setDeviceName(null);
            setStatus('error');
            if (wantRef.current) scheduleNativeRetry();
          } else if (data.status === 'disconnected') {
            setDeviceName(null);
            setError(null);
            setStatus('disconnected');
            if (wantRef.current) {
              setStatus('reconnecting');
              scheduleNativeRetry();
            }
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
          saveAutoReconnectPrefs(true);
          setStatus('connected');
        } else if (st.ble.status === 'reconnecting') {
          setDeviceName(st.ble.deviceName || null);
          setStatus('reconnecting');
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
  }, [clearNativeRetryTimer, ingestFrames, scheduleNativeRetry]);

  // Al desmontar la app se corta la conexión y la demo.
  useEffect(() => {
    return () => {
      stopDemoTimer();
      clearWebReconnectTimer();
      clearNativeRetryTimer();
      wantRef.current = false;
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
  }, [clearNativeRetryTimer, clearWebReconnectTimer, detachDevice, stopDemoTimer]);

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
