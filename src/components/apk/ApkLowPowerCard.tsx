import { useState } from 'react';
import { t } from '../../lib/i18n';
import { Xt5Native, isNativeAndroid } from '../../lib/native';
import { BATTERYSTATS_COMMAND, loadLowPowerPrefs, saveLowPowerPrefs } from '../../lib/lowPower';

export function ApkLowPowerCard() {
  const [prefs, setPrefs] = useState(() => loadLowPowerPrefs());
  const [error, setError] = useState<string | null>(null);

  const toggle = async (enabled: boolean) => {
    const next = { enabled };
    setPrefs(next);
    saveLowPowerPrefs(next);
    setError(null);
    if (isNativeAndroid()) {
      try {
        await Xt5Native.setLowPower({ enabled });
      } catch {
        setError(t('settings.statusReadError'));
      }
    }
  };

  return (
    <section className="apk-settings-card" id="apk-low-power-card">
      <h3>{t('lowPower.title')}</h3>
      <p className="apk-settings-lead apk-settings-lead--small">{t('lowPower.lead')}</p>
      <label className={`apk-offline-toggle ${prefs.enabled ? 'is-on' : ''}`}>
        <input
          type="checkbox"
          className="sr-only"
          checked={prefs.enabled}
          onChange={(event) => void toggle(event.target.checked)}
        />
        <span className="apk-offline-toggle__text">
          <b>{t('lowPower.toggle')}</b>
          <small>{t('lowPower.detail')}</small>
        </span>
        <i className="apk-offline-switch" aria-hidden="true">
          <b />
        </i>
      </label>
      <p className="apk-settings-hint">{t('lowPower.note')}</p>
      <p className="apk-settings-hint">
        <b>{t('lowPower.cmdLabel')}:</b>
      </p>
      <code className="apk-code-block">{BATTERYSTATS_COMMAND}</code>
      {error ? (
        <p className="apk-form-error" role="alert">
          {error}
        </p>
      ) : null}
    </section>
  );
}
