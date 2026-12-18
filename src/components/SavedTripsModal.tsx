import { useState } from 'react';
import type { SavedTrip } from '../types';
import { formatClockTime, formatDateShort, formatDuration, formatKm } from '../lib/format';
import { Icon } from './Icons';
import { Modal } from './Modal';

interface SavedTripsModalProps {
  trips: SavedTrip[];
  onOpen: (trip: SavedTrip) => void;
  onDelete: (id: string) => void;
  onClose: () => void;
}

export function SavedTripsModal({ trips, onOpen, onDelete, onClose }: SavedTripsModalProps) {
  const [pendingDelete, setPendingDelete] = useState<string | null>(null);

  return (
    <Modal
      title="Recorridos guardados"
      subtitle={
        trips.length === 0
          ? 'Se guardan en este dispositivo.'
          : `${trips.length} ${trips.length === 1 ? 'recorrido guardado' : 'recorridos guardados'} en este dispositivo.`
      }
      onClose={onClose}
      footer={
        <button type="button" className="btn btn--secondary" onClick={onClose}>
          Cerrar
        </button>
      }
    >
      {trips.length === 0 ? (
        <div className="empty-state">
          <span className="empty-state__icon" aria-hidden="true">
            <Icon name="bookmark" size={28} />
          </span>
          <h3>Todavía no guardaste ninguno</h3>
          <p>
            Cuando calcules un recorrido, tocá el marcador de la esquina o el botón Guardar recorrido. Vas a poder abrirlo
            cuando quieras, sin volver a calcularlo.
          </p>
        </div>
      ) : (
        <ul className="trips-list">
          {trips.map((trip) => {
            const option =
              trip.result.options.find((candidate) => candidate.id === trip.result.selectedOptionId) || trip.result.options[0];
            const feasible = option.feasible;
            const confirming = pendingDelete === trip.id;
            const savedDate = new Date(trip.savedAt);
            const today = new Date();
            const sameDay =
              savedDate.getDate() === today.getDate() &&
              savedDate.getMonth() === today.getMonth() &&
              savedDate.getFullYear() === today.getFullYear();
            return (
              <li key={trip.id} className="trip-item">
                {confirming ? (
                  <div className="trip-confirm" role="group" aria-label={`Confirmar eliminación de ${trip.name}`}>
                    <span>¿Quitar “{trip.name}”?</span>
                    <div className="trip-confirm__actions">
                      <button
                        type="button"
                        className="btn btn--danger btn--sm"
                        onClick={() => {
                          onDelete(trip.id);
                          setPendingDelete(null);
                        }}
                      >
                        Quitar
                      </button>
                      <button type="button" className="btn btn--secondary btn--sm" onClick={() => setPendingDelete(null)}>
                        Cancelar
                      </button>
                    </div>
                  </div>
                ) : (
                  <>
                    <button type="button" className="trip-main" onClick={() => onOpen(trip)}>
                      <span className="trip-date">
                        {sameDay ? 'Hoy' : formatDateShort(trip.savedAt)} · {formatClockTime(trip.savedAt)}
                      </span>
                      <span className="trip-name">{trip.name}</span>
                      <span className="trip-summary">
                        {formatDuration(option.timeS)} · {formatKm(option.distanceM)} ·{' '}
                        {feasible
                          ? `llegás con ${Math.round(Math.max(0, option.batteryEndPct))} % de batería`
                          : 'no alcanza la batería'}
                      </span>
                      <span className="trip-meta">
                        {trip.result.markers.length} puntos · tope {trip.result.settings.speedCapKmh} km/h · batería inicial{' '}
                        {trip.result.settings.batteryPct} %
                      </span>
                    </button>
                    <button
                      type="button"
                      className="icon-btn icon-btn--bordered trip-delete"
                      onClick={() => setPendingDelete(trip.id)}
                      aria-label={`Eliminar ${trip.name}`}
                      title="Eliminar"
                    >
                      <Icon name="trash" size={18} />
                    </button>
                  </>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </Modal>
  );
}
