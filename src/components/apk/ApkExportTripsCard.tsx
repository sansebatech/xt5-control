import { useState } from 'react';
import type { NativeTripSummary } from '../../lib/native';
import { Xt5Native, isNativeAndroid } from '../../lib/native';
import { t } from '../../lib/i18n';
import { saveBinaryFile, saveTextFile } from '../../lib/fileOps';
import {
  buildAllTripsCsv,
  buildAllTripsGpx,
  buildTripsZip,
  type NativeTripFile,
} from '../../lib/exportTrips';

interface ApkExportTripsCardProps {
  trips: NativeTripSummary[];
}

function todayStamp(): string {
  return new Date().toISOString().slice(0, 10).replace(/-/g, '');
}

export function ApkExportTripsCard({ trips }: ApkExportTripsCardProps) {
  const native = isNativeAndroid();
  const [busy, setBusy] = useState<'csv' | 'gpx' | 'zip' | null>(null);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const loadFiles = async (): Promise<NativeTripFile[]> => {
    if (!native) return [];
    const files: NativeTripFile[] = [];
    for (const summary of trips) {
      try {
        const res = await Xt5Native.getTripFile({ name: `trip-${summary.id}.json` });
        if (res.trip) files.push(res.trip as NativeTripFile);
      } catch {
        // Un viaje ilegible no frena la exportación de los demás.
      }
    }
    return files;
  };

  const handleExport = async (format: 'csv' | 'gpx' | 'zip') => {
    if (busy) return;
    setMsg(null);
    if (trips.length === 0) {
      setMsg({ ok: false, text: t('exportAll.empty') });
      return;
    }
    if (format !== 'csv' && !native) {
      setMsg({ ok: false, text: t('exportAll.webHint') });
      return;
    }
    setBusy(format);
    try {
      const date = todayStamp();
      if (format === 'csv') {
        const name = `xt5-control-viajes-${date}.csv`;
        const res = await saveTextFile(name, buildAllTripsCsv(trips), 'text/csv');
        setMsg({ ok: res.saved, text: res.saved ? t('exportAll.ready', { name }) : t('exportAll.error') });
        return;
      }
      const files = await loadFiles();
      if (files.length === 0) {
        setMsg({ ok: false, text: t('exportAll.error') });
        return;
      }
      if (format === 'gpx') {
        const name = `xt5-control-viajes-${date}.gpx`;
        const res = await saveTextFile(name, buildAllTripsGpx(files), 'application/gpx+xml');
        setMsg({ ok: res.saved, text: res.saved ? t('exportAll.ready', { name }) : t('exportAll.error') });
        return;
      }
      const name = `xt5-control-viajes-${date}.zip`;
      const bytes = buildTripsZip(files, trips);
      const res = await saveBinaryFile(name, bytes, 'application/zip');
      setMsg({ ok: res.saved, text: res.saved ? t('exportAll.ready', { name }) : t('exportAll.error') });
    } catch {
      setMsg({ ok: false, text: t('exportAll.error') });
    } finally {
      setBusy(null);
    }
  };

  return (
    <section className="apk-settings-card" id="apk-export-trips-card">
      <div className="apk-settings-card__head">
        <h3>{t('exportAll.title')}</h3>
        <span className="apk-field-progress">{t('backup.tripsCount', { count: trips.length })}</span>
      </div>
      <p className="apk-settings-hint">{t('exportAll.lead')}</p>
      <div className="apk-watch-actions">
        <button
          type="button"
          className="apk-btn apk-btn--primary apk-btn--small"
          disabled={busy !== null}
          onClick={() => void handleExport('csv')}
        >
          {busy === 'csv' ? t('exportAll.working') : t('exportAll.csv')}
        </button>
        <button
          type="button"
          className="apk-btn apk-btn--ink apk-btn--small"
          disabled={busy !== null || !native}
          title={native ? undefined : t('exportAll.webHint')}
          onClick={() => void handleExport('gpx')}
        >
          {busy === 'gpx' ? t('exportAll.working') : t('exportAll.gpx')}
        </button>
        <button
          type="button"
          className="apk-btn apk-btn--line apk-btn--small"
          disabled={busy !== null || !native}
          title={native ? undefined : t('exportAll.webHint')}
          onClick={() => void handleExport('zip')}
        >
          {busy === 'zip' ? t('exportAll.working') : t('exportAll.zip')}
        </button>
      </div>
      {!native ? <p className="apk-settings-hint">{t('exportAll.webHint')}</p> : null}
      {msg ? (
        <p className={`apk-settings-hint ${msg.ok ? '' : 'apk-settings-hint--warn'}`} role="status">
          {msg.text}
        </p>
      ) : null}
    </section>
  );
}
