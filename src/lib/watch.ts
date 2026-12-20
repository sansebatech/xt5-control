export interface WatchPrefs {
  notifyUnlock: boolean;
  notifyDisconnect: boolean;
  notifyVoltage: boolean;
  notifyRssi: boolean;
}

export const WATCH_PREFS_KEY = 'xt5.watchPrefs.v1';

export const DEFAULT_WATCH_PREFS: WatchPrefs = {
  notifyUnlock: true,
  notifyDisconnect: true,
  notifyVoltage: true,
  notifyRssi: false,
};

export const WATCH_TIMING = {
  disconnectDelayS: 12,
  voltageDropV: 0.3,
  rssiThresholdDbm: -88,
} as const;

export const WATCH_EVENT_KEYS: Record<string, string> = {
  unlocked: 'watch.eventUnlocked',
  disconnected: 'watch.eventDisconnected',
  voltage: 'watch.eventVoltage',
  rssi: 'watch.eventRssi',
  test: 'watch.eventTest',
};

function normalizePrefs(raw: unknown): WatchPrefs {
  const base = { ...DEFAULT_WATCH_PREFS };
  if (!raw || typeof raw !== 'object') return base;
  const item = raw as Partial<WatchPrefs>;
  if (typeof item.notifyUnlock === 'boolean') base.notifyUnlock = item.notifyUnlock;
  if (typeof item.notifyDisconnect === 'boolean') base.notifyDisconnect = item.notifyDisconnect;
  if (typeof item.notifyVoltage === 'boolean') base.notifyVoltage = item.notifyVoltage;
  if (typeof item.notifyRssi === 'boolean') base.notifyRssi = item.notifyRssi;
  return base;
}

export function loadWatchPrefs(): WatchPrefs {
  try {
    if (typeof localStorage === 'undefined') return { ...DEFAULT_WATCH_PREFS };
    const raw = localStorage.getItem(WATCH_PREFS_KEY);
    if (!raw) return { ...DEFAULT_WATCH_PREFS };
    return normalizePrefs(JSON.parse(raw) as unknown);
  } catch {
    return { ...DEFAULT_WATCH_PREFS };
  }
}

export function saveWatchPrefs(prefs: WatchPrefs): void {
  try {
    if (typeof localStorage === 'undefined') return;
    localStorage.setItem(WATCH_PREFS_KEY, JSON.stringify(normalizePrefs(prefs)));
  } catch {
    // ignorar
  }
}
