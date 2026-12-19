import type { PlaceSuggestion, PlanDraft, PreferredPreference, ScooterSettings, Waypoint } from '../types';
import { PREFERENCE_CONFIG, PREFERENCE_ORDER } from '../lib/brouter';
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
  onLoadExample: () => void;
  liveBatteryPct: number | null;
  telemetryConnected: boolean;
  onUseLiveBattery: () => void;
  onOpenTelemetry: () => void;
}

export function PlanIntro() {
  return (
    <div className="plan-intro">
      <h1>Armá tu recorrido</h1>
      <p>Sumá paradas, elegí cómo manejás y mirá cuánto tarda y cuánta batería te queda.</p>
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
  onLoadExample,
  liveBatteryPct,
  telemetryConnected,
  onUseLiveBattery,
  onOpenTelemetry,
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
        ? 'Reordenamos las visitas para minimizar el tiempo total y volvés al punto de partida.'
        : 'Reordenamos las paradas intermedias para minimizar el tiempo total.'
      : roundTrip
        ? 'Al final volvés al punto de partida en el orden en que cargaste las visitas.'
        : optimizeOrder
          ? 'Con dos o más paradas, buscamos el orden que menos tiempo suma.'
          : 'Respetamos el orden en que cargaste las paradas.';

  return (
    <div className="planning">
      <PlanIntro />

      {offlineActive ? (
        <div className="offline-banner" role="status">
          <span className="offline-banner__icon" aria-hidden="true">
            <Icon name="info" size={18} />
          </span>
          <div>
            <strong>Modo offline de Tandil</strong>
            <span>
              Sin conexión usamos el mapa y las calles guardadas en el teléfono. Podés buscar direcciones, elegir en el
              mapa, calcular y viajar sin datos. El relieve se asume plano.
            </span>
          </div>
        </div>
      ) : null}

      <section className="panel-section" aria-labelledby="stops-title">
        <div className="section-head">
          <h2 id="stops-title">Paradas</h2>
          <button type="button" className="text-btn" onClick={onLoadExample} disabled={loading}>
            <Icon name="route" size={16} />
            Probar un ejemplo
          </button>
        </div>

        <div className="waypoints" role="group" aria-label="Puntos del recorrido">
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
          {isMax ? 'Máximo de 10 puntos alcanzado' : 'Sumar parada'}
        </button>

        <div className="toggle-grid">
          <label className={`toggle-card ${optimizeOrder ? 'is-on' : ''}`}>
            <input
              type="checkbox"
              className="sr-only"
              checked={optimizeOrder}
              disabled={loading}
              onChange={(event) => onToggleOptimize(event.target.checked)}
            />
            <span className="toggle-card__text">Optimizar orden</span>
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
            <span className="toggle-card__text">Volver al inicio</span>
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
          <h2 id="preference-title">Prioridad de ruta</h2>
        </div>
        <div className="pref-grid" role="radiogroup" aria-labelledby="preference-title">
          {PREFERENCE_ORDER.map((key) => {
            const config = PREFERENCE_CONFIG[key];
            return (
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
                    <span className="pref-option__name">{config.label}</span>
                    <span className="pref-option__check" aria-hidden="true">
                      <Icon name="check" size={14} strokeWidth={2.8} />
                    </span>
                  </span>
                  <span className="pref-option__hint">{config.hint}</span>
                </span>
              </label>
            );
          })}
        </div>
        <p className="helper-text">{PREFERENCE_CONFIG[preference].longHint}</p>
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
              Calculando tu recorrido...
            </>
          ) : (
            <>
              <Icon name="route" size={20} />
              Calcular mi recorrido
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
            Calcular sin conexión (mapa de Tandil)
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
