import type { PlaceSuggestion, PlanDraft, PreferredPreference, ScooterSettings, Waypoint } from '../types';
import { PREFERENCE_CONFIG, PREFERENCE_ORDER } from '../lib/brouter';
import { t } from '../lib/i18n';
import type { FavoritePlace } from '../lib/places';
import { Icon } from './Icons';
import { ScooterControls } from './ScooterControls';
import { WaypointInput } from './WaypointInput';

const MAX_WAYPOINTS = 10;

interface PlanningPanelProps {
  draft: PlanDraft;
  settings: ScooterSettings;
  bias: { lon: number; lat: number };
  errors: Record<string, string>;
  formError: string | null;
  loading: boolean;
  onTextChange: (index: number, text: string) => void;
  onResolve: (index: number, suggestion: PlaceSuggestion) => void;
  onMove: (index: number, direction: -1 | 1) => void;
  onRemove: (index: number) => void;
  onAddStop: () => void;
  onPickOnMap: (index: number) => void;
  onLocate: (index: number) => Promise<void>;
  onToggleRoundTrip: (value: boolean) => void;
  onToggleOptimize: (value: boolean) => void;
  onPreferenceChange: (preference: PreferredPreference) => void;
  onSettingsChange: (patch: Partial<ScooterSettings>) => void;
  onOpenSettings: () => void;
  onCalculate: () => void;
  onCalculateOffline: () => void;
  offlineActive: boolean;
  liveBatteryPct: number | null;
  telemetryConnected: boolean;
  onUseLiveBattery: () => void;
  onOpenTelemetry: () => void;
  favorites?: FavoritePlace[];
  onUseFavorite?: (favorite: FavoritePlace) => void;
  offlineZonesCount?: number | null;
  onOpenOfflineZone?: () => void;
}

export function PlanIntro() {
  return (
    <div className="plan-intro">
      <h1>{t('plan.title')}</h1>
      <p>{t('plan.subtitle')}</p>
    </div>
  );
}

export function PlanningPanel({
  draft,
  settings,
  bias,
  errors,
  formError,
  loading,
  onTextChange,
  onResolve,
  onMove,
  onRemove,
  onAddStop,
  onPickOnMap,
  onLocate,
  onToggleRoundTrip,
  onToggleOptimize,
  onPreferenceChange,
  onSettingsChange,
  onOpenSettings,
  onCalculate,
  onCalculateOffline,
  offlineActive,
  liveBatteryPct,
  telemetryConnected,
  onUseLiveBattery,
  onOpenTelemetry,
  favorites = [],
  onUseFavorite,
  offlineZonesCount = null,
  onOpenOfflineZone,
}: PlanningPanelProps) {
  const { waypoints, roundTrip, optimizeOrder, preference } = draft;
  const count = waypoints.length;
  const isMax = count >= MAX_WAYPOINTS;

  const roleFor = (index: number): 'start' | 'end' | 'stop' => {
    if (index === 0) return 'start';
    if (!roundTrip && index === count - 1) return 'end';
    return 'stop';
  };

  const moveWaypoint = (index: number, direction: -1 | 1) => onMove(index, direction);

  const orderHint =
    optimizeOrder && (roundTrip || count > 3)
      ? roundTrip
        ? t('plan.orderHintOptimizeRound')
        : t('plan.orderHintOptimize')
      : roundTrip
        ? t('plan.orderHintRound')
        : optimizeOrder
          ? t('plan.orderHintOptimizeShort')
          : t('plan.orderHintKeep');

  return (
    <div className="planning">
      <PlanIntro />

      {offlineActive ? (
        <div className="offline-banner" role="status">
          <span className="offline-banner__icon" aria-hidden="true">
            <Icon name="info" size={18} />
          </span>
          <div>
            <strong>{t('plan.offlineTitle')}</strong>
            <span>{t('plan.offlineText')}</span>
          </div>
        </div>
      ) : null}

      {!offlineActive && offlineZonesCount === 0 ? (
        <div className="offline-soft-warning" role="status">
          <span className="offline-soft-warning__icon" aria-hidden="true">
            <Icon name="info" size={17} />
          </span>
          <div>
            <span>{t('offline.noZoneWarning')}</span>
            {onOpenOfflineZone ? (
              <button type="button" className="apk-btn apk-btn--line apk-btn--small" onClick={onOpenOfflineZone}>
                {t('offline.chooseZoneCta')}
              </button>
            ) : null}
          </div>
        </div>
      ) : null}

      <section className="panel-section" aria-labelledby="stops-title">
        <div className="section-head">
          <h2 id="stops-title">{t('plan.stopsTitle')}</h2>
        </div>

        <div className="waypoints" role="group" aria-label={t('plan.stopsAria')}>
          {waypoints.map((waypoint: Waypoint, index: number) => {
            const role = roleFor(index);
            const canMoveUp = role === 'stop' && index > 1;
            const canMoveDown = role === 'stop' && (roundTrip ? index < count - 1 : index < count - 2);
            return (
              <WaypointInput
                key={waypoint.id}
                waypoint={waypoint}
                role={role}
                index={index}
                bias={bias}
                disabled={loading}
                error={errors[waypoint.id]}
                showRemove={count > 2}
                canMoveUp={canMoveUp}
                canMoveDown={canMoveDown}
                onTextChange={(text) => onTextChange(index, text)}
                onResolve={(suggestion) => onResolve(index, suggestion)}
                onPickOnMap={() => onPickOnMap(index)}
                onLocate={role === 'start' ? () => onLocate(index) : undefined}
                onMove={(direction) => moveWaypoint(index, direction)}
                onRemove={() => onRemove(index)}
              />
            );
          })}
        </div>

        <button type="button" className="add-stop-btn" onClick={onAddStop} disabled={isMax || loading}>
          <Icon name="plus" size={18} />
          {isMax ? t('plan.maxReached') : t('plan.addStop')}
        </button>

        {favorites.length > 0 && onUseFavorite ? (
          <div className="fav-dest-row" role="group" aria-label={t('fav.useAsDestination')}>
            <span className="fav-dest-row__label">{t('fav.useAsDestination')}</span>
            <div className="fav-dest-chips">
              {favorites.map((fav) => (
                <button
                  key={fav.id}
                  type="button"
                  className="fav-dest-chip"
                  disabled={loading}
                  title={t('fav.asDestination', { name: fav.label })}
                  onClick={() => onUseFavorite(fav)}
                >
                  <Icon name={fav.kind === 'home' ? 'home' : fav.kind === 'work' ? 'briefcase' : 'pin'} size={14} />
                  <span>{fav.label}</span>
                </button>
              ))}
            </div>
          </div>
        ) : null}

        <div className="toggle-grid">
          <label className={`toggle-card ${optimizeOrder ? 'is-on' : ''}`}>
            <input
              type="checkbox"
              className="sr-only"
              checked={optimizeOrder}
              disabled={loading}
              onChange={(event) => onToggleOptimize(event.target.checked)}
            />
            <span className="toggle-card__text">{t('plan.optimizeOrder')}</span>
            <span className="switch" aria-hidden="true">
              <span className="switch__knob" />
            </span>
          </label>
          <label className={`toggle-card ${roundTrip ? 'is-on' : ''}`}>
            <input
              type="checkbox"
              className="sr-only"
              checked={roundTrip}
              disabled={loading}
              onChange={(event) => onToggleRoundTrip(event.target.checked)}
            />
            <span className="toggle-card__text">{t('plan.roundTrip')}</span>
            <span className="switch" aria-hidden="true">
              <span className="switch__knob" />
            </span>
          </label>
        </div>
        <p className="helper-text">{orderHint}</p>
      </section>

      <ScooterControls
        settings={settings}
        disabled={loading}
        onChange={onSettingsChange}
        onOpenSettings={onOpenSettings}
        liveBatteryPct={liveBatteryPct}
        telemetryConnected={telemetryConnected}
        onUseLiveBattery={onUseLiveBattery}
        onOpenTelemetry={onOpenTelemetry}
      />

      <section className="panel-section" aria-labelledby="preference-title">
        <div className="section-head">
          <h2 id="preference-title">{t('plan.preferenceTitle')}</h2>
        </div>
        <div className="pref-grid" role="radiogroup" aria-labelledby="preference-title">
          {PREFERENCE_ORDER.map((key) => (
            <label key={key} className="pref-option">
              <input
                type="radio"
                name="route-preference"
                value={key}
                className="sr-only"
                checked={preference === key}
                disabled={loading}
                onChange={() => onPreferenceChange(key)}
              />
              <span className="pref-option__body">
                <span className="pref-option__top">
                  <span className="pref-option__name">{t(`pref.${key}.label`)}</span>
                  <span className="pref-option__check" aria-hidden="true">
                    <Icon name="check" size={14} strokeWidth={2.8} />
                  </span>
                </span>
                <span className="pref-option__hint">{t(`pref.${key}.hint`)}</span>
              </span>
            </label>
          ))}
        </div>
        <p className="helper-text">{t(`pref.${preference}.longHint`) || PREFERENCE_CONFIG[preference].longHint}</p>
      </section>

      <div className="plan-cta">
        <button
          type="button"
          className="btn btn--primary btn--calculate"
          onClick={onCalculate}
          disabled={loading}
          aria-busy={loading}
        >
          {loading ? (
            <>
              <span className="spinner spinner--dark" aria-hidden="true" />
              {t('plan.calculating')}
            </>
          ) : (
            <>
              <Icon name="route" size={20} />
              {t('plan.calculate')}
            </>
          )}
        </button>
        {!offlineActive ? (
          <button
            type="button"
            className="text-btn offline-calc-btn"
            onClick={onCalculateOffline}
            disabled={loading}
          >
            <Icon name="info" size={15} />
            {t('plan.calculateOffline')}
          </button>
        ) : null}
        {formError ? (
          <p className="form-error" role="alert">
            <Icon name="warning" size={17} />
            <span>{formError}</span>
          </p>
        ) : null}
      </div>
    </div>
  );
}
