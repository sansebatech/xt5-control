import { useCallback, useEffect, useState } from 'react';
import { APP_VERSION, Xt5Native, isNativeAndroid } from '../../lib/native';
import { checkForUpdates, type UpdateCheck } from '../../lib/updates';
import { PUBLIC_SITE_URL } from '../../lib/site';
import { getLang, t } from '../../lib/i18n';
import { getReleaseChanges, getReleaseTitle } from '../../lib/releases';

export function ApkUpdatesCard() {
  const native = isNativeAndroid();
  const [check, setCheck] = useState<UpdateCheck | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const runCheck = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await checkForUpdates(APP_VERSION);
      if (!res) {
        setError(t('updates.checkError'));
        setCheck(null);
      } else {
        setCheck(res);
      }
    } catch {
      setError(t('updates.checkError'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void runCheck();
  }, [runCheck]);

  const openUrl = (url: string) => {
    if (native) void Xt5Native.openUrl({ url }).catch(() => undefined);
    else window.open(url, '_blank', 'noopener');
  };

  const downloadsUrl = `${PUBLIC_SITE_URL}/descargas/`;
  const uiLang = getLang() === 'en' ? 'en' : 'es';
  const releaseText = (release: { version: string; notes?: string } | null | undefined): string => {
    if (!release) return '';
    const changes = getReleaseChanges(release.version, uiLang);
    if (changes.length > 0) {
      const title = getReleaseTitle(release.version, uiLang);
      return title ? `${title}. ${changes.join(' ')}` : changes.join(' ');
    }
    return release.notes || '';
  };

  return (
    <section className="apk-settings-card" id="apk-updates-card">
      <div className="apk-settings-card__head">
        <h3>{t('updates.title')}</h3>
        <button type="button" className="apk-text-btn" onClick={() => void runCheck()} disabled={loading}>
          {loading ? t('updates.checking') : t('updates.recheck')}
        </button>
      </div>
      <p className="apk-settings-hint">{t('updates.current', { version: APP_VERSION })}</p>
      {check?.updateAvailable ? (
        <div className="apk-alert apk-alert--soft" role="status">
          <b>{t('updates.available', { version: check.latestVersion })}</b>
          <small>{releaseText(check.latestRelease) || t('updates.optionalNote')}</small>
        </div>
      ) : check ? (
        <p className="apk-settings-hint">{t('updates.upToDate')}</p>
      ) : null}
      {error && !check ? <p className="apk-settings-hint">{error}</p> : null}
      <p className="apk-settings-hint">{t('updates.optionalNote')}</p>
      <div className="apk-backup-actions">
        {check?.updateAvailable ? (
          <button
            type="button"
            className="apk-btn apk-btn--primary apk-btn--small"
            onClick={() => openUrl(check.latestRelease?.url || check.latestRelease?.pageUrl || downloadsUrl)}
          >
            {t('updates.downloadLatest', { version: check.latestVersion })}
          </button>
        ) : null}
        <button type="button" className="apk-btn apk-btn--line apk-btn--small" onClick={() => openUrl(downloadsUrl)}>
          {t('updates.previousVersions')}
        </button>
      </div>
      {check && check.releases.length > 0 ? (
        <ul className="apk-updates-history">
          {check.releases.map((release) => (
            <li key={release.version}>
              <span>
                <b>v{release.version}</b>
                {release.date ? ` · ${release.date}` : ''}
              </span>
              {releaseText(release) ? <small>{releaseText(release)}</small> : null}
              <button
                type="button"
                className="apk-text-btn"
                onClick={() => openUrl(release.url || release.pageUrl || downloadsUrl)}
              >
                {t('updates.downloadThis')}
              </button>
            </li>
          ))}
        </ul>
      ) : null}
    </section>
  );
}
