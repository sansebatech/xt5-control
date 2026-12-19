import { describe, expect, it } from 'vitest';
import { compareVersions, evaluateUpdates, fetchUpdatesManifest, isUpdatesManifest, type UpdatesManifest } from './updates';

const MANIFEST: UpdatesManifest = {
  latest: '1.2.0',
  releases: [
    { version: '1.0.0', date: '2026-12-01', notes: 'Primera versión', url: 'https://example.com/xt5-1.0.0.apk' },
    { version: '1.2.0', date: '2026-12-20', notes: 'Reruteo automático', url: 'https://example.com/xt5-1.2.0.apk' },
    { version: '1.1.0', date: '2026-12-19', notes: 'Packs de mapas', url: 'https://example.com/xt5-1.1.0.apk' },
  ],
};

describe('actualizaciones opcionales', () => {
  it('compara versiones semánticas', () => {
    expect(compareVersions('1.2.0', '1.1.0')).toBeGreaterThan(0);
    expect(compareVersions('1.2.0', '1.2.0')).toBe(0);
    expect(compareVersions('1.0.9', '1.1.0')).toBeLessThan(0);
    expect(compareVersions('v2.0', '1.9.9')).toBeGreaterThan(0);
    expect(compareVersions('1.10.0', '1.9.0')).toBeGreaterThan(0);
  });

  it('avisa cuando hay versión nueva y lista el historial ordenado para descargar', () => {
    const res = evaluateUpdates(MANIFEST, '1.1.0');
    expect(res.updateAvailable).toBe(true);
    expect(res.latestVersion).toBe('1.2.0');
    expect(res.latestRelease?.url).toContain('1.2.0');
    expect(res.releases.map((r) => r.version)).toEqual(['1.2.0', '1.1.0', '1.0.0']);
  });

  it('no molesta si ya estás en la última versión', () => {
    const res = evaluateUpdates(MANIFEST, '1.2.0');
    expect(res.updateAvailable).toBe(false);
    expect(res.newer).toBe(false);
  });

  it('valida el JSON del manifiesto y tolera fallos de red', async () => {
    expect(isUpdatesManifest(MANIFEST)).toBe(true);
    expect(isUpdatesManifest({ latest: 1 })).toBe(false);
    const ok = await fetchUpdatesManifest(async () => new Response(JSON.stringify(MANIFEST), { status: 200 }));
    expect(ok?.latest).toBe('1.2.0');
    const fail = await fetchUpdatesManifest(async () => {
      throw new TypeError('offline');
    });
    expect(fail).toBeNull();
    const bad = await fetchUpdatesManifest(async () => new Response('no json', { status: 500 }));
    expect(bad).toBeNull();
  });
});
