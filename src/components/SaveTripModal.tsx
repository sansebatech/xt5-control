import { useState, type FormEvent } from 'react';
import { formatDuration, formatKm } from '../lib/format';
import { t } from '../lib/i18n';
import { Modal } from './Modal';

interface SaveTripModalProps {
  defaultName: string;
  summary: { timeS: number; distanceM: number; batteryEndPct: number; feasible: boolean };
  onSave: (name: string) => boolean;
  onClose: () => void;
}

export function SaveTripModal({ defaultName, summary, onSave, onClose }: SaveTripModalProps) {
  const [name, setName] = useState(defaultName);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) {
      setError(t('savetrip.nameError'));
      return;
    }
    const ok = onSave(trimmed);
    if (!ok) {
      setError(t('savetrip.storageError'));
    }
  };

  return (
    <Modal
      title={t('savetrip.title')}
      subtitle={t('savetrip.subtitle')}
      onClose={onClose}
      footer={
        <>
          <button type="button" className="btn btn--secondary" onClick={onClose}>
            {t('common.cancel')}
          </button>
          <button type="submit" form="save-trip-form" className="btn btn--primary">
            {t('res.save')}
          </button>
        </>
      }
    >
      <form id="save-trip-form" className="save-form" onSubmit={handleSubmit} noValidate>
        <div className="field">
          <label htmlFor="trip-name">{t('savetrip.name')}</label>
          <input
            id="trip-name"
            className={`text-input ${error ? 'has-error' : ''}`}
            type="text"
            value={name}
            maxLength={64}
            data-autofocus
            autoComplete="off"
            aria-invalid={error ? true : undefined}
            aria-describedby={error ? 'trip-name-error' : undefined}
            onChange={(event) => {
              setName(event.target.value);
              if (error) setError(null);
            }}
          />
          {error ? (
            <p className="field-error" id="trip-name-error" role="alert">
              {error}
            </p>
          ) : null}
        </div>
        <div className="save-summary">
          <span>{formatDuration(summary.timeS)}</span>
          <span>{formatKm(summary.distanceM)}</span>
          <span>
            {summary.feasible
              ? t('savetrip.arriveWith', { pct: Math.round(Math.max(0, summary.batteryEndPct)) })
              : t('savetrip.notEnough')}
          </span>
        </div>
      </form>
    </Modal>
  );
}
