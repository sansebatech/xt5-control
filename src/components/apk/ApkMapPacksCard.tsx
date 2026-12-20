import { useCallback, useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { DOCS_URL, DONATION_ALIASES, REPO_URL } from '../../lib/site';
import { APP_VERSION, Xt5Native, isNativeAndroid } from '../../lib/native';
import { copyToClipboard } from '../../lib/fileOps';
import {
  deleteMapPack,
  downloadMapPack,
  getMapPackViews,
  setActiveMapPack,
  type MapPackView,
} from '../../lib/mapPacks';
import { t } from '../../lib/i18n';
import { ApkCustomZoneModal } from './ApkCustomZoneModal';

function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '—';
  if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  return `${Math.round(bytes / 1024)} KB`;
}

interface ApkMapPacksCardProps {
  onPacksChanged: () => void;
}

export function ApkMapPacksCard({ onPacksChanged }: ApkMapPacksCardProps) {
  const native = isNativeAndroid();
  const [packs, setPacks] = useState<MapPackView[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [copiedAlias, setCopiedAlias] = useState<string | null>(null);
  const [zoneOpen, setZoneOpen] = useState(false);

  const copyAlias = async (id: string, alias: string) => {
    const ok = await copyToClipboard(alias);
    if (ok) {
      setCopiedAlias(id);
      window.setTimeout(() => setCopiedAlias((current) => (current === id ? null : current)), 2200);
    } else {
      setError(t('about.aliasCopyError'));
    }
  };

  const refresh = useCallback(async (force = false) => {
    setLoading(true);
    setError(null);
    try {
      const res = await getMapPackViews({ refresh: force });
      setPacks(res.packs);
    } catch {
      setError(t('packs.loadError'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refresh(false);
  }, [refresh]);

  const handleDownload = async (pack: MapPackView) => {
    setBusyId(pack.id);
    setMessage(null);
    setError(null);
    try {
      const res = await downloadMapPack(pack);
      setMessage(t('packs.downloaded', { name: pack.name, size: formatBytes(res.sizeBytes) }));
      await refresh(false);
      onPacksChanged();
    } catch (err) {
      setError(t('packs.downloadError', { detail: err instanceof Error ? err.message : '' }));
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (pack: MapPackView) => {
    setBusyId(pack.id);
    setMessage(null);
    setError(null);
    try {
      await deleteMapPack(pack.id);
      setMessage(t('packs.deleted', { name: pack.name }));
      await refresh(false);
      onPacksChanged();
    } catch (err) {
      setError(t('packs.deleteError', { detail: err instanceof Error ? err.message : '' }));
    } finally {
      setBusyId(null);
    }
  };

  const handleActivate = async (pack: MapPackView) => {
    setBusyId(pack.id);
    setError(null);
    try {
      await setActiveMapPack(pack.id);
      setMessage(t('packs.activated', { name: pack.name }));
      await refresh(false);
      onPacksChanged();
    } catch {
      setError(t('packs.activateError'));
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
        <button type="button" className="apk-text-btn" onClick={() => void refresh(true)} disabled={loading}>
          {loading ? t('packs.loading') : t('packs.refresh')}
        </button>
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
          onClick={() => setZoneOpen(true)}
          title={native ? undefined : t('packs.zoneNativeOnly')}
        >
          {t('packs.zoneOpen')}
        </button>
      </div>
      {!native ? <p className="apk-settings-hint">{t('packs.zoneNativeOnly')}</p> : null}
      {packs.length === 0 && !loading ? <p className="apk-settings-hint">{t('packs.empty')}</p> : null}
      <ul className="apk-pack-list">
        {packs.map((pack) => {
          const busy = busyId === pack.id;
          const installedLabel = pack.installed
            ? t('packs.installedMeta', {
                size: formatBytes(pack.installedSizeBytes ?? pack.sizeBytes),
                version: pack.installedVersion ?? '1',
              })
            : t('packs.availableMeta', { size: formatBytes(pack.sizeBytes), version: String(pack.version) });
          return (
            <li key={pack.id} className={`apk-pack ${pack.active ? 'is-active' : ''}`}>
              <div className="apk-pack__head">
                <b>{pack.name}</b>
                <span className="apk-pack__badge">
                  {pack.active ? t('packs.active') : pack.installed ? t('packs.installed') : t('packs.available')}
                </span>
              </div>
              <small>
                {pack.region} · {installedLabel}
              </small>
              <small>
                {t('packs.contents', {
                  tiles: pack.tileCount ?? '—',
                  streets: pack.graphEdges ?? '—',
                  places: pack.places ?? '—',
                })}
              </small>
              {pack.updateAvailable ? <small className="apk-pack__update">{t('packs.updateAvailable', { version: String(pack.version) })}</small> : null}
              {pack.notes ? <p>{pack.notes}</p> : null}
              <div className="apk-pack__actions">
                {!pack.installed || pack.updateAvailable ? (
                  <button type="button" className="apk-btn apk-btn--primary apk-btn--small" disabled={busy} onClick={() => void handleDownload(pack)}>
                    {busy ? t('packs.downloading') : pack.updateAvailable ? t('packs.update') : t('packs.download')}
                  </button>
                ) : null}
                {pack.installed && !pack.active ? (
                  <button type="button" className="apk-btn apk-btn--line apk-btn--small" disabled={busy} onClick={() => void handleActivate(pack)}>
                    {t('packs.activate')}
                  </button>
                ) : null}
                {pack.installed ? (
                  <button type="button" className="apk-btn apk-btn--line apk-btn--small" disabled={busy} onClick={() => void handleDelete(pack)}>
                    {t('packs.delete')}
                  </button>
                ) : null}
              </div>
              {!native && pack.installed && !pack.hasTiles ? <small>{t('packs.webNoTiles')}</small> : null}
            </li>
          );
        })}
      </ul>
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
                  await refresh(false);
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
