import { useState } from 'react';
import { useNativeWatch } from '../../hooks/useNative';
import { getLang, t } from '../../lib/i18n';
import {
  WATCH_EVENT_KEYS,
  WATCH_TIMING,
  loadWatchPrefs,
  saveWatchPrefs,
  type WatchPrefs,
} from '../../lib/watch';

function fmtEventTime(ts: number): string {
  try {
    return new Date(ts).toLocaleTimeString(getLang() === 'en' ? 'en-GB' : 'es-AR', {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: false,
    });
  } catch {
    return new Date(ts).toISOString().slice(11, 19);
  }
}

interface WatchToggleProps {
  label: string;
  hint?: string;
  checked: boolean;
  disabled: boolean;
  onChange: (value: boolean) => void;
}

function WatchToggle({ label, hint, checked, disabled, onChange }: WatchToggleProps) {
  return (
    <label className={`apk-offline-toggle apk-watch-toggle ${checked ? 'is-on' : ''} ${disabled ? 'is-disabled' : ''}`}>
      <input
        type="checkbox"
        className="sr-only"
        checked={checked}
        disabled={disabled}
        onChange={(event) => onChange(event.target.checked)}
      />
      <span className="apk-offline-toggle__text">
        <b>{label}</b>
        {hint ? <small>{hint}</small> : null}
      </span>
      <i className="apk-offline-switch" aria-hidden="true">
        <b />
      </i>
    </label>
  );
}

export function ApkWatchCard() {
  const { native, watch, busy, error, start, stop, testAlert, clearEvents } = useNativeWatch();
  const [prefs, setPrefs] = useState<WatchPrefs>(() => loadWatchPrefs());
  const [testMsg, setTestMsg] = useState<string | null>(null);

  if (!native) return null;

  const updatePref = (key: keyof WatchPrefs, value: boolean) => {
    const next = { ...prefs, [key]: value };
    setPrefs(next);
    saveWatchPrefs(next);
  };

  const handleArm = async () => {
    setTestMsg(null);
    await start({
      lang: getLang() === 'en' ? 'en' : 'es',
      ...prefs,
      ...WATCH_TIMING,
    });
  };

  const handleDisarm = async () => {
    setTestMsg(null);
    await stop();
  };

  const handleTest = async () => {
    const ok = await testAlert();
    setTestMsg(ok ? t('watch.testSent') : null);
  };

  const canArm = watch.connected && watch.locked && watch.fresh;
  const events = watch.events.slice(-12).reverse();

  return (
    <section className="apk-settings-card" id="apk-watch-card">
      <div className="apk-settings-card__head">
        <h3>{t('watch.title')}</h3>
        <span className="apk-watch-badge">{t('watch.badge')}</span>
      </div>
      <p className="apk-settings-hint">{t('watch.lead')}</p>

      <div className="apk-watch-chips">
        <span className={`apk-watch-chip ${watch.active ? 'is-on' : ''}`}>
          {watch.active ? t('watch.statusActive') : t('watch.statusInactive')}
        </span>
        <span className={`apk-watch-chip ${watch.locked ? 'is-on' : 'is-warn'}`}>
          {watch.locked ? t('watch.statusLocked') : t('watch.statusUnlocked')}
        </span>
        <span className={`apk-watch-chip ${watch.connected ? 'is-on' : 'is-warn'}`}>
          {watch.connected ? t('watch.statusConnected') : t('watch.statusDisconnected')}
        </span>
        {watch.batteryPct !== null ? (
          <span className="apk-watch-chip">{t('watch.statusBattery', { pct: Math.round(watch.batteryPct) })}</span>
        ) : null}
        {watch.rssiDbm !== null ? (
          <span className="apk-watch-chip">{t('watch.statusSignal', { rssi: watch.rssiDbm })}</span>
        ) : null}
      </div>

      {!watch.active && !canArm ? (
        <p className="apk-settings-hint apk-settings-hint--warn">{t('watch.needConnection')}</p>
      ) : null}

      <div className="apk-watch-toggles">
        <WatchToggle
          label={t('watch.toggleUnlock')}
          checked={prefs.notifyUnlock}
          disabled={watch.active}
          onChange={(value) => updatePref('notifyUnlock', value)}
        />
        <WatchToggle
          label={t('watch.toggleDisconnect')}
          checked={prefs.notifyDisconnect}
          disabled={watch.active}
          onChange={(value) => updatePref('notifyDisconnect', value)}
        />
        <WatchToggle
          label={t('watch.toggleVoltage')}
          hint={t('watch.toggleVoltageHint')}
          checked={prefs.notifyVoltage}
          disabled={watch.active}
          onChange={(value) => updatePref('notifyVoltage', value)}
        />
        <WatchToggle
          label={t('watch.toggleRssi')}
          hint={t('watch.toggleRssiHint')}
          checked={prefs.notifyRssi}
          disabled={watch.active}
          onChange={(value) => updatePref('notifyRssi', value)}
        />
      </div>
      {watch.active ? <p className="apk-settings-hint">{t('watch.togglesLocked')}</p> : null}
      {error ? <p className="apk-form-error">{t('watch.startError')}</p> : null}

      <div className="apk-watch-actions">
        {watch.active ? (
          <button type="button" className="apk-btn apk-btn--line apk-btn--small" onClick={() => void handleTest()}>
            {t('watch.test')}
          </button>
        ) : null}
        <button
          type="button"
          className={`apk-btn apk-btn--small ${watch.active ? 'apk-btn--ink' : 'apk-btn--primary'}`}
          disabled={busy || (!watch.active && !canArm)}
          onClick={() => void (watch.active ? handleDisarm() : handleArm())}
        >
          {watch.active ? t('watch.disarm') : t('watch.arm')}
        </button>
      </div>
      {testMsg ? (
        <p className="apk-settings-hint" role="status">
          {testMsg}
        </p>
      ) : null}

      <div className="apk-watch-events-head">
        <h4>{t('watch.eventsTitle')}</h4>
        {watch.events.length > 0 ? (
          <button type="button" className="apk-text-btn" onClick={() => void clearEvents()}>
            {t('watch.clear')}
          </button>
        ) : null}
      </div>
      {events.length === 0 ? (
        <p className="apk-settings-hint">{t('watch.noEvents')}</p>
      ) : (
        <ul className="apk-watch-events">
          {events.map((event, index) => (
            <li key={`${event.at}-${index}`}>
              <span>{fmtEventTime(event.at)}</span>
              <b>{t(WATCH_EVENT_KEYS[event.type] || 'watch.eventTest')}</b>
            </li>
          ))}
        </ul>
      )}

      <p className="apk-settings-hint">{t('watch.note')}</p>
      <p className="apk-settings-hint apk-settings-hint--warn">{t('watch.disclaimer')}</p>
    </section>
  );
}
