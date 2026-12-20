import { useMemo, useState, type FormEvent } from 'react';
import type { NativeTripSummary } from '../../lib/native';
import { analyzeBatteryHealth } from '../../lib/batteryHealth';
import { getLang, t } from '../../lib/i18n';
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
}

const nf1 = new Intl.NumberFormat('es-AR', { minimumFractionDigits: 1, maximumFractionDigits: 1 });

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

export function ApkBatteryCard({ trips, odometerKm }: ApkBatteryCardProps) {
  const report = useMemo(() => analyzeBatteryHealth(trips), [trips]);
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

  const reminderText = (remainingKm: number, status: 'ok' | 'soon' | 'overdue'): string => {
    if (status === 'overdue') return t('maint.overdue', { km: Math.abs(remainingKm) });
    if (remainingKm <= 0) return t('maint.dueNow');
    return t('maint.dueIn', { km: Math.round(remainingKm) });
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
                    </li>
                  );
                })}
            </ul>
          )}
        </div>

        <p className="apk-settings-hint">{t('health.packHealthHint')}</p>
        <p className="apk-settings-hint apk-settings-hint--warn">{t('health.disclaimer')}</p>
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
                <strong>{reminderText(status.remainingKm, status.status)}</strong>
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
