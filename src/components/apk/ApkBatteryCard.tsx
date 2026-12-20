import { useMemo, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import type { NativeTripSummary } from '../../lib/native';
import type { ScooterSettings } from '../../types';
import { analyzeBatteryHealth } from '../../lib/batteryHealth';
import { getLang, t } from '../../lib/i18n';
import { XT5_SPECS } from '../../lib/scooter';
import { estimateCruiseRange } from '../../lib/range';
import {
  analyzeRangeCalibration,
  clearImportedCalibrationRows,
  loadImportedCalibrationRows,
  parseCalibrationCsv,
  saveImportedCalibrationRows,
  type CalibrationRow,
} from '../../lib/rangeCalibration';
import { estimateChargeMinutes, formatChargeDuration } from '../../lib/reminders';
import { readFileAsText } from '../../lib/fileOps';
import {
  MAINTENANCE_REMINDERS,
  addMaintenanceEntry,
  computeMaintenanceReminders,
  loadMaintenanceEntries,
  removeMaintenanceEntry,
  saveMaintenanceEntries,
  type MaintenanceEntry,
  type MaintenanceType,
} from '../../lib/maintenance';

interface ApkBatteryCardProps {
  trips: NativeTripSummary[];
  odometerKm: number | null;
  settings?: ScooterSettings;
  batteryPct?: number | null;
  onDeleteTrip?: (id: number) => Promise<boolean | void> | boolean | void;
}

const nf1 = {
  format: (value: number) =>
    new Intl.NumberFormat(getLang() === 'en' ? 'en-US' : 'es-AR', {
      minimumFractionDigits: 1,
      maximumFractionDigits: 1,
    }).format(value),
};

function todayIso(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function fmtDate(iso: string): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return iso;
  const [y, m, d] = iso.split('-');
  return getLang() === 'en' ? `${m}/${d}/${y}` : `${d}/${m}/${y}`;
}

export function ApkBatteryCard({ trips, odometerKm, settings, batteryPct = null, onDeleteTrip }: ApkBatteryCardProps) {
  const report = useMemo(() => analyzeBatteryHealth(trips), [trips]);
  const [confirmDeleteId, setConfirmDeleteId] = useState<number | null>(null);
  const [importedRows, setImportedRows] = useState<CalibrationRow[]>(() => loadImportedCalibrationRows());
  const [calMsg, setCalMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const csvInputRef = useRef<HTMLInputElement>(null);
  const model = useMemo(() => {
    if (!settings) return null;
    const base = estimateCruiseRange({
      speedKmh: Math.min(25, settings.speedCapKmh || 25),
      motors: 2,
      totalMassKg: XT5_SPECS.scooterMassKg + settings.riderKg + settings.cargoKg,
      batteryPct: 100,
      batteryHealthPct: settings.batteryHealthPct,
      temperatureC: 20,
    });
    return { whKm: base.consumptionWhPerKm, rangeKm: base.rangeKm };
  }, [settings]);
  const calibration = useMemo(
    () =>
      analyzeRangeCalibration(trips, importedRows, {
        modelWhKm: model?.whKm ?? null,
        modelRangeKm: model?.rangeKm ?? null,
      }),
    [trips, importedRows, model],
  );
  const chargeMinutes = useMemo(
    () => estimateChargeMinutes(batteryPct, 100, settings?.batteryHealthPct ?? 100),
    [batteryPct, settings?.batteryHealthPct],
  );
  const [entries, setEntries] = useState<MaintenanceEntry[]>(() => loadMaintenanceEntries());
  const [title, setTitle] = useState('');
  const [type, setType] = useState<MaintenanceType>('general');
  const [km, setKm] = useState(() => (odometerKm !== null ? String(Math.round(odometerKm * 10) / 10) : ''));
  const [date, setDate] = useState(() => todayIso());
  const [note, setNote] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);

  const currentKm = odometerKm ?? 0;
  const reminders = useMemo(() => computeMaintenanceReminders(entries, currentKm), [entries, currentKm]);
  const trend = report.trend.slice(-10);
  const maxRange = Math.max(1, ...trend.map((point) => point.rangeKm));

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSavedMsg(null);
    const result = addMaintenanceEntry(entries, {
      title,
      type,
      odometerKm: Number(km.replace(',', '.')),
      date,
      note,
    });
    if ('error' in result) {
      setError(result.error === 'title' ? t('maint.titleRequired') : t('maint.kmInvalid'));
      return;
    }
    setError(null);
    const next = result.entries;
    saveMaintenanceEntries(next);
    setEntries(next);
    setTitle('');
    setNote('');
    setSavedMsg(t('maint.saved'));
  };

  const handleDelete = (id: string) => {
    const next = removeMaintenanceEntry(entries, id);
    saveMaintenanceEntries(next);
    setEntries(next);
  };

  const handleCalibrationFile = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    try {
      const text = await readFileAsText(file);
      const rows = parseCalibrationCsv(text);
      if (rows.length === 0) {
        setCalMsg({ ok: false, text: t('cal.importError') });
        return;
      }
      saveImportedCalibrationRows(rows);
      setImportedRows(rows);
      setCalMsg({ ok: true, text: t('cal.imported', { count: rows.length }) });
    } catch {
      setCalMsg({ ok: false, text: t('cal.importError') });
    }
  };

  const handleClearImported = () => {
    clearImportedCalibrationRows();
    setImportedRows([]);
    setCalMsg(null);
  };

  const reminderText = (remainingKm: number, status: 'ok' | 'soon' | 'overdue'): string => {
    if (status === 'overdue') return t('maint.overdue', { km: Math.abs(remainingKm) });
    if (remainingKm <= 0) return t('maint.dueNow');
    return t('maint.dueIn', { km: Math.round(remainingKm) });
  };

  const reminderLabel = (remainingKm: number, status: 'ok' | 'soon' | 'overdue', hasEntry: boolean): string => {
    if (odometerKm === null) return t('maint.noOdometerShort');
    if (!hasEntry) return t('maint.noServiceShort');
    return reminderText(remainingKm, status);
  };

  const typeLabel = (value: MaintenanceType): string =>
    value === 'tires' ? t('maint.tires') : value === 'brakes' ? t('maint.brakes') : t('maint.general');

  return (
    <>
      <section className="apk-settings-card" id="apk-health-card">
        <h3>{t('health.title')}</h3>
        <p className="apk-settings-lead apk-settings-lead--small">{t('health.lead')}</p>

        <div className="apk-health-grid">
          <div>
            <span className="apk-kicker">{t('health.avgConsumption')}</span>
            <b>{report.avgConsumptionWhKm !== null ? `${nf1.format(report.avgConsumptionWhKm)} ` : '-- '}<small>Wh/km</small></b>
          </div>
          <div>
            <span className="apk-kicker">{t('health.equivalentRange')}</span>
            <b>{report.equivalentRangeKm !== null ? `${nf1.format(report.equivalentRangeKm)} ` : '-- '}<small>km</small></b>
          </div>
          <div>
            <span className="apk-kicker">{t('health.packHealth')}</span>
            <b>{report.packHealthPct !== null ? `${report.packHealthPct}` : '--'}<small>%</small></b>
          </div>
        </div>

        <p className="apk-settings-hint">
          {t('health.totals', { trips: report.totalTrips, km: nf1.format(report.totalKm) })} ·{' '}
          {t('health.tripsAnalyzed', { count: report.consumptionSamples })}
        </p>

        {trend.length > 0 ? (
          <div className="apk-health-trend">
            <span className="apk-kicker">{t('health.trend')}</span>
            <div className="apk-health-bars" role="img" aria-label={t('health.trend')}>
              {trend.map((point) => (
                <i
                  key={`${point.id}-${point.at}`}
                  style={{ height: `${Math.max(12, Math.round((point.rangeKm / maxRange) * 100))}%` }}
                  title={t('health.trendPoint', {
                    date: point.at ? new Date(point.at).toLocaleDateString(getLang() === 'en' ? 'en-GB' : 'es-AR') : '--',
                    wh: point.whKm,
                    range: point.rangeKm,
                  })}
                />
              ))}
            </div>
            <div className="apk-health-bars__axis">
              <span>{nf1.format(trend[0].rangeKm)} km</span>
              <span>{nf1.format(trend[trend.length - 1].rangeKm)} km</span>
            </div>
          </div>
        ) : (
          <p className="apk-settings-hint">{t('health.noData')}</p>
        )}
        {report.consumptionSamples > 0 && report.packHealthPct === null ? (
          <p className="apk-settings-hint">{t('health.noVoltage')}</p>
        ) : null}

        <div className="apk-maint-history apk-health-trips">
          <span className="apk-kicker">{t('health.lastTrips')}</span>
          {trips.length === 0 ? (
            <p className="apk-settings-hint">{t('health.lastTripsEmpty')}</p>
          ) : (
            <ul>
              {[...trips]
                .sort((a, b) => (b.startedAt || 0) - (a.startedAt || 0))
                .slice(0, 8)
                .map((trip) => {
                  const km = (trip.distanceM || 0) / 1000;
                  const used = typeof trip.batteryUsedPct === 'number' ? Math.max(0, trip.batteryUsedPct) : 0;
                  const wh = typeof trip.consumptionWhKm === 'number' && trip.consumptionWhKm > 0 ? trip.consumptionWhKm : null;
                  const when = trip.startedAt
                    ? new Date(trip.startedAt).toLocaleString(getLang() === 'en' ? 'en-GB' : 'es-AR', {
                        day: '2-digit',
                        month: '2-digit',
                        hour: '2-digit',
                        minute: '2-digit',
                        hour12: false,
                      })
                    : '';
                  return (
                    <li key={`${trip.id}-${trip.startedAt}`}>
                      <span className="apk-maint-history__text">
                        <b>{trip.routeName || t('garage.freeTrip')}</b>
                        <small>
                          {when ? `${when} · ` : ''}
                          {wh !== null
                            ? t('health.lastTripsMeta', { km: nf1.format(km), wh: nf1.format(wh), used: nf1.format(used) })
                            : t('health.lastTripsMetaNoWh', { km: nf1.format(km), used: nf1.format(used) })}
                        </small>
                      </span>
                      {onDeleteTrip ? (
                        <span className="apk-health-trip-actions">
                          {confirmDeleteId === trip.id ? (
                            <>
                              <button type="button" className="apk-text-btn" onClick={() => setConfirmDeleteId(null)}>
                                {t('summary.deleteCancel')}
                              </button>
                              <button
                                type="button"
                                className="apk-text-btn apk-text-btn--danger"
                                onClick={() => {
                                  setConfirmDeleteId(null);
                                  void onDeleteTrip(trip.id);
                                }}
                              >
                                {t('summary.deleteConfirm')}
                              </button>
                            </>
                          ) : (
                            <button
                              type="button"
                              className="apk-text-btn apk-text-btn--danger"
                              aria-label={t('saved.deleteAria', { name: trip.routeName || t('garage.freeTrip') })}
                              onClick={() => setConfirmDeleteId(trip.id)}
                            >
                              {t('common.delete')}
                            </button>
                          )}
                        </span>
                      ) : null}
                    </li>
                  );
                })}
            </ul>
          )}
        </div>

        <p className="apk-settings-hint">{t('health.packHealthHint')}</p>
        <p className="apk-settings-hint apk-settings-hint--warn">{t('health.disclaimer')}</p>

        {chargeMinutes !== null && batteryPct !== null && batteryPct < 100 && chargeMinutes > 0 ? (
          <p className="apk-soft-info" role="status">
            {t('reminders.chargeNeeded', {
              pct: Math.round(batteryPct),
              time: formatChargeDuration(chargeMinutes, getLang() === 'en' ? 'en' : 'es'),
            })}
          </p>
        ) : null}

        <div className="apk-cal-block" id="apk-calibration-block">
          <h4>{t('cal.title')}</h4>
          <p className="apk-settings-hint">{t('cal.lead')}</p>
          {calibration.samples > 0 ? (
            <>
              <p className="apk-settings-hint">
                {t('cal.samples', { count: calibration.samples, km: nf1.format(calibration.totalKm) })}
              </p>
              <div className="apk-health-grid">
                <div>
                  <span className="apk-kicker">{t('cal.observed')}</span>
                  <b>
                    {calibration.observedWhKm !== null ? `${nf1.format(calibration.observedWhKm)} ` : '-- '}
                    <small>Wh/km</small>
                  </b>
                </div>
                <div>
                  <span className="apk-kicker">{t('cal.estimated')}</span>
                  <b>
                    {calibration.modelWhKm !== null ? `${nf1.format(calibration.modelWhKm)} ` : '-- '}
                    <small>Wh/km</small>
                  </b>
                </div>
                <div>
                  <span className="apk-kicker">{t('cal.calibratedRange')}</span>
                  <b>
                    {calibration.calibratedRangeKm !== null ? `${nf1.format(calibration.calibratedRangeKm)} ` : '-- '}
                    <small>km</small>
                  </b>
                </div>
              </div>
              {calibration.calibratedRangeKm !== null &&
              calibration.rangeLowKm !== null &&
              calibration.rangeHighKm !== null ? (
                <p className="apk-settings-hint">
                  {t('cal.band', {
                    low: nf1.format(calibration.rangeLowKm),
                    high: nf1.format(calibration.rangeHighKm),
                    pct: calibration.uncertaintyPct !== null ? Math.max(5, Math.round(calibration.uncertaintyPct)) : 5,
                  })}{' '}
                  · {t('cal.equivalent')}: {calibration.equivalentRangeKm !== null ? `${nf1.format(calibration.equivalentRangeKm)} km` : '--'}
                </p>
              ) : null}
              {calibration.uncertaintyPct !== null ? (
                <p className="apk-settings-hint">
                  {t('cal.uncertainty', { pct: Math.max(5, Math.round(calibration.uncertaintyPct)) })}
                </p>
              ) : null}
            </>
          ) : (
            <p className="apk-settings-hint">{t('cal.noData')}</p>
          )}
          <div className="apk-watch-actions">
            <button
              type="button"
              className="apk-btn apk-btn--line apk-btn--small"
              onClick={() => csvInputRef.current?.click()}
            >
              {t('cal.importCsv')}
            </button>
            {importedRows.length > 0 ? (
              <button type="button" className="apk-btn apk-btn--line apk-btn--small" onClick={handleClearImported}>
                {t('cal.clearImported')}
              </button>
            ) : null}
            <input
              ref={csvInputRef}
              type="file"
              accept="text/csv,.csv"
              className="sr-only"
              tabIndex={-1}
              aria-hidden="true"
              onChange={(event) => void handleCalibrationFile(event)}
            />
          </div>
          {importedRows.length > 0 ? (
            <p className="apk-settings-hint">{t('cal.importedCount', { count: importedRows.length })}</p>
          ) : null}
          {calMsg ? (
            <p className={`apk-settings-hint ${calMsg.ok ? '' : 'apk-settings-hint--warn'}`} role="status">
              {calMsg.text}
            </p>
          ) : null}
          <p className="apk-settings-hint">{t('cal.note')}</p>
        </div>
      </section>

      <section className="apk-settings-card" id="apk-maint-card">
        <h3>{t('maint.title')}</h3>
        <p className="apk-settings-lead apk-settings-lead--small">{t('maint.lead')}</p>
        <p className="apk-settings-hint">
          {odometerKm !== null
            ? t('maint.odometerNow', { km: nf1.format(odometerKm) })
            : t('maint.odometerUnknown')}
        </p>

        <div className="apk-maint-reminders">
          <span className="apk-kicker">{t('maint.reminders')}</span>
          {MAINTENANCE_REMINDERS.map((def) => {
            const status = reminders.find((item) => item.type === def.type);
            if (!status) return null;
            return (
              <div key={def.type} className={`apk-maint-reminder is-${status.status}`}>
                <div>
                  <b>{t(def.labelKey)}</b>
                  <small>{t('maint.every', { km: def.intervalKm })}</small>
                </div>
                <strong>{reminderLabel(status.remainingKm, status.status, status.hasEntry)}</strong>
              </div>
            );
          })}
        </div>

        <form className="apk-maint-form" onSubmit={handleSubmit} noValidate>
          <div className="apk-sync-form">
            <label>
              <span>{t('maint.titleLabel')}</span>
              <input
                type="text"
                value={title}
                maxLength={60}
                placeholder={t('maint.titlePlaceholder')}
                onChange={(event) => {
                  setTitle(event.target.value);
                  if (error) setError(null);
                  if (savedMsg) setSavedMsg(null);
                }}
              />
            </label>
            <label>
              <span>{t('maint.typeLabel')}</span>
              <select value={type} onChange={(event) => setType(event.target.value as MaintenanceType)}>
                <option value="general">{t('maint.general')}</option>
                <option value="tires">{t('maint.tires')}</option>
                <option value="brakes">{t('maint.brakes')}</option>
              </select>
            </label>
            <label>
              <span>{t('maint.kmLabel')}</span>
              <input
                type="number"
                inputMode="decimal"
                min={0}
                step="0.1"
                value={km}
                onChange={(event) => setKm(event.target.value)}
              />
            </label>
            <label>
              <span>{t('maint.dateLabel')}</span>
              <input type="date" value={date} onChange={(event) => setDate(event.target.value)} />
            </label>
          </div>
          <label className="apk-maint-note">
            <span>{t('maint.noteLabel')}</span>
            <input
              type="text"
              value={note}
              maxLength={120}
              placeholder={t('maint.notePlaceholder')}
              onChange={(event) => setNote(event.target.value)}
            />
          </label>
          {error ? <p className="apk-form-error">{error}</p> : null}
          {savedMsg ? <p className="apk-settings-hint">{savedMsg}</p> : null}
          <button type="submit" className="apk-btn apk-btn--ink apk-btn--small" style={{ marginTop: 9 }}>
            {t('maint.add')}
          </button>
        </form>

        <div className="apk-maint-history">
          <span className="apk-kicker">{t('maint.history')}</span>
          {entries.length === 0 ? (
            <p className="apk-settings-hint">{t('maint.noEntries')}</p>
          ) : (
            <ul>
              {entries.map((entry) => (
                <li key={entry.id}>
                  <span className="apk-maint-history__text">
                    <b>{entry.title}</b>
                    <small>
                      {t('maint.entryMeta', {
                        type: typeLabel(entry.type),
                        km: nf1.format(entry.odometerKm),
                        date: fmtDate(entry.date),
                      })}
                      {entry.note ? ` · ${entry.note}` : ''}
                    </small>
                  </span>
                  <button
                    type="button"
                    className="apk-text-btn apk-text-btn--danger"
                    onClick={() => handleDelete(entry.id)}
                    aria-label={`${t('maint.delete')} ${entry.title}`}
                  >
                    {t('maint.delete')}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>
    </>
  );
}
