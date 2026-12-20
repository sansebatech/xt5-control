import { useEffect, useId, useState, type KeyboardEvent } from 'react';
import type { PlaceSuggestion } from '../types';
import { searchPlaces } from '../lib/geocoding';
import { t } from '../lib/i18n';
import { Icon } from './Icons';

interface MapSearchBoxProps {
  bias: { lon: number; lat: number };
  onPreview: (suggestion: PlaceSuggestion | null) => void;
  onUseDestination: (suggestion: PlaceSuggestion) => void;
}

export function MapSearchBox({ bias, onPreview, onUseDestination }: MapSearchBoxProps) {
  const inputId = useId();
  const listboxId = `${inputId}-listbox`;
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const [suggestions, setSuggestions] = useState<PlaceSuggestion[]>([]);
  const [loading, setLoading] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [selected, setSelected] = useState<PlaceSuggestion | null>(null);
  const [active, setActive] = useState(-1);

  useEffect(() => {
    if (!open || selected || query.trim().length < 2) {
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
        const results = await searchPlaces(query, { lon: bias.lon, lat: bias.lat }, controller.signal);
        if (controller.signal.aborted) return;
        setSuggestions(results);
        setActive(-1);
        setLoading(false);
      } catch (err) {
        if (controller.signal.aborted) return;
        if ((err as Error).name === 'AbortError') return;
        setSuggestions([]);
        setSearchError(t('wp.searchError'));
        setLoading(false);
      }
    }, 300);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [open, query, selected, bias.lon, bias.lat]);

  const clearPreview = () => {
    setSelected(null);
    onPreview(null);
  };

  const clearAll = () => {
    setQuery('');
    setOpen(false);
    setSuggestions([]);
    setSearchError(null);
    setActive(-1);
    clearPreview();
  };

  const choose = (suggestion: PlaceSuggestion) => {
    setSelected(suggestion);
    setQuery(suggestion.label);
    setOpen(false);
    setSuggestions([]);
    setActive(-1);
    onPreview(suggestion);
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
      if (!selected && open && suggestions.length > 0) {
        event.preventDefault();
        choose(suggestions[active >= 0 ? active : 0]);
      } else if (selected) {
        event.preventDefault();
        onUseDestination(selected);
      }
    } else if (event.key === 'Escape') {
      if (selected) {
        clearPreview();
      } else if (open) {
        setOpen(false);
      }
    }
  };

  const showDropdown = open && !selected && query.trim().length >= 2;

  return (
    <div className="apk-map-search">
      <div className="apk-map-search__field">
        <Icon name="search" size={17} />
        <input
          id={inputId}
          type="text"
          value={query}
          placeholder={t('mapSearch.placeholder')}
          aria-label={t('mapSearch.aria')}
          autoComplete="off"
          spellCheck={false}
          enterKeyHint="search"
          role="combobox"
          aria-expanded={showDropdown}
          aria-controls={listboxId}
          aria-autocomplete="list"
          aria-activedescendant={showDropdown && active >= 0 ? `${listboxId}-opt-${active}` : undefined}
          onChange={(event) => {
            setQuery(event.target.value);
            setOpen(true);
            if (selected) clearPreview();
          }}
          onFocus={() => {
            if (!selected && query.trim().length >= 2) setOpen(true);
          }}
          onKeyDown={handleKeyDown}
        />
        {query ? (
          <button
            type="button"
            className="apk-map-search__clear"
            onClick={clearAll}
            aria-label={t('mapSearch.clear')}
            title={t('mapSearch.clear')}
          >
            <Icon name="close" size={16} />
          </button>
        ) : null}
      </div>

      {showDropdown ? (
        <div className="apk-map-search__suggestions" id={listboxId} role="listbox" aria-label={t('wp.resultsAria')}>
          {loading ? <div className="suggestion-status">{t('wp.searching')}</div> : null}
          {!loading && searchError ? <div className="suggestion-status suggestion-status--error">{searchError}</div> : null}
          {!loading && !searchError && suggestions.length === 0 ? (
            <div className="suggestion-status">{t('wp.noResults')}</div>
          ) : null}
          {!loading && !searchError
            ? suggestions.map((suggestion, index) => (
                <button
                  key={suggestion.id}
                  id={`${listboxId}-opt-${index}`}
                  type="button"
                  role="option"
                  aria-selected={index === active}
                  className={`apk-map-search__item ${index === active ? 'is-active' : ''}`}
                  onClick={() => choose(suggestion)}
                  onMouseEnter={() => setActive(index)}
                >
                  <Icon name="pin" size={15} />
                  <span>{suggestion.label}</span>
                </button>
              ))
            : null}
        </div>
      ) : null}

      {selected ? (
        <div className="apk-map-search__card">
          <div className="apk-map-search__picked">
            <Icon name="pin" size={16} />
            <span>{selected.label}</span>
          </div>
          <div className="apk-map-search__actions">
            <button
              type="button"
              className="apk-btn apk-btn--primary apk-btn--small"
              onClick={() => onUseDestination(selected)}
            >
              {t('mapSearch.useDestination')}
            </button>
            <button type="button" className="apk-btn apk-btn--line apk-btn--small" onClick={clearPreview}>
              {t('common.cancel')}
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
