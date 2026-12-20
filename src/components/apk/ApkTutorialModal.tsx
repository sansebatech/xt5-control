import { useEffect, useState } from 'react';
import { t } from '../../lib/i18n';
import type { SectionKey } from '../../navigation';
import { Icon, type IconName } from '../Icons';

interface GuideStep {
  id: 'connect' | 'garage' | 'map' | 'route' | 'trip' | 'offline' | 'settings' | 'pc';
  icon: IconName;
  titleKey: string;
  bodyKey: string;
  section: SectionKey;
  settingsTab?: 'general' | 'scooter' | 'maps' | 'data' | 'experimental' | 'project';
  target?: string;
}

const STEPS: GuideStep[] = [
  {
    id: 'connect',
    icon: 'scooter',
    titleKey: 'tutorial.connect.title',
    bodyKey: 'tutorial.connect.body',
    section: 'estado',
    target: '[data-tour="connect"]',
  },
  {
    id: 'garage',
    icon: 'gauge',
    titleKey: 'tutorial.garage.title',
    bodyKey: 'tutorial.garage.body',
    section: 'estado',
  },
  {
    id: 'map',
    icon: 'map',
    titleKey: 'tutorial.map.title',
    bodyKey: 'tutorial.map.body',
    section: 'mapa',
    target: '[data-tour="map-page"]',
  },
  {
    id: 'route',
    icon: 'route',
    titleKey: 'tutorial.route.title',
    bodyKey: 'tutorial.route.body',
    section: 'ruta',
    target: '[data-tour="route-panel"]',
  },
  {
    id: 'trip',
    icon: 'clock',
    titleKey: 'tutorial.trip.title',
    bodyKey: 'tutorial.trip.body',
    section: 'viaje',
  },
  {
    id: 'offline',
    icon: 'download',
    titleKey: 'tutorial.offline.title',
    bodyKey: 'tutorial.offline.body',
    section: 'ajustes',
    settingsTab: 'maps',
    target: '[data-tour="settings-tab-maps"]',
  },
  {
    id: 'settings',
    icon: 'settings',
    titleKey: 'tutorial.settings.title',
    bodyKey: 'tutorial.settings.body',
    section: 'ajustes',
    settingsTab: 'scooter',
    target: '[data-tour="settings-tab-scooter"]',
  },
  {
    id: 'pc',
    icon: 'desktop',
    titleKey: 'tutorial.pc.title',
    bodyKey: 'tutorial.pc.body',
    section: 'ajustes',
    settingsTab: 'experimental',
    target: '[data-tour="settings-tab-experimental"]',
  },
];

interface ApkTutorialModalProps {
  onClose: () => void;
  /** En el APK: cierra el tutorial y abre el selector de zona para el mapa offline. */
  onOpenOfflineZone?: () => void;
  onNavigate: (section: SectionKey, settingsTab?: GuideStep['settingsTab']) => void;
  connected: boolean;
}

interface Box {
  top: number;
  left: number;
  width: number;
  height: number;
}

const PAD = 6;

export function ApkTutorialModal({
  onClose,
  onOpenOfflineZone,
  onNavigate,
  connected,
}: ApkTutorialModalProps) {
  const [index, setIndex] = useState(0);
  const [box, setBox] = useState<Box | null>(null);
  const [placement, setPlacement] = useState<'top' | 'bottom'>('bottom');
  const step = STEPS[index];
  const last = index === STEPS.length - 1;
  const connectStep = step.id === 'connect';
  const offlineStep = step.id === 'offline';

  useEffect(() => {
    onNavigate(step.section, step.settingsTab);
    if (!step.settingsTab) return undefined;
    const timer = window.setTimeout(() => {
      const tab = document.querySelector<HTMLButtonElement>(`[data-tour="settings-tab-${step.settingsTab}"]`);
      tab?.click();
    }, 180);
    return () => window.clearTimeout(timer);
  }, [step.section, step.settingsTab, onNavigate]);

  useEffect(() => {
    let scrolled = false;
    const measure = () => {
      if (!step.target) {
        setBox(null);
        setPlacement('bottom');
        return;
      }
      const el = document.querySelector<HTMLElement>(step.target);
      if (!el) {
        setBox(null);
        setPlacement('bottom');
        return;
      }
      if (!scrolled) {
        scrolled = true;
        try {
          el.scrollIntoView({ block: 'center', inline: 'nearest' });
        } catch {
          // ignorar
        }
      }
      const r = el.getBoundingClientRect();
      if (r.width < 2 || r.height < 2 || r.bottom < 0 || r.top > window.innerHeight) {
        setBox(null);
        setPlacement('bottom');
        return;
      }
      const next: Box = {
        top: Math.max(0, r.top - PAD),
        left: Math.max(0, r.left - PAD),
        width: Math.min(window.innerWidth, r.right + PAD) - Math.max(0, r.left - PAD),
        height: Math.min(window.innerHeight, r.bottom + PAD) - Math.max(0, r.top - PAD),
      };
      // La tarjeta se ubica del lado opuesto al objetivo y siempre por encima de la barra inferior.
      setPlacement(next.top + next.height / 2 > window.innerHeight * 0.52 ? 'top' : 'bottom');
      setBox((prev) =>
        prev &&
        Math.abs(prev.top - next.top) < 1 &&
        Math.abs(prev.left - next.left) < 1 &&
        Math.abs(prev.width - next.width) < 1 &&
        Math.abs(prev.height - next.height) < 1
          ? prev
          : next,
      );
    };
    measure();
    const timers = [window.setTimeout(measure, 120), window.setTimeout(measure, 360), window.setTimeout(measure, 700)];
    const interval = window.setInterval(measure, 450);
    window.addEventListener('resize', measure);
    window.addEventListener('scroll', measure, true);
    return () => {
      timers.forEach((id) => window.clearTimeout(id));
      window.clearInterval(interval);
      window.removeEventListener('resize', measure);
      window.removeEventListener('scroll', measure, true);
    };
  }, [index, step.target]);

  const goNext = () => {
    if (last) onClose();
    else setIndex((value) => value + 1);
  };
  const goBack = () => setIndex((value) => Math.max(0, value - 1));

  const bottomH = box ? Math.max(0, window.innerHeight - box.top - box.height) : 0;

  return (
    <div className="guide" role="dialog" aria-modal="true" aria-labelledby="guide-title">
      {box ? (
        <>
          {box.top > 0 ? <div className="guide__shade" style={{ top: 0, left: 0, right: 0, height: box.top }} /> : null}
          {bottomH > 0 ? <div className="guide__shade" style={{ top: box.top + box.height, left: 0, right: 0, bottom: 0 }} /> : null}
          {box.left > 0 ? (
            <div className="guide__shade" style={{ top: box.top, left: 0, width: box.left, height: box.height }} />
          ) : null}
          {box.left + box.width < window.innerWidth ? (
            <div
              className="guide__shade"
              style={{ top: box.top, left: box.left + box.width, right: 0, height: box.height }}
            />
          ) : null}
          <div
            className="guide__ring"
            style={{ top: box.top, left: box.left, width: box.width, height: box.height }}
            aria-hidden="true"
          />
        </>
      ) : (
        <div className="guide__shade" style={{ inset: 0 }} />
      )}

      <div className={`guide__card ${placement === 'top' ? 'is-top' : 'is-bottom'}`}>
        <div className="guide__head">
          <span className="guide__step">{t('tutorial.stepOf', { n: index + 1, total: STEPS.length })}</span>
          <button type="button" className="icon-btn guide__close" onClick={onClose} aria-label={t('tutorial.skip')}>
            <Icon name="close" size={18} />
          </button>
        </div>
        <div className="guide__body">
          <span className="guide__icon" aria-hidden="true">
            <Icon name={step.icon} size={22} />
          </span>
          <div>
            <h3 id="guide-title">{t(step.titleKey)}</h3>
            <p>{t(step.bodyKey)}</p>
          </div>
        </div>

        {connectStep ? (
          <div className={`guide__status ${connected ? 'is-ok' : ''}`} role="status">
            <Icon name={connected ? 'check' : 'info'} size={15} />
            <span>{connected ? t('tutorial.connect.connected') : t('tutorial.connect.waiting')}</span>
          </div>
        ) : null}

        {offlineStep && !onOpenOfflineZone ? (
          <p className="guide__hint">{t('tutorial.offline.webNote')}</p>
        ) : null}
        {last ? <p className="guide__hint">{t('tutorial.reopenHint')}</p> : null}

        <div className="guide__dots" aria-hidden="true">
          {STEPS.map((_, dotIndex) => (
            <span key={dotIndex} className={`guide__dot ${dotIndex === index ? 'is-active' : ''}`} />
          ))}
        </div>

        <div className="guide__actions">
          {index > 0 ? (
            <button type="button" className="btn btn--secondary btn--sm" onClick={goBack}>
              {t('tutorial.back')}
            </button>
          ) : null}
          {connectStep && !connected ? (
            <button type="button" className="btn btn--ghost btn--sm" onClick={goNext}>
              {t('tutorial.connect.skip')}
            </button>
          ) : offlineStep ? (
            <>
              <button type="button" className="btn btn--secondary btn--sm" onClick={goNext}>
                {t('tutorial.offline.later')}
              </button>
              {onOpenOfflineZone ? (
                <button type="button" className="btn btn--primary btn--sm" onClick={onOpenOfflineZone}>
                  {t('tutorial.offline.choose')}
                </button>
              ) : (
                <button type="button" className="btn btn--primary btn--sm" onClick={goNext}>
                  {t('tutorial.next')}
                </button>
              )}
            </>
          ) : (
            <button type="button" className="btn btn--primary btn--sm" onClick={goNext} data-autofocus>
              {last ? t('tutorial.done') : t('tutorial.next')}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
