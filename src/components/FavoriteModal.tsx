import { useEffect, useState, type FormEvent } from 'react';
import type { PlaceSuggestion } from '../types';
import { reverseGeocode, searchPlaces } from '../lib/geocoding';
import { t } from '../lib/i18n';
import type { FavoriteInput, FavoriteKind, FavoritePlace } from '../lib/places';
import { Icon } from './Icons';
import { Modal } from './Modal';

export interface FavoritePickDraft {
  favoriteId?: string;
  label: string;
  kind: FavoriteKind;
  address: string;
}

interface FavoriteModalProps {
  favorite: FavoritePlace | null;
  defaultKind?: FavoriteKind;
  bias: { lon: number; lat: number };
  onSave: (input: FavoriteInput, existingId?: string) => void;
  onPickOnMap: (draft: FavoritePickDraft) => void;
  onDelete?: (id: string) => void;
  onClose: () => void;
}

function currentPosition(): Promise<{ lon: number; lat: number }> {
  return new Promise((resolve, reject) => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      reject(new Error(t('home.locNoDevice')));
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (position) => {
        resolve({
          lon: Number(position.coords.longitude.toFixed(6)),
          lat: Number(position.coords.latitude.toFixed(6)),
        });
      },
      (error) => {
        if (error.code === 1) reject(new Error(t('home.locDenied')));
        else if (error.code === 2) reject(new Error(t('home.locNoSignal')));
        else reject(new Error(t('home.locTimeout')));
      },
      { enableHighAccuracy: true, timeout: 9000, maximumAge: 30000 },
    );
  });
}

export function FavoriteModal({
  favorite,
  defaultKind = 'custom',
  bias,
  onSave,
  onPickOnMap,
  onDelete,
  onClose,
}: FavoriteModalProps) {
  const initialKind: FavoriteKind = favorite?.kind ?? defaultKind;
  const [kind, setKind] = useState<FavoriteKind>(initialKind);
  const [label, setLabel] = useState(
    favorite?.label ?? (initialKind === 'home' ? t('fav.home') : initialKind === 'work' ? t('fav.work') : ''),
  );
  const [labelTouched, setLabelTouched] = useState(Boolean(favorite));
  const [address, setAddress] = useState(favorite?.address ?? '');
  const [coords, setCoords] = useState<{ lon: number; lat: number } | null>(
    favorite ? { lon: favorite.lon, lat: favorite.lat } : null,
  );
  const [formError, setFormError] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [suggestions, setSuggestions] = useState<PlaceSuggestion[]>([]);
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [locating, setLocating] = useState(false);
  const [locError, setLocError] = useState<string | null>(null);

  const title = favorite ? t('fav.editTitle') : kind === 'home' ? t('fav.saveTitle') : t('fav.saveTitleGeneric');
  const placeholderName = kind === 'home' ? t('fav.home') : kind === 'work' ? t('fav.work') : t('fav.namePlaceholder');

  useEffect(() => {
    const q = query.trim();
    if (q.length < 2) {
      setSuggestions([]);
      setSearching(false);
      setSearchError(null);
      return undefined;
    }
    const controller = new AbortController();
    setSearching(true);
    setSearchError(null);
    const timer = window.setTimeout(async () => {
      try {
        const results = await searchPlaces(q, bias, controller.signal);
        if (controller.signal.aborted) return;
        setSuggestions(results);
        setSearching(false);
      } catch (error) {
        if (controller.signal.aborted || (error as Error).name === 'AbortError') return;
        setSuggestions([]);
        setSearchError(t('fav.searchErrors'));
        setSearching(false);
      }
    }, 250);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [query, bias]);

  const chooseSuggestion = (suggestion: PlaceSuggestion) => {
    setCoords({ lon: suggestion.lon, lat: suggestion.lat });
    setAddress(suggestion.label);
    if (!labelTouched || !label.trim()) {
      setLabel(kind === 'custom' ? suggestion.shortLabel || suggestion.label : label || t('fav.custom'));
    }
    setQuery('');
    setSuggestions([]);
    setFormError(null);
  };

  const handleCurrent = async () => {
    if (locating) return;
    setLocError(null);
    setLocating(true);
    try {
      const position = await currentPosition();
      let resolvedAddress = t('fav.coordsLabel', { lat: position.lat.toFixed(4), lon: position.lon.toFixed(4) });
      try {
        const resolved = await reverseGeocode(position.lon, position.lat);
        if (resolved) resolvedAddress = resolved;
      } catch {
        // Queda la etiqueta con coordenadas.
      }
      setCoords(position);
      setAddress(resolvedAddress);
      if (!labelTouched || !label.trim()) {
        setLabel(kind === 'home' ? t('fav.home') : kind === 'work' ? t('fav.work') : label || t('fav.custom'));
      }
      setFormError(null);
    } catch (error) {
      setLocError(error instanceof Error ? error.message : t('home.locError'));
    } finally {
      setLocating(false);
    }
  };

  const handleKindChange = (next: FavoriteKind) => {
    setKind(next);
    if (!labelTouched || !label.trim() || label === t('fav.home') || label === t('fav.work')) {
      setLabel(next === 'home' ? t('fav.home') : next === 'work' ? t('fav.work') : '');
    }
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const cleanLabel = label.trim() || (kind === 'home' ? t('fav.home') : kind === 'work' ? t('fav.work') : '');
    if (!cleanLabel) {
      setFormError(t('fav.nameRequired'));
      return;
    }
    if (!coords) {
      setFormError(t('fav.gpsMaybe'));
      return;
    }
    onSave(
      {
        label: cleanLabel,
        address: address.trim() || cleanLabel,
        lon: coords.lon,
        lat: coords.lat,
        kind,
      },
      favorite?.id,
    );
  };

  return (
    <Modal
      title={title}
      subtitle={t('fav.saveSubtitle')}
      onClose={onClose}
      footer={
        <>
          {favorite && onDelete ? (
            <button
              type="button"
              className="btn btn--secondary home-modal__delete"
              onClick={() => onDelete(favorite.id)}
            >
              <Icon name="trash" size={16} />
              {t('fav.remove')}
            </button>
          ) : null}
          <button type="button" className="btn btn--secondary" onClick={onClose}>
            {t('common.cancel')}
          </button>
          <button type="submit" form="favorite-form" className="btn btn--primary">
            {t('common.save')}
          </button>
        </>
      }
    >
      <form id="favorite-form" className="home-modal" onSubmit={handleSubmit} noValidate>
        {favorite || coords ? (
          <div className="home-current">
            <div>
              <span className="home-current__kicker">{t('fav.savedKicker')}</span>
              <strong>{address || label || t('fav.custom')}</strong>
              {coords ? (
                <small>
                  {coords.lat.toFixed(5)}, {coords.lon.toFixed(5)}
                </small>
              ) : null}
            </div>
          </div>
        ) : null}

        <div className="cc-field">
          <label htmlFor="fav-name">{t('fav.nameLabel')}</label>
          <div className="cc-input-wrap">
            <input
              id="fav-name"
              type="text"
              value={label}
              maxLength={40}
              placeholder={placeholderName}
              data-autofocus
              autoComplete="off"
              onChange={(event) => {
                setLabel(event.target.value);
                setLabelTouched(true);
                if (formError) setFormError(null);
              }}
            />
          </div>
        </div>

        <div className="cc-field">
          <span className="cc-field__label">{t('fav.kindLabel')}</span>
          <div className="apk-segmented" role="group" aria-label={t('fav.kindLabel')}>
            {(['home', 'work', 'custom'] as FavoriteKind[]).map((option) => (
              <button
                key={option}
                type="button"
                className={kind === option ? 'is-active' : ''}
                onClick={() => handleKindChange(option)}
              >
                {option === 'home' ? t('fav.kindHome') : option === 'work' ? t('fav.kindWork') : t('fav.kindCustom')}
              </button>
            ))}
          </div>
        </div>

        <div className="home-options">
          <button
            type="button"
            className="btn btn--secondary home-option-btn"
            onClick={() =>
              onPickOnMap({
                favoriteId: favorite?.id,
                label: label.trim() || (kind === 'home' ? t('fav.home') : kind === 'work' ? t('fav.work') : t('fav.custom')),
                kind,
                address: address.trim(),
              })
            }
          >
            <Icon name="pin" size={18} />
            {t('fav.pickOnMap')}
          </button>
          <button
            type="button"
            className="btn btn--secondary home-option-btn"
            onClick={() => void handleCurrent()}
            disabled={locating}
          >
            <Icon name="gps" size={18} />
            {locating ? t('fav.locating') : t('fav.useCurrent')}
          </button>
        </div>
        {locError ? (
          <p className="field-error" role="alert">
            <Icon name="warning" size={16} />
            <span>{locError}</span>
          </p>
        ) : null}
        {formError ? (
          <p className="field-error" role="alert">
            <Icon name="warning" size={16} />
            <span>{formError}</span>
          </p>
        ) : null}

        <div className="home-search">
          <label htmlFor="fav-search-input">{t('fav.searchLabel')}</label>
          <div className="cc-input-wrap">
            <input
              id="fav-search-input"
              type="text"
              value={query}
              placeholder={t('fav.searchPlaceholder')}
              autoComplete="off"
              spellCheck={false}
              onChange={(event) => setQuery(event.target.value)}
            />
          </div>
          {query.trim().length >= 2 ? (
            <div className="suggestions home-suggestions" role="listbox" aria-label={t('fav.searchAria', { label: title })}>
              {searching ? <div className="suggestion-status">{t('fav.searchingPlaces')}</div> : null}
              {!searching && searchError ? <div className="suggestion-status suggestion-status--error">{searchError}</div> : null}
              {!searching && !searchError && suggestions.length === 0 ? (
                <div className="suggestion-status">{t('fav.noResults')}</div>
              ) : null}
              {!searching && !searchError
                ? suggestions.map((suggestion) => (
                    <button
                      key={suggestion.id}
                      type="button"
                      role="option"
                      aria-selected={false}
                      className="suggestion"
                      onClick={() => chooseSuggestion(suggestion)}
                    >
                      <span className="suggestion__icon" aria-hidden="true">
                        <Icon name="pin" size={16} />
                      </span>
                      <span className="suggestion__text">{suggestion.label}</span>
                    </button>
                  ))
                : null}
            </div>
          ) : null}
        </div>
        <p className="cc-hint">{t('fav.offlineHint')}</p>
      </form>
    </Modal>
  );
}
