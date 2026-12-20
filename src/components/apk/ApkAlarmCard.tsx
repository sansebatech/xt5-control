import { useState } from 'react';
import { Xt5Native, isNativeAndroid } from '../../lib/native';
import { t } from '../../lib/i18n';
import { loadAlarmAlertPrefs, saveAlarmAlertPrefs, type AlarmAlertPrefs } from '../../lib/alarmPrefs';

function AlarmToggle({
  label,
  hint,
  checked,
  onChange,
}: {
  label: string;
  hint: string;
  checked: boolean;
  onChange: (value: boolean) => void;
}) {
  return (
    <label className={`apk-offline-toggle apk-watch-toggle ${checked ? 'is-on' : ''}`}>
      <input
        type="checkbox"
        className="sr-only"
        checked={checked}
        onChange={(event) => onChange(event.target.checked)}
      />
      <span className="apk-offline-toggle__text">
        <b>{label}</b>
        <small>{hint}</small>
      </span>
      <i className="apk-offline-switch" aria-hidden="true">
        <b />
      </i>
    </label>
  );
}

export function ApkAlarmCard() {
  const native = isNativeAndroid();
  const [prefs, setPrefs] = useState<AlarmAlertPrefs>(() => loadAlarmAlertPrefs());
  const [testMsg, setTestMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  if (!native) return null;

  const update = (key: keyof AlarmAlertPrefs, value: boolean) => {
    const next = saveAlarmAlertPrefs({ ...prefs, [key]: value });
    setPrefs(next);
    void Xt5Native.setAlarmAlertPrefs({ siren: next.siren, notifyLost: next.notifyLost }).catch(() => undefined);
    if (key === 'siren' && !value) void Xt5Native.stopAlarmSiren().catch(() => undefined);
    setTestMsg(null);
  };

  const handleTest = async () => {
    setBusy(true);
    setTestMsg(null);
    try {
      await Xt5Native.setAlarmAlertPrefs({ siren: prefs.siren, notifyLost: prefs.notifyLost });
      await Xt5Native.testAlarmAlert({ siren: prefs.siren });
      setTestMsg(t('alarm.testSent'));
    } catch {
      setTestMsg(t('alarm.testError'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="apk-settings-card" id="apk-alarm-card">
      <div className="apk-settings-card__head">
        <h3>{t('alarm.cardTitle')}</h3>
      </div>
      <p className="apk-settings-hint">{t('alarm.cardLead')}</p>
      <div className="apk-watch-toggles">
        <AlarmToggle
          label={t('alarm.sirenTitle')}
          hint={t('alarm.sirenHint')}
          checked={prefs.siren}
          onChange={(value) => update('siren', value)}
        />
        <AlarmToggle
          label={t('alarm.lostToggle')}
          hint={t('alarm.lostHint')}
          checked={prefs.notifyLost}
          onChange={(value) => update('notifyLost', value)}
        />
      </div>
      <div className="apk-watch-actions">
        <button type="button" className="apk-btn apk-btn--line apk-btn--small" onClick={() => void handleTest()} disabled={busy}>
          {t('alarm.test')}
        </button>
      </div>
      {testMsg ? (
        <p className="apk-settings-hint" role="status">
          {testMsg}
        </p>
      ) : null}
      <p className="apk-settings-hint">{t('alarm.cardNote')}</p>
    </section>
  );
}
