import { getLang, t } from '../../lib/i18n';
import type { SafetyEvent } from '../../lib/safety';

interface ApkSafetyCardProps {
  events: SafetyEvent[];
}

function fmtEventDate(ts: number): string {
  if (!ts) return '--';
  try {
    return new Date(ts).toLocaleString(getLang() === 'en' ? 'en-GB' : 'es-AR', {
      day: '2-digit',
      month: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    });
  } catch {
    return new Date(ts).toISOString();
  }
}

export function ApkSafetyCard({ events }: ApkSafetyCardProps) {
  const list = events.slice(-10).reverse();
  return (
    <section className="apk-settings-card" id="apk-safety-card">
      <h3>{t('safety.title')}</h3>
      <p className="apk-settings-hint">{t('safety.lead')}</p>
      {list.length === 0 ? (
        <p className="apk-settings-hint">{t('safety.noEvents')}</p>
      ) : (
        <ul className="apk-safety-list">
          {list.map((event) => (
            <li key={event.id}>
              <i aria-hidden="true" />
              <span>
                {t('safety.eventLine', {
                  date: fmtEventDate(event.at),
                  route: event.routeName || t('safety.freeTrip'),
                  count: event.lockedMoveCount,
                })}
              </span>
            </li>
          ))}
        </ul>
      )}
      <p className="apk-settings-hint apk-settings-hint--warn">{t('safety.disclaimer')}</p>
    </section>
  );
}
