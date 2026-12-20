import { useState } from 'react';
import { getLang, t } from '../../lib/i18n';
import { saveTextFile } from '../../lib/fileOps';
import {
  FIELD_TEST_ITEMS,
  calibrationSummary,
  loadFieldTests,
  saveFieldTests,
  tripsCalibrationCsv,
  type FieldTestsState,
} from '../../lib/fieldTests';
import type { NativeTripSummary } from '../../lib/native';

export function ApkFieldTestsCard({ trips }: { trips: NativeTripSummary[] }) {
  const [checked, setChecked] = useState<FieldTestsState>(() => loadFieldTests());
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const done = FIELD_TEST_ITEMS.filter((id) => checked[id]).length;
  const summary = calibrationSummary(trips);

  const toggle = (id: (typeof FIELD_TEST_ITEMS)[number]) => {
    const next = { ...checked, [id]: !checked[id] };
    setChecked(next);
    saveFieldTests(next);
  };

  const reset = () => {
    setChecked({});
    saveFieldTests({});
    setMsg(null);
  };

  const exportCsv = async () => {
    const date = new Date().toISOString().slice(0, 10).replace(/-/g, '');
    const name = `xt5-control-viajes-reales-${date}.csv`;
    const res = await saveTextFile(name, tripsCalibrationCsv(trips), 'text/csv');
    setMsg({ ok: res.saved, text: res.saved ? t('field.exported', { name }) : t('field.exportError') });
  };

  const locale = getLang() === 'en' ? 'en-US' : 'es-AR';

  return (
    <section className="apk-settings-card" id="apk-field-tests-card">
      <div className="apk-settings-card__head">
        <h3>{t('field.title')}</h3>
        <span className="apk-field-progress">{t('field.progress', { done, total: FIELD_TEST_ITEMS.length })}</span>
      </div>
      <p className="apk-settings-hint">{t('field.lead')}</p>
      <ul className="apk-field-list">
        {FIELD_TEST_ITEMS.map((id) => (
          <li key={id}>
            <label className={`apk-field-item ${checked[id] ? 'is-done' : ''}`}>
              <input type="checkbox" checked={Boolean(checked[id])} onChange={() => toggle(id)} />
              <span>
                <b>{t(`field.${id}.title`)}</b>
                <small>{t(`field.${id}.detail`)}</small>
              </span>
            </label>
          </li>
        ))}
      </ul>

      <div className="apk-field-cal">
        <b>{t('field.calibrationTitle')}</b>
        <div>{t('field.tripsCount', { count: summary.total, withConsumption: summary.withConsumption })}</div>
        {summary.avgConsumptionWhKm !== null ? (
          <div>
            {t('field.avgReal', {
              wh: summary.avgConsumptionWhKm.toLocaleString(locale, { maximumFractionDigits: 1 }),
              count: summary.withConsumption,
            })}
          </div>
        ) : (
          <div>{t('field.noReal')}</div>
        )}
      </div>

      <div className="apk-watch-actions">
        <button type="button" className="apk-btn apk-btn--line apk-btn--small" onClick={reset}>
          {t('field.clear')}
        </button>
        <button type="button" className="apk-btn apk-btn--primary apk-btn--small" onClick={() => void exportCsv()}>
          {t('field.exportCsv')}
        </button>
      </div>
      {msg ? (
        <p className={`apk-settings-hint ${msg.ok ? '' : 'apk-settings-hint--warn'}`} role="status">
          {msg.text}
        </p>
      ) : null}
    </section>
  );
}
