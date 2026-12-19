import { Capacitor, registerPlugin } from '@capacitor/core';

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
}

export interface Xt5NativePlugin {
  ensurePermissions(): Promise<NativePermissions>;
  getStatus(): Promise<NativeStatus>;
  connect(options?: { scanAll?: boolean }): Promise<NativeBleStatus>;
  disconnect(): Promise<void>;
  startTrip(options: {
    plannedDistanceM?: number;
    plannedDurationS?: number;
    plannedEndBatteryPct?: number;
    routeName?: string;
    selfTest?: boolean;
    turns?: string;
    voiceEnabled?: boolean;
    lang?: 'es' | 'en';
  }): Promise<{ started: boolean }>;
  stopTrip(): Promise<{ stopping: boolean }>;
  speak(options: { text: string; lang?: 'es' | 'en' }): Promise<{ ready: boolean }>;
  stopSpeaking(): Promise<void>;
  saveTextFile(options: { filename: string; mime?: string; content: string }): Promise<{ saved: boolean; path?: string }>;
  shareText(options: { text: string; subject?: string }): Promise<{ shared: boolean }>;
  getTrip(): Promise<NativeTripStatus>;
  getLastTrip(): Promise<{ trip: NativeTripSummary | null }>;
  listTrips(): Promise<{ trips: NativeTripSummary[] }>;
  getTripFile(options: { name: string }): Promise<{ trip: Record<string, unknown> }>;
  openBatterySettings(): Promise<{ opened: boolean }>;
  setKeepAwake(options: { enabled: boolean }): Promise<void>;
  setSystemBars(options: { theme: 'light' | 'dark' }): Promise<void>;
  getSystemTheme(): Promise<{ theme: 'light' | 'dark' }>;
  getLaunchAction(): Promise<{ action: string | null }>;
  decodeQr(options: { dataUrl: string }): Promise<{ text: string }>;
  startLightSensor(): Promise<{ available: boolean }>;
  stopLightSensor(): Promise<void>;
  vibrate(options: { pattern: 'short' | 'right' | 'left' | 'arrive' | 'alert' }): Promise<void>;
  addListener(
    eventName: 'bleFrames' | 'bleStatus' | 'light' | 'systemTheme',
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
