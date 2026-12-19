import { useCallback, useEffect, useRef, useState } from 'react';
import { Camera, CameraResultType, CameraSource } from '@capacitor/camera';
import { Xt5Native, isNativeAndroid, type NativeStatus } from '../../lib/native';
import type { ThemeMode } from '../../hooks/useNative';
import { loadPcSyncConfig, normalizePcUrl, savePcSyncConfig, syncTripsToPc } from '../../lib/pcSync';
import { OFFLINE_COVERAGE_DETAIL, OFFLINE_COVERAGE_TITLE, OFFLINE_NO_SIMS_NOTE } from '../../lib/offlineMode';

interface ApkSettingsProps {
  themeMode: ThemeMode;
  setThemeMode: (mode: ThemeMode) => void;
  theme: 'light' | 'dark';
  offlineForced: boolean;
  onToggleOffline: (value: boolean) => void;
  offlineActive: boolean;
}

interface TestResult {
  ok: boolean;
  elapsedS: number;
  gpsPoints: number;
  framesDelta: number;
  usedBle: boolean;
  message: string;
}

const delay = (ms: number) => new Promise((resolve) => window.setTimeout(resolve, ms));

const PREVIEW_STATUS: NativeStatus = {
  permissions: {
    granted: true,
    fineLocation: true,
    bluetooth: true,
    bluetoothEnabled: true,
    notificationsEnabled: true,
    batteryUnrestricted: true,
    sdkInt: 31,
  },
  ble: { status: 'disconnected', deviceName: null, error: null, hasBluetooth: true, bluetoothEnabled: true },
  telemetry: {
    batteryPct: 87,
    speedKmh: 0,
    voltageV: 48.2,
    odometerKm: 42,
    mode: 3,
    speedLimitKmh: 50,
    temp1: 35,
    temp2: 33,
    lightsOn: true,
    locked: false,
    brake: false,
    frontMotorOn: true,
    cruise: false,
    kickStart: false,
    miles: false,
    updatedAt: Date.now(),
    fresh: true,
    framesReceived: 12,
  },
  trip: {
    active: false,
    startedAt: 0,
    elapsedS: 0,
    routeName: '',
    plannedDistanceM: 0,
    plannedDurationS: 0,
    plannedEndBatteryPct: null,
    distanceM: 0,
    remainingM: -1,
    avgSpeedKmh: 0,
    maxSpeedKmh: 0,
    speedKmh: 0,
    movingS: 0,
    stoppedS: 0,
    batteryPct: null,
    startBatteryPct: null,
    voltageV: null,
    stops: 0,
    trackPoints: 0,
    hasFix: false,
    gpsAgeMs: -1,
    gpsStarted: false,
    selfTest: false,
    lat: null,
    lon: null,
  },
  lastTrip: null,
  lightSensor: true,
};

export function ApkSettings({
  themeMode,
  setThemeMode,
  theme,
  offlineForced,
  onToggleOffline,
  offlineActive,
}: ApkSettingsProps) {
  const native = isNativeAndroid();
  const [status, setStatus] = useState<NativeStatus | null>(null);
  const [phase, setPhase] = useState<'idle' | 'starting' | 'running' | 'finishing' | 'done'>('idle');
  const [result, setResult] = useState<TestResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [elapsed, setElapsed] = useState(0);
  const startedAtRef = useRef(0);
  const baselineRef = useRef({ frames: 0, bleConnected: false });
  const savedPc = loadPcSyncConfig();
  const [pcUrl, setPcUrl] = useState(savedPc?.url ?? '');
  const [pcToken, setPcToken] = useState(savedPc?.token ?? '');
  const [syncPhase, setSyncPhase] = useState<'idle' | 'syncing'>('idle');
  const [syncMsg, setSyncMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const refreshStatus = useCallback(async () => {
    if (!native) {
      setStatus(PREVIEW_STATUS);
      return;
    }
    try {
      const st = await Xt5Native.getStatus();
      setStatus(st);
    } catch {
      setError('No se pudo leer el estado del teléfono.');
    }
  }, [native]);

  useEffect(() => {
    void refreshStatus();
    const onVisible = () => {
      if (document.visibilityState === 'visible') void refreshStatus();
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => document.removeEventListener('visibilitychange', onVisible);
  }, [refreshStatus]);

  useEffect(() => {
    if (phase !== 'running') return undefined;
    const id = window.setInterval(() => {
      setElapsed(Math.floor((Date.now() - startedAtRef.current) / 1000));
    }, 500);
    return () => window.clearInterval(id);
  }, [phase]);

  const ensurePermissions = async () => {
    if (!native) return;
    setError(null);
    const p = await Xt5Native.ensurePermissions();
    await refreshStatus();
    if (!p.granted) setError('Faltan permisos de Bluetooth y ubicación. Aceptalos para poder grabar viajes.');
  };

  const openBatterySettings = async () => {
    if (!native) return;
    try {
      await Xt5Native.openBatterySettings();
    } catch {
      setError('No se pudieron abrir los ajustes de batería.');
    }
  };

  const startTest = async () => {
    if (!native) {
      setResult({ ok: true, elapsedS: 30, gpsPoints: 6, framesDelta: 14, usedBle: true, message: 'Simulación de prueba correcta.' });
      setPhase('done');
      return;
    }
    setError(null);
    setResult(null);
    setPhase('starting');
    try {
      const p = await Xt5Native.ensurePermissions();
      if (!p.granted) {
        setError('Primero concedé los permisos de Bluetooth y ubicación.');
        setPhase('idle');
        return;
      }
      const st = await Xt5Native.getStatus();
      baselineRef.current = {
        frames: st.telemetry.framesReceived,
        bleConnected: st.ble.status === 'connected',
      };
      await Xt5Native.startTrip({ selfTest: true, routeName: 'Prueba en segundo plano' });
      startedAtRef.current = Date.now();
      setElapsed(0);
      setPhase('running');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo iniciar la prueba.');
      setPhase('idle');
    }
  };

  const finishTest = async () => {
    if (!native) return;
    setPhase('finishing');
    try {
      await Xt5Native.stopTrip();
      let live = null;
      for (let i = 0; i < 24; i += 1) {
        await delay(250);
        const res = await Xt5Native.getTrip();
        if (!res.trip.active) {
          live = res.trip;
          break;
        }
      }
      const after = await Xt5Native.getStatus();
      setStatus(after);
      const elapsedS = live ? live.elapsedS : Math.round((Date.now() - startedAtRef.current) / 1000);
      const gpsPoints = live ? live.trackPoints : 0;
      const framesDelta = after.telemetry.framesReceived - baselineRef.current.frames;
      const usedBle = baselineRef.current.bleConnected;
      const gpsOk = elapsedS >= 15 && gpsPoints >= Math.max(2, Math.floor(elapsedS / 8));
      const bleOk = !usedBle || framesDelta > 0;
      if (elapsedS < 15) {
        setResult({
          ok: false,
          elapsedS,
          gpsPoints,
          framesDelta,
          usedBle,
          message: 'La prueba fue demasiado corta: bloqueá la pantalla y esperá al menos 20 segundos.',
        });
      } else if (gpsOk && bleOk) {
        setResult({
          ok: true,
          elapsedS,
          gpsPoints,
          framesDelta,
          usedBle,
          message: usedBle
            ? 'El GPS y el EROBOT siguieron respondiendo con la pantalla apagada.'
            : 'El GPS siguió respondiendo con la pantalla apagada. El EROBOT no estaba conectado durante la prueba.',
        });
      } else {
        setResult({
          ok: false,
          elapsedS,
          gpsPoints,
          framesDelta,
          usedBle,
          message:
            'Algo se cortó con la pantalla apagada. Revisá la optimización de batería y la prueba de segundo plano en ColorOS.',
        });
      }
      setPhase('done');
    } catch {
      setError('No se pudo cerrar la prueba.');
      setPhase('idle');
    }
  };

  const performSync = async (urlInput: string, tokenInput: string) => {
    const url = normalizePcUrl(urlInput);
    const token = tokenInput.trim().toUpperCase();
    if (!url || !token) {
      setSyncMsg({ ok: false, text: 'Completá la dirección de la PC y el código que muestra la ventana de XT5 Control.' });
      return;
    }
    savePcSyncConfig({ url, token });
    setPcUrl(url);
    setPcToken(token);
    setSyncPhase('syncing');
    setSyncMsg(null);
    try {
      const res = await syncTripsToPc({ url, token });
      setSyncMsg({
        ok: true,
        text:
          res.total === 0
            ? 'La PC respondió bien. Todavía no hay viajes guardados en el teléfono para enviar.'
            : `Listo: ${res.sent} viaje${res.sent === 1 ? '' : 's'} sincronizado${res.sent === 1 ? '' : 's'} con la PC.`,
      });
    } catch (err) {
      setSyncMsg({ ok: false, text: err instanceof Error ? err.message : 'No se pudo sincronizar con la PC.' });
    } finally {
      setSyncPhase('idle');
    }
  };

  const handleSyncPc = async () => {
    await performSync(pcUrl, pcToken);
  };

  const handleScanQr = async () => {
    if (!native) {
      setSyncMsg({ ok: false, text: 'El escaneo con cámara se usa desde el APK en el OPPO.' });
      return;
    }
    setSyncMsg(null);
    try {
      const photo = await Camera.getPhoto({
        quality: 82,
        allowEditing: false,
        resultType: CameraResultType.DataUrl,
        source: CameraSource.Camera,
        promptLabelHeader: 'Escaneá el QR de la PC',
        promptLabelCancel: 'Cancelar',
      });
      if (!photo.dataUrl) throw new Error('No se pudo leer la foto del QR.');
      const decoded = await Xt5Native.decodeQr({ dataUrl: photo.dataUrl });
      const text = (decoded.text || '').trim();
      let url = '';
      let token = '';
      if (text.startsWith('xt5pair?')) {
        const params = new URLSearchParams(text.slice(8));
        url = params.get('url') || '';
        token = params.get('token') || '';
      } else if (/^https?:\/\//i.test(text)) {
        const parsed = new URL(text);
        url = `${parsed.protocol}//${parsed.host}`;
        token = parsed.searchParams.get('token') || parsed.searchParams.get('code') || '';
      }
      if (!url || !token) throw new Error('Ese QR no es de emparejamiento de XT5 Control.');
      await performSync(url, token);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'No se pudo escanear el QR.';
      if (/cancel|user cancelled|dismiss/i.test(message)) return;
      setSyncMsg({ ok: false, text: message });
    }
  };

  const perms = status?.permissions;
  const items = [
    { label: 'Ubicación precisa', ok: Boolean(perms?.fineLocation) },
    { label: 'Bluetooth', ok: Boolean(perms?.bluetooth && perms?.bluetoothEnabled) },
    { label: 'Notificaciones', ok: Boolean(perms?.notificationsEnabled) },
    { label: 'Batería sin restricción', ok: Boolean(perms?.batteryUnrestricted) },
  ];

  return (
    <div className="apk-settings">
      <span className="apk-kicker">Ajustes del APK</span>
      <h2>Para que el viaje no se corte</h2>
      <p className="apk-settings-lead">
        El servicio graba GPS y batería con la pantalla apagada. ColorOS suele cerrar apps en segundo plano: estos
        chequeos aseguran que el OPPO deje trabajar a XT5 Control.
      </p>

      <section className="apk-settings-card">
        <div className="apk-settings-card__head">
          <h3>Permisos y batería</h3>
          <button type="button" className="apk-text-btn" onClick={() => void ensurePermissions()}>
            Revisar permisos
          </button>
        </div>
        <ul className="apk-checklist">
          {items.map((item) => (
            <li key={item.label} className={item.ok ? 'is-ok' : 'is-missing'}>
              <i aria-hidden="true">{item.ok ? '✓' : '!'}</i>
              <span>{item.label}</span>
              <b>{item.ok ? 'Listo' : 'Falta'}</b>
            </li>
          ))}
        </ul>
        <button type="button" className="apk-btn apk-btn--line apk-btn--small" onClick={() => void openBatterySettings()}>
          Abrir ajuste de batería del OPPO
        </button>
        <p className="apk-settings-hint">
          En ColorOS: Ajustes → Batería → Uso en segundo plano → XT5 Control → Permitir, y activá Autoinicio si
          aparece. También podés tocar la notificación fija para volver al tablero.
        </p>
      </section>

      <section className="apk-settings-card">
        <h3>Prueba de segundo plano</h3>
        <p className="apk-settings-hint">
          Simula lo que pasa en la riñonera: durante 30 segundos el servicio graba como en un viaje real, pero no
          guarda nada.
        </p>
        {phase === 'idle' || phase === 'done' ? (
          <>
            {result ? (
              <div className={`apk-test-result ${result.ok ? 'is-ok' : 'is-bad'}`}>
                <b>{result.ok ? '✓ Prueba aprobada' : '! Revisar'}</b>
                <span>
                  {result.message} ({result.elapsedS} s · {result.gpsPoints} puntos GPS ·{' '}
                  {result.framesDelta} lecturas del scooter)
                </span>
              </div>
            ) : null}
            <button type="button" className="apk-btn apk-btn--primary apk-btn--small" onClick={() => void startTest()}>
              {result ? 'Repetir prueba (30 s)' : 'Iniciar prueba de 30 s'}
            </button>
          </>
        ) : null}

        {phase === 'starting' ? <p className="apk-settings-hint">Iniciando servicio…</p> : null}

        {phase === 'running' ? (
          <div className="apk-test-running">
            <div className="apk-test-running__head">
              <span className="apk-live-chip is-on"><i aria-hidden="true" />Grabando prueba</span>
              <b>{Math.floor(elapsed / 60)}:{String(elapsed % 60).padStart(2, '0')}</b>
            </div>
            <p>
              <b>Bloqueá la pantalla ahora</b> y esperá al menos 20–30 segundos. Después desbloqueá y tocá
              “Terminar prueba”.
            </p>
            <button
              type="button"
              className="apk-btn apk-btn--ink apk-btn--small"
              onClick={() => void finishTest()}
              disabled={elapsed < 5}
            >
              Terminar prueba
            </button>
          </div>
        ) : null}
        {phase === 'finishing' ? <p className="apk-settings-hint">Cerrando prueba y calculando resultado…</p> : null}
        {error ? <p className="apk-form-error">{error}</p> : null}
      </section>

      <section className="apk-settings-card">
        <h3>Apariencia</h3>
        <p className="apk-settings-hint">
          Elegí el tema a mano. “Sistema” sigue el modo claro u oscuro de Android.
        </p>
        <div className="apk-segmented" role="group" aria-label="Tema de la app">
          {(['system', 'light', 'dark'] as ThemeMode[]).map((option) => (
            <button
              key={option}
              type="button"
              className={themeMode === option ? 'is-active' : ''}
              onClick={() => setThemeMode(option)}
            >
              {option === 'system' ? 'Sistema' : option === 'light' ? 'Claro' : 'Oscuro'}
            </button>
          ))}
        </div>
        <p className="apk-settings-hint">
          Tema activo ahora: <b>{theme === 'dark' ? 'oscuro' : 'claro'}</b>.
        </p>
      </section>

      <section className="apk-settings-card" id="apk-offline-card">
        <div className="apk-settings-card__head">
          <h3>Mapas y ruteo offline</h3>
          <span className={`apk-offline-chip ${offlineActive ? 'is-on' : ''}`}>
            {offlineActive ? 'Offline activo' : 'Pack listo'}
          </span>
        </div>
        <div className="apk-offline-status">
          <div>
            <span>Pack incluido en el APK</span>
            <b>{OFFLINE_COVERAGE_TITLE} · tiles zoom 11 a 16 (z16 en el casco urbano)</b>
          </div>
          <div>
            <span>Búsqueda y ruteo</span>
            <b>Calles, plazas y lugares de Tandil guardados en el teléfono</b>
          </div>
          <div>
            <span>Estado ahora</span>
            <b>
              {offlineActive
                ? 'Usando el mapa offline de Tandil'
                : 'Con red: mapa online (podés forzar offline cuando quieras)'}
            </b>
          </div>
        </div>
        <label className={`apk-offline-toggle ${offlineForced ? 'is-on' : ''}`}>
          <input
            type="checkbox"
            className="sr-only"
            checked={offlineForced}
            onChange={(event) => onToggleOffline(event.target.checked)}
          />
          <span className="apk-offline-toggle__text">
            <b>Usar mapas offline siempre</b>
            <small>No depende de Wi‑Fi ni datos. En modo avión también se activa solo.</small>
          </span>
          <i className="apk-offline-switch" aria-hidden="true">
            <b />
          </i>
        </label>
        <p className="apk-settings-hint">
          {OFFLINE_NO_SIMS_NOTE} Podés abrir el mapa, buscar calles, calcular el recorrido, revisarlo y tocar
          “Comenzar viaje”.
        </p>
        <p className="apk-settings-hint">Cobertura: {OFFLINE_COVERAGE_DETAIL}</p>
        <p className="apk-settings-hint">
          Si estás fuera de esa zona la app avisa “Fuera de cobertura offline de Tandil”. En modo offline no hay
          pendientes reales: el cálculo asume terreno plano (0 m).
        </p>
        <p className="apk-settings-hint">
          Tip: guardá tu <b>Casa</b> desde el Garaje (en el mapa o por dirección) para volver con un toque usando
          “Volver a casa”.
        </p>
      </section>

      <section className="apk-settings-card" id="apk-sync-card">
        <h3>Sincronizar con la PC</h3>
        <p className="apk-settings-hint">
          En la PC abrí <b>Iniciar.bat</b> (carpeta XT5Control-Windows en Google Drive). Escaneá el QR del panel o
          copiá la dirección y el código. Tienen que estar en la misma Wi‑Fi.
        </p>
        <button
          type="button"
          className="apk-btn apk-btn--primary apk-btn--small"
          style={{ marginTop: 9 }}
          onClick={() => void handleScanQr()}
        >
          Escanear QR con la cámara
        </button>
        <p className="apk-settings-hint" style={{ marginTop: 8 }}>O cargá los datos a mano:</p>
        <div className="apk-sync-form">
          <label>
            <span>Dirección de la PC</span>
            <input
              type="url"
              inputMode="url"
              autoCapitalize="off"
              autoCorrect="off"
              placeholder="192.168.1.4:4174"
              value={pcUrl}
              onChange={(event) => setPcUrl(event.target.value)}
            />
          </label>
          <label>
            <span>Código</span>
            <input
              type="text"
              autoCapitalize="characters"
              autoCorrect="off"
              placeholder="A1B2C3"
              maxLength={12}
              value={pcToken}
              onChange={(event) => setPcToken(event.target.value.toUpperCase())}
            />
          </label>
        </div>
        <button
          type="button"
          className="apk-btn apk-btn--ink apk-btn--small"
          onClick={() => void handleSyncPc()}
          disabled={syncPhase === 'syncing'}
        >
          {syncPhase === 'syncing' ? 'Conectando con la PC…' : 'Sincronizar viajes'}
        </button>
        {syncMsg ? (
          <div className={`apk-test-result ${syncMsg.ok ? 'is-ok' : 'is-bad'}`} style={{ marginTop: 10, marginBottom: 0 }}>
            <span>{syncMsg.text}</span>
          </div>
        ) : null}
      </section>
    </div>
  );
}
