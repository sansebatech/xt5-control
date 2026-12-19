import { t } from '../../lib/i18n';
import type { FavoritePlace } from '../../lib/places';
import { Icon } from '../Icons';

interface ApkFavoritesCardProps {
  favorites: FavoritePlace[];
  onAdd: () => void;
  onEdit: (favorite: FavoritePlace) => void;
  onDelete: (id: string) => void;
}

export function ApkFavoritesCard({ favorites, onAdd, onEdit, onDelete }: ApkFavoritesCardProps) {
  return (
    <section className="apk-settings-card" id="apk-fav-card">
      <div className="apk-settings-card__head">
        <h3>{t('fav.headingGeneric')}</h3>
        <button type="button" className="apk-text-btn" onClick={onAdd}>
          {t('fav.add')}
        </button>
      </div>
      {favorites.length === 0 ? (
        <p className="apk-settings-hint">{t('fav.noFavorites')}</p>
      ) : (
        <ul className="apk-fav-list">
          {favorites.map((fav) => (
            <li key={fav.id}>
              <span className="apk-fav-list__icon" aria-hidden="true">
                <Icon name={fav.kind === 'home' ? 'home' : fav.kind === 'work' ? 'briefcase' : 'pin'} size={17} />
              </span>
              <span className="apk-fav-list__text">
                <b>{fav.label}</b>
                <small>{fav.address}</small>
              </span>
              <button
                type="button"
                className="apk-text-btn"
                onClick={() => onEdit(fav)}
                aria-label={t('fav.renameAria', { name: fav.label })}
              >
                {t('common.edit')}
              </button>
              <button
                type="button"
                className="apk-text-btn apk-text-btn--danger"
                onClick={() => onDelete(fav.id)}
                aria-label={t('fav.deleteAria', { name: fav.label })}
              >
                <Icon name="trash" size={15} />
              </button>
            </li>
          ))}
        </ul>
      )}
      <p className="apk-settings-hint">{t('fav.offlineHint')}</p>
    </section>
  );
}
