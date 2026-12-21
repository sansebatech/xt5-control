import { Capacitor, registerPlugin } from '@capacitor/core';
import type { PlannedTrip } from './plannedTrips';

export const APP_VERSION = '1.1.25';

export interface NativePermissions {
  granted: boolean;
  fineLocation: boolean;
  bluetooth: boolean;
  bluetoothEnabled: boolean;
  notificationsEnabled: boolean;
  batteryUnrestricted: boolean;
  sdkInt: number;
}

export interface NativeBleStatus {
  status: string;
  deviceName: string | null;
  error: string | null;
  hasBluetooth?: boolean;
  bluetoothEnabled?: boolean;
}

export interface NativeTelemetry {
  batteryPct: number;
  speedKmh: number;
  voltageV: number;
  odometerKm: number;
  /** Byte 4 de 0x21: señal de alarma del XT5 bloqueado (0 en reposo). */
  alarmLoad?: number;
  /** Byte 11 de 0x21: valor auxiliar observado en algunas alarmas. */
  alarmExtra?: number;
  mode: number;
  speedLimitKmh: number;
  temp1: number;
  temp2: number;
  lightsOn: boolean;
  locked: boolean;
  brake: boolean;
  frontMotorOn: boolean;
  cruise: boolean;
  kickStart: boolean;
  miles: boolean;
  updatedAt: number;
  fresh: boolean;
  framesReceived: number;
}

export interface NativeTripLive {
  active: boolean;
  startedAt: number;
  elapsedS: number;
  routeName: string;
  plannedDistanceM: number;
  plannedDurationS: number;
  plannedEndBatteryPct: number | null;
  distanceM: number;
  remainingM: number;
  avgSpeedKmh: number;
  recentAvgSpeedKmh: number;
  maxSpeedKmh: number;
  /** true cuando ya se alcanzó la última parada/destino (aunque el recorrido real sea más corto que el plan). */
  routeCompleted?: boolean;
  speedKmh: number;
  movingS: number;
  stoppedS: number;
  batteryPct: number | null;
  startBatteryPct: number | null;
  voltageV: number | null;
  stops: number;
  trackPoints: number;
  hasFix: boolean;
  gpsAgeMs: number;
  gpsStarted: boolean;
  selfTest: boolean;
  lockedMoveAlertAt: number;
  lockedMoveCount: number;
  lat: number | null;
  lon: number | null;
  rerouteCount: number;
  lastRerouteAt: number;
  offRoute: boolean;
  rerouting: boolean;
  remainingDurationS: number;
  plannedAvgSpeedKmh: number;
  routeStops?: NativeRouteStop[];
  routeGeometry?: Array<[number, number]>;
}

export interface NativeRouteStop {
  name: string;
  kind: 'stop' | 'end';
  lat: number;
  lon: number;
  atM: number;
}

export interface NativeStartStop {
  name: string;
  kind: 'stop' | 'end';
  lat: number;
  lon: number;
  atM?: number;
}

export interface NativeTripLeg {
  index?: number;
  name: string;
  kind?: 'stop' | 'end' | string;
  distanceM: number;
  durationS?: number;
  startBatteryPct?: number | null;
  endBatteryPct?: number | null;
  batteryUsedPct?: number | null;
  consumptionWhKm?: number | null;
  endedAt?: number;
}

export interface NativeTripSummary {
  id: number;
  routeName: string;
  startedAt: number;
  endedAt: number;
  durationS: number;
  movingS: number;
  stoppedS: number;
  distanceM: number;
  avgSpeedKmh: number;
  maxSpeedKmh: number;
  stops: number;
  startBatteryPct: number | null;
  endBatteryPct: number | null;
  batteryUsedPct: number | null;
  startVoltageV: number | null;
  endVoltageV: number | null;
  minVoltageV: number | null;
  consumptionWhKm: number | null;
  plannedDistanceM: number;
  plannedDurationS: number;
  plannedEndBatteryPct: number | null;
  trackPoints: number;
  rerouteCount?: number;
  lastRerouteAt?: number;
  /** Geometría [lon, lat] del trayecto planificado al iniciar el viaje (si existía). */
  routeGeometry?: Array<[number, number]>;
  /** Consumo real por tramo entre paradas alcanzadas (si el viaje lo registró). */
  legs?: NativeTripLeg[];
}

export interface NativeTripStatus {
  trip: NativeTripLive;
  lastTrip: NativeTripSummary | null;
  ble: NativeBleStatus;
  telemetry: NativeTelemetry;
}

export interface NativeStatus {
  permissions: NativePermissions;
  ble: NativeBleStatus;
  telemetry: NativeTelemetry;
  trip: NativeTripLive;
  lastTrip: NativeTripSummary | null;
  lightSensor: boolean;
  appVersion?: string;
  appVersionCode?: number;
}

export interface NativeMapPackInstalled {
  id: string;
  version: string;
  installedAt: number;
  sizeBytes: number;
  hasGraph: boolean;
  hasTiles: boolean;
  hasPlaces: boolean;
  active: boolean;
}

export interface NativeWatchEvent {
  at: number;
  type: string;
}

export interface NativeWatchStatus {
  active: boolean;
  armedAt: number;
  bleStatus: string;
  connected: boolean;
  fresh: boolean;
  locked: boolean;
  voltageV: number | null;
  batteryPct: number | null;
  rssiDbm: number | null;
  lastAlertType: string | null;
  lastAlertAt: number;
  alertCount: number;
  events: NativeWatchEvent[];
}

export interface NativeWatchStartOptions {
  lang: 'es' | 'en';
  notifyUnlock?: boolean;
  notifyDisconnect?: boolean;
  notifyVoltage?: boolean;
  notifyRssi?: boolean;
  disconnectDelayS?: number;
  voltageDropV?: number;
  rssiThresholdDbm?: number;
}

export interface NativePcModeStatus {
  running: boolean;
  foreground?: boolean;
  port: number;
  token: string;
  addresses: string[];
  urls: string[];
  error?: string | null;
}

export interface Xt5NativePlugin {
  ensurePermissions(): Promise<NativePermissions>;
  getStatus(): Promise<NativeStatus>;
  connect(options?: { scanAll?: boolean }): Promise<NativeBleStatus>;
  disconnect(): Promise<void>;
  startWatch(options: NativeWatchStartOptions): Promise<NativeWatchStatus>;
  stopWatch(): Promise<NativeWatchStatus>;
  getWatch(): Promise<NativeWatchStatus>;
  testWatchAlert(): Promise<{ triggered: boolean }>;
  clearWatchEvents(): Promise<NativeWatchStatus>;
  startTrip(options: {
    plannedDistanceM?: number;
    plannedDurationS?: number;
    plannedEndBatteryPct?: number;
    routeName?: string;
    selfTest?: boolean;
    turns?: string;
    voiceEnabled?: boolean;
    vibrateTurns?: boolean;
    lang?: 'es' | 'en';
    routeGeometry?: Array<[number, number]>;
    stops?: NativeStartStop[];
    preference?: string;
    plannedAvgSpeedKmh?: number;
    lowPower?: boolean;
  }): Promise<{ started: boolean }>;
  stopTrip(options?: { discard?: boolean }): Promise<{ stopping: boolean }>;
  speak(options: { text: string; lang?: 'es' | 'en' }): Promise<{ ready: boolean }>;
  stopSpeaking(): Promise<void>;
  saveTextFile(options: { filename: string; mime?: string; content: string }): Promise<{ saved: boolean; path?: string }>;
  saveBinaryFile(options: { filename: string; mime?: string; base64: string }): Promise<{ saved: boolean; path?: string }>;
  shareText(options: { text: string; subject?: string }): Promise<{ shared: boolean }>;
  getTrip(): Promise<NativeTripStatus>;
  getLastTrip(): Promise<{ trip: NativeTripSummary | null }>;
  listTrips(): Promise<{ trips: NativeTripSummary[] }>;
  deleteTrip(options: { id: string }): Promise<{ deleted: boolean }>;
  getTripFile(options: { name: string }): Promise<{ trip: Record<string, unknown> }>;
  openBatterySettings(): Promise<{ opened: boolean }>;
  setKeepAwake(options: { enabled: boolean }): Promise<void>;
  setOrientation(options: { mode: 'portrait' | 'landscape' | 'auto' }): Promise<void>;
  setAppLang(options: { lang: 'es' | 'en' }): Promise<void>;
  setAlarmAlertPrefs(options: {
    siren: boolean;
    sirenSound: boolean;
    sirenVibrate: boolean;
    sirenDurationS: number;
    bandTurns: boolean;
    notifyLost: boolean;
  }): Promise<void>;
  stopAlarmSiren(): Promise<void>;
  testAlarmAlert(options?: { siren?: boolean }): Promise<void>;
  testLostAlert(): Promise<void>;
  testTurnAlert(options: { dir: 'L' | 'R' | 'A' }): Promise<void>;
  setSystemBars(options: { theme: 'light' | 'dark' }): Promise<void>;
  getSystemTheme(): Promise<{ theme: 'light' | 'dark' }>;
  getLaunchAction(): Promise<{ action: string | null }>;
  decodeQr(options: { dataUrl: string }): Promise<{ text: string }>;
  startLightSensor(): Promise<{ available: boolean }>;
  stopLightSensor(): Promise<void>;
  vibrate(options: { pattern: 'short' | 'right' | 'left' | 'arrive' | 'alert' }): Promise<void>;
  openUrl(options: { url: string }): Promise<{ opened: boolean }>;
  enableBackButton(): Promise<void>;
  exitApp(): Promise<void>;
  startPcMode(options?: { lang?: string }): Promise<NativePcModeStatus>;
  stopPcMode(): Promise<NativePcModeStatus>;
  getPcMode(): Promise<NativePcModeStatus>;
  listPlannedTrips(): Promise<{ trips: PlannedTrip[] }>;
  deletePlannedTrip(options: { id: string }): Promise<{ deleted: boolean; trips: PlannedTrip[] }>;
  downloadMapPack(options: { id: string; url: string; version?: string; activate?: boolean }): Promise<{
    installed: boolean;
    id: string;
    version: string;
    sizeBytes: number;
    active: boolean;
  }>;
  listMapPacks(): Promise<{ packs: NativeMapPackInstalled[]; activeId: string }>;
  deleteMapPack(options: { id: string }): Promise<{ deleted: boolean }>;
  setActiveMapPack(options: { id: string }): Promise<{ activeId: string }>;
  renameMapPack(options: { id: string; name: string }): Promise<{ id: string; name: string }>;
  readMapPackFile(options: { id: string; name: 'graph.json' | 'places.json' | 'meta.json' | 'pack.json' }): Promise<{ content: string }>;
  importTrip(options: { filename: string; content: string }): Promise<{ imported: boolean; filename: string; reason?: string }>;
  setLowPower(options: { enabled: boolean }): Promise<{ enabled: boolean }>;
  getMapPackTile(options: { id: string; z: number; x: number; y: number }): Promise<{ base64: string; mime: string }>;
  saveCustomMapPack(options: {
    id: string;
    tiles: string[];
    packJson: string;
    graphJson: string;
    placesJson: string;
    metaJson: string;
    activate?: boolean;
  }): Promise<{
    installed: boolean;
    id: string;
    sizeBytes: number;
    tileCount: number;
    tileFailures: number;
    active?: boolean;
  }>;
  getCustomMapPackProgress(): Promise<{
    id: string;
    done: number;
    total: number;
    failures: number;
    active: boolean;
  }>;
  addListener(
    eventName: 'bleFrames' | 'bleStatus' | 'light' | 'systemTheme' | 'backButton',
    listener: (data: unknown) => void,
  ): Promise<{ remove: () => Promise<void> }>;
}

export const Xt5Native = registerPlugin<Xt5NativePlugin>('Xt5Native');

export function isNativeAndroid(): boolean {
  return Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'android';
}

export function isApkUi(): boolean {
  if (isNativeAndroid()) return true;
  return typeof window !== 'undefined' && new URLSearchParams(window.location.search).has('apk');
}
