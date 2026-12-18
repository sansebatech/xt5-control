import { useState, type FormEvent } from 'react';
import { formatDuration, formatKm } from '../lib/format';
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
      setError('Poné un nombre para encontrarlo después.');
      return;
    }
    const ok = onSave(trimmed);
    if (!ok) {
      setError('No pudimos guardarlo: el almacenamiento del navegador está lleno. Eliminá un recorrido viejo y probá de nuevo.');
    }
  };

  return (
    <Modal
      title="Guardar recorrido"
      subtitle="Queda en este dispositivo, listo para abrir cuando quieras."
      onClose={onClose}
      footer={
        <>
          <button type="button" className="btn btn--secondary" onClick={onClose}>
            Cancelar
          </button>
          <button type="submit" form="save-trip-form" className="btn btn--primary">
            Guardar recorrido
          </button>
        </>
      }
    >
      <form id="save-trip-form" className="save-form" onSubmit={handleSubmit} noValidate>
        <div className="field">
          <label htmlFor="trip-name">Nombre</label>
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
              ? `Llegás con ${Math.round(Math.max(0, summary.batteryEndPct))} % de batería`
              : 'No alcanza la batería'}
          </span>
        </div>
      </form>
    </Modal>
  );
}
