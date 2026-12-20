import { t } from '../../lib/i18n';
import { BrandMark } from '../Icons';
import { Modal } from '../Modal';

interface ApkWhatsNewModalProps {
  version: string;
  title: string;
  changes: string[];
  date?: string;
  mode: 'installed' | 'update';
  onClose: () => void;
  onOpenChangelog?: () => void;
  onDownload?: () => void;
}

export function ApkWhatsNewModal({
  version,
  title,
  changes,
  date,
  mode,
  onClose,
  onOpenChangelog,
  onDownload,
}: ApkWhatsNewModalProps) {
  const cleanVersion = String(version || '').replace(/^v/i, '');
  const heading =
    mode === 'update'
      ? t('whatsNew.updateTitle', { version: cleanVersion })
      : t('whatsNew.title', { version: cleanVersion });
  const subtitle =
    mode === 'update' ? t('whatsNew.updateSubtitle') : t('whatsNew.installedSubtitle');

  return (
    <Modal
      title={heading}
      subtitle={subtitle}
      onClose={onClose}
      footer={
        <>
          {onOpenChangelog ? (
            <button type="button" className="btn btn--secondary" onClick={onOpenChangelog}>
              {t('whatsNew.changelog')}
            </button>
          ) : null}
          {mode === 'update' ? (
            <>
              <button type="button" className="btn btn--secondary" onClick={onClose}>
                {t('whatsNew.later')}
              </button>
              {onDownload ? (
                <button type="button" className="btn btn--primary" data-autofocus onClick={onDownload}>
                  {t('whatsNew.download', { version: cleanVersion })}
                </button>
              ) : null}
            </>
          ) : (
            <button type="button" className="btn btn--primary" data-autofocus onClick={onClose}>
              {t('whatsNew.done')}
            </button>
          )}
        </>
      }
    >
      <div className="whats-new">
        <div className="whats-new__hero">
          <BrandMark size={56} />
          <div>
            <span className="whats-new__version">v{cleanVersion}</span>
            {title ? <strong>{title}</strong> : null}
            {date ? <small>{date}</small> : null}
          </div>
        </div>
        {changes.length > 0 ? (
          <ul className="whats-new__list">
            {changes.map((change, index) => (
              <li key={index}>{change}</li>
            ))}
          </ul>
        ) : (
          <p className="whats-new__empty">{t('whatsNew.noNotes')}</p>
        )}
        <p className="whats-new__hint">{t('whatsNew.hint')}</p>
      </div>
    </Modal>
  );
}
