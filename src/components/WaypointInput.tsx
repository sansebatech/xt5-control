import { useEffect, useId, useState, type KeyboardEvent } from 'react';
import type { PlaceSuggestion, Waypoint } from '../types';
import { searchPlaces } from '../lib/geocoding';
import { Icon } from './Icons';

interface WaypointInputProps {
  waypoint: Waypoint;
  role: 'start' | 'end' | 'stop';
  index: number;
  bias: { lon: number; lat: number };
  disabled?: boolean;
  error?: string;
  showRemove: boolean;
  canMoveUp: boolean;
  canMoveDown: boolean;
  onTextChange: (text: string) => void;
  onResolve: (suggestion: PlaceSuggestion) => void;
  onPickOnMap: () => void;
  onLocate?: () => Promise<void>;
  onMove: (direction: -1 | 1) => void;
  onRemove: () => void;
}

function badgeText(role: WaypointInputProps['role'], index: number): string {
  if (role === 'start') return 'A';
  if (role === 'end') return 'B';
  return String(index);
}

function placeholderFor(role: WaypointInputProps['role'], index: number): string {
  if (role === 'start') return '¿Dónde arrancás?';
  if (role === 'end') return '¿A dónde vas?';
  return `Parada ${index}`;
}

export function WaypointInput({
  waypoint,
  role,
  index,
  bias,
  disabled = false,
  error,
  showRemove,
  canMoveUp,
  canMoveDown,
  onTextChange,
  onResolve,
  onPickOnMap,
  onLocate,
  onMove,
  onRemove,
}: WaypointInputProps) {
  const inputId = useId();
  const listboxId = `${inputId}-listbox`;
  const errorId = `${inputId}-error`;
  const [open, setOpen] = useState(false);
  const [suggestions, setSuggestions] = useState<PlaceSuggestion[]>([]);
  const [loading, setLoading] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [active, setActive] = useState(-1);
  const [locating, setLocating] = useState(false);
  const resolved = waypoint.lon !== null && waypoint.lat !== null;
  const query = waypoint.label.trim();
  const badge = badgeText(role, index);

  useEffect(() => {
    if (!open || resolved || query.length < 2) {
      setSuggestions([]);
      setLoading(false);
      setSearchError(null);
      setActive(-1);
      return;
    }
    const controller = new AbortController();
    setLoading(true);
    setSearchError(null);
    const timer = window.setTimeout(async () => {
      try {
        const results = await searchPlaces(query, bias, controller.signal);
        if (controller.signal.aborted) return;
        setSuggestions(results);
        setActive(-1);
        setLoading(false);
      } catch (err) {
        if (controller.signal.aborted) return;
        if ((err as Error).name === 'AbortError') return;
        setSuggestions([]);
        setSearchError('No pudimos buscar. Probá de nuevo o marcalo en el mapa.');
        setLoading(false);
      }
    }, 300);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [open, resolved, query, bias]);

  useEffect(() => {
    if (resolved) setOpen(false);
  }, [resolved]);

  const choose = (suggestion: PlaceSuggestion) => {
    onResolve(suggestion);
    setOpen(false);
    setSuggestions([]);
    setActive(-1);
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'ArrowDown') {
      if (suggestions.length === 0) return;
      event.preventDefault();
      setOpen(true);
      setActive((prev) => (prev + 1) % suggestions.length);
    } else if (event.key === 'ArrowUp') {
      if (suggestions.length === 0) return;
      event.preventDefault();
      setOpen(true);
      setActive((prev) => (prev <= 0 ? suggestions.length - 1 : prev - 1));
    } else if (event.key === 'Enter') {
      if (open && suggestions.length > 0) {
        event.preventDefault();
        choose(suggestions[active >= 0 ? active : 0]);
      }
    } else if (event.key === 'Escape') {
      if (open) {
        event.preventDefault();
        setOpen(false);
      }
    }
  };

  const handleLocate = async () => {
    if (!onLocate || locating) return;
    setLocating(true);
    try {
      await onLocate();
    } finally {
      setLocating(false);
    }
  };

  const showDropdown = open && !resolved && query.length >= 2;

  return (
    <div className={`waypoint-row waypoint-row--${role}`} data-role={role}>
      <div className={`waypoint-badge waypoint-badge--${role}`} aria-hidden="true">
        {badge}
      </div>
      <div className="wp-field">
        <div className={`wp-input-wrap ${error ? 'has-error' : ''} ${resolved ? 'is-resolved' : ''}`}>
          <input
            id={inputId}
            className="wp-input"
            type="text"
            value={waypoint.label}
            placeholder={placeholderFor(role, index)}
            autoComplete="off"
            spellCheck={false}
            disabled={disabled}
            role="combobox"
            aria-expanded={showDropdown}
            aria-controls={listboxId}
            aria-autocomplete="list"
            aria-activedescendant={showDropdown && active >= 0 ? `${listboxId}-opt-${active}` : undefined}
            aria-invalid={error ? true : undefined}
            aria-describedby={error ? errorId : undefined}
            aria-label={
              role === 'start' ? 'Punto de partida' : role === 'end' ? 'Destino' : `Parada ${index}`
            }
            onChange={(event) => {
              setOpen(true);
              onTextChange(event.target.value);
            }}
            onFocus={() => {
              if (!resolved && query.length >= 2) setOpen(true);
            }}
            onKeyDown={handleKeyDown}
          />
          <div className="wp-suffix">
            {resolved ? (
              <span className="wp-resolved" title="Ubicación lista" aria-label="Ubicación lista">
                <Icon name="check" size={14} strokeWidth={2.6} />
              </span>
            ) : null}
            {onLocate ? (
              <button
                type="button"
                className={`wp-icon-btn ${locating ? 'is-busy' : ''}`}
                onClick={handleLocate}
                disabled={disabled || locating}
                aria-label="Usar mi ubicación actual como partida"
                title="Usar mi ubicación"
              >
                <Icon name="gps" size={18} />
              </button>
            ) : null}
            <button
              type="button"
              className="wp-icon-btn"
              onClick={onPickOnMap}
              disabled={disabled}
              aria-label={`Elegir ${role === 'start' ? 'el punto de partida' : role === 'end' ? 'el destino' : `la parada ${index}`} en el mapa`}
              title="Elegir en el mapa"
            >
              <Icon name="pin" size={18} />
            </button>
          </div>
        </div>

        {showDropdown ? (
          <div className="suggestions" id={listboxId} role="listbox" aria-label="Resultados de búsqueda">
            {loading ? <div className="suggestion-status">Buscando lugares...</div> : null}
            {!loading && searchError ? <div className="suggestion-status suggestion-status--error">{searchError}</div> : null}
            {!loading && !searchError && suggestions.length === 0 ? (
              <div className="suggestion-status">No encontramos ese lugar. Probá con calle y localidad.</div>
            ) : null}
            {!loading && !searchError
              ? suggestions.map((suggestion, i) => (
                  <button
                    key={suggestion.id}
                    id={`${listboxId}-opt-${i}`}
                    type="button"
                    role="option"
                    aria-selected={i === active}
                    className={`suggestion ${i === active ? 'is-active' : ''}`}
                    onClick={() => choose(suggestion)}
                    onMouseEnter={() => setActive(i)}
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
        {error ? (
          <p className="field-error" id={errorId} role="alert">
            {error}
          </p>
        ) : null}
      </div>
      <div className="waypoint-actions">
        {showRemove || canMoveUp || canMoveDown ? (
          <>
            {canMoveUp ? (
              <button
                type="button"
                className="wp-action-btn"
                onClick={() => onMove(-1)}
                disabled={disabled}
                aria-label={`Subir ${role === 'stop' ? `parada ${index}` : 'punto'}`}
                title="Subir"
              >
                <Icon name="chevronUp" size={18} />
              </button>
            ) : null}
            {canMoveDown ? (
              <button
                type="button"
                className="wp-action-btn"
                onClick={() => onMove(1)}
                disabled={disabled}
                aria-label={`Bajar ${role === 'stop' ? `parada ${index}` : 'punto'}`}
                title="Bajar"
              >
                <Icon name="chevronDown" size={18} />
              </button>
            ) : null}
            {showRemove ? (
              <button
                type="button"
                className="wp-action-btn wp-action-btn--remove"
                onClick={onRemove}
                disabled={disabled}
                aria-label={`Quitar ${role === 'stop' ? `parada ${index}` : role === 'end' ? 'destino' : 'punto de partida'}`}
                title="Quitar"
              >
                <Icon name="close" size={17} />
              </button>
            ) : null}
          </>
        ) : null}
      </div>
    </div>
  );
}
