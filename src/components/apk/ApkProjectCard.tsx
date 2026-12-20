import { useState } from 'react';
import { DOCS_URL, DONATION_ALIASES, REPO_URL } from '../../lib/site';
import { APP_VERSION, Xt5Native, isNativeAndroid } from '../../lib/native';
import { copyToClipboard } from '../../lib/fileOps';
import { t } from '../../lib/i18n';

export function ApkProjectCard() {
  const native = isNativeAndroid();
  const [copiedAlias, setCopiedAlias] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const copyAlias = async (id: string, alias: string) => {
    const ok = await copyToClipboard(alias);
    if (ok) {
      setCopiedAlias(id);
      window.setTimeout(() => setCopiedAlias((current) => (current === id ? null : current)), 2200);
    } else {
      setError(t('about.aliasCopyError'));
    }
  };

  const openExternal = (url: string) => {
    if (native) void Xt5Native.openUrl({ url }).catch(() => undefined);
    else window.open(url, '_blank', 'noopener');
  };

  return (
    <>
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
      </section>

      <section className="apk-settings-card apk-donate-card" id="apk-donate-card">
        <h3>{t('about.donateTitle')}</h3>
        <p className="apk-settings-hint">{t('about.donateHint')}</p>
        <div className="apk-donate" id="apk-donate">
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
          {error ? (
            <p className="apk-form-error" role="alert">
              {error}
            </p>
          ) : null}
        </div>
      </section>
    </>
  );
}
