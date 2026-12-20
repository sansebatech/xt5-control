import { useState } from 'react';
import { Xt5Native, isNativeAndroid } from '../../lib/native';
import { t } from '../../lib/i18n';
import {
  SIREN_DURATIONS_S,
  loadAlarmAlertPrefs,
  saveAlarmAlertPrefs,
  toNativeAlarmPrefs,
  type AlarmAlertPrefs,
  type SirenDurationS,
} from '../../lib/alarmPrefs';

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

function durationLabel(value: SirenDurationS): string {
  if (value === 15) return t('alarm.dur15');
  if (value === 30) return t('alarm.dur30');
  if (value === 60) return t('alarm.dur60');
  return t('alarm.dur120');
}

export function ApkAlarmCard() {
  const native = isNativeAndroid();
  const [prefs, setPrefs] = useState<AlarmAlertPrefs>(() => loadAlarmAlertPrefs());
  const [testMsg, setTestMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  if (!native) return null;

  const syncNative = (next: AlarmAlertPrefs) => {
    void Xt5Native.setAlarmAlertPrefs(toNativeAlarmPrefs(next)).catch(() => undefined);
  };

  const update = <K extends keyof AlarmAlertPrefs>(key: K, value: AlarmAlertPrefs[K]) => {
    const next = saveAlarmAlertPrefs({ ...prefs, [key]: value });
    setPrefs(next);
    syncNative(next);
    if (key === 'siren' && value === false) void Xt5Native.stopAlarmSiren().catch(() => undefined);
    setTestMsg(null);
  };

  const handleTest = async () => {
    setBusy(true);
    setTestMsg(null);
    try {
      syncNative(prefs);
      await Xt5Native.testAlarmAlert({ siren: prefs.siren });
      setTestMsg(t('alarm.testSent'));
    } catch {
      setTestMsg(t('alarm.testError'));
    } finally {
      setBusy(false);
    }
  };

  const handleStopSiren = async () => {
    try {
      await Xt5Native.stopAlarmSiren();
      setTestMsg(t('alarm.sirenStopped'));
    } catch {
      // ignorar
    }
  };

  const handleTestTurn = async (dir: 'L' | 'R' | 'A') => {
    setBusy(true);
    setTestMsg(null);
    try {
      syncNative(prefs);
      await Xt5Native.testTurnAlert({ dir });
      setTestMsg(
        dir === 'L' ? t('alarm.bandTestSentL') : dir === 'R' ? t('alarm.bandTestSentR') : t('alarm.bandTestSentA'),
      );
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
        {prefs.siren ? (
          <div className="apk-alarm-sub">
            <AlarmToggle
              label={t('alarm.sirenSoundTitle')}
              hint={t('alarm.sirenSoundHint')}
              checked={prefs.sirenSound}
              onChange={(value) => update('sirenSound', value)}
            />
            <AlarmToggle
              label={t('alarm.sirenVibrateTitle')}
              hint={t('alarm.sirenVibrateHint')}
              checked={prefs.sirenVibrate}
              onChange={(value) => update('sirenVibrate', value)}
            />
            <label className="apk-alarm-duration">
              <span>
                <b>{t('alarm.sirenDurationTitle')}</b>
                <small>{t('alarm.sirenDurationHint')}</small>
              </span>
              <select
                className="apk-alarm-select"
                value={String(prefs.sirenDurationS)}
                onChange={(event) => update('sirenDurationS', Number(event.target.value) as SirenDurationS)}
              >
                {SIREN_DURATIONS_S.map((value) => (
                  <option key={value} value={String(value)}>
                    {durationLabel(value)}
                  </option>
                ))}
              </select>
            </label>
            <p className="apk-alarm-stop">
              <b>{t('alarm.stopTitle')}:</b> {t('alarm.stopHint')}
            </p>
            <button
              type="button"
              className="apk-btn apk-btn--line apk-btn--small"
              onClick={() => void handleStopSiren()}
            >
              {t('alarm.stopNow')}
            </button>
          </div>
        ) : null}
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

      <div className="apk-alarm-band">
        <h4>{t('alarm.bandTitle')}</h4>
        <div className="apk-watch-toggles">
          <AlarmToggle
            label={t('alarm.bandToggle')}
            hint={t('alarm.bandHint')}
            checked={prefs.bandTurns}
            onChange={(value) => update('bandTurns', value)}
          />
        </div>
        <div className="apk-watch-actions">
          <button
            type="button"
            className="apk-btn apk-btn--line apk-btn--small"
            onClick={() => void handleTestTurn('L')}
            disabled={busy}
          >
            {t('alarm.bandTestL')}
          </button>
          <button
            type="button"
            className="apk-btn apk-btn--line apk-btn--small"
            onClick={() => void handleTestTurn('R')}
            disabled={busy}
          >
            {t('alarm.bandTestR')}
          </button>
          <button
            type="button"
            className="apk-btn apk-btn--line apk-btn--small"
            onClick={() => void handleTestTurn('A')}
            disabled={busy}
          >
            {t('alarm.bandTestA')}
          </button>
        </div>
        <p className="apk-settings-hint">{t('alarm.bandNote')}</p>
      </div>

      <p className="apk-settings-hint">{t('alarm.cardNote')}</p>
    </section>
  );
}
