import { APP_VERSION } from './native';
import { UPDATES_URL } from './site';

export interface UpdateRelease {
  version: string;
  date?: string;
  notes?: string;
  /** Notas en inglés para el aviso de actualización cuando la app todavía no trae la ficha local. */
  notesEn?: string;
  /** URL directa del APK/instalador de esta versión (si existe). */
  url?: string;
  pageUrl?: string;
  sizeBytes?: number;
  channel?: 'android' | 'pc' | 'web';
}

export interface UpdatesManifest {
  latest: string;
  latestPc?: string;
  releases: UpdateRelease[];
}

export interface UpdateCheck {
  currentVersion: string;
  latestVersion: string;
  updateAvailable: boolean;
  newer: boolean;
  latestRelease: UpdateRelease | null;
  releases: UpdateRelease[];
}

/** Compara versiones semánticas simples (1.2.3). Devuelve >0 si a > b. */
export function compareVersions(a: string, b: string): number {
  const pa = String(a)
    .replace(/^v/i, '')
    .split(/[.-]/)
    .map((part) => Number.parseInt(part, 10) || 0);
  const pb = String(b)
    .replace(/^v/i, '')
    .split(/[.-]/)
    .map((part) => Number.parseInt(part, 10) || 0);
  const len = Math.max(pa.length, pb.length);
  for (let i = 0; i < len; i += 1) {
    const diff = (pa[i] ?? 0) - (pb[i] ?? 0);
    if (diff !== 0) return diff;
  }
  return 0;
}

export function isUpdatesManifest(raw: unknown): raw is UpdatesManifest {
  if (!raw || typeof raw !== 'object') return false;
  const m = raw as Partial<UpdatesManifest>;
  return typeof m.latest === 'string' && Array.isArray(m.releases) && m.releases.every((r) => r && typeof r.version === 'string');
}

export function evaluateUpdates(manifest: UpdatesManifest, currentVersion = APP_VERSION): UpdateCheck {
  const releases = [...manifest.releases].sort((a, b) => compareVersions(b.version, a.version));
  const latest = releases[0]?.version ?? manifest.latest;
  const latestRelease = releases.find((r) => r.version === latest) ?? null;
  const newer = compareVersions(latest, currentVersion) > 0;
  return {
    currentVersion,
    latestVersion: latest,
    updateAvailable: newer,
    newer,
    latestRelease,
    releases,
  };
}

/** Elige las notas del manifiesto según el idioma de la app (con respaldo en español). */
export function localizedReleaseNotes(
  release: UpdateRelease | null | undefined,
  lang: 'es' | 'en',
): string | undefined {
  if (!release) return undefined;
  if (lang === 'en') return release.notesEn || release.notes;
  return release.notes;
}

export async function fetchUpdatesManifest(fetcher: typeof fetch = fetch): Promise<UpdatesManifest | null> {
  try {
    const res = await fetcher(UPDATES_URL, { cache: 'no-store' });
    if (!res.ok) return null;
    const data = (await res.json()) as unknown;
    return isUpdatesManifest(data) ? data : null;
  } catch {
    return null;
  }
}

export async function checkForUpdates(currentVersion = APP_VERSION): Promise<UpdateCheck | null> {
  const manifest = await fetchUpdatesManifest();
  if (!manifest) return null;
  return evaluateUpdates(manifest, currentVersion);
}
