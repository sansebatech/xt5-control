import { useCallback, useEffect, useRef, useState } from 'react';
import { Xt5Native, isNativeAndroid, type NativePcModeStatus } from '../../lib/native';
import { copyToClipboard } from '../../lib/fileOps';
import { getLang, t } from '../../lib/i18n';
import { plannedTripSummary, type PlannedTrip } from '../../lib/plannedTrips';
import { Icon } from '../Icons';

const EMPTY_STATUS: NativePcModeStatus = {
  running: false,
  port: 4175,
  token: '',
  addresses: [],
  urls: [],
  error: null,
};

interface ApkPcSectionProps {
  plannedTrips?: PlannedTrip[];
  onOpenPlannedTrip?: (trip: PlannedTrip) => void;
  onDeletePlannedTrip?: (id: string) => void;
}

export function ApkPcSection({ plannedTrips = [], onOpenPlannedTrip, onDeletePlannedTrip }: ApkPcSectionProps = {}) {
  const native = isNativeAndroid();
  const [status, setStatus] = useState<NativePcModeStatus>(EMPTY_STATUS);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const connectRef = useRef<HTMLElement>(null);

  const refresh = useCallback(async () => {
    if (!native) return;
    try {
      const res = await Xt5Native.getPcMode();
      setStatus(res);
    } catch {
      // Plugin no disponible.
    }
  }, [native]);

  useEffect(() => {
    if (!native) return undefined;
    void refresh();
    const id = window.setInterval(() => {
      if (typeof document !== 'undefined' && document.visibilityState !== 'visible') return;
      void refresh();
    }, 2500);
    const onVisible = () => {
      if (document.visibilityState === 'visible') void refresh();
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      window.clearInterval(id);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [native, refresh]);

  useEffect(() => {
    if (status.running) {
      connectRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }, [status.running]);

  const handleStart = async () => {
    if (!native || busy) return;
    setBusy(true);
    setError(null);
    try {
      const res = await Xt5Native.startPcMode({ lang: getLang() });
      setStatus(res);
      if (res.error) setError(res.error);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  };

  const handleStop = async () => {
    if (!native || busy) return;
    setBusy(true);
    setError(null);
    try {
      const res = await Xt5Native.stopPcMode();
      setStatus(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  };

  const copyLink = async () => {
    const url = status.urls[0] || '';
    if (!url) return;
    const ok = await copyToClipboard(url);
    if (ok) {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    }
  };

  const primaryUrl = status.urls[0] || '';
  const extraUrls = status.urls.slice(1);
  const noAddresses = status.running && status.addresses.length === 0;

  return (
    <div className="apk-pc-section">
      <span className="apk-kicker">{t('pc.kicker')}</span>
      <h2>{t('pc.title')}</h2>
      <p className="apk-settings-lead">{t('pc.lead')}</p>

      {!native ? (
        <section className="apk-settings-card">
          <p className="apk-settings-hint">{t('pc.apkOnly')}</p>
        </section>
      ) : (
        <>
          <section className="apk-settings-card apk-pc-status-card">
            <div className="apk-settings-card__head">
              <h3>{t('pc.statusTitle')}</h3>
              <span className={`apk-offline-chip ${status.running ? 'is-on' : ''}`}>
                {status.running ? t('pc.statusOn') : t('pc.statusOff')}
              </span>
            </div>
            <p className="apk-settings-hint">{t('pc.statusHint')}</p>
            {status.running ? (
              <div className="apk-soft-info" role="status">
                <Icon name="info" size={16} /> {t('pc.bgHint')}
              </div>
            ) : null}
            <div className="apk-watch-actions">
              {status.running ? (
                <button
                  type="button"
                  className="apk-btn apk-btn--line apk-btn--small"
                  onClick={() => void handleStop()}
                  disabled={busy}
                >
                  {t('pc.stop')}
                </button>
              ) : (
                <button
                  type="button"
                  className="apk-btn apk-btn--primary apk-btn--small"
                  onClick={() => void handleStart()}
                  disabled={busy}
                >
                  {busy ? t('pc.starting') : t('pc.start')}
                </button>
              )}
            </div>
            {error ? (
              <p className="apk-form-error" role="alert">
                {error}
              </p>
            ) : null}
          </section>

          {status.running ? (
            <section className="apk-settings-card" ref={connectRef}>
              <h3>{t('pc.connectTitle')}</h3>
              <p className="apk-settings-hint">{t('pc.connectHint')}</p>
              {noAddresses ? (
                <p className="apk-soft-warning" role="status">
                  {t('pc.noWifi')}
                </p>
              ) : null}
              {primaryUrl ? (
                <div className="apk-pc-primary">
                  <span className="apk-kicker">{t('pc.addressLabel')}</span>
                  <div className="apk-pc-url-row">
                    <code className="apk-pc-url">{primaryUrl}</code>
                    <button
                      type="button"
                      className="apk-btn apk-btn--ink apk-btn--small"
                      onClick={() => void copyLink()}
                      disabled={!primaryUrl}
                    >
                      {copied ? t('pc.copied') : t('pc.copyLink')}
                    </button>
                  </div>
                </div>
              ) : (
                <small className="apk-settings-hint">{t('pc.noAddress')}</small>
              )}
              <div className="apk-pc-code-block">
                <div>
                  <span className="apk-kicker">{t('pc.codeLabel')}</span>
                  <b className="apk-pc-code">{status.token}</b>
                </div>
                <p className="apk-settings-hint apk-pc-code-hint">{t('pc.codeHint')}</p>
              </div>
              {extraUrls.length > 0 ? (
                <details className="apk-pc-more">
                  <summary>{t('pc.moreAddresses')}</summary>
                  {extraUrls.map((url) => (
                    <code className="apk-pc-url" key={url}>
                      {url}
                    </code>
                  ))}
                </details>
              ) : null}
              <ol className="apk-pc-steps">
                <li>{t('pc.step1')}</li>
                <li>{t('pc.step2')}</li>
                <li>{t('pc.step3')}</li>
              </ol>
              <p className="apk-settings-hint apk-settings-hint--warn">{t('pc.warning')}</p>
            </section>
          ) : (
            <section className="apk-settings-card">
              <h3>{t('pc.howTitle')}</h3>
              <ol className="apk-pc-steps">
                <li>{t('pc.how1')}</li>
                <li>{t('pc.how2')}</li>
                <li>{t('pc.how3')}</li>
              </ol>
              <p className="apk-settings-hint apk-settings-hint--warn">{t('pc.warning')}</p>
              <div className="apk-soft-info">
                <Icon name="info" size={16} /> {t('pc.keepOpen')}
              </div>
            </section>
          )}

          <section className="apk-settings-card">
            <div className="apk-settings-card__head">
              <h3>{t('pc.plannedTitle')}</h3>
              <span className="apk-field-progress">
                {t('pc.plannedCount', { count: plannedTrips.length })}
              </span>
            </div>
            <p className="apk-settings-hint">{t('pc.plannedHint')}</p>
            {plannedTrips.length === 0 ? (
              <p className="apk-settings-hint">{t('pc.plannedEmpty')}</p>
            ) : (
              <ul className="apk-planned-list">
                {plannedTrips.map((trip) => (
                  <li key={trip.id} className="apk-planned-item">
                    <div className="apk-planned-item__body">
                      <b>{trip.name}</b>
                      <small>{plannedTripSummary(trip)}</small>
                    </div>
                    <div className="apk-planned-item__actions">
                      <button
                        type="button"
                        className="apk-btn apk-btn--primary apk-btn--small"
                        onClick={() => onOpenPlannedTrip?.(trip)}
                      >
                        {t('pc.plannedOpen')}
                      </button>
                      <button
                        type="button"
                        className="apk-btn apk-btn--line apk-btn--small"
                        onClick={() => onDeletePlannedTrip?.(trip.id)}
                      >
                        {t('pc.plannedDelete')}
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </>
      )}
    </div>
  );
}
