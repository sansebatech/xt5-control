export const BACKUP_APP = 'xt5-control';
export const BACKUP_VERSION = 1;

/**
 * Claves de localStorage incluidas en el respaldo. Se excluye a propósito
 * `xt5.pcSync` porque contiene el código/token de sincronización con la PC.
 */
export const BACKUP_STORAGE_KEYS = [
  'scootermaps.settings.v1',
  'scootermaps.draft.v1',
  'scootermaps.trips.v1',
  'scootermaps.telemetry.v1',
  'xt5.themeMode',
  'xt5.lang',
  'xt5.offlineMaps',
  'xt5.favorites.v1',
  'xt5.home',
  'xt5.maintenance.v1',
  'xt5.voiceEnabled',
  'xt5.vibrateTurns',
  'xt5.alarmAlert.v1',
  'xt5.activePlan.v1',
  'xt5.lastOdometer.v2',
  'xt5.safety.v1',
  'xt5.parking.v1',
  'xt5.parkingPrefs.v1',
  'xt5.lowPower.v1',
  'xt5.watchPrefs.v1',
  'xt5.calibrationImport.v1',
  'xt5.bleAutoReconnect.v1',
  'xt5.seenVersion.v1',
  'xt5.experimental.v1',
  'xt5.orientation.v1',
  'xt5.cockpitLayout.v1',
] as const;

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem?(key: string): void;
}

export interface BackupFile {
  app: typeof BACKUP_APP;
  version: number;
  createdAt: string;
  lang?: string;
  data: {
    localStorage: Record<string, string>;
    trips: Array<Record<string, unknown>>;
  };
}

export function collectBackupLocalStorage(storage: StorageLike | undefined = typeof localStorage !== 'undefined' ? localStorage : undefined): Record<string, string> {
  const out: Record<string, string> = {};
  if (!storage) return out;
  for (const key of BACKUP_STORAGE_KEYS) {
    try {
      const value = storage.getItem(key);
      if (value !== null) out[key] = value;
    } catch {
      // ignorar claves ilegibles
    }
  }
  return out;
}

export function createBackup(args: {
  localStorageDump: Record<string, string>;
  trips?: Array<Record<string, unknown>>;
  lang?: string;
  now?: Date;
}): BackupFile {
  return {
    app: BACKUP_APP,
    version: BACKUP_VERSION,
    createdAt: (args.now ?? new Date()).toISOString(),
    lang: args.lang,
    data: {
      localStorage: { ...args.localStorageDump },
      trips: Array.isArray(args.trips) ? args.trips : [],
    },
  };
}

export function serializeBackup(backup: BackupFile): string {
  return JSON.stringify(backup, null, 2);
}

export interface BackupValidationResult {
  ok: boolean;
  errors: string[];
  backup?: BackupFile;
}

export function validateBackup(raw: unknown): BackupValidationResult {
  const errors: string[] = [];
  if (!raw || typeof raw !== 'object') {
    return { ok: false, errors: ['invalid'] };
  }
  const candidate = raw as Partial<BackupFile>;
  if (candidate.app !== BACKUP_APP) errors.push('app');
  const version = Number(candidate.version);
  if (!Number.isFinite(version)) errors.push('version');
  else if (version > BACKUP_VERSION || version < 1) errors.push(`version:${version}`);
  const data = candidate.data as BackupFile['data'] | undefined;
  if (!data || typeof data !== 'object') {
    errors.push('data');
  } else {
    if (!data.localStorage || typeof data.localStorage !== 'object' || Array.isArray(data.localStorage)) errors.push('data.localStorage');
    if (data.trips !== undefined && !Array.isArray(data.trips)) errors.push('data.trips');
  }
  if (errors.length > 0) return { ok: false, errors };
  const cleanStorage: Record<string, string> = {};
  for (const [key, value] of Object.entries(data!.localStorage)) {
    if (typeof value === 'string' && typeof key === 'string' && key.length > 0) cleanStorage[key] = value;
  }
  // Nunca restauramos el token de sincronización desde un respaldo.
  delete cleanStorage['xt5.pcSync'];
  const trips = (data!.trips || []).filter((item): item is Record<string, unknown> => Boolean(item) && typeof item === 'object');
  return {
    ok: true,
    errors: [],
    backup: {
      app: BACKUP_APP,
      version: BACKUP_VERSION,
      createdAt: typeof candidate.createdAt === 'string' ? candidate.createdAt : new Date().toISOString(),
      lang: typeof candidate.lang === 'string' ? candidate.lang : undefined,
      data: { localStorage: cleanStorage, trips },
    },
  };
}

export function parseBackup(text: string): BackupValidationResult {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    return { ok: false, errors: ['json'] };
  }
  return validateBackup(raw);
}

export interface RestoreResult {
  restoredKeys: number;
  favorites: number;
  trips: number;
}

export function restoreLocalStorage(
  backup: BackupFile,
  storage: StorageLike | undefined = typeof localStorage !== 'undefined' ? localStorage : undefined,
): RestoreResult {
  let restoredKeys = 0;
  if (storage) {
    for (const [key, value] of Object.entries(backup.data.localStorage)) {
      if (key === 'xt5.pcSync') continue;
      try {
        storage.setItem(key, value);
        restoredKeys += 1;
      } catch {
        // ignorar cuota llena
      }
    }
  }
  let favorites = 0;
  const rawFavorites = backup.data.localStorage['xt5.favorites.v1'];
  if (rawFavorites) {
    try {
      const parsed = JSON.parse(rawFavorites) as unknown;
      if (Array.isArray(parsed)) favorites = parsed.length;
    } catch {
      // ignorar
    }
  }
  return { restoredKeys, favorites, trips: backup.data.trips.length };
}

/** Nombre de archivo válido y fechado: xt5control-backup-YYYYMMDD.json */
export function backupFilename(now: Date = new Date()): string {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `xt5control-backup-${y}${m}${d}.json`;
}
