import { t } from '../../lib/i18n';

interface ApkExperimentalCardProps {
  pcModeEnabled: boolean;
  onChange: (enabled: boolean) => void;
}

export function ApkExperimentalCard({ pcModeEnabled, onChange }: ApkExperimentalCardProps) {
  return (
    <section className="apk-settings-card" id="apk-experimental-card">
      <h3>{t('experimental.title')}</h3>
      <p className="apk-settings-lead apk-settings-lead--small">{t('experimental.lead')}</p>
      <label className={`apk-offline-toggle ${pcModeEnabled ? 'is-on' : ''}`}>
        <input
          type="checkbox"
          className="sr-only"
          checked={pcModeEnabled}
          onChange={(event) => onChange(event.target.checked)}
        />
        <span className="apk-offline-toggle__text">
          <b>{t('experimental.pcTitle')}</b>
          <small>{t('experimental.pcHint')}</small>
        </span>
        <i className="apk-offline-switch" aria-hidden="true">
          <b />
        </i>
      </label>
      <p className="apk-settings-hint">{t('experimental.pcNote')}</p>
    </section>
  );
}
