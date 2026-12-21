import { useCallback, useEffect, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import { createPortal } from 'react-dom';
import type {
  MarkerSpec,
  PlaceSuggestion,
  PlanDraft,
  PlanResult,
  PreferredPreference,
  RouteOption,
  SavedTrip,
  ScooterSettings,
  Waypoint,
} from './types';
import { PlannerError } from './types';
import { fetchWeather, sanitizeDepartureAt } from './lib/weather';
import { reverseGeocode, searchPlaces } from './lib/geocoding';
import { planTrip } from './lib/planner';
import { downloadGpx } from './lib/gpx';
import { shortPlaceName } from './lib/format';
import { loadDraft, loadSettings, loadTrips, persistTrips, saveDraft, saveSettings } from './lib/storage';
import { MapView, type MapRoute } from './components/MapView';
import { MapSearchBox } from './components/MapSearchBox';
import { PlanningPanel } from './components/PlanningPanel';
import { ResultsPanel } from './components/ResultsPanel';
import { SavedTripsModal } from './components/SavedTripsModal';
import { SaveTripModal } from './components/SaveTripModal';
import { ApkGarage } from './components/apk/ApkGarage';
import { ApkCockpit } from './components/apk/ApkCockpit';
import { ApkTrip } from './components/apk/ApkTrip';
import { ApkSettings } from './components/apk/ApkSettings';
import { ApkTutorialModal } from './components/apk/ApkTutorialModal';
import { ApkSetupModal } from './components/apk/ApkSetupModal';
import { ApkWhatsNewModal } from './components/apk/ApkWhatsNewModal';
import { ApkCustomZoneModal } from './components/apk/ApkCustomZoneModal';
import { ApkPcSection } from './components/apk/ApkPcSection';
import { loadTutorialDone, markTutorialDone } from './lib/tutorial';
import { loadSetupDone, markSetupDone } from './lib/onboarding';
import { AppFooter } from './components/AppFooter';
import { FavoriteModal } from './components/FavoriteModal';
import { Modal } from './components/Modal';
import { tripStopWarning } from './lib/tripCompletion';
import { createScooterAlarmState, updateScooterAlarm } from './lib/scooterAlarm';
import { loadAlarmAlertPrefs, toNativeAlarmPrefs } from './lib/alarmPrefs';
import { BrandMark, Icon, type IconName } from './components/Icons';
import { useTelemetry } from './hooks/useTelemetry';
import { useAmbientTheme, useNativeTrip } from './hooks/useNative';
import { APP_VERSION, isNativeAndroid, Xt5Native } from './lib/native';
import { checkForUpdates, localizedReleaseNotes, type UpdateCheck } from './lib/updates';
import { PUBLIC_SITE_URL } from './lib/site';
import {
  getAppRelease,
  getReleaseChanges,
  getReleaseTitle,
  loadSeenVersion,
  releaseChangesFromNotes,
  saveSeenVersion,
  shouldShowWhatsNew,
} from './lib/releases';
import { GeoError, getBestPosition } from './lib/geolocation';
import { listInstalledMapPacks } from './lib/mapPacks';
import { formatParkingCoords, loadParking, type ParkingState } from './lib/parking';
import { loadExperimentalPrefs, saveExperimentalPrefs } from './lib/experimental';
import {
  normalizePlannedTrip,
  plannedTripDraft,
  plannedTripFromTripLike,
  type PlannedTrip,
} from './lib/plannedTrips';
import { loadLowPowerPrefs } from './lib/lowPower';
import { buildReminders } from './lib/reminders';
import { loadMaintenanceEntries } from './lib/maintenance';
import {
  isNetworkOffline,
  isOfflineForced,
  setOfflineForced,
  setRuntimeOffline,
} from './lib/offlineMode';
import type { SectionKey } from './navigation';
import { applyDocumentLang, getLang, getLangPref, setLang, t, type LangPref } from './lib/i18n';
import { loadOrientation, saveOrientation, type OrientationMode } from './lib/orientation';

function formatStopKm(meters: number): string {
  return new Intl.NumberFormat(getLang() === 'en' ? 'en-US' : 'es-AR', {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  }).format(Math.max(0, meters) / 1000);
}
import {
  addFavorite,
  getHomeFavorite,
  loadFavorites,
  removeFavorite,
  saveFavorites,
  syncLegacyHome,
  updateFavorite,
  type FavoriteInput,
  type FavoriteKind,
  type FavoritePlace,
} from './lib/places';
import {
  buildActivePlan,
  buildNativeTripStops,
  clearActivePlan,
  loadActivePlan,
  saveActivePlan,
  type ActivePlan,
} from './lib/eta';
import {
  loadLastOdometerKm,
  loadVibrateTurns,
  loadVoiceEnabled,
  loadVoiceUnavailable,
  recordAppError,
  saveLastOdometerKm,
  setVibrateTurns,
  setVoiceEnabled,
  setVoiceUnavailable,
} from './lib/prefs';
import {
  appendSafetyEvent,
  loadSafetyEvents,
  lockedMoveIncreased,
  saveSafetyEvents,
  type SafetyEvent,
} from './lib/safety';
import { speakText, vibrateNative } from './lib/voice';

function formatBytesShort(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '';
  if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  return `${Math.round(bytes / 1024)} KB`;
}

const MAX_WAYPOINTS = 10;
/** Centro neutro de Argentina: la app no asume ninguna ciudad. */
const DEFAULT_CENTER = { lon: -64.5, lat: -34.5 };

type ModalState = null | 'saved' | 'save';

const NAV_ICONS: Record<SectionKey, IconName> = {
  estado: 'gauge',
  mapa: 'map',
  ruta: 'route',
  viaje: 'clock',
  autonomia: 'battery',
  atajos: 'controls',
  pc: 'desktop',
  ajustes: 'settings',
};

const APK_SECTIONS: ReadonlyArray<{ key: SectionKey; labelKey: string }> = [
  { key: 'estado', labelKey: 'nav.garage' },
  { key: 'mapa', labelKey: 'nav.map' },
  { key: 'ruta', labelKey: 'nav.route' },
  { key: 'viaje', labelKey: 'nav.trip' },
  { key: 'ajustes', labelKey: 'nav.settings' },
];

interface ToastState {
  id: number;
  message: string;
  tone: 'success' | 'info' | 'error';
}

function newId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

function isResolved(w: Waypoint): w is Waypoint & { lon: number; lat: number } {
  return typeof w.lon === 'number' && typeof w.lat === 'number' && Number.isFinite(w.lon) && Number.isFinite(w.lat);
}

function metersBetween(aLon: number, aLat: number, bLon: number, bLat: number): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371000;
  const dLat = toRad(bLat - aLat);
  const dLon = toRad(bLon - aLon);
  const h =
    Math.sin(dLat / 2) ** 2 + Math.cos(toRad(aLat)) * Math.cos(toRad(bLat)) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
}

async function getCurrentGps(): Promise<{ lon: number; lat: number }> {
  if (typeof navigator === 'undefined' || !navigator.geolocation) {
    throw new PlannerError(t('plan.gpsNoDevice'), 'gps_unavailable');
  }
  try {
    const position = await getBestPosition({ targetAccuracyM: 30, maxWaitMs: 10000, timeoutMs: 10000 });
    return {
      lon: Number(position.coords.longitude.toFixed(6)),
      lat: Number(position.coords.latitude.toFixed(6)),
    };
  } catch (error) {
    const code = error instanceof GeoError ? error.code : 2;
    if (code === 1) throw new PlannerError(t('plan.gpsDenied'), 'gps_denied');
    if (code === 2) throw new PlannerError(t('plan.gpsNoSignal'), 'gps_unavailable');
    throw new PlannerError(t('plan.gpsTimeout'), 'gps_timeout');
  }
}

function plannerErrorText(error: unknown, fallbackKey: string): string {
  if (error instanceof PlannerError) {
    switch (error.code) {
      case 'gps_unavailable':
        return t('plan.gpsNoDevice');
      case 'gps_denied':
        return t('plan.gpsDenied');
      case 'gps_timeout':
        return t('plan.gpsTimeout');
      case 'offline_coverage':
        return t('offline.outOfCoverage');
      case 'not_enough_points':
        return t('plan.errMinPoints');
      case 'unresolved_point':
        return t('plan.errChooseFromList');
      case 'no_route':
        return t('plan.errNoRoute');
      case 'model_failed':
        return t('plan.errModel');
      case 'offline_no_route':
        return t('plan.errOfflineNoRoute');
      case 'brouter_http':
      case 'brouter_rejected':
      case 'brouter_no_route':
      case 'empty_geometry':
      case 'empty_segments':
      case 'missing_messages':
        return t('plan.errService');
      default:
        return error.message || t(fallbackKey);
    }
  }
  if (error instanceof Error && error.message) return error.message;
  return t(fallbackKey);
}

export interface TurnCue {
  atM: number;
  dir: 'L' | 'R';
  name?: string;
}

function buildTurnCues(
  geometry: Array<[number, number]>,
  segments?: Array<{ startM: number; endM: number; streetName?: string }>,
): TurnCue[] {
  if (geometry.length < 3) return [];
  const cues: TurnCue[] = [];
  const bearing = (a: [number, number], b: [number, number]) => {
    const latMid = (((a[1] + b[1]) / 2) * Math.PI) / 180;
    return Math.atan2(b[1] - a[1], (b[0] - a[0]) * Math.cos(latMid));
  };
  const norm = (v: number) => {
    let x = v;
    while (x > Math.PI) x -= 2 * Math.PI;
    while (x < -Math.PI) x += 2 * Math.PI;
    return x;
  };
  const streetAt = (distanceM: number): string | undefined => {
    if (!segments || segments.length === 0) return undefined;
    const seg = segments.find((item) => distanceM >= item.startM - 1 && distanceM <= item.endM + 1);
    const name = seg?.streetName?.trim();
    return name || undefined;
  };
  let cumulative = 0;
  let lastCue = -999;
  for (let i = 1; i < geometry.length - 1; i += 1) {
    const a = geometry[i - 1];
    const b = geometry[i];
    const c = geometry[i + 1];
    cumulative += metersBetween(a[0], a[1], b[0], b[1]);
    const delta = norm(bearing(b, c) - bearing(a, b));
    if (Math.abs(delta) > 0.62 && cumulative - lastCue > 25) {
      const cue: TurnCue = { atM: Math.round(cumulative), dir: delta > 0 ? 'L' : 'R' };
      const name = streetAt(cumulative);
      if (name) cue.name = name;
      cues.push(cue);
      lastCue = cumulative;
      if (cues.length >= 80) break;
    }
  }
  return cues;
}

function buildPlanningMarkers(waypoints: Waypoint[], roundTrip: boolean): MarkerSpec[] {
  const markers: MarkerSpec[] = [];
  let stopNumber = 0;
  const lastIndex = waypoints.length - 1;
  waypoints.forEach((waypoint, index) => {
    if (!isResolved(waypoint)) return;
    const isStart = index === 0;
    const isEnd = !roundTrip && index === lastIndex && !isStart;
    let kind: MarkerSpec['kind'] = 'stop';
    let text: string;
    if (isStart) {
      kind = 'start';
      text = 'A';
    } else if (isEnd) {
      kind = 'end';
      text = 'B';
    } else {
      stopNumber += 1;
      text = String(stopNumber);
    }
    markers.push({
      id: `plan-${waypoint.id}`,
      text,
      name: waypoint.label || shortPlaceName(waypoint.name || t('plan.pointDefault')),
      lon: waypoint.lon,
      lat: waypoint.lat,
      kind,
    });
  });
  return markers;
}

export default function App() {
  const [draft, setDraft] = useState<PlanDraft>(() => loadDraft());
  const [settings, setSettings] = useState<ScooterSettings>(() => loadSettings());
  const [trips, setTrips] = useState<SavedTrip[]>(() => loadTrips());
  const [plannedTrips, setPlannedTrips] = useState<PlannedTrip[]>([]);
  const plannedKnownRef = useRef<Set<string> | null>(null);
  const [result, setResult] = useState<PlanResult | null>(null);
  const [selectedOptionId, setSelectedOptionId] = useState<string | null>(null);
  const [view, setView] = useState<'plan' | 'result'>('plan');
  const [phase, setPhase] = useState<'idle' | 'loading'>('idle');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [pickIndex, setPickIndex] = useState<number | null>(null);
  const [activeModal, setActiveModal] = useState<ModalState>(null);
  const [setupDone, setSetupDone] = useState(() => loadSetupDone());
  const setupOpen = !setupDone;
  const [tutorialOpen, setTutorialOpen] = useState(() => !loadTutorialDone());
  const [seenVersion, setSeenVersion] = useState<string | null>(() => loadSeenVersion());
  const [whatsNewOpen, setWhatsNewOpen] = useState(false);
  const [updateNotice, setUpdateNotice] = useState<UpdateCheck | null>(null);
  const [offlineZoneOpen, setOfflineZoneOpen] = useState(false);
  const [offlineZonesCount, setOfflineZonesCount] = useState<number | null>(null);
  const [parking, setParking] = useState<ParkingState | null>(() => loadParking());
  const [section, setSection] = useState<SectionKey>('estado');
  const [toast, setToast] = useState<ToastState | null>(null);
  const [offlineForced, setOfflineForcedState] = useState(() => isOfflineForced());
  const [online, setOnline] = useState(() => !isNetworkOffline());
  const [mapOffline, setMapOffline] = useState(false);
  const [myLocation, setMyLocation] = useState<{ lon: number; lat: number } | null>(null);
  const [mapCenter, setMapCenter] = useState<{ lon: number; lat: number } | null>(null);
  const [mapSearchPreview, setMapSearchPreview] = useState<PlaceSuggestion | null>(null);
  const [mapFocus, setMapFocus] = useState<{ lon: number; lat: number; key: string } | null>(null);
  const [favorites, setFavorites] = useState<FavoritePlace[]>(() => loadFavorites());
  const [favModal, setFavModal] = useState<{ favoriteId: string | null; defaultKind: FavoriteKind } | null>(null);
  const [favPick, setFavPick] = useState<{ favoriteId?: string; label: string; kind: FavoriteKind; address: string } | null>(null);
  const [goingToId, setGoingToId] = useState<string | null>(null);
  const pendingGoToRef = useRef<string | null>(null);
  const [langPref, setLangPref] = useState<LangPref>(() => getLangPref());
  const [orientation, setOrientation] = useState<OrientationMode>(() => loadOrientation());
  const [isLandscape, setIsLandscape] = useState(
    () => typeof window !== 'undefined' && window.innerWidth > window.innerHeight,
  );
  const [landNavOpen, setLandNavOpen] = useState(false);
  const [, bumpLang] = useState(0);
  const [activePlan, setActivePlan] = useState<ActivePlan | null>(() => loadActivePlan());
  const [safetyEvents, setSafetyEvents] = useState<SafetyEvent[]>(() => loadSafetyEvents());
  const [voiceEnabled, setVoiceEnabledState] = useState(() => loadVoiceEnabled());
  const [vibrateTurns, setVibrateTurnsState] = useState(() => loadVibrateTurns());
  const [voiceUnavailable, setVoiceUnavailableState] = useState(() => loadVoiceUnavailable());
  const prevLockedRef = useRef<{ startedAt: number; count: number } | null>(null);
  const panelScrollRef = useRef<HTMLDivElement>(null);
  const mainRef = useRef<HTMLElement>(null);
  const telemetry = useTelemetry();
  // La web y el APK comparten el mismo diseño y pantallas (Garaje, Ruta, Viaje, Ajustes).
  const apkMode = true;
  const apkTrip = useNativeTrip();
  const ambient = useAmbientTheme();
  const [stoppingTrip, setStoppingTrip] = useState(false);
  const [tripMapOpen, setTripMapOpen] = useState(false);
  const [stopConfirm, setStopConfirm] = useState<{
    kind: 'empty' | 'incomplete';
    traveledM: number;
    plannedM: number;
  } | null>(null);
  const [experimental, setExperimental] = useState(() => loadExperimentalPrefs());
  const [mapExpanded, setMapExpanded] = useState(false);
  const [mapCollapseKey, setMapCollapseKey] = useState(0);
  const [routeMapLarge, setRouteMapLarge] = useState(false);
  const routeDragRef = useRef<{ startY: number } | null>(null);
  const previewTheme = typeof window === 'undefined' ? null : new URLSearchParams(window.location.search).get('theme');

  const apkTheme: 'light' | 'dark' = previewTheme === 'dark' || previewTheme === 'light' ? previewTheme : ambient.theme;
  const navItems = useMemo(() => {
    const list: Array<{ key: SectionKey; label: string }> = APK_SECTIONS.map((item) => ({ key: item.key, label: t(item.labelKey) }));
    if (experimental.pcMode) list.splice(list.length - 1, 0, { key: 'pc', label: t('nav.pc') });
    return list;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [langPref, experimental.pcMode]);

  const home = useMemo(() => getHomeFavorite(favorites), [favorites]);
  const loading = phase === 'loading';
  const effectiveOffline = offlineForced || !online || mapOffline;

  useEffect(() => {
    applyDocumentLang(getLang());
  }, [langPref]);

  useEffect(() => {
    saveDraft(draft);
  }, [draft]);

  useEffect(() => {
    const onOnline = () => setOnline(true);
    const onOffline = () => setOnline(false);
    const syncForced = () => setOfflineForcedState(isOfflineForced());
    const onStorage = (event: StorageEvent) => {
      if (event.key === null || event.key === 'xt5.offlineMaps') syncForced();
    };
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    window.addEventListener('xt5-offline-change', syncForced as EventListener);
    window.addEventListener('storage', onStorage);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
      window.removeEventListener('xt5-offline-change', syncForced as EventListener);
      window.removeEventListener('storage', onStorage);
    };
  }, []);

  useEffect(() => {
    saveSettings(settings);
  }, [settings]);

  // Guarda el último odómetro leído por BLE real (la demo no cuenta) para mantenimiento y recordatorios.
  const realOdometer =
    !telemetry.demo && telemetry.status === 'connected' ? telemetry.store.latest.odometerKm : null;
  useEffect(() => {
    if (realOdometer !== null && Number.isFinite(realOdometer)) saveLastOdometerKm(realOdometer);
  }, [realOdometer]);
  const odometerKm = realOdometer ?? loadLastOdometerKm();

  // Seguridad: movimiento detectado con bloqueo activo durante un viaje.
  useEffect(() => {
    const live = apkTrip.trip;
    if (!live) return;
    const count = live.lockedMoveCount ?? 0;
    const current = { startedAt: live.startedAt, count };
    if (!live.active || live.selfTest) {
      prevLockedRef.current = current;
      return;
    }
    const prev = prevLockedRef.current;
    prevLockedRef.current = current;
    if (!prev || prev.startedAt !== current.startedAt) return;
    if (lockedMoveIncreased(prev.count, count)) {
      const at = live.lockedMoveAlertAt && live.lockedMoveAlertAt > 0 ? live.lockedMoveAlertAt : Date.now();
      const stored = loadSafetyEvents();
      const appended = appendSafetyEvent(stored, {
        at,
        tripStartedAt: live.startedAt,
        routeName: live.routeName || t('safety.freeTrip'),
        lockedMoveCount: count,
        lockedMoveAlertAt: at,
      });
      saveSafetyEvents(appended.events);
      setSafetyEvents(appended.events);
      void vibrateNative('alert');
    }
  }, [apkTrip.trip]);

  useEffect(() => {
    panelScrollRef.current?.scrollTo({ top: 0, behavior: 'auto' });
  }, [view, result?.id, section]);

  useEffect(() => {
    mainRef.current?.scrollTo({ top: 0, behavior: 'auto' });
  }, [section]);

  const closeTutorial = useCallback(() => {
    markTutorialDone();
    setTutorialOpen(false);
  }, []);

  const handleSetupSave = useCallback(
    (values: { riderKg: number; cargoKg: number }) => {
      setSettings((prev) => ({ ...prev, riderKg: values.riderKg, cargoKg: values.cargoKg }));
      markSetupDone();
      setSetupDone(true);
    },
    [],
  );

  const handleTutorialNavigate = useCallback((nextSection: SectionKey, settingsTab?: string) => {
    if (settingsTab) {
      try {
        localStorage.setItem('xt5.settingsTab', settingsTab);
      } catch {
        // ignorar
      }
    }
    setSection(nextSection);
  }, []);

  const closeWhatsNew = useCallback(() => {
    saveSeenVersion(APP_VERSION);
    setSeenVersion(APP_VERSION);
    setWhatsNewOpen(false);
  }, []);

  const openChangelogPage = useCallback(() => {
    const url = `${PUBLIC_SITE_URL}/${getLang() === 'en' ? 'en/changelog/' : 'novedades/'}`;
    if (isNativeAndroid()) void Xt5Native.openUrl({ url }).catch(() => undefined);
    else window.open(url, '_blank', 'noopener');
  }, []);

  // Al instalar/actualizar, mostrar las novedades de la versión después de la configuración y el tutorial.
  useEffect(() => {
    if (setupOpen || tutorialOpen || whatsNewOpen) return;
    if (!shouldShowWhatsNew(seenVersion, APP_VERSION)) return;
    setWhatsNewOpen(true);
  }, [setupOpen, tutorialOpen, whatsNewOpen, seenVersion]);

  const showToast = useCallback((message: string, tone: ToastState['tone'] = 'info') => {
    setToast({ id: Date.now() + Math.random(), message, tone });
  }, []);

  // La alarma del XT5 bloqueado: el byte 4 de 0x21 sube mientras suena (capturado 20..220).
  const alarmStateRef = useRef(createScooterAlarmState());
  const [alarmAlertAt, setAlarmAlertAt] = useState<number | null>(null);

  useEffect(() => {
    const latest = telemetry.store.latest;
    const now = Date.now();
    const fresh = latest.updatedAt !== null && now - latest.updatedAt <= 15000;
    const result = updateScooterAlarm(alarmStateRef.current, {
      nowMs: now,
      connected: telemetry.status === 'connected',
      fresh,
      locked: latest.locked,
      speedKmh: latest.speedKmh,
      alarmLoad: latest.alarmLoad,
    });
    alarmStateRef.current = result.state;
    if (result.triggered) setAlarmAlertAt(now);
  }, [telemetry.store.latest, telemetry.status]);

  useEffect(() => {
    if (!alarmAlertAt) return undefined;
    const timer = window.setTimeout(() => setAlarmAlertAt(null), 15000);
    return () => window.clearTimeout(timer);
  }, [alarmAlertAt]);

  useEffect(() => {
    if (!isNativeAndroid()) return;
    void Xt5Native.setAppLang({ lang: getLang() === 'en' ? 'en' : 'es' }).catch(() => undefined);
    void Xt5Native.setAlarmAlertPrefs(toNativeAlarmPrefs(loadAlarmAlertPrefs())).catch(() => undefined);
  }, [langPref]);

  useEffect(() => {
    if (!isNativeAndroid()) return;
    void Xt5Native.setOrientation({ mode: orientation }).catch(() => undefined);
  }, [orientation]);

  useEffect(() => {
    const update = () => setIsLandscape(window.innerWidth > window.innerHeight);
    update();
    window.addEventListener('resize', update);
    window.addEventListener('orientationchange', update);
    return () => {
      window.removeEventListener('resize', update);
      window.removeEventListener('orientationchange', update);
    };
  }, []);

  useEffect(() => {
    setLandNavOpen(false);
  }, [section, isLandscape]);

  const handleChangeOrientation = useCallback((mode: OrientationMode) => {
    setOrientation(saveOrientation(mode));
  }, []);

  // Toasts emitidos por componentes hijos (por ejemplo modo estacionamiento).
  useEffect(() => {
    const onToast = (event: Event) => {
      const detail = (event as CustomEvent<{ message?: string; tone?: ToastState['tone'] }>).detail;
      if (detail?.message) showToast(detail.message, detail.tone ?? 'info');
    };
    window.addEventListener('xt5-toast', onToast);
    return () => window.removeEventListener('xt5-toast', onToast);
  }, [showToast]);

  // Viajes programados desde la PC: se consultan al abrir/volver y cada pocos segundos.
  useEffect(() => {
    if (!apkMode || !isNativeAndroid() || !experimental.pcMode) {
      setPlannedTrips([]);
      plannedKnownRef.current = null;
      return undefined;
    }
    let cancelled = false;
    const load = async (announce: boolean) => {
      try {
        const res = await Xt5Native.listPlannedTrips();
        if (cancelled) return;
        const raw = Array.isArray(res?.trips) ? res.trips : [];
        const list = raw
          .map((item) => normalizePlannedTrip(item))
          .filter((item): item is PlannedTrip => Boolean(item));
        if (announce && plannedKnownRef.current) {
          const fresh = list.find((trip) => !plannedKnownRef.current?.has(trip.id));
          if (fresh) showToast(t('pc.plannedToast', { name: fresh.name }), 'success');
        }
        plannedKnownRef.current = new Set(list.map((trip) => trip.id));
        setPlannedTrips(list);
      } catch {
        // Plugin no disponible.
      }
    };
    void load(false);
    const id = window.setInterval(() => {
      if (typeof document === 'undefined' || document.visibilityState === 'visible') void load(true);
    }, 6000);
    const onVisible = () => {
      if (document.visibilityState === 'visible') void load(true);
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      cancelled = true;
      window.clearInterval(id);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [apkMode, experimental.pcMode, showToast]);

  const refreshOfflineZones = useCallback(async () => {
    try {
      const list = await listInstalledMapPacks();
      setOfflineZonesCount(list.length);
    } catch {
      setOfflineZonesCount(0);
    }
  }, []);

  useEffect(() => {
    void refreshOfflineZones();
    const onChange = () => void refreshOfflineZones();
    window.addEventListener('xt5-pack-change', onChange);
    return () => window.removeEventListener('xt5-pack-change', onChange);
  }, [refreshOfflineZones]);

  // Sincroniza el modo de bajo consumo guardado con el cliente BLE nativo.
  useEffect(() => {
    if (!isNativeAndroid()) return;
    void Xt5Native.setLowPower({ enabled: loadLowPowerPrefs().enabled }).catch(() => undefined);
  }, []);

  const openOfflineZonePicker = useCallback(() => {
    if (isNativeAndroid()) {
      setOfflineZoneOpen(true);
      return;
    }
    showToast(t('packs.zoneNativeOnly'), 'info');
    setSection('ajustes');
  }, [showToast]);

  const handleToggleOffline = useCallback(
    (value: boolean) => {
      if (!value) setRuntimeOffline(false);
      setOfflineForced(value);
      setOfflineForcedState(value);
      showToast(value ? t('toast.offlineOn') : t('toast.offlineOff'), 'info');
    },
    [showToast, langPref],
  );

  const applyLiveBattery = useCallback(
    (pct: number) => {
      const rounded = Math.min(100, Math.max(5, Math.round(pct)));
      setSettings((prev) => ({ ...prev, batteryPct: rounded }));
      setFormError(null);
      setActiveModal(null);
      showToast(t('toast.batteryUpdated', { pct: rounded }), 'success');
    },
    [showToast, langPref],
  );

  const handleChangeLang = useCallback((pref: LangPref) => {
    setLang(pref);
    setLangPref(pref);
    bumpLang((value) => value + 1);
  }, []);

  const handleToggleVoice = useCallback((value: boolean) => {
    setVoiceEnabled(value);
    setVoiceEnabledState(value);
    if (value) {
      setVoiceUnavailable(false);
      setVoiceUnavailableState(false);
    }
  }, []);

  const handleToggleVibrate = useCallback((value: boolean) => {
    setVibrateTurns(value);
    setVibrateTurnsState(value);
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), toast.tone === 'error' ? 6000 : 4200);
    return () => window.clearTimeout(timer);
  }, [toast]);

  // Ubicación actual para sesgar las búsquedas (sin escribir la ciudad) y para el planificador.
  useEffect(() => {
    if (myLocation) return undefined;
    if (section !== 'ruta' && section !== 'mapa') return undefined;
    let cancelled = false;
    void (async () => {
      try {
        if (typeof navigator === 'undefined' || !navigator.geolocation) return;
        if (!isNativeAndroid()) {
          // En navegador solo si el permiso ya está concedido, para no abrir un diálogo inesperado.
          try {
            const perms = navigator.permissions;
            if (!perms?.query) return;
            const status = await perms.query({ name: 'geolocation' as PermissionName });
            if (status.state !== 'granted') return;
          } catch {
            return;
          }
        }
        const pos = await getBestPosition({ targetAccuracyM: 80, maxWaitMs: 7000, timeoutMs: 7000 });
        if (cancelled) return;
        const lon = Number(pos.coords.longitude.toFixed(6));
        const lat = Number(pos.coords.latitude.toFixed(6));
        if (Number.isFinite(lon) && Number.isFinite(lat)) setMyLocation({ lon, lat });
      } catch {
        // Sin ubicación disponible: se mantiene el sesgo por waypoint o el centro neutro.
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [section, myLocation]);

  const bias = useMemo(() => {
    const first = draft.waypoints.find(isResolved);
    if (first) return { lon: first.lon, lat: first.lat };
    return myLocation ?? DEFAULT_CENTER;
  }, [draft.waypoints, myLocation]);

  const mapSearchBias = useMemo(
    () => mapCenter ?? myLocation ?? bias,
    [mapCenter, myLocation, bias],
  );

  const mapSearchMarkers = useMemo<MarkerSpec[]>(() => {
    if (!mapSearchPreview) return [];
    return [
      {
        id: 'map-search-preview',
        text: '?',
        name: mapSearchPreview.shortLabel || mapSearchPreview.label,
        lon: mapSearchPreview.lon,
        lat: mapSearchPreview.lat,
        kind: 'search',
      },
    ];
  }, [mapSearchPreview]);

  const planningMarkers = useMemo(() => buildPlanningMarkers(draft.waypoints, draft.roundTrip), [draft.waypoints, draft.roundTrip]);

  const selectedOption = useMemo<RouteOption | null>(() => {
    if (!result) return null;
    return result.options.find((option) => option.id === selectedOptionId) || result.options[0] || null;
  }, [result, selectedOptionId]);

  const isResultView = view === 'result' && result !== null && selectedOption !== null;
  const baseMarkers = isResultView && result ? result.markers : planningMarkers;
  const markers: MarkerSpec[] = useMemo(() => {
    if (!parking) return baseMarkers;
    if (baseMarkers.some((marker) => marker.id === 'parking-scooter')) return baseMarkers;
    return [
      ...baseMarkers,
      {
        id: 'parking-scooter',
        text: 'P',
        name: parking.name || parking.address || t('parking.markerName'),
        lon: parking.lon,
        lat: parking.lat,
        kind: 'parking',
      },
    ];
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [baseMarkers, parking, langPref]);
  const mapRoutes = useMemo<MapRoute[]>(() => {
    if (!isResultView || !result) return [];
    return result.options.map((option) => ({
      optionId: option.id,
      geometry: option.geometry,
      segments: option.segments.map((segment) => ({ geometry: segment.geometry, band: segment.band })),
    }));
  }, [isResultView, result]);

  const parkingKey = parking ? `:park:${parking.lat.toFixed(5)},${parking.lon.toFixed(5)}` : '';
  const fitKey = isResultView && result && selectedOption
    ? `result:${result.id}:${selectedOption.id}`
    : `plan:${draft.roundTrip ? 'rt' : 'ow'}:${planningMarkers
        .map((marker) => `${marker.id}:${marker.lon.toFixed(5)},${marker.lat.toFixed(5)}:${marker.text}`)
        .join('|')}${parkingKey}`;

  const pickMode = useMemo(() => {
    if (favPick) return { index: -1, label: favPick.label };
    if (pickIndex === null) return null;
    const waypoint = draft.waypoints[pickIndex];
    if (!waypoint) return null;
    const label =
      pickIndex === 0
        ? t('plan.pickStart')
        : !draft.roundTrip && pickIndex === draft.waypoints.length - 1
          ? t('plan.pickEnd')
          : t('plan.pickStop', { n: pickIndex });
    return { index: pickIndex, label };
  }, [favPick, pickIndex, draft.waypoints, draft.roundTrip, langPref]);

  const clearError = (id: string) => {
    setErrors((prev) => {
      if (!(id in prev)) return prev;
      const next = { ...prev };
      delete next[id];
      return next;
    });
  };

  const setWaypointError = (id: string, message: string) => {
    setErrors((prev) => ({ ...prev, [id]: message }));
  };

  const handleTextChange = (index: number, text: string) => {
    const waypoint = draft.waypoints[index];
    if (!waypoint) return;
    setPickIndex(null);
    setFormError(null);
    clearError(waypoint.id);
    setDraft((prev) => ({
      ...prev,
      waypoints: prev.waypoints.map((w) => (w.id === waypoint.id ? { ...w, label: text, name: '', lon: null, lat: null } : w)),
    }));
  };

  const handleResolve = (index: number, suggestion: PlaceSuggestion) => {
    const waypoint = draft.waypoints[index];
    if (!waypoint) return;
    setPickIndex(null);
    setFormError(null);
    clearError(waypoint.id);
    setDraft((prev) => ({
      ...prev,
      waypoints: prev.waypoints.map((w) =>
        w.id === waypoint.id
          ? { ...w, label: suggestion.label, name: suggestion.shortLabel, lon: suggestion.lon, lat: suggestion.lat }
          : w,
      ),
    }));
  };

  const handleMove = (index: number, direction: -1 | 1) => {
    setPickIndex(null);
    setFormError(null);
    setDraft((prev) => {
      const target = index + direction;
      if (target <= 0 || target >= prev.waypoints.length) return prev;
      if (!prev.roundTrip && target >= prev.waypoints.length - 1) return prev;
      const next = [...prev.waypoints];
      const temp = next[index];
      next[index] = next[target];
      next[target] = temp;
      return { ...prev, waypoints: next };
    });
  };

  const handleRemove = (index: number) => {
    if (draft.waypoints.length <= 2) return;
    const removed = draft.waypoints[index];
    if (removed) clearError(removed.id);
    setPickIndex(null);
    setFormError(null);
    setDraft((prev) => {
      if (prev.waypoints.length <= 2) return prev;
      return { ...prev, waypoints: prev.waypoints.filter((_, i) => i !== index) };
    });
  };

  const handleAddStop = () => {
    setPickIndex(null);
    setFormError(null);
    setDraft((prev) => {
      if (prev.waypoints.length >= MAX_WAYPOINTS) return prev;
      const newWaypoint: Waypoint = { id: newId('wp'), label: '', name: '', lon: null, lat: null };
      const next = [...prev.waypoints];
      if (prev.roundTrip) {
        next.push(newWaypoint);
      } else {
        next.splice(next.length - 1, 0, newWaypoint);
      }
      return { ...prev, waypoints: next };
    });
  };

  const handlePickOnMap = (index: number) => {
    if (loading) return;
    const waypoint = draft.waypoints[index];
    if (!waypoint) return;
    setPickIndex(index);
  };

  const persistFavorites = useCallback((next: FavoritePlace[]): boolean => {
    const ok = saveFavorites(next);
    if (ok) {
      syncLegacyHome(next);
      setFavorites(next);
    }
    return ok;
  }, []);

  const saveFavoriteFromPick = async (
    pick: { favoriteId?: string; label: string; kind: FavoriteKind; address: string },
    lon: number,
    lat: number,
  ) => {
    let address = pick.address;
    try {
      const resolved = await reverseGeocode(lon, lat);
      if (resolved) address = resolved;
    } catch {
      // Queda la etiqueta previa o coordenadas.
    }
    if (!address) address = t('fav.coordsLabel', { lat: lat.toFixed(4), lon: lon.toFixed(4) });
    const input: FavoriteInput = { label: pick.label, address, lon, lat, kind: pick.kind };
    if (pick.favoriteId) {
      const next = updateFavorite(favorites, pick.favoriteId, input);
      if (!persistFavorites(next)) {
        showToast(t('fav.saveError'), 'error');
        return;
      }
      const saved = next.find((fav) => fav.id === pick.favoriteId);
      showToast(t('fav.savedToast', { name: saved?.label ?? pick.label }), 'success');
      setFavModal(null);
    } else {
      const res = addFavorite(favorites, input);
      if (!persistFavorites(res.list)) {
        showToast(t('fav.saveError'), 'error');
        return;
      }
      showToast(t('fav.savedToast', { name: res.favorite.label }), 'success');
      setFavModal(null);
    }
  };

  const handleMapClick = async (clickedLon: number, clickedLat: number) => {
    if (favPick) {
      const pick = favPick;
      setFavPick(null);
      const lon = Number(clickedLon.toFixed(6));
      const lat = Number(clickedLat.toFixed(6));
      await saveFavoriteFromPick(pick, lon, lat);
      return;
    }
    if (pickIndex === null) return;
    const waypoint = draft.waypoints[pickIndex];
    setPickIndex(null);
    if (!waypoint) return;

    const lon = Number(clickedLon.toFixed(6));
    const lat = Number(clickedLat.toFixed(6));
    const fallbackLabel = t('plan.mapPointLabel', { lat: lat.toFixed(4), lon: lon.toFixed(4) });
    const targetId = waypoint.id;
    setFormError(null);
    clearError(targetId);
    setDraft((prev) => ({
      ...prev,
      waypoints: prev.waypoints.map((w) =>
        w.id === targetId ? { ...w, label: fallbackLabel, name: t('plan.mapPoint'), lon, lat } : w,
      ),
    }));

    try {
      const resolved = await reverseGeocode(lon, lat);
      if (resolved) {
        setDraft((prev) => ({
          ...prev,
          waypoints: prev.waypoints.map((w) =>
            w.id === targetId ? { ...w, label: resolved, name: shortPlaceName(resolved) } : w,
          ),
        }));
      }
    } catch {
      // Si falla la geocodificación inversa, queda la etiqueta con coordenadas.
    }
  };

  const handleLocate = async (index: number) => {
    const waypoint = draft.waypoints[index];
    if (!waypoint) return;
    const targetId = waypoint.id;
    setFormError(null);
    clearError(targetId);
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setWaypointError(targetId, t('plan.locNoApi'));
      return;
    }
    try {
      const position = await getBestPosition({ targetAccuracyM: 30, maxWaitMs: 10000, timeoutMs: 10000 });
      const lon = Number(position.coords.longitude.toFixed(6));
      const lat = Number(position.coords.latitude.toFixed(6));
      setMyLocation({ lon, lat });
      const fallbackLabel = t('plan.myLocationLabel', { lat: lat.toFixed(4), lon: lon.toFixed(4) });
      setDraft((prev) => ({
        ...prev,
        waypoints: prev.waypoints.map((w) =>
          w.id === targetId ? { ...w, label: fallbackLabel, name: t('plan.myLocation'), lon, lat } : w,
        ),
      }));
      try {
        const resolved = await reverseGeocode(lon, lat);
        if (resolved) {
          setDraft((prev) => ({
            ...prev,
            waypoints: prev.waypoints.map((w) =>
              w.id === targetId ? { ...w, label: resolved, name: shortPlaceName(resolved) } : w,
            ),
          }));
        }
      } catch {
        // Queda la etiqueta con coordenadas.
      }
    } catch (error) {
      const code = error instanceof GeoError ? error.code : 2;
      setWaypointError(targetId, code === 1 ? t('plan.locDenied') : t('plan.locError'));
    }
  };
  const handleMapSearchPreview = (suggestion: PlaceSuggestion | null) => {
    setMapSearchPreview(suggestion);
    if (suggestion) {
      setMapFocus({ lon: suggestion.lon, lat: suggestion.lat, key: `${suggestion.id}-${Date.now()}` });
    } else {
      setMapFocus(null);
    }
  };

  const handleMapSearchDestination = (suggestion: PlaceSuggestion) => {
    const destination: Waypoint = {
      id: newId('wp'),
      label: suggestion.label,
      name: suggestion.shortLabel || suggestion.label,
      lon: suggestion.lon,
      lat: suggestion.lat,
    };
    setPickIndex(null);
    setFormError(null);
    setErrors({});
    setMapSearchPreview(null);
    setMapFocus(null);
    setDraft((prev) => {
      const base: Waypoint[] =
        prev.waypoints.length >= 2
          ? prev.waypoints.map((w) => ({ ...w }))
          : [
              { id: newId('wp'), label: '', name: '', lon: null, lat: null },
              { id: newId('wp'), label: '', name: '', lon: null, lat: null },
            ];
      if (!isResolved(base[0]) && myLocation) {
        base[0] = {
          ...base[0],
          label: t('plan.myLocation'),
          name: t('plan.myLocation'),
          lon: myLocation.lon,
          lat: myLocation.lat,
        };
      }
      base[base.length - 1] = destination;
      return { ...prev, waypoints: base };
    });
    setSelectedOptionId(null);
    setResult(null);
    setView('plan');
    setSection('ruta');
    showToast(t('mapSearch.destSet', { name: destination.name || destination.label }), 'success');
  };

  const handleSettingsChange = (patch: Partial<ScooterSettings>) => {
    setFormError(null);
    setSettings((prev) => ({ ...prev, ...patch }));
  };

  const handleToggleRoundTrip = (value: boolean) => {
    setPickIndex(null);
    setErrors({});
    setFormError(null);
    setDraft((prev) => ({ ...prev, roundTrip: value }));
  };

  const handleToggleOptimize = (value: boolean) => {
    setPickIndex(null);
    setFormError(null);
    setDraft((prev) => ({ ...prev, optimizeOrder: value }));
  };

  const handlePreferenceChange = (preference: PreferredPreference) => {
    setFormError(null);
    setDraft((prev) => ({ ...prev, preference }));
  };

  const handleUseFavoriteAsDestination = (fav: FavoritePlace) => {
    if (loading) return;
    setFormError(null);
    setErrors({});
    setPickIndex(null);
    const favWaypoint: Waypoint = {
      id: newId('wp'),
      label: fav.address || fav.label,
      name: fav.label,
      lon: fav.lon,
      lat: fav.lat,
    };
    setDraft((prev) => {
      const waypoints = prev.waypoints.map((w) => ({ ...w }));
      if (waypoints.length < 2) {
        waypoints.push(favWaypoint);
        return { ...prev, waypoints };
      }
      if (prev.roundTrip) waypoints[1] = favWaypoint;
      else waypoints[waypoints.length - 1] = favWaypoint;
      return { ...prev, waypoints };
    });
  };

  const handleSaveFavorite = (input: FavoriteInput, existingId?: string) => {
    let next: FavoritePlace[];
    let saved: FavoritePlace | undefined;
    if (existingId) {
      next = updateFavorite(favorites, existingId, input);
      saved = next.find((fav) => fav.id === existingId);
    } else {
      const res = addFavorite(favorites, input);
      next = res.list;
      saved = res.favorite;
    }
    if (!persistFavorites(next) || !saved) {
      showToast(t('fav.saveError'), 'error');
      return;
    }
    setFavModal(null);
    showToast(t('fav.savedToast', { name: saved.label }), 'success');
    const pending = pendingGoToRef.current;
    pendingGoToRef.current = null;
    if (pending && (pending === saved.id || (pending === 'home' && saved.kind === 'home'))) {
      void handleGoToFavorite(saved);
    }
  };

  const handleDeleteFavorite = (id: string) => {
    const target = favorites.find((fav) => fav.id === id);
    const next = removeFavorite(favorites, id);
    persistFavorites(next);
    setFavModal(null);
    showToast(
      target?.kind === 'home' ? t('fav.homeRemovedToast') : t('fav.removedToast', { name: target?.label ?? '' }),
      'info',
    );
  };

  const openAddFavorite = (kind: FavoriteKind = 'custom') => {
    pendingGoToRef.current = null;
    setFavModal({ favoriteId: null, defaultKind: kind });
  };

  const openEditFavorite = (favorite: FavoritePlace) => {
    pendingGoToRef.current = null;
    setFavModal({ favoriteId: favorite.id, defaultKind: favorite.kind });
  };

  const handleGoToFavorite = async (
    targetFavorite?: FavoritePlace,
    options?: { forceOffline?: boolean },
  ) => {
    const target = targetFavorite ?? home;
    if (!target) {
      pendingGoToRef.current = 'home';
      setFavModal({ favoriteId: null, defaultKind: 'home' });
      return;
    }
    if (goingToId || loading) return;
    setFormError(null);
    setErrors({});
    setPickIndex(null);
    setFavPick(null);
    setGoingToId(target.id);
    setPhase('loading');
    try {
      const coords = await getCurrentGps();
      const lon = Number(coords.lon.toFixed(6));
      const lat = Number(coords.lat.toFixed(6));
      setMyLocation({ lon, lat });
      if (metersBetween(lon, lat, target.lon, target.lat) < 12) {
        setGoingToId(null);
        showToast(t('fav.alreadyThere', { name: target.label }), 'info');
        return;
      }
      let startLabel = t('plan.myLocationLabel', { lat: lat.toFixed(4), lon: lon.toFixed(4) });
      try {
        const resolved = await reverseGeocode(lon, lat);
        if (resolved) startLabel = resolved;
      } catch {
        // Queda la etiqueta con coordenadas.
      }
      const startWaypoint: Waypoint = {
        id: newId('wp'),
        label: startLabel,
        name: shortPlaceName(startLabel) || t('plan.myLocation'),
        lon,
        lat,
      };
      const destWaypoint: Waypoint = {
        id: newId('wp'),
        label: target.address || target.label || t('fav.homeFallbackLabel'),
        name: target.label || t('fav.homeFallbackLabel'),
        lon: target.lon,
        lat: target.lat,
      };
      const nextDraft: PlanDraft = { ...draft, waypoints: [startWaypoint, destWaypoint], roundTrip: false, optimizeOrder: false };
      setDraft(nextDraft);
      setSection('ruta');
      const plan = await planTrip({
        waypoints: [startWaypoint, destWaypoint],
        roundTrip: false,
        optimizeOrder: false,
        preference: draft.preference || 'balanced',
        settings,
        weather: null,
        forceOffline: options?.forceOffline ?? true,
      });
      setDraft((prev) => ({
        ...prev,
        waypoints: plan.plan.waypoints.map((w) => ({ ...w })),
        roundTrip: false,
        optimizeOrder: false,
      }));
      setResult(plan);
      setSelectedOptionId(plan.selectedOptionId);
      setView('result');
      setSection('ruta');
      showToast(t('fav.routeReady', { name: target.label }), 'success');
    } catch (error) {
      const message =
        error instanceof PlannerError
          ? error.code === 'offline_coverage'
            ? t('fav.outOfCoverage')
            : plannerErrorText(error, 'fav.routeError')
          : t('fav.routeError', { name: target.label });
      setFormError(message);
      showToast(message, 'error');
      recordAppError('goToFavorite', message);
    } finally {
      setPhase('idle');
      setGoingToId(null);
    }
  };

  const handleGoHome = () => {
    void handleGoToFavorite(home ?? undefined);
  };

  const handleViewParking = () => {
    if (!parking) return;
    setPickIndex(null);
    setFavPick(null);
    setActiveModal(null);
    setView('plan');
    setSection('ruta');
  };

  const handleGoParking = () => {
    if (!parking) return;
    if (goingToId || loading) return;
    const target: FavoritePlace = {
      id: 'parking',
      label: parking.name || parking.address || t('parking.markerName'),
      address: parking.address || formatParkingCoords(parking.lat, parking.lon),
      lon: parking.lon,
      lat: parking.lat,
      kind: 'custom',
      createdAt: Date.now(),
    };
    void handleGoToFavorite(target, { forceOffline: effectiveOffline });
  };

  const reminders = buildReminders({
    parking,
    batteryPct: telemetry.liveBatteryPct ?? telemetry.store.latest.battery,
    odometerKm,
    maintenance: loadMaintenanceEntries(),
    batteryHealthPct: settings.batteryHealthPct,
  });

  type CalcOverrides = { draft?: PlanDraft; settings?: ScooterSettings; forceOffline?: boolean };

  const handleCalculate = async (overrides?: CalcOverrides) => {
    if (loading) return;
    const snapshot = overrides?.draft ?? draft;
    const currentSettings = overrides?.settings ?? settings;
    const offlineNow = Boolean(overrides?.forceOffline) || effectiveOffline;
    setFormError(null);
    setErrors({});
    setPickIndex(null);

    if (snapshot.waypoints.length < 2) {
      setFormError(t('plan.errMinPoints'));
      return;
    }

    setPhase('loading');
    try {
      const firstResolved = snapshot.waypoints.find(isResolved);
      const searchBias = firstResolved ? { lon: firstResolved.lon, lat: firstResolved.lat } : (myLocation ?? DEFAULT_CENTER);
      const working = snapshot.waypoints.map((w) => ({ ...w }));
      const nextErrors: Record<string, string> = {};

      await Promise.all(
        working.map(async (waypoint, index) => {
          if (isResolved(waypoint)) return;
          const query = waypoint.label.trim();
          if (query.length < 2) {
            nextErrors[waypoint.id] = t('plan.errChooseFromList');
            return;
          }
          try {
            const results = await searchPlaces(query, searchBias);
            const hit = results[0];
            if (!hit) {
              nextErrors[waypoint.id] = t('plan.errNotFound');
              return;
            }
            working[index] = {
              ...waypoint,
              label: hit.label,
              name: hit.shortLabel,
              lon: hit.lon,
              lat: hit.lat,
            };
          } catch {
            nextErrors[waypoint.id] = t('plan.errSearch');
          }
        }),
      );

      // Conservamos las direcciones que sí se resolvieron, aunque otras hayan fallado.
      const resolvedById = new Map(working.map((w) => [w.id, w]));
      setDraft((prev) => ({
        ...prev,
        waypoints: prev.waypoints.map((w) => resolvedById.get(w.id) ?? w),
      }));

      if (Object.keys(nextErrors).length > 0) {
        setErrors(nextErrors);
        setFormError(t('plan.errReviewPoints'));
        return;
      }

      // Dos puntos en la misma ubicación producen tramos vacíos.
      for (let i = 0; i < working.length; i += 1) {
        const a = working[i];
        if (!isResolved(a)) continue;
        for (let j = i + 1; j < working.length; j += 1) {
          const b = working[j];
          if (!isResolved(b)) continue;
          if (metersBetween(a.lon, a.lat, b.lon, b.lat) < 12) {
            setFormError(t('plan.errSameSpot'));
            return;
          }
        }
      }

      const start = working[0];
      if (!isResolved(start)) {
        setFormError(t('plan.errStart'));
        return;
      }

      let weather = null;
      if (!offlineNow && currentSettings.useWeather) {
        try {
          const departureAt = sanitizeDepartureAt(currentSettings.departureAt);
          weather = await fetchWeather(start.lon, start.lat, departureAt);
        } catch {
          weather = null;
        }
      }

      const plan = await planTrip({
        waypoints: working,
        roundTrip: snapshot.roundTrip,
        optimizeOrder: snapshot.optimizeOrder,
        preference: snapshot.preference,
        settings: currentSettings,
        weather,
        forceOffline: offlineNow,
      });

      setDraft((prev) => ({
        ...prev,
        waypoints: plan.plan.waypoints,
        roundTrip: snapshot.roundTrip,
        optimizeOrder: snapshot.optimizeOrder,
        preference: snapshot.preference,
      }));
      setResult(plan);
      setSelectedOptionId(plan.selectedOptionId);
      setView('result');
      if (plan.source === 'offline' && !offlineNow) {
        showToast(t('plan.toastOfflineFallback'), 'info');
      } else if (!offlineNow && currentSettings.useWeather && !weather) {
        showToast(t('plan.toastNoWeather'), 'info');
      }
    } catch (error) {
      const message = plannerErrorText(error, 'plan.errGeneric');
      setFormError(message);
      recordAppError('calculate', message);
      if (isResultView) showToast(message, 'error');
    } finally {
      setPhase('idle');
    }
  };

  const handleOpenPlannedTrip = (planned: PlannedTrip) => {
    const nextDraft: PlanDraft = plannedTripDraft(planned, newId('wp'));
    setDraft(nextDraft);
    setSection('ruta');
    setView('plan');
    setResult(null);
    setSelectedOptionId(null);
    setErrors({});
    setFormError(null);
    setPickIndex(null);
    let nextSettings = settings;
    if (planned.departureAt) {
      nextSettings = { ...settings, departureAt: planned.departureAt };
      setSettings(nextSettings);
    }
    void handleCalculate({ draft: nextDraft, settings: nextSettings });
  };

  const handleDeletePlannedTrip = async (id: string) => {
    if (!isNativeAndroid()) return;
    try {
      const res = await Xt5Native.deletePlannedTrip({ id });
      const raw = Array.isArray(res?.trips) ? res.trips : [];
      const list = raw
        .map((item) => normalizePlannedTrip(item))
        .filter((item): item is PlannedTrip => Boolean(item));
      plannedKnownRef.current = new Set(list.map((trip) => trip.id));
      setPlannedTrips(list);
    } catch {
      showToast(t('pc.plannedError'), 'error');
    }
  };

  const handleDeleteNativeTrip = async (id: number) => {
    const ok = await apkTrip.deleteTrip(id);
    if (ok) showToast(t('summary.deleted'), 'info');
    else showToast(t('summary.deleteError'), 'error');
    return ok;
  };

  const handleRepeatNativeTrip = (file: Parameters<typeof plannedTripFromTripLike>[0]) => {
    const planned = plannedTripFromTripLike(file, {
      start: t('trip.repeatStart'),
      end: t('trip.repeatEnd'),
    });
    if (!planned) {
      showToast(t('trip.repeatError'), 'error');
      return;
    }
    handleOpenPlannedTrip(planned);
  };

  const handleRecalculateWithLive = () => {
    const pct = telemetry.liveBatteryPct;
    if (pct === null || loading || !result) return;
    const rounded = Math.min(100, Math.max(5, Math.round(pct)));
    const nextSettings: ScooterSettings = { ...result.settings, batteryPct: rounded };
    setSettings(nextSettings);
    void handleCalculate({ draft: result.plan, settings: nextSettings });
  };

  const handleEdit = () => {
    setView('plan');
    setResult(null);
    setSelectedOptionId(null);
    setFormError(null);
    setErrors({});
    setPickIndex(null);
  };

  const handleSelectOption = (id: string) => {
    setSelectedOptionId(id);
  };

  const handleOpenSave = () => {
    if (!selectedOption) return;
    setActiveModal('save');
  };

  const handleSaveTrip = (name: string): boolean => {
    if (!result || !selectedOption) return false;
    const savedOption: RouteOption = { ...selectedOption };
    const savedResult: PlanResult = {
      ...result,
      title: name,
      options: [savedOption],
      selectedOptionId: savedOption.id,
    };
    const trip: SavedTrip = {
      id: newId('trip'),
      name,
      savedAt: Date.now(),
      result: savedResult,
    };
    const combined = [trip, ...trips];
    const stored = combined.slice(0, 20);
    const ok = persistTrips(stored);
    if (!ok) return false;
    setTrips(stored);
    setActiveModal(null);
    showToast(
      stored.length < combined.length ? t('plan.toastTripSavedTrim') : t('plan.toastTripSaved'),
      'success',
    );
    return true;
  };

  const handleOpenTrip = (trip: SavedTrip) => {
    setDraft({ ...trip.result.plan, waypoints: trip.result.plan.waypoints.map((w) => ({ ...w })) });
    setSettings({ ...trip.result.settings });
    setResult(trip.result);
    setSelectedOptionId(trip.result.selectedOptionId);
    setView('result');
    setErrors({});
    setFormError(null);
    setPickIndex(null);
    setActiveModal(null);
    setSection('ruta');
  };

  const handleDeleteTrip = (id: string) => {
    const next = trips.filter((trip) => trip.id !== id);
    const ok = persistTrips(next);
    if (!ok) {
      showToast(t('plan.toastSavedError'), 'error');
      return;
    }
    setTrips(next);
    showToast(t('plan.toastTripDeleted'), 'info');
  };

  const handleExport = () => {
    if (!result || !selectedOption) return;
    try {
      const filename = downloadGpx(selectedOption, result.markers, result.title);
      showToast(t('plan.toastGpxReady', { name: filename }), 'success');
    } catch {
      showToast(t('plan.toastGpxError'), 'error');
    }
  };

  // Chequeo opcional de actualizaciones al abrir la app (nunca obliga ni bloquea).
  useEffect(() => {
    if (!apkMode || !online) return undefined;
    let cancelled = false;
    void checkForUpdates(APP_VERSION).then((res) => {
      if (cancelled || !res?.updateAvailable) return;
      setUpdateNotice(res);
    });
    return () => {
      cancelled = true;
    };
  }, [apkMode, online]);

  const handleDownloadUpdate = useCallback(() => {
    if (!updateNotice) return;
    const url =
      updateNotice.latestRelease?.url ||
      updateNotice.latestRelease?.pageUrl ||
      `${PUBLIC_SITE_URL}/descargas/`;
    if (isNativeAndroid()) void Xt5Native.openUrl({ url }).catch(() => undefined);
    else window.open(url, '_blank', 'noopener');
    setUpdateNotice(null);
  }, [updateNotice]);

  // Barras del sistema (estado/navegación) a tono con el tema claro u oscuro.
  useEffect(() => {
    if (!apkMode || !isNativeAndroid()) return;
    void Xt5Native.setSystemBars({ theme: apkTheme }).catch(() => undefined);
  }, [apkMode, apkTheme]);

  // Al volver de una notificación o abrir la app con un viaje activo, mostrar el tablero de parada.
  useEffect(() => {
    if (!apkTrip.trip?.active || section !== 'viaje') setTripMapOpen(false);
  }, [apkTrip.trip?.active, section]);

  useEffect(() => {
    if (apkMode && section === 'viaje' && !apkTrip.trip?.active) void apkTrip.refreshTrips();
  }, [apkMode, section, apkTrip.trip?.active, apkTrip.refreshTrips]);

  useEffect(() => {
    if (!apkMode) return;
    if (apkTrip.trip?.active && !apkTrip.trip.selfTest) setSection('viaje');
  }, [apkMode, apkTrip.trip?.active, apkTrip.trip?.selfTest]);

  const handleStartFreeTrip = async () => {
    if (!isNativeAndroid()) {
      showToast(t('toast.tripNeedsApk'), 'info');
      return;
    }
    if (telemetry.demo) telemetry.disconnect();
    clearActivePlan();
    setActivePlan(null);
    const ok = await apkTrip.startTrip({
      routeName: t('garage.freeTrip'),
      voiceEnabled,
      vibrateTurns,
      lang: getLang(),
      lowPower: loadLowPowerPrefs().enabled,
    });
    if (ok) {
      setSection('viaje');
      if (isNativeAndroid()) void vibrateNative('short');
    } else {
      recordAppError('trip.start', 'free trip start failed');
      showToast(t('toast.tripStartError'), 'error');
    }
  };

  const handleStartPlannedTrip = async () => {
    if (!apkMode || !result || !selectedOption) return;
    if (!isNativeAndroid()) {
      showToast(t('toast.tripNeedsApk'), 'info');
      return;
    }
    if (telemetry.demo) telemetry.disconnect();
    const plan = buildActivePlan(result, selectedOption, Date.now());
    const turns = buildTurnCues(selectedOption.geometry, selectedOption.segments);
    const nativeStops = buildNativeTripStops(result, selectedOption);
    const routeGeometry = selectedOption.geometry.map(([lon, lat]) => [lon, lat] as [number, number]);
    const ok = await apkTrip.startTrip({
      plannedDistanceM: selectedOption.distanceM,
      plannedDurationS: selectedOption.timeS,
      plannedEndBatteryPct: selectedOption.batteryEndPct,
      routeName: result.title || t('plan.planReady'),
      turns: JSON.stringify(turns),
      voiceEnabled,
      vibrateTurns,
      lang: getLang(),
      routeGeometry,
      stops: nativeStops.map((stop) => ({ name: stop.name, kind: stop.kind, lat: stop.lat, lon: stop.lon, atM: stop.atM })),
      preference: selectedOption.preference,
      plannedAvgSpeedKmh: selectedOption.avgSpeedKmh,
      lowPower: loadLowPowerPrefs().enabled,
    });
    if (ok) {
      saveActivePlan(plan);
      setActivePlan(plan);
      setSection('viaje');
      if (isNativeAndroid()) void vibrateNative('right');
      if (voiceEnabled && isNativeAndroid()) {
        void speakText(t('voice.startAnnounce'), getLang()).then((res) => {
          if (!res.ready) {
            setVoiceUnavailable(true);
            setVoiceUnavailableState(true);
          }
        });
      }
    } else {
      recordAppError('trip.start', 'planned trip start failed');
      showToast(t('toast.tripStartError'), 'error');
    }
  };

  const finalizeStopTrip = async (discard: boolean) => {
    if (stoppingTrip) return;
    setStopConfirm(null);
    setStoppingTrip(true);
    await apkTrip.stopTrip(discard);
    setStoppingTrip(false);
    if (discard) {
      showToast(t('toast.tripDiscarded'), 'info');
      return;
    }
    if (isNativeAndroid()) void vibrateNative('arrive');
    showToast(t('toast.tripSaved'), 'success');
  };

  const handleStopTrip = async () => {
    if (stoppingTrip) return;
    let live = apkTrip.trip;
    if (isNativeAndroid()) {
      try {
        const res = await Xt5Native.getTrip();
        if (res.trip?.active) live = res.trip;
      } catch {
        // Si no responde el plugin, seguimos con el último snapshot.
      }
    }
    if (live?.active) {
      const warning = tripStopWarning({
        distanceM: live.distanceM,
        plannedDistanceM: live.plannedDistanceM,
        routeCompleted: live.routeCompleted,
      });
      if (warning) {
        setStopConfirm(warning);
        return;
      }
    }
    await finalizeStopTrip(false);
  };

  useEffect(() => {
    if (!apkMode || !isNativeAndroid()) return undefined;
    const checkShortcut = async () => {
      try {
        const res = await Xt5Native.getLaunchAction();
        if (res.action === 'free_trip') {
          await handleStartFreeTrip();
        } else if (res.action === 'open_trip') {
          setSection('viaje');
        }
      } catch {
        // ignorar
      }
    };
    void checkShortcut();
    const onVisible = () => {
      if (document.visibilityState === 'visible') void checkShortcut();
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => document.removeEventListener('visibilitychange', onVisible);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [apkMode]);

  const handleAppRestored = useCallback(() => {
    setSettings(loadSettings());
    setExperimental(loadExperimentalPrefs());
    setDraft(loadDraft());
    setTrips(loadTrips());
    setFavorites(loadFavorites());
    setSafetyEvents(loadSafetyEvents());
    const pref = getLangPref();
    setLang(pref);
    setLangPref(pref);
    bumpLang((value) => value + 1);
    setVoiceEnabledState(loadVoiceEnabled());
    setOrientation(loadOrientation());
    setVibrateTurnsState(loadVibrateTurns());
    if (isNativeAndroid()) {
      void Xt5Native.setAlarmAlertPrefs(toNativeAlarmPrefs(loadAlarmAlertPrefs())).catch(() => undefined);
    }
    setActivePlan(loadActivePlan());
    setParking(loadParking());
    void refreshOfflineZones();
    void apkTrip.refresh();
    void apkTrip.refreshTrips();
    try {
      const theme = window.localStorage.getItem('xt5.themeMode');
      if (theme === 'light' || theme === 'dark' || theme === 'system' || theme === 'auto') {
        ambient.setMode(theme === 'auto' ? 'system' : theme);
      }
    } catch {
      // ignorar
    }
  }, [ambient, apkTrip]);

  const handleTogglePcMode = useCallback((enabled: boolean) => {
    setExperimental((prev) => {
      const next = { ...prev, pcMode: enabled };
      saveExperimentalPrefs(next);
      return next;
    });
    if (!enabled) {
      if (isNativeAndroid()) void Xt5Native.stopPcMode().catch(() => undefined);
      setSection((current) => (current === 'pc' ? 'estado' : current));
    }
  }, []);

  // Botón Atrás de Android: primero cierra modales/expansión y vuelve, sin cerrar la app.
  useEffect(() => {
    if (!isNativeAndroid()) return undefined;
    let disposed = false;
    let handle: { remove: () => Promise<void> } | null = null;
    void Xt5Native.enableBackButton().catch(() => undefined);
    const onBack = () => {
      if (setupOpen) {
        void Xt5Native.exitApp().catch(() => undefined);
        return;
      }
      if (offlineZoneOpen) {
        setOfflineZoneOpen(false);
        return;
      }
      if (favPick) {
        const pick = favPick;
        setFavPick(null);
        setFavModal({ favoriteId: pick.favoriteId ?? null, defaultKind: pick.kind });
        return;
      }
      if (pickIndex !== null) {
        setPickIndex(null);
        return;
      }
      if (whatsNewOpen) {
        closeWhatsNew();
        return;
      }
      if (tutorialOpen) {
        closeTutorial();
        return;
      }
      if (activeModal) {
        setActiveModal(null);
        return;
      }
      if (favModal) {
        setFavModal(null);
        pendingGoToRef.current = null;
        return;
      }
      if (updateNotice) {
        setUpdateNotice(null);
        return;
      }
      if (mapExpanded) {
        setMapCollapseKey((value) => value + 1);
        return;
      }
      if (section === 'viaje' && tripMapOpen) {
        setTripMapOpen(false);
        return;
      }
      if (section === 'ruta' && view === 'result') {
        setView('plan');
        return;
      }
      if (section !== 'estado') {
        setSection('estado');
        return;
      }
      void Xt5Native.exitApp().catch(() => undefined);
    };
    void Xt5Native.addListener('backButton', () => {
      if (!disposed) onBack();
    })
      .then((h) => {
        if (disposed) void h.remove();
        else handle = h;
      })
      .catch(() => undefined);
    return () => {
      disposed = true;
      if (handle) void handle.remove();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [setupOpen, offlineZoneOpen, favPick, pickIndex, whatsNewOpen, tutorialOpen, activeModal, favModal, updateNotice, mapExpanded, section, view, tripMapOpen]);

  const handleRouteBarPointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    const target = event.target as HTMLElement;
    if (target.closest('button, a, input, select, textarea')) return;
    routeDragRef.current = { startY: event.clientY };
    try {
      event.currentTarget.setPointerCapture(event.pointerId);
    } catch {
      // ignorar
    }
  };
  const handleRouteBarPointerUp = (event: ReactPointerEvent<HTMLDivElement>) => {
    const drag = routeDragRef.current;
    if (!drag) return;
    routeDragRef.current = null;
    const dy = event.clientY - drag.startY;
    if (dy > 32) setRouteMapLarge(true);
    else if (dy < -32) setRouteMapLarge(false);
  };

  const toastIcon = toast?.tone === 'success' ? 'check' : toast?.tone === 'error' ? 'warning' : 'info';
  const connected = telemetry.status === 'connected';
  const navBattery = telemetry.liveBatteryPct ?? telemetry.store.latest.battery;
  const connectionAria = connected
    ? telemetry.demo
      ? navBattery !== null
        ? t('conn.ariaDemo', { battery: navBattery })
        : t('conn.ariaNoBattery', { mode: t('conn.demo') })
      : navBattery !== null
        ? t('conn.ariaLive', { battery: navBattery })
        : t('conn.ariaNoBattery', { mode: t('conn.live') })
    : telemetry.status === 'reconnecting'
      ? t('conn.ariaReconnecting')
      : telemetry.status === 'connecting'
        ? t('conn.ariaNoBattery', { mode: t('conn.connecting') })
        : t('conn.ariaConnect');

  const favoriteModalFavorite = favModal?.favoriteId
    ? favorites.find((fav) => fav.id === favModal.favoriteId) ?? null
    : null;

  return (
    <div className={`cc-app apk ${isLandscape ? 'is-landscape' : ''}`} data-theme={apkTheme}>
      <header className="cc-header">
        <button
          type="button"
          className="cc-brand"
          onClick={() => setSection('estado')}
          aria-label={t('app.brandAria')}
        >
          <BrandMark size={38} />
          <span className="cc-brand__text">
            <strong>XT5 Control</strong>
            <small>{t('app.tagline')}</small>
          </span>
        </button>

        <nav className="cc-nav" aria-label={t('app.navAria')}>
          {navItems.map((item) => {
            const active = section === item.key;
            return (
              <button
                key={item.key}
                type="button"
                className={`cc-nav__tab ${active ? 'is-active' : ''}`}
                aria-current={active ? 'page' : undefined}
                onClick={() => setSection(item.key)}
              >
                <Icon name={NAV_ICONS[item.key]} size={18} />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        <span
          className={`cc-conn ${connected ? 'is-live' : ''}`}
          role="status"
          aria-live="polite"
          aria-label={connectionAria}
          title={t('conn.title')}
        >
          <span className={`cc-live-dot ${connected ? 'is-on' : ''}`} aria-hidden="true" />
          <span className="cc-conn__label">
            {connected
              ? telemetry.demo
                ? t('conn.demo')
                : t('conn.live')
              : telemetry.status === 'reconnecting'
                ? t('conn.reconnecting')
                : telemetry.status === 'connecting'
                  ? t('conn.connecting')
                  : t('conn.connect')}
          </span>
          {connected && navBattery !== null ? <span className="cc-conn__battery">{navBattery} %</span> : null}
        </span>
      </header>

      {isLandscape ? (
        <>
          <button
            type="button"
            className={`apk-land-toggle ${landNavOpen ? 'is-open' : ''}`}
            onClick={() => setLandNavOpen((open) => !open)}
            aria-label={landNavOpen ? t('cockpit.menuHide') : t('cockpit.menuShow')}
            aria-expanded={landNavOpen}
            title={landNavOpen ? t('cockpit.menuHide') : t('cockpit.menuShow')}
          >
            <span aria-hidden="true" />
            <span aria-hidden="true" />
            <span aria-hidden="true" />
          </button>
          {landNavOpen ? (
            <button
              type="button"
              className="apk-land-backdrop"
              onClick={() => setLandNavOpen(false)}
              aria-label={t('common.close')}
              tabIndex={-1}
            />
          ) : null}
          <aside className={`apk-land-drawer ${landNavOpen ? 'is-open' : ''}`} aria-label={t('app.navAria')} aria-hidden={!landNavOpen}>
            <button
              type="button"
              className="apk-land-drawer__brand"
              onClick={() => {
                setSection('estado');
                setLandNavOpen(false);
              }}
              aria-label={t('app.brandAria')}
              tabIndex={landNavOpen ? 0 : -1}
            >
              <BrandMark size={26} />
            </button>
            <nav className="apk-land-drawer__nav" aria-label={t('app.navAria')}>
              {navItems.map((item) => {
                const active = section === item.key;
                return (
                  <button
                    key={item.key}
                    type="button"
                    className={`apk-land-drawer__tab ${active ? 'is-active' : ''}`}
                    aria-current={active ? 'page' : undefined}
                    aria-label={item.label}
                    title={item.label}
                    tabIndex={landNavOpen ? 0 : -1}
                    onClick={() => {
                      setSection(item.key);
                      setLandNavOpen(false);
                    }}
                  >
                    <Icon name={NAV_ICONS[item.key]} size={21} />
                    <span>{item.label}</span>
                    {item.key === 'pc' && plannedTrips.length > 0 ? (
                      <i className="apk-land-drawer__badge">{plannedTrips.length}</i>
                    ) : null}
                  </button>
                );
              })}
            </nav>
            <span
              className={`apk-land-drawer__conn ${connected ? 'is-on' : ''}`}
              role="status"
              aria-label={connectionAria}
              title={connectionAria}
            >
              <i aria-hidden="true" />
              {connected && navBattery !== null ? <span>{navBattery}%</span> : null}
            </span>
          </aside>
        </>
      ) : null}

      <main
        ref={mainRef}
        className={`cc-main apk-main ${section === 'ruta' ? 'cc-main--route' : ''} ${section === 'mapa' ? 'cc-main--map' : ''} ${isLandscape && section === 'estado' ? 'cc-main--cockpit' : ''}`}
      >
        {section === 'estado' && isLandscape ? (
          <ApkCockpit
            telemetry={telemetry}
            settings={settings}
            trip={apkTrip.trip}
            lastTrip={apkTrip.lastTrip}
            myLocation={myLocation}
            onUserLocation={(lon, lat) => setMyLocation({ lon, lat })}
            searchBias={mapSearchBias}
            onUseDestination={handleMapSearchDestination}
            onPlanTrip={() => setSection('ruta')}
            onStartFreeTrip={() => void handleStartFreeTrip()}
            onOpenTrip={() => setSection('viaje')}
            onOpenSummary={() => setSection('viaje')}
          />
        ) : null}

        {section === 'estado' && !isLandscape ? (
          <ApkGarage
            telemetry={telemetry}
            settings={settings}
            lastTrip={apkTrip.lastTrip}
            tripActive={Boolean(apkTrip.trip?.active)}
            onPlanTrip={() => setSection('ruta')}
            onStartFreeTrip={() => void handleStartFreeTrip()}
            onOpenSummary={() => setSection('viaje')}
            favorites={favorites}
            goingToId={goingToId}
            onGoFavorite={(fav) => void handleGoToFavorite(fav)}
            onAddFavorite={(kind) => openAddFavorite(kind ?? 'custom')}
            onEditFavorite={openEditFavorite}
            parking={parking}
            onParkingChange={setParking}
            onViewParking={handleViewParking}
            onGoParking={handleGoParking}
            onOpenWatch={() => {
              try {
                localStorage.setItem('xt5.settingsTab', 'scooter');
              } catch {
                // ignorar
              }
              setSection('ajustes');
            }}
            trips={apkTrip.trips}
            reminders={reminders}
          />
        ) : null}

        {section === 'mapa' ? (
          <div className="apk-map-page" data-tour="map-page">
            <MapView
              markers={mapSearchMarkers}
              routes={[]}
              selectedRouteId={null}
              pickMode={null}
              onMapClick={() => undefined}
              onCancelPick={() => undefined}
              fitKey="mapa-libre"
              legendVisible={false}
              telemetryStatus={telemetry.status}
              telemetryDemo={telemetry.demo}
              liveBatteryPct={telemetry.liveBatteryPct}
              onOfflineChange={setMapOffline}
              onUserLocation={(lon, lat) => setMyLocation({ lon, lat })}
              onCenterChange={setMapCenter}
              focusPoint={mapFocus}
            />
            <MapSearchBox
              bias={mapSearchBias}
              onPreview={handleMapSearchPreview}
              onUseDestination={handleMapSearchDestination}
            />
          </div>
        ) : null}

        {section === 'viaje' ? (
          <ApkTrip
            trip={apkTrip.trip}
            lastTrip={apkTrip.lastTrip}
            trips={apkTrip.trips}
            ble={apkTrip.ble}
            tripsCount={apkTrip.trips.length || (apkTrip.lastTrip ? 1 : 0)}
            onRepeatTrip={(file) => handleRepeatNativeTrip(file as Parameters<typeof plannedTripFromTripLike>[0])}
            onDeleteTrip={handleDeleteNativeTrip}
            stopping={stoppingTrip}
            onStop={() => void handleStopTrip()}
            onGoRoute={() => setSection('ruta')}
            onGoHome={handleGoHome}
            goingHome={goingToId !== null && goingToId === home?.id}
            homeLabel={home?.label || null}
            activePlan={activePlan}
            mapOpen={tripMapOpen}
            onOpenMap={() => setTripMapOpen(true)}
            onCloseMap={() => setTripMapOpen(false)}
          />
        ) : null}

        {section === 'ruta' ? (
          <section className={`cc-route apk-route ${routeMapLarge ? 'is-map-large' : ''}`} aria-label={t('plan.routeAria')}>
            <div className="panel route-panel" data-tour="route-panel" aria-label={t('plan.panelAria')}>
              <div
                className="route-panel__bar"
                onPointerDown={handleRouteBarPointerDown}
                onPointerUp={handleRouteBarPointerUp}
                onPointerCancel={() => {
                  routeDragRef.current = null;
                }}
              >
                <button
                  type="button"
                  className="route-panel__grab"
                  onClick={() => setRouteMapLarge((value) => !value)}
                  aria-label={routeMapLarge ? t('plan.mapSmaller') : t('plan.mapLarger')}
                  title={routeMapLarge ? t('plan.mapSmaller') : t('plan.mapLarger')}
                >
                  <span aria-hidden="true" />
                </button>
                <span className="route-panel__title">
                  <Icon name="route" size={18} />
                  {t('plan.routePanelTitle')}
                </span>
                <div className="route-panel__actions">
                  <button
                    type="button"
                    className="btn btn--ghost btn--sm"
                    onClick={() => setActiveModal('saved')}
                    aria-label={t('plan.savedAria', { count: trips.length })}
                  >
                    <Icon name="bookmark" size={16} />
                    <span>{t('plan.saved')}</span>
                    {trips.length > 0 ? <span className="route-panel__count">{trips.length}</span> : null}
                  </button>
                  <button
                    type="button"
                    className="icon-btn icon-btn--bordered"
                    onClick={() => setSection('ajustes')}
                    aria-label={t('plan.openSettings')}
                    title={t('plan.openSettingsTitle')}
                  >
                    <Icon name="settings" size={18} />
                  </button>
                </div>
              </div>
              <div
                className="panel-scroll route-panel__scroll"
                id="panel-main"
                ref={panelScrollRef}
                role="region"
                aria-label={t('plan.scrollAria')}
              >
                {isResultView && result && selectedOption ? (
                  <ResultsPanel
                    result={result}
                    option={selectedOption}
                    onSelectOption={handleSelectOption}
                    onEdit={handleEdit}
                    onSave={handleOpenSave}
                    onExport={handleExport}
                    onOpenSettings={() => setSection('ajustes')}
                    liveBatteryPct={telemetry.liveBatteryPct}
                    recalculating={loading}
                    onRecalculateWithLive={handleRecalculateWithLive}
                  />
                ) : (
                  <PlanningPanel
                    draft={draft}
                    settings={settings}
                    bias={bias}
                    errors={errors}
                    formError={formError}
                    loading={loading}
                    onTextChange={handleTextChange}
                    onResolve={handleResolve}
                    onMove={handleMove}
                    onRemove={handleRemove}
                    onAddStop={handleAddStop}
                    onPickOnMap={handlePickOnMap}
                    onLocate={handleLocate}
                    onToggleRoundTrip={handleToggleRoundTrip}
                    onToggleOptimize={handleToggleOptimize}
                    onPreferenceChange={handlePreferenceChange}
                    onSettingsChange={handleSettingsChange}
                    onOpenSettings={() => setSection('ajustes')}
                    onCalculate={() => void handleCalculate()}
                    onCalculateOffline={() => void handleCalculate({ forceOffline: true })}
                    offlineActive={effectiveOffline}
                    liveBatteryPct={telemetry.liveBatteryPct}
                    telemetryConnected={connected}
                    onUseLiveBattery={() => {
                      if (telemetry.liveBatteryPct !== null) applyLiveBattery(telemetry.liveBatteryPct);
                    }}
                    onOpenTelemetry={() => setSection('estado')}
                    favorites={favorites}
                    onUseFavorite={handleUseFavoriteAsDestination}
                    offlineZonesCount={offlineZonesCount}
                    onOpenOfflineZone={openOfflineZonePicker}
                  />
                )}
                <AppFooter note={t('app.footerNote')} />
              </div>
            </div>
            <div className="map-region" aria-label={t('plan.mapAria')}>
              <MapView
                markers={markers}
                routes={mapRoutes}
                selectedRouteId={isResultView && selectedOption ? selectedOption.id : null}
                pickMode={pickMode}
                onMapClick={(lon, lat) => void handleMapClick(lon, lat)}
                onCancelPick={() => {
                  if (favPick) {
                    const draftPick = favPick;
                    setFavPick(null);
                    setFavModal({ favoriteId: draftPick.favoriteId ?? null, defaultKind: draftPick.kind });
                  } else {
                    setPickIndex(null);
                  }
                }}
                fitKey={fitKey}
                legendVisible={isResultView}
                onOfflineChange={setMapOffline}
                onExpandedChange={setMapExpanded}
                collapseSignal={mapCollapseKey}
              />
            </div>
            {isNativeAndroid() && isResultView && result && selectedOption ? (
              <div className="apk-start-cta">
                <div className="apk-start-cta__info">
                  <span>{t('plan.startCta')}</span>
                  <strong>
                    {t('plan.startCtaInfo', {
                      km: (selectedOption.distanceM / 1000).toFixed(1),
                      min: Math.round(selectedOption.timeS / 60),
                      pct: Math.round(selectedOption.batteryEndPct),
                    })}
                  </strong>
                </div>
                <button type="button" className="apk-btn apk-btn--primary" onClick={() => void handleStartPlannedTrip()}>
                  {t('plan.startTrip')}
                </button>
              </div>
            ) : null}
          </section>
        ) : null}

        {section === 'pc' ? (
          <ApkPcSection
            plannedTrips={plannedTrips}
            onOpenPlannedTrip={handleOpenPlannedTrip}
            onDeletePlannedTrip={(id) => void handleDeletePlannedTrip(id)}
          />
        ) : null}

        {section === 'ajustes' ? (
          <ApkSettings
            themeMode={ambient.mode}
            setThemeMode={ambient.setMode}
            theme={apkTheme}
            offlineForced={offlineForced}
            onToggleOffline={handleToggleOffline}
            offlineActive={effectiveOffline}
            langPref={langPref}
            onChangeLang={handleChangeLang}
            orientation={orientation}
            onChangeOrientation={handleChangeOrientation}
            settings={settings}
            onSettingsChange={handleSettingsChange}
            favorites={favorites}
            onAddFavorite={() => openAddFavorite('custom')}
            onEditFavorite={openEditFavorite}
            onDeleteFavorite={handleDeleteFavorite}
            voiceEnabled={voiceEnabled}
            onToggleVoice={handleToggleVoice}
            vibrateTurns={vibrateTurns}
            onToggleVibrate={handleToggleVibrate}
            voiceUnavailable={voiceUnavailable}
            trips={apkTrip.trips}
            lastTrip={apkTrip.lastTrip}
            odometerKm={odometerKm}
            safetyEvents={safetyEvents}
            onRestored={handleAppRestored}
            onOpenTutorial={() => setTutorialOpen(true)}
            offlineZonesCount={offlineZonesCount}
            onOpenOfflineZone={openOfflineZonePicker}
            batteryPct={telemetry.liveBatteryPct ?? telemetry.store.latest.battery}
            pcModeEnabled={experimental.pcMode}
            onTogglePcMode={handleTogglePcMode}
            onDeleteTrip={handleDeleteNativeTrip}
          />
        ) : null}
      </main>

      <nav
        className="cc-bottom-nav"
        aria-label={t('app.navAria')}
        style={{ gridTemplateColumns: `repeat(${navItems.length}, minmax(0, 1fr))` }}
      >
        {navItems.map((item) => {
          const active = section === item.key;
          return (
            <button
              key={item.key}
              type="button"
              className={`cc-bottom-nav__tab ${active ? 'is-active' : ''}`}
              aria-current={active ? 'page' : undefined}
              onClick={() => setSection(item.key)}
            >
              <Icon name={NAV_ICONS[item.key]} size={20} />
              {item.key === 'pc' && plannedTrips.length > 0 ? (
                <span className="cc-nav-count" aria-label={t('pc.plannedCount', { count: plannedTrips.length })}>
                  {plannedTrips.length}
                </span>
              ) : null}
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>

      {activeModal === 'saved' ? (
        <SavedTripsModal
          trips={trips}
          onOpen={handleOpenTrip}
          onDelete={handleDeleteTrip}
          onClose={() => setActiveModal(null)}
        />
      ) : null}

      {favModal ? (
        <FavoriteModal
          favorite={favoriteModalFavorite}
          defaultKind={favModal.defaultKind}
          bias={bias}
          onSave={handleSaveFavorite}
          onPickOnMap={(draftPick) => {
            setFavModal(null);
            setFavPick(draftPick);
            setPickIndex(null);
            setSection('ruta');
            setView('plan');
            setFormError(null);
          }}
          onDelete={favModal.favoriteId ? handleDeleteFavorite : undefined}
          onClose={() => {
            setFavModal(null);
            pendingGoToRef.current = null;
          }}
        />
      ) : null}

      {stopConfirm ? (
        <Modal
          title={t('tripStop.title')}
          onClose={() => setStopConfirm(null)}
          footer={
            <>
              <button type="button" className="btn btn--ghost" onClick={() => setStopConfirm(null)}>
                {t('tripStop.continue')}
              </button>
              <button
                type="button"
                className="btn"
                onClick={() => void finalizeStopTrip(true)}
                disabled={stoppingTrip}
              >
                {t('tripStop.discard')}
              </button>
              <button
                type="button"
                className="btn btn--primary"
                onClick={() => void finalizeStopTrip(false)}
                disabled={stoppingTrip}
              >
                {t('tripStop.save')}
              </button>
            </>
          }
        >
          <p>
            {stopConfirm.kind === 'incomplete'
              ? t('tripStop.incomplete', {
                  traveled: formatStopKm(stopConfirm.traveledM),
                  planned: formatStopKm(stopConfirm.plannedM),
                })
              : stopConfirm.plannedM >= 200
                ? t('tripStop.emptyPlanned', {
                    traveled: formatStopKm(stopConfirm.traveledM),
                    planned: formatStopKm(stopConfirm.plannedM),
                  })
                : t('tripStop.empty')}
          </p>
          <p className="fine">{t('tripStop.hint')}</p>
        </Modal>
      ) : null}

      {activeModal === 'save' && result && selectedOption ? (
        <SaveTripModal
          defaultName={result.title}
          summary={{
            timeS: selectedOption.timeS,
            distanceM: selectedOption.distanceM,
            batteryEndPct: selectedOption.batteryEndPct,
            feasible: selectedOption.feasible,
          }}
          onSave={handleSaveTrip}
          onClose={() => setActiveModal(null)}
        />
      ) : null}

      {setupOpen ? <ApkSetupModal onSave={handleSetupSave} /> : null}

      {tutorialOpen && !setupOpen ? (
        <ApkTutorialModal
          onClose={closeTutorial}
          onNavigate={handleTutorialNavigate}
          connected={telemetry.status === 'connected'}
          onOpenOfflineZone={
            isNativeAndroid()
              ? () => {
                  closeTutorial();
                  setOfflineZoneOpen(true);
                }
              : undefined
          }
        />
      ) : null}

      {whatsNewOpen ? (
        <ApkWhatsNewModal
          version={APP_VERSION}
          title={getReleaseTitle(APP_VERSION, getLang() === 'en' ? 'en' : 'es')}
          changes={getReleaseChanges(APP_VERSION, getLang() === 'en' ? 'en' : 'es')}
          date={getAppRelease(APP_VERSION)?.date}
          mode="installed"
          onClose={closeWhatsNew}
          onOpenChangelog={openChangelogPage}
        />
      ) : null}

      {updateNotice && !setupOpen && !tutorialOpen && !whatsNewOpen ? (
        <ApkWhatsNewModal
          version={updateNotice.latestVersion}
          title={
            getReleaseTitle(updateNotice.latestVersion, getLang() === 'en' ? 'en' : 'es') ||
            (getLang() === 'en' ? 'Update available' : 'Actualización disponible')
          }
          changes={
            getReleaseChanges(updateNotice.latestVersion, getLang() === 'en' ? 'en' : 'es').length > 0
              ? getReleaseChanges(updateNotice.latestVersion, getLang() === 'en' ? 'en' : 'es')
              : releaseChangesFromNotes(
                  localizedReleaseNotes(
                    updateNotice.latestRelease,
                    getLang() === 'en' ? 'en' : 'es',
                  ),
                )
          }
          date={updateNotice.latestRelease?.date}
          mode="update"
          onClose={() => setUpdateNotice(null)}
          onOpenChangelog={openChangelogPage}
          onDownload={handleDownloadUpdate}
        />
      ) : null}

      {offlineZoneOpen
        ? createPortal(
            <ApkCustomZoneModal
              onClose={() => setOfflineZoneOpen(false)}
              onCreated={(res) => {
                setOfflineZoneOpen(false);
                const size = formatBytesShort(res.sizeBytes);
                showToast(t('packs.zoneCreated', { name: res.name, size: size || '—' }), 'success');
                void refreshOfflineZones();
              }}
            />,
            document.querySelector('.cc-app') ?? document.body,
          )
        : null}

      {alarmAlertAt ? (
        <div className="alarm-alert" role="alert" aria-live="assertive">
          <span className="alarm-alert__icon" aria-hidden="true">
            <Icon name="warning" size={22} strokeWidth={2.4} />
          </span>
          <div className="alarm-alert__text">
            <strong>{t('alarm.title')}</strong>
            <span>{t('alarm.body')}</span>
          </div>
          <button
            type="button"
            className="alarm-alert__close"
            onClick={() => {
              setAlarmAlertAt(null);
              if (isNativeAndroid()) void Xt5Native.stopAlarmSiren().catch(() => undefined);
            }}
          >
            {t('alarm.dismiss')}
          </button>
        </div>
      ) : null}

      <div className="toast-region" aria-live="polite" aria-atomic="true">
        {toast ? (
          <div className={`toast toast--${toast.tone}`} key={toast.id}>
            <span className="toast__icon" aria-hidden="true">
              <Icon name={toastIcon} size={18} strokeWidth={2.3} />
            </span>
            <span className="toast__text">{toast.message}</span>
            <button type="button" className="toast__close" onClick={() => setToast(null)} aria-label={t('toast.closeAria')}>
              <Icon name="close" size={16} />
            </button>
          </div>
        ) : null}
      </div>
    </div>
  );
}
