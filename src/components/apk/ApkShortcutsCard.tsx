import { t } from '../../lib/i18n';

const M_KEYS: Array<[string, string]> = [
  ['shortcuts.m.hold', 'shortcuts.m.holdAction'],
  ['shortcuts.m.1', 'shortcuts.m.1Action'],
  ['shortcuts.m.2', 'shortcuts.m.2Action'],
  ['shortcuts.m.3', 'shortcuts.m.3Action'],
  ['shortcuts.m.4', 'shortcuts.m.4Action'],
  ['shortcuts.m.5', 'shortcuts.m.5Action'],
  ['shortcuts.m.6', 'shortcuts.m.6Action'],
  ['shortcuts.m.9', 'shortcuts.m.9Action'],
];

const BRAKE_KEYS: Array<[string, string, boolean?]> = [
  ['shortcuts.b.5', 'shortcuts.b.5Action'],
  ['shortcuts.b.8', 'shortcuts.b.8Action', true],
  ['shortcuts.b.10', 'shortcuts.b.10Action'],
  ['shortcuts.b.11', 'shortcuts.b.11Action'],
];

/** Tabla orientativa de la botonera física M y Freno + M. */
export function ApkShortcutsCard() {
  return (
    <section className="apk-settings-card" id="apk-shortcuts-card">
      <span className="apk-kicker">{t('shortcuts.kicker')}</span>
      <h3>{t('shortcuts.title')}</h3>
      <p className="apk-settings-hint">{t('shortcuts.lead')}</p>
      <p className="apk-soft-warning" role="note">
        {t('shortcuts.discovered')}
      </p>

      <h4 className="apk-shortcut-subtitle">{t('shortcuts.mTitle')}</h4>
      <div className="apk-shortcut-table-wrap">
        <table className="apk-shortcut-table">
          <thead>
            <tr>
              <th scope="col">{t('shortcuts.colGesture')}</th>
              <th scope="col">{t('shortcuts.colAction')}</th>
            </tr>
          </thead>
          <tbody>
            {M_KEYS.map(([gesture, action]) => (
              <tr key={gesture}>
                <td className="apk-shortcut-key">{t(gesture)}</td>
                <td>{t(action)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <h4 className="apk-shortcut-subtitle">{t('shortcuts.brakeTitle')}</h4>
      <div className="apk-shortcut-table-wrap">
        <table className="apk-shortcut-table">
          <thead>
            <tr>
              <th scope="col">{t('shortcuts.colGesture')}</th>
              <th scope="col">{t('shortcuts.colAction')}</th>
            </tr>
          </thead>
          <tbody>
            {BRAKE_KEYS.map(([gesture, action, danger]) => (
              <tr key={gesture} className={danger ? 'is-danger' : ''}>
                <td className="apk-shortcut-key">{t(gesture)}</td>
                <td>{t(action)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <p className="apk-settings-hint apk-settings-hint--warn">{t('shortcuts.warning')}</p>
      <p className="apk-settings-hint">{t('shortcuts.note')}</p>
    </section>
  );
}
