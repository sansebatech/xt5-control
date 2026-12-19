import { useEffect, useState } from 'react';
import type { PlaceSuggestion } from '../types';
import { reverseGeocode, searchPlaces } from '../lib/geocoding';
import type { HomeLocation } from '../lib/offlineMode';
import { Icon } from './Icons';
import { Modal } from './Modal';

interface HomeModalProps {
  home: HomeLocation | null;
  bias: { lon: number; lat: number };
  onSave: (home: HomeLocation) => void;
  onPickOnMap: () => void;
  onClear: () => void;
  onClose: () => void;
}

function currentPosition(): Promise<{ lon: number; lat: number }> {
  return new Promise((resolve, reject) => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      reject(new Error('Este dispositivo no permite obtener la ubicación.'));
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
        if (error.code === 1) reject(new Error('No diste permiso de ubicación. Elegí Casa en el mapa o buscando la dirección.'));
        else if (error.code === 2) reject(new Error('Sin señal GPS. Salí a un lugar despejado o elegí Casa en el mapa.'));
        else reject(new Error('El GPS tardó demasiado. Probá de nuevo o elegí Casa en el mapa.'));
      },
      { enableHighAccuracy: true, timeout: 9000, maximumAge: 30000 },
    );
  });
}

export function HomeModal({ home, bias, onSave, onPickOnMap, onClear, onClose }: HomeModalProps) {
  const [query, setQuery] = useState('');
  const [suggestions, setSuggestions] = useState<PlaceSuggestion[]>([]);
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [locating, setLocating] = useState(false);
  const [locError, setLocError] = useState<string | null>(null);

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
        setSearchError('No pudimos buscar. Probá de nuevo o elegí Casa en el mapa.');
        setSearching(false);
      }
    }, 250);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [query, bias]);

  const saveSuggestion = (suggestion: PlaceSuggestion) => {
    onSave({
      label: suggestion.label,
      name: suggestion.shortLabel || 'Casa',
      lon: suggestion.lon,
      lat: suggestion.lat,
    });
  };

  const handleCurrent = async () => {
    if (locating) return;
    setLocError(null);
    setLocating(true);
    try {
      const coords = await currentPosition();
      let label = `Casa (${coords.lat.toFixed(4)}, ${coords.lon.toFixed(4)})`;
      try {
        const resolved = await reverseGeocode(coords.lon, coords.lat);
        if (resolved) label = `Casa · ${resolved}`;
      } catch {
        // Queda la etiqueta con coordenadas.
      }
      onSave({ label, name: 'Casa', lon: coords.lon, lat: coords.lat });
    } catch (error) {
      setLocError(error instanceof Error ? error.message : 'No pudimos obtener la ubicación.');
    } finally {
      setLocating(false);
    }
  };

  return (
    <Modal
      title="Guardar tu Casa"
      subtitle="Queda guardada en este teléfono. Después, desde el Garaje, tocás “Volver a casa” y la app arma el recorrido sin internet."
      onClose={onClose}
    >
      <div className="home-modal">
        {home ? (
          <div className="home-current">
            <div>
              <span className="home-current__kicker">Casa guardada</span>
              <strong>{home.label}</strong>
              <small>
                {home.lat.toFixed(5)}, {home.lon.toFixed(5)}
              </small>
            </div>
            <button type="button" className="text-btn home-current__clear" onClick={onClear}>
              <Icon name="trash" size={15} />
              Quitar
            </button>
          </div>
        ) : null}

        <div className="home-options">
          <button type="button" className="btn btn--secondary home-option-btn" onClick={onPickOnMap}>
            <Icon name="pin" size={18} />
            Elegir en el mapa de Tandil
          </button>
          <button
            type="button"
            className="btn btn--secondary home-option-btn"
            onClick={() => void handleCurrent()}
            disabled={locating}
          >
            <Icon name="gps" size={18} />
            {locating ? 'Buscando señal GPS…' : 'Usar mi ubicación actual'}
          </button>
        </div>
        {locError ? (
          <p className="field-error" role="alert">
            <Icon name="warning" size={16} />
            <span>{locError}</span>
          </p>
        ) : null}

        <div className="home-search">
          <label htmlFor="home-search-input">O buscá una calle o lugar de Tandil</label>
          <div className="cc-input-wrap">
            <input
              id="home-search-input"
              type="text"
              value={query}
              placeholder="Ej.: Avenida España, Plaza Independencia…"
              autoComplete="off"
              spellCheck={false}
              onChange={(event) => setQuery(event.target.value)}
            />
          </div>
          {query.trim().length >= 2 ? (
            <div className="suggestions home-suggestions" role="listbox" aria-label="Resultados para Casa">
              {searching ? <div className="suggestion-status">Buscando lugares…</div> : null}
              {!searching && searchError ? <div className="suggestion-status suggestion-status--error">{searchError}</div> : null}
              {!searching && !searchError && suggestions.length === 0 ? (
                <div className="suggestion-status">No encontramos ese lugar en Tandil. Probalo en el mapa.</div>
              ) : null}
              {!searching && !searchError
                ? suggestions.map((suggestion) => (
                    <button
                      key={suggestion.id}
                      type="button"
                      role="option"
                      aria-selected={false}
                      className="suggestion"
                      onClick={() => saveSuggestion(suggestion)}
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
        <p className="cc-hint">
          Funciona sin internet: el índice de calles y lugares de Tandil está incluido en la app.
        </p>
      </div>
    </Modal>
  );
}
