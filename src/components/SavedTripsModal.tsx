import { useState } from 'react';
import type { SavedTrip } from '../types';
import { formatClockTime, formatDateShort, formatDuration, formatKm } from '../lib/format';
import { t } from '../lib/i18n';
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
      title={t('saved.title')}
      subtitle={
        trips.length === 0
          ? t('saved.subtitleEmpty')
          : t('saved.subtitleCount', { count: trips.length, s: trips.length === 1 ? '' : 's' })
      }
      onClose={onClose}
      footer={
        <button type="button" className="btn btn--secondary" onClick={onClose}>
          {t('common.close')}
        </button>
      }
    >
      {trips.length === 0 ? (
        <div className="empty-state">
          <span className="empty-state__icon" aria-hidden="true">
            <Icon name="bookmark" size={28} />
          </span>
          <h3>{t('saved.emptyTitle')}</h3>
          <p>{t('saved.emptyText')}</p>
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
                  <div className="trip-confirm" role="group" aria-label={t('saved.confirmAria', { name: trip.name })}>
                    <span>{t('saved.confirmText', { name: trip.name })}</span>
                    <div className="trip-confirm__actions">
                      <button
                        type="button"
                        className="btn btn--danger btn--sm"
                        onClick={() => {
                          onDelete(trip.id);
                          setPendingDelete(null);
                        }}
                      >
                        {t('saved.remove')}
                      </button>
                      <button type="button" className="btn btn--secondary btn--sm" onClick={() => setPendingDelete(null)}>
                        {t('common.cancel')}
                      </button>
                    </div>
                  </div>
                ) : (
                  <>
                    <button type="button" className="trip-main" onClick={() => onOpen(trip)}>
                      <span className="trip-date">
                        {sameDay ? t('saved.today') : formatDateShort(trip.savedAt)} · {formatClockTime(trip.savedAt)}
                      </span>
                      <span className="trip-name">{trip.name}</span>
                      <span className="trip-summary">
                        {formatDuration(option.timeS)} · {formatKm(option.distanceM)} ·{' '}
                        {feasible
                          ? t('res.arriveWith', { pct: Math.round(Math.max(0, option.batteryEndPct)) })
                          : t('res.noBattery')}
                      </span>
                      <span className="trip-meta">
                        {t('saved.meta', {
                          points: trip.result.markers.length,
                          cap: trip.result.settings.speedCapKmh,
                          battery: trip.result.settings.batteryPct,
                        })}
                      </span>
                    </button>
                    <button
                      type="button"
                      className="icon-btn icon-btn--bordered trip-delete"
                      onClick={() => setPendingDelete(trip.id)}
                      aria-label={t('saved.deleteAria', { name: trip.name })}
                      title={t('saved.deleteTitle')}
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
