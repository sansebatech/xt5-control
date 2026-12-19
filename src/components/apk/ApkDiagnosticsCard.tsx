import { useMemo, useState } from 'react';
import type { NativeStatus, NativeTripSummary } from '../../lib/native';
import { APP_VERSION, Xt5Native, isNativeAndroid } from '../../lib/native';
import { buildSupportReport } from '../../lib/diagnostics';
import { copyToClipboard, shareText } from '../../lib/fileOps';
import { getLang, t } from '../../lib/i18n';
import { loadStoredErrors } from '../../lib/prefs';
import { ISSUES_URL } from '../../lib/site';

interface ApkDiagnosticsCardProps {
  status: NativeStatus | null;
  trips: NativeTripSummary[];
  lastTrip: NativeTripSummary | null;
  offlineActive: boolean;
  offlineForced: boolean;
  online: boolean;
  voiceEnabled: boolean;
  ttsStatus: string;
  offlinePack: { tiles: boolean; graph: boolean; places: boolean } | null;
  onRefresh: () => void;
}

export function ApkDiagnosticsCard({
  status,
  trips,
  lastTrip,
  offlineActive,
  offlineForced,
  online,
  voiceEnabled,
  ttsStatus,
  offlinePack,
  onRefresh,
}: ApkDiagnosticsCardProps) {
  const [errors, setErrors] = useState(() => loadStoredErrors());
  const [msg, setMsg] = useState<string | null>(null);
  const report = useMemo(
    () =>
      buildSupportReport({
        appVersion: status?.appVersion || APP_VERSION,
        lang: getLang(),
        permissions: status?.permissions ?? null,
        ble: status?.ble ?? null,
        trip: status?.trip ?? null,
        lastTrip: lastTrip ?? status?.lastTrip ?? null,
        offlineActive,
        offlineForced,
        online,
        offlinePack,
        tripsCount: trips.length,
        tripsBytes: (() => {
          try {
            return JSON.stringify(trips).length;
          } catch {
            return 0;
          }
        })(),
        voiceEnabled,
        ttsStatus,
        errors,
      }),
    [status, lastTrip, offlineActive, offlineForced, online, offlinePack, trips, voiceEnabled, ttsStatus, errors],
  );

  const handleRefresh = () => {
    setErrors(loadStoredErrors());
    setMsg(null);
    onRefresh();
  };

  const handleCopy = async () => {
    const ok = await copyToClipboard(report);
    setMsg(ok ? t('diag.copied') : t('diag.copyError'));
  };

  const handleShare = async () => {
    const res = await shareText(report, t('diag.subject'));
    setMsg(res.shared ? (res.via === 'clipboard' ? t('diag.copied') : t('diag.shared')) : t('diag.shareError'));
  };

  const handleReport = () => {
    if (isNativeAndroid()) {
      void Xt5Native.openUrl({ url: ISSUES_URL }).catch(() => undefined);
    } else {
      window.open(ISSUES_URL, '_blank', 'noopener');
    }
  };

  return (
    <section className="apk-settings-card" id="apk-diag-card">
      <div className="apk-settings-card__head">
        <h3>{t('diag.title')}</h3>
        <button type="button" className="apk-text-btn" onClick={handleRefresh}>
          {t('diag.refresh')}
        </button>
      </div>
      <p className="apk-settings-hint">{t('diag.lead')}</p>
      <pre className="apk-diag-report">{report}</pre>
      <div className="apk-backup-actions" style={{ marginTop: 9 }}>
        <button type="button" className="apk-btn apk-btn--primary apk-btn--small" onClick={() => void handleCopy()}>
          {t('diag.copy')}
        </button>
        <button type="button" className="apk-btn apk-btn--ink apk-btn--small" onClick={() => void handleShare()}>
          {t('diag.share')}
        </button>
        <button type="button" className="apk-btn apk-btn--line apk-btn--small" onClick={handleReport}>
          {t('diag.report')}
        </button>
      </div>
      <p className="apk-settings-hint">{t('diag.reportHint')}</p>
      {msg ? <p className="apk-settings-hint">{msg}</p> : null}
      <p className="apk-settings-hint">{t('diag.why')}</p>
    </section>
  );
}
