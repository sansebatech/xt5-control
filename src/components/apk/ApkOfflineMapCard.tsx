import { useCallback, useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { DOCS_URL, DONATION_ALIASES, REPO_URL } from '../../lib/site';
import { APP_VERSION, Xt5Native, isNativeAndroid } from '../../lib/native';
import { copyToClipboard } from '../../lib/fileOps';
import {
  deleteMapPack,
  listInstalledMapPacks,
  readMapPackText,
  renameMapPack,
  setActiveMapPack,
} from '../../lib/mapPacks';
import { getLang, t } from '../../lib/i18n';
import { ApkCustomZoneModal } from './ApkCustomZoneModal';

function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '—';
  if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  return `${Math.round(bytes / 1024)} KB`;
}

interface OfflineBboxLike {
  minLon: number;
  minLat: number;
  maxLon: number;
  maxLat: number;
}

function zoneAreaKm2(bbox: OfflineBboxLike | null): number | null {
  if (!bbox) return null;
  const widthDeg = bbox.maxLon - bbox.minLon;
  const heightDeg = bbox.maxLat - bbox.minLat;
  if (!(widthDeg > 0) || !(heightDeg > 0)) return null;
  const midLat = ((bbox.minLat + bbox.maxLat) / 2) * (Math.PI / 180);
  const widthM = widthDeg * 111_320 * Math.cos(midLat);
  const heightM = heightDeg * 110_574;
  const area = (Math.abs(widthM) * Math.abs(heightM)) / 1_000_000;
  return Number.isFinite(area) && area > 0 ? area : null;
}

function formatZoneDate(ts: number): string {
  if (!Number.isFinite(ts) || ts <= 0) return t('packs.zoneMetaUnknown');
  try {
    return new Date(ts).toLocaleDateString(getLang() === 'en' ? 'en-GB' : 'es-AR', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
    });
  } catch {
    return new Date(ts).toISOString().slice(0, 10);
  }
}

interface SavedZone {
  id: string;
  name: string;
  region: string;
  sizeBytes: number;
  installedAt: number;
  active: boolean;
  areaKm2: number | null;
  maxZoom: number | null;
}

interface ApkOfflineMapCardProps {
  onPacksChanged: () => void;
}

export function ApkOfflineMapCard({ onPacksChanged }: ApkOfflineMapCardProps) {
  const native = isNativeAndroid();
  const [zones, setZones] = useState<SavedZone[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [copiedAlias, setCopiedAlias] = useState<string | null>(null);
  const [zoneOpen, setZoneOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState('');

  const copyAlias = async (id: string, alias: string) => {
    const ok = await copyToClipboard(alias);
    if (ok) {
      setCopiedAlias(id);
      window.setTimeout(() => setCopiedAlias((current) => (current === id ? null : current)), 2200);
    } else {
      setError(t('about.aliasCopyError'));
    }
  };

  const refresh = useCallback(async () => {
    setLoading(true);
    try {
      const installed = await listInstalledMapPacks();
      const enriched = await Promise.all(
        installed.map(async (pack) => {
          let name = t('packs.zoneFallbackName');
          let region = '';
          let bbox: OfflineBboxLike | null = null;
          let installedAt = pack.installedAt || 0;
          let maxZoom: number | null = null;
          const rawPack = await readMapPackText(pack.id, 'pack.json');
          if (rawPack) {
            try {
              const meta = JSON.parse(rawPack) as {
                name?: string;
                region?: string;
                bbox?: OfflineBboxLike;
                installedAt?: number;
              };
              if (meta.name) name = meta.name;
              if (meta.region) region = meta.region;
              if (meta.bbox) bbox = meta.bbox;
              if (typeof meta.installedAt === 'number' && meta.installedAt > 0) installedAt = meta.installedAt;
            } catch {
              // metadatos inválidos: seguimos con valores por defecto
            }
          }
          const rawMeta = await readMapPackText(pack.id, 'meta.json');
          if (rawMeta) {
            try {
              const meta = JSON.parse(rawMeta) as {
                bbox?: OfflineBboxLike;
                zooms?: { full?: number[]; urban?: number[] };
                generatedAt?: string;
              };
              if (!bbox && meta.bbox) bbox = meta.bbox;
              const zooms = [
                ...(Array.isArray(meta.zooms?.full) ? meta.zooms!.full! : []),
                ...(Array.isArray(meta.zooms?.urban) ? meta.zooms!.urban! : []),
              ].filter((z) => typeof z === 'number' && Number.isFinite(z));
              if (zooms.length > 0) maxZoom = Math.max(...zooms);
              if (!installedAt && meta.generatedAt) {
                const parsed = Date.parse(meta.generatedAt);
                if (Number.isFinite(parsed)) installedAt = parsed;
              }
            } catch {
              // metadatos inválidos
            }
          }
          return {
            id: pack.id,
            name,
            region,
            sizeBytes: pack.sizeBytes || 0,
            installedAt,
            active: Boolean(pack.active),
            areaKm2: zoneAreaKm2(bbox),
            maxZoom,
          };
        }),
      );
      enriched.sort((a, b) => Number(b.active) - Number(a.active) || b.installedAt - a.installedAt);
      setZones(enriched);
    } catch {
      setError(t('packs.loadError'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refresh();
    const onPackChange = () => void refresh();
    window.addEventListener('xt5-pack-change', onPackChange);
    return () => window.removeEventListener('xt5-pack-change', onPackChange);
  }, [refresh]);

  const handleDelete = async (zone: SavedZone) => {
    setBusyId(zone.id);
    setMessage(null);
    setError(null);
    try {
      await deleteMapPack(zone.id);
      if (editingId === zone.id) setEditingId(null);
      setMessage(t('packs.deleted', { name: zone.name }));
      await refresh();
      onPacksChanged();
    } catch (err) {
      setError(t('packs.deleteError', { detail: err instanceof Error ? err.message : '' }));
    } finally {
      setBusyId(null);
    }
  };

  const handleActivate = async (zone: SavedZone) => {
    setBusyId(zone.id);
    setMessage(null);
    setError(null);
    try {
      await setActiveMapPack(zone.id);
      setMessage(t('packs.activated', { name: zone.name }));
      await refresh();
      onPacksChanged();
    } catch {
      setError(t('packs.activateError'));
    } finally {
      setBusyId(null);
    }
  };

  const startRename = (zone: SavedZone) => {
    setEditingId(zone.id);
    setEditName(zone.name);
    setError(null);
    setMessage(null);
  };

  const handleRename = async (zone: SavedZone) => {
    const clean = editName.trim();
    if (!clean) return;
    setBusyId(zone.id);
    setError(null);
    try {
      const savedName = await renameMapPack(zone.id, clean);
      setMessage(t('packs.renamed', { name: savedName }));
      setEditingId(null);
      await refresh();
      onPacksChanged();
    } catch {
      setError(t('packs.renameError'));
    } finally {
      setBusyId(null);
    }
  };

  const openExternal = (url: string) => {
    if (native) void Xt5Native.openUrl({ url }).catch(() => undefined);
    else window.open(url, '_blank', 'noopener');
  };

  return (
    <section className="apk-settings-card" id="apk-maps-card">
      <div className="apk-settings-card__head">
        <h3>{t('packs.title')}</h3>
      </div>
      <p className="apk-settings-hint">{t('packs.lead')}</p>
      <div className="apk-zone-cta">
        <div>
          <b>{t('packs.zoneCtaTitle')}</b>
          <small>{t('packs.zoneCtaDesc')}</small>
        </div>
        <button
          type="button"
          className="apk-btn apk-btn--primary apk-btn--small"
          disabled={!native}
          onClick={() => {
            setMessage(null);
            setError(null);
            setZoneOpen(true);
          }}
          title={native ? undefined : t('packs.zoneNativeOnly')}
        >
          {t('packs.zoneOpen')}
        </button>
      </div>
      {!native ? <p className="apk-settings-hint">{t('packs.zoneNativeOnly')}</p> : null}
      {loading ? <p className="apk-settings-hint">{t('packs.loading')}</p> : null}
      {!loading && zones.length === 0 ? (
        <p className="apk-soft-warning" role="status">
          {t('offline.noZoneAjustes')}
        </p>
      ) : null}
      {zones.length > 0 ? (
        <ul className="apk-pack-list">
          {zones.map((zone) => {
            const busy = busyId === zone.id;
            const date = formatZoneDate(zone.installedAt);
            const size = formatBytes(zone.sizeBytes);
            const km = zone.areaKm2 !== null ? Math.max(1, Math.round(zone.areaKm2)) : null;
            const metaLine =
              km !== null
                ? zone.maxZoom !== null
                  ? t('packs.zoneMeta', { date, size, km, zoom: zone.maxZoom })
                  : t('packs.zoneMetaNoZoom', { date, size, km })
                : [date, zone.region, size].filter(Boolean).join(' · ');
            const editing = editingId === zone.id;
            return (
              <li key={zone.id} className={`apk-pack ${zone.active ? 'is-active' : ''}`}>
                <div className="apk-pack__head">
                  <b>{zone.name}</b>
                  <span className="apk-pack__badge">
                    {zone.active ? t('packs.active') : t('packs.installed')}
                  </span>
                </div>
                <small>{metaLine}</small>
                {editing ? (
                  <div className="apk-pack__rename">
                    <label>
                      <span className="sr-only">{t('packs.renameLabel')}</span>
                      <input
                        type="text"
                        value={editName}
                        maxLength={70}
                        aria-label={t('packs.renameLabel')}
                        onChange={(event) => setEditName(event.target.value)}
                        onKeyDown={(event) => {
                          if (event.key === 'Enter') void handleRename(zone);
                          if (event.key === 'Escape') setEditingId(null);
                        }}
                      />
                    </label>
                    <button
                      type="button"
                      className="apk-btn apk-btn--primary apk-btn--small"
                      disabled={busy || !editName.trim()}
                      onClick={() => void handleRename(zone)}
                    >
                      {t('packs.renameSave')}
                    </button>
                    <button
                      type="button"
                      className="apk-btn apk-btn--line apk-btn--small"
                      disabled={busy}
                      onClick={() => setEditingId(null)}
                    >
                      {t('packs.renameCancel')}
                    </button>
                  </div>
                ) : null}
                <div className="apk-pack__actions">
                  {!zone.active ? (
                    <button
                      type="button"
                      className="apk-btn apk-btn--primary apk-btn--small"
                      disabled={busy}
                      onClick={() => void handleActivate(zone)}
                    >
                      {t('packs.activate')}
                    </button>
                  ) : null}
                  {!editing ? (
                    <button
                      type="button"
                      className="apk-btn apk-btn--line apk-btn--small"
                      disabled={busy}
                      onClick={() => startRename(zone)}
                    >
                      {t('packs.rename')}
                    </button>
                  ) : null}
                  <button
                    type="button"
                    className="apk-btn apk-btn--line apk-btn--small"
                    disabled={busy}
                    onClick={() => void handleDelete(zone)}
                  >
                    {t('packs.delete')}
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      ) : null}
      <p className="apk-settings-hint">{t('packs.attribution')}</p>
      {message ? <p className="apk-settings-hint" role="status">{message}</p> : null}
      {error ? <p className="apk-form-error" role="alert">{error}</p> : null}
      {zoneOpen
        ? createPortal(
            <ApkCustomZoneModal
              onClose={() => setZoneOpen(false)}
              onCreated={(res) => {
                setZoneOpen(false);
                void (async () => {
                  setMessage(t('packs.zoneCreated', { name: res.name, size: formatBytes(res.sizeBytes) }));
                  await refresh();
                  onPacksChanged();
                })();
              }}
            />,
            document.querySelector('.cc-app') ?? document.body,
          )
        : null}

      <section className="apk-settings-card apk-about" id="apk-about-card">
        <h3>{t('about.title')}</h3>
        <p className="apk-settings-hint">{t('about.lead', { version: APP_VERSION })}</p>
        <p className="apk-settings-hint">{t('about.openSource')}</p>
        <p className="apk-settings-hint apk-settings-hint--warn">{t('about.independent')}</p>
        <div className="apk-about-actions">
          <button type="button" className="apk-btn apk-btn--line apk-btn--small" onClick={() => openExternal(REPO_URL)}>
            {t('about.repo')}
          </button>
          <button type="button" className="apk-btn apk-btn--line apk-btn--small" onClick={() => openExternal(DOCS_URL)}>
            {t('about.docs')}
          </button>
        </div>
        <div className="apk-donate" id="apk-donate">
          <h4>{t('about.donateTitle')}</h4>
          <p className="apk-settings-hint">{t('about.donateHint')}</p>
          <ul className="apk-alias-list">
            {DONATION_ALIASES.map((item) => (
              <li key={item.id} className={`apk-alias ${item.address ? 'is-address' : ''}`}>
                <span className="apk-alias__info">
                  <b>{item.provider}</b>
                  <small>
                    {item.id === 'usdt'
                      ? t('about.usdtHint')
                      : item.id === 'astropay'
                        ? t('about.astropayHint')
                        : item.hint || t('about.aliasLabel')}
                  </small>
                </span>
                <code className={`apk-alias__value ${item.address ? 'is-long' : ''}`}>{item.alias}</code>
                <button
                  type="button"
                  className="apk-btn apk-btn--primary apk-btn--small"
                  onClick={() => void copyAlias(item.id, item.alias)}
                >
                  {copiedAlias === item.id
                    ? t(item.address ? 'about.addressCopied' : 'about.aliasCopied')
                    : t(item.address ? 'about.copyAddress' : 'about.copyAlias')}
                </button>
              </li>
            ))}
          </ul>
          <p className="apk-settings-hint">{t('about.donateWalletNote')}</p>
        </div>
      </section>
    </section>
  );
}
