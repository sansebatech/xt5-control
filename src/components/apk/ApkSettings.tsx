import { useCallback, useEffect, useRef, useState } from 'react';
import { Camera, CameraResultType, CameraSource } from '@capacitor/camera';
import { Xt5Native, isNativeAndroid, type NativeStatus, type NativeTripSummary } from '../../lib/native';
import type { ThemeMode } from '../../hooks/useNative';
import type { ScooterSettings } from '../../types';
import { loadPcSyncConfig, normalizePcUrl, savePcSyncConfig, syncTripsToPc } from '../../lib/pcSync';
import { t, type LangPref } from '../../lib/i18n';
import { ApkOfflineMapCard } from './ApkOfflineMapCard';
import { ApkUpdatesCard } from './ApkUpdatesCard';
import { reservePctOf, MIN_RESERVE_PCT, MAX_RESERVE_PCT } from '../../lib/reserve';
import type { FavoritePlace } from '../../lib/places';
import type { SafetyEvent } from '../../lib/safety';
import { recordAppError } from '../../lib/prefs';
import { ApkVoiceCard, type TtsStatus } from './ApkVoiceCard';
import { ApkFavoritesCard } from './ApkFavoritesCard';
import { ApkBatteryCard } from './ApkBatteryCard';
import { ApkWeightCard } from './ApkWeightCard';
import { ApkShortcutsCard } from './ApkShortcutsCard';
import { ApkSafetyCard } from './ApkSafetyCard';
import { ApkWatchCard } from './ApkWatchCard';
import { ApkBackupCard } from './ApkBackupCard';
import { ApkDiagnosticsCard } from './ApkDiagnosticsCard';
import { ApkFieldTestsCard } from './ApkFieldTestsCard';
import { ApkLowPowerCard } from './ApkLowPowerCard';
import { ApkExportTripsCard } from './ApkExportTripsCard';
import { ApkProjectCard } from './ApkProjectCard';
import { ApkExperimentalCard } from './ApkExperimentalCard';

interface ApkSettingsProps {
  themeMode: ThemeMode;
  setThemeMode: (mode: ThemeMode) => void;
  theme: 'light' | 'dark';
  offlineForced: boolean;
  onToggleOffline: (value: boolean) => void;
  offlineActive: boolean;
  langPref: LangPref;
  onChangeLang: (pref: LangPref) => void;
  settings: ScooterSettings;
  onSettingsChange: (patch: Partial<ScooterSettings>) => void;
  favorites: FavoritePlace[];
  onAddFavorite: () => void;
  onEditFavorite: (favorite: FavoritePlace) => void;
  onDeleteFavorite: (id: string) => void;
  voiceEnabled: boolean;
  onToggleVoice: (value: boolean) => void;
  vibrateTurns: boolean;
  onToggleVibrate: (value: boolean) => void;
  voiceUnavailable: boolean;
  trips: NativeTripSummary[];
  lastTrip: NativeTripSummary | null;
  odometerKm: number | null;
  safetyEvents: SafetyEvent[];
  onRestored: () => void;
  onOpenTutorial: () => void;
  offlineZonesCount: number | null;
  onOpenOfflineZone: () => void;
  batteryPct: number | null;
  pcModeEnabled: boolean;
  onTogglePcMode: (enabled: boolean) => void;
}

interface TestResult {
  ok: boolean;
  elapsedS: number;
  gpsPoints: number;
  framesDelta: number;
  usedBle: boolean;
  message: string;
}

type SettingsTab = 'general' | 'scooter' | 'maps' | 'data' | 'experimental' | 'project';
const TAB_LABEL_KEYS: Record<SettingsTab, string> = {
  general: 'settings.tabGeneral',
  scooter: 'settings.tabScooter',
  maps: 'settings.tabMaps',
  data: 'settings.tabData',
  experimental: 'settings.tabExperimental',
  project: 'settings.tabProject',
};

function loadSettingsTab(): SettingsTab {
  try {
    const value = localStorage.getItem('xt5.settingsTab');
    if (value === 'general' || value === 'scooter' || value === 'maps' || value === 'data' || value === 'experimental' || value === 'project') return value;
  } catch {
    // ignorar
  }
  return 'general';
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
    recentAvgSpeedKmh: 0,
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
    lockedMoveAlertAt: 0,
    lockedMoveCount: 0,
    lat: null,
    lon: null,
    rerouteCount: 0,
    lastRerouteAt: 0,
    offRoute: false,
    rerouting: false,
    remainingDurationS: 0,
    plannedAvgSpeedKmh: 0,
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
  langPref,
  onChangeLang,
  settings,
  onSettingsChange,
  favorites,
  onAddFavorite,
  onEditFavorite,
  onDeleteFavorite,
  voiceEnabled,
  onToggleVoice,
  vibrateTurns,
  onToggleVibrate,
  voiceUnavailable,
  trips,
  lastTrip,
  odometerKm,
  safetyEvents,
  onRestored,
  onOpenTutorial,
  offlineZonesCount,
  onOpenOfflineZone,
  batteryPct,
  pcModeEnabled,
  onTogglePcMode,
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
  const [ttsStatus, setTtsStatus] = useState<TtsStatus>('unknown');
  const [restoreNonce, setRestoreNonce] = useState(0);
  const [online, setOnline] = useState(() => (typeof navigator === 'undefined' ? true : navigator.onLine !== false));
  const [tab, setTab] = useState<SettingsTab>(loadSettingsTab);

  useEffect(() => {
    try {
      localStorage.setItem('xt5.settingsTab', tab);
    } catch {
      // ignorar
    }
    const scroller = document.querySelector('.cc-main');
    if (scroller && typeof scroller.scrollTo === 'function') scroller.scrollTo({ top: 0, behavior: 'auto' });
  }, [tab]);

  const refreshStatus = useCallback(async () => {
    if (!native) {
      setStatus(PREVIEW_STATUS);
      return;
    }
    try {
      const st = await Xt5Native.getStatus();
      setStatus(st);
    } catch {
      setError(t('settings.statusReadError'));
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
    const onOnline = () => setOnline(true);
    const onOffline = () => setOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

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
    try {
      const p = await Xt5Native.ensurePermissions();
      await refreshStatus();
      if (!p.granted) setError(t('settings.permsMissingError'));
    } catch {
      setError(t('settings.statusReadError'));
    }
  };

  const openBatterySettings = async () => {
    if (!native) return;
    try {
      await Xt5Native.openBatterySettings();
    } catch {
      setError(t('settings.batteryOpenError'));
    }
  };

  const startTest = async () => {
    if (!native) {
      setResult({ ok: true, elapsedS: 30, gpsPoints: 6, framesDelta: 14, usedBle: true, message: t('settings.testSim') });
      setPhase('done');
      return;
    }
    setError(null);
    setResult(null);
    setPhase('starting');
    try {
      const p = await Xt5Native.ensurePermissions();
      if (!p.granted) {
        setError(t('settings.testNeedsPerms'));
        setPhase('idle');
        return;
      }
      const st = await Xt5Native.getStatus();
      baselineRef.current = {
        frames: st.telemetry.framesReceived,
        bleConnected: st.ble.status === 'connected',
      };
      await Xt5Native.startTrip({ selfTest: true, routeName: t('settings.testName') });
      startedAtRef.current = Date.now();
      setElapsed(0);
      setPhase('running');
    } catch (err) {
      setError(err instanceof Error ? err.message : t('settings.testStartError'));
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
          message: t('settings.testShort'),
        });
      } else if (gpsOk && bleOk) {
        setResult({
          ok: true,
          elapsedS,
          gpsPoints,
          framesDelta,
          usedBle,
          message: usedBle ? t('settings.testOkBle') : t('settings.testOkNoBle'),
        });
      } else {
        setResult({
          ok: false,
          elapsedS,
          gpsPoints,
          framesDelta,
          usedBle,
          message: t('settings.testBad'),
        });
      }
      setPhase('done');
    } catch {
      setError(t('settings.testCloseError'));
      setPhase('idle');
    }
  };

  const performSync = async (urlInput: string, tokenInput: string) => {
    const url = normalizePcUrl(urlInput);
    const token = tokenInput.trim().toUpperCase();
    if (!url || !token) {
      setSyncMsg({ ok: false, text: t('settings.syncMissing') });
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
            ? t('settings.syncNoTrips')
            : t('settings.syncDone', { count: res.sent, s: res.sent === 1 ? '' : 's' }),
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : t('settings.syncError');
      recordAppError('pcSync', message);
      setSyncMsg({ ok: false, text: message });
    } finally {
      setSyncPhase('idle');
    }
  };

  const handleSyncPc = async () => {
    await performSync(pcUrl, pcToken);
  };

  const handleScanQr = async () => {
    if (!native) {
      setSyncMsg({ ok: false, text: t('settings.syncQrOnlyApk') });
      return;
    }
    setSyncMsg(null);
    try {
      const photo = await Camera.getPhoto({
        quality: 82,
        allowEditing: false,
        resultType: CameraResultType.DataUrl,
        source: CameraSource.Camera,
        promptLabelHeader: t('settings.syncQrHeader'),
        promptLabelCancel: t('settings.syncQrCancel'),
      });
      if (!photo.dataUrl) throw new Error(t('settings.syncQrReadError'));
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
      if (!url || !token) throw new Error(t('settings.syncQrInvalid'));
      await performSync(url, token);
    } catch (err) {
      const message = err instanceof Error ? err.message : t('settings.syncQrError');
      if (/cancel|user cancelled|dismiss/i.test(message)) return;
      setSyncMsg({ ok: false, text: message });
    }
  };

  const applyRestored = () => {
    onRestored();
    setRestoreNonce((value) => value + 1);
    void refreshStatus();
  };

  const perms = status?.permissions;
  const items = [
    { label: t('settings.permLocation'), ok: Boolean(perms?.fineLocation) },
    { label: t('settings.permBluetooth'), ok: Boolean(perms?.bluetooth && perms?.bluetoothEnabled) },
    { label: t('settings.permNotifications'), ok: Boolean(perms?.notificationsEnabled) },
    { label: t('settings.permBattery'), ok: Boolean(perms?.batteryUnrestricted) },
  ];
  const reservePct = reservePctOf(settings);
  const langOptions: Array<{ value: LangPref; label: string }> = [
    { value: 'system', label: t('settings.langSystem') },
    { value: 'es', label: 'Español' },
    { value: 'en', label: 'English' },
  ];

  return (
    <div className="apk-settings">
      <span className="apk-kicker">{t(native ? 'settings.kicker' : 'settings.kickerWeb')}</span>
      <h2>{t(native ? 'settings.title' : 'settings.titleWeb')}</h2>
      <p className="apk-settings-lead">{t(native ? 'settings.lead' : 'settings.leadWeb')}</p>

      <div className="apk-settings-tabs" role="tablist" aria-label={t('settings.tabsAria')}>
        {(['general', 'scooter', 'maps', 'data', 'experimental', 'project'] as SettingsTab[]).map((key) => (
          <button
            key={key}
            type="button"
            role="tab"
            aria-selected={tab === key}
            data-tour={`settings-tab-${key}`}
            className={`apk-settings-tab ${tab === key ? 'is-active' : ''}`}
            onClick={() => setTab(key)}
          >
            {t(TAB_LABEL_KEYS[key])}
          </button>
        ))}
      </div>

      {tab === 'scooter' && native ? (
        <section className="apk-settings-card">
          <div className="apk-settings-card__head">
            <h3>{t('settings.permsTitle')}</h3>
            <button type="button" className="apk-text-btn" onClick={() => void ensurePermissions()}>
              {t('settings.reviewPerms')}
            </button>
          </div>
          <ul className="apk-checklist">
            {items.map((item) => (
              <li key={item.label} className={item.ok ? 'is-ok' : 'is-missing'}>
                <i aria-hidden="true">{item.ok ? '✓' : '!'}</i>
                <span>{item.label}</span>
                <b>{item.ok ? t('settings.permOk') : t('settings.permMissing')}</b>
              </li>
            ))}
          </ul>
          <button type="button" className="apk-btn apk-btn--line apk-btn--small" onClick={() => void openBatterySettings()}>
            {t('settings.openBattery')}
          </button>
          <p className="apk-settings-hint">{t('settings.batteryHint')}</p>
        </section>
      ) : null}

      {tab === 'scooter' && native ? (
        <section className="apk-settings-card">
          <h3>{t('settings.testTitle')}</h3>
          <p className="apk-settings-hint">{t('settings.testHint')}</p>
          {phase === 'idle' || phase === 'done' ? (
            <>
              {result ? (
                <div className={`apk-test-result ${result.ok ? 'is-ok' : 'is-bad'}`}>
                  <b>{result.ok ? t('settings.testPassed') : t('settings.testReview')}</b>
                  <span>
                    {result.message} (
                    {t('settings.testResultMeta', {
                      elapsed: result.elapsedS,
                      gps: result.gpsPoints,
                      frames: result.framesDelta,
                    })}
                    )
                  </span>
                </div>
              ) : null}
              <button type="button" className="apk-btn apk-btn--primary apk-btn--small" onClick={() => void startTest()}>
                {result ? t('settings.testRepeat') : t('settings.testStart')}
              </button>
            </>
          ) : null}

          {phase === 'starting' ? <p className="apk-settings-hint">{t('settings.testStarting')}</p> : null}

          {phase === 'running' ? (
            <div className="apk-test-running">
              <div className="apk-test-running__head">
                <span className="apk-live-chip is-on"><i aria-hidden="true" />{t('settings.testRecording')}</span>
                <b>{Math.floor(elapsed / 60)}:{String(elapsed % 60).padStart(2, '0')}</b>
              </div>
              <p>
                <b>{t('settings.testLockNow')}</b>
                {t('settings.testLockText')}
              </p>
              <button
                type="button"
                className="apk-btn apk-btn--ink apk-btn--small"
                onClick={() => void finishTest()}
                disabled={elapsed < 5}
              >
                {t('settings.testFinish')}
              </button>
            </div>
          ) : null}
          {phase === 'finishing' ? <p className="apk-settings-hint">{t('settings.testFinishing')}</p> : null}
          {error ? <p className="apk-form-error">{error}</p> : null}
        </section>
      ) : null}

      {tab === 'general' ? (
        <>
        <section className="apk-settings-card">
          <h3>{t('settings.appearanceTitle')}</h3>
        <p className="apk-settings-hint">
          {t(native ? 'settings.appearanceHint' : 'settings.appearanceHintWeb')}
        </p>
        <div className="apk-segmented" role="group" aria-label={t('settings.themeAria')}>
          {(['system', 'light', 'dark'] as ThemeMode[]).map((option) => (
            <button
              key={option}
              type="button"
              className={themeMode === option ? 'is-active' : ''}
              onClick={() => setThemeMode(option)}
            >
              {option === 'system' ? t('settings.themeSystem') : option === 'light' ? t('settings.themeLight') : t('settings.themeDark')}
            </button>
          ))}
        </div>
        <p className="apk-settings-hint">
          {t('settings.themeActive', { theme: theme === 'dark' ? t('settings.themeDarkWord') : t('settings.themeLightWord') })}
        </p>

        <h3 style={{ marginTop: 14 }}>{t('settings.languageTitle')}</h3>
        <div className="apk-segmented" role="group" aria-label={t('settings.languageAria')}>
          {langOptions.map((option) => (
            <button
              key={option.value}
              type="button"
              className={langPref === option.value ? 'is-active' : ''}
              onClick={() => onChangeLang(option.value)}
            >
              {option.label}
            </button>
          ))}
        </div>
        <p className="apk-settings-hint">{t('settings.languageHint')}</p>
      </section>

      <section className="apk-settings-card" id="apk-reserve-card">
        <h3>{t('settings.reserveTitle')}</h3>
        <div className="apk-reserve-row">
          <label htmlFor="apk-reserve-range">
            <b>{t('settings.reserveLabel')}</b>
            <small>{t('settings.reserveValue', { pct: reservePct })}</small>
          </label>
          <output htmlFor="apk-reserve-range">{reservePct}%</output>
        </div>
        <input
          id="apk-reserve-range"
          className="apk-reserve-range"
          type="range"
          min={MIN_RESERVE_PCT}
          max={MAX_RESERVE_PCT}
          step={5}
          value={reservePct}
          onChange={(event) => onSettingsChange({ reservePct: Number(event.target.value) })}
        />
        <p className="apk-settings-hint">{t('settings.reserveHint')}</p>
        </section>
        </>
      ) : null}

      {tab === 'general' ? (
        <>
          <ApkVoiceCard
            voiceEnabled={voiceEnabled}
            vibrateTurns={vibrateTurns}
            voiceUnavailable={voiceUnavailable}
            ttsStatus={ttsStatus}
            onTtsStatus={setTtsStatus}
            onToggleVoice={onToggleVoice}
            onToggleVibrate={onToggleVibrate}
          />
          <ApkFavoritesCard
            favorites={favorites}
            onAdd={onAddFavorite}
            onEdit={onEditFavorite}
            onDelete={onDeleteFavorite}
          />
        </>
      ) : null}

      {tab === 'scooter' ? (
        <>
          <ApkWeightCard settings={settings} onSettingsChange={onSettingsChange} />
          <ApkShortcutsCard />
          <ApkBatteryCard key={restoreNonce} trips={trips} odometerKm={odometerKm} settings={settings} batteryPct={batteryPct} />
          <ApkSafetyCard events={safetyEvents} />
          <ApkLowPowerCard />
        </>
      ) : null}

      {tab === 'experimental' ? (
        <>
          <ApkExperimentalCard pcModeEnabled={pcModeEnabled} onChange={onTogglePcMode} />
          <ApkWatchCard />
        </>
      ) : null}

      {tab === 'data' ? (
        <>
          <ApkExportTripsCard trips={trips} />
          <ApkFieldTestsCard trips={trips} />
          <ApkBackupCard trips={trips} onRestored={applyRestored} />
        </>
      ) : null}

      {tab === 'general' ? <ApkUpdatesCard /> : null}

      {tab === 'maps' ? <ApkOfflineMapCard onPacksChanged={() => void refreshStatus()} /> : null}


      {tab === 'project' ? (
        <>
        <section className="apk-settings-card" id="apk-help-card">
          <h3>{t('tutorial.cardTitle')}</h3>
          <p className="apk-settings-hint">{t('tutorial.cardHint')}</p>
          <button
            type="button"
            className="apk-btn apk-btn--primary apk-btn--small"
            style={{ marginTop: 9 }}
            onClick={onOpenTutorial}
          >
            {t('tutorial.reopen')}
          </button>
        </section>
        <ApkProjectCard />
        </>
      ) : null}

      {tab === 'maps' ? (
        <section className="apk-settings-card" id="apk-offline-card">
        <div className="apk-settings-card__head">
          <h3>{t('settings.offlineTitle')}</h3>
          <span className={`apk-offline-chip ${offlineActive ? 'is-on' : ''}`}>
            {offlineActive ? t('settings.offlineActive') : t('settings.offlinePackReady')}
          </span>
        </div>
        <div className="apk-offline-status">
          <div>
            <span>{t('settings.offlinePackLabel')}</span>
            <b>{t('offline.coverageTitle')}</b>
          </div>
          <div>
            <span>{t('settings.offlineSearchLabel')}</span>
            <b>{t('settings.offlineSearchValue')}</b>
          </div>
          <div>
            <span>{t('settings.offlineStateLabel')}</span>
            <b>{offlineActive ? t('settings.offlineStateOn') : t('settings.offlineStateOff')}</b>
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
            <b>{t('settings.offlineToggleTitle')}</b>
            <small>{t('settings.offlineToggleDesc')}</small>
          </span>
          <i className="apk-offline-switch" aria-hidden="true">
            <b />
          </i>
        </label>
        <p className="apk-settings-hint">{t('settings.offlineHint1', { note: t('offline.noSimsNote') })}</p>
        <p className="apk-settings-hint">{t('offline.coverageDetail')}</p>
        <p className="apk-settings-hint">{t('settings.offlineHint2')}</p>
        <p className="apk-settings-hint">{t('settings.offlineHint3')}</p>
        {offlineZonesCount === 0 ? (
          <div className="offline-soft-warning" role="status">
            <span>{t('offline.noZoneAjustes')}</span>
            <button type="button" className="apk-btn apk-btn--primary apk-btn--small" onClick={onOpenOfflineZone}>
              {t('offline.chooseZoneCta')}
            </button>
          </div>
        ) : null}
        </section>
      ) : null}

      {tab === 'data' && native ? (
        <section className="apk-settings-card" id="apk-sync-card">
          <h3>{t('settings.syncTitle')}</h3>
          <p className="apk-settings-hint">{t('settings.syncHint')}</p>
          <button
            type="button"
            className="apk-btn apk-btn--primary apk-btn--small"
            style={{ marginTop: 9 }}
            onClick={() => void handleScanQr()}
          >
            {t('settings.syncScan')}
          </button>
          <p className="apk-settings-hint" style={{ marginTop: 8 }}>{t('settings.syncManual')}</p>
          <div className="apk-sync-form">
            <label>
              <span>{t('settings.syncUrl')}</span>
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
              <span>{t('settings.syncCode')}</span>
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
            {syncPhase === 'syncing' ? t('settings.syncConnecting') : t('settings.syncButton')}
          </button>
          {syncMsg ? (
            <div className={`apk-test-result ${syncMsg.ok ? 'is-ok' : 'is-bad'}`} style={{ marginTop: 10, marginBottom: 0 }}>
              <span>{syncMsg.text}</span>
            </div>
          ) : null}
        </section>
      ) : null}
      {tab === 'data' ? (
        <ApkDiagnosticsCard
          status={status}
          trips={trips}
          lastTrip={lastTrip}
          offlineActive={offlineActive}
          offlineForced={offlineForced}
          online={online}
          voiceEnabled={voiceEnabled}
          ttsStatus={ttsStatus}
          offlinePack={null}
          onRefresh={() => void refreshStatus()}
        />
      ) : null}
    </div>
  );
}
