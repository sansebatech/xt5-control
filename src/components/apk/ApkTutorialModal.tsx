import { useState } from 'react';
import { t } from '../../lib/i18n';
import { Icon, type IconName } from '../Icons';
import { Modal } from '../Modal';

interface TutorialStep {
  id: string;
  icon: IconName;
  title: string;
  body: string;
}

const STEPS: TutorialStep[] = [
  { id: 'garage', icon: 'gauge', title: 'tutorial.garage.title', body: 'tutorial.garage.body' },
  { id: 'route', icon: 'route', title: 'tutorial.route.title', body: 'tutorial.route.body' },
  { id: 'trip', icon: 'clock', title: 'tutorial.trip.title', body: 'tutorial.trip.body' },
  { id: 'offline', icon: 'download', title: 'tutorial.offline.title', body: 'tutorial.offline.body' },
  { id: 'settings', icon: 'settings', title: 'tutorial.settings.title', body: 'tutorial.settings.body' },
  { id: 'pc', icon: 'battery', title: 'tutorial.pc.title', body: 'tutorial.pc.body' },
];

interface ApkTutorialModalProps {
  onClose: () => void;
  /** En el APK: cierra el tutorial y abre el selector de zona para el mapa offline. */
  onOpenOfflineZone?: () => void;
}

export function ApkTutorialModal({ onClose, onOpenOfflineZone }: ApkTutorialModalProps) {
  const [index, setIndex] = useState(0);
  const step = STEPS[index];
  const last = index === STEPS.length - 1;
  const offlineStep = step.id === 'offline' && Boolean(onOpenOfflineZone);

  return (
    <Modal
      title={t('tutorial.title')}
      subtitle={t('tutorial.stepOf', { n: index + 1, total: STEPS.length })}
      onClose={onClose}
      footer={
        <>
          {index > 0 ? (
            <button type="button" className="btn btn--secondary" onClick={() => setIndex((value) => value - 1)}>
              {t('tutorial.back')}
            </button>
          ) : null}
          {offlineStep ? (
            <>
              <button
                type="button"
                className="btn btn--secondary"
                onClick={() => setIndex((value) => value + 1)}
              >
                {t('tutorial.offline.later')}
              </button>
              <button
                type="button"
                className="btn btn--primary"
                data-autofocus
                onClick={onOpenOfflineZone}
              >
                {t('tutorial.offline.choose')}
              </button>
            </>
          ) : (
            <button
              type="button"
              className="btn btn--primary"
              data-autofocus
              onClick={() => (last ? onClose() : setIndex((value) => value + 1))}
            >
              {last ? t('tutorial.done') : t('tutorial.next')}
            </button>
          )}
        </>
      }
    >
      <div className="tutorial-step" aria-live="polite">
        <span className="tutorial-step__icon" aria-hidden="true">
          <Icon name={step.icon} size={26} />
        </span>
        <h3>{t(step.title)}</h3>
        <p>{t(step.body)}</p>
        {step.id === 'offline' && !onOpenOfflineZone ? (
          <p className="tutorial-step__hint">{t('tutorial.offline.webNote')}</p>
        ) : null}
        {last ? <p className="tutorial-step__hint">{t('tutorial.reopenHint')}</p> : null}
      </div>
      <div className="tutorial-dots" aria-hidden="true">
        {STEPS.map((_, dotIndex) => (
          <span key={dotIndex} className={`tutorial-dot ${dotIndex === index ? 'is-active' : ''}`} />
        ))}
      </div>
    </Modal>
  );
}
