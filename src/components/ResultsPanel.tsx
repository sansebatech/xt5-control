import { useEffect, useRef, useState, type KeyboardEvent } from 'react';
import type { PlanResult, RouteOption, SegmentGroup } from '../types';
import {
  compassLabel,
  formatDuration,
  formatDurationLong,
  formatKm,
  formatPct,
  formatSignedPct,
  formatSpeed,
  formatTemperature,
} from '../lib/format';
import { ROAD_BAND_LABELS } from '../lib/scooter';
import { Icon } from './Icons';
import { RouteChart } from './RouteChart';

type TabKey = 'resumen' | 'tramos' | 'relieve';

const TABS: Array<{ key: TabKey; label: string }> = [
  { key: 'resumen', label: 'Resumen' },
  { key: 'tramos', label: 'Tramos' },
  { key: 'relieve', label: 'Relieve' },
];

interface ResultsPanelProps {
  result: PlanResult;
  option: RouteOption;
  onSelectOption: (id: string) => void;
  onEdit: () => void;
  onSave: () => void;
  onExport: () => void;
  onOpenSettings: () => void;
  liveBatteryPct: number | null;
  recalculating?: boolean;
  onRecalculateWithLive: () => void;
}

function legBatteryText(startPct: number, endPct: number): string {
  if (startPct <= 0) return 'sin batería';
  if (endPct < 0) return `${Math.round(startPct)} % a sin batería`;
  return `${Math.round(startPct)} % a ${Math.round(endPct)} %`;
}

export function ResultsPanel({
  result,
  option,
  onSelectOption,
  onEdit,
  onSave,
  onExport,
  onOpenSettings,
  liveBatteryPct,
  recalculating = false,
  onRecalculateWithLive,
}: ResultsPanelProps) {
  const [tab, setTab] = useState<TabKey>('resumen');
  const tabRefs = useRef<Record<TabKey, HTMLButtonElement | null>>({ resumen: null, tramos: null, relieve: null });

  useEffect(() => {
    setTab('resumen');
  }, [result.id]);

  const markerById = new Map(result.markers.map((marker) => [marker.id, marker]));
  const feasible = option.feasible;
  const endPct = option.batteryEndPct;
  const clampedEnd = Math.max(0, Math.min(100, endPct));
  const batteryTone = !feasible ? 'empty' : endPct < 15 ? 'low' : 'good';
  const batteryUsed = Math.max(0, Math.round(option.batteryUsedPct));
  const warningCount = option.warnings.length;
  const nonInfoWarnings = option.warnings.filter((w) => w.severity !== 'info').length;

  const timeText = formatDuration(option.timeS);
  const timeIsLong = timeText.length > 7;

  const weatherText =
    result.weatherUsed.source === 'live'
      ? `${formatTemperature(result.weatherUsed.temperatureC)} y viento ${Math.round(result.weatherUsed.windSpeedKmh)} km/h ${compassLabel(result.weatherUsed.windDirectionDeg)}`
      : result.settings.useWeather
        ? 'sin datos de clima: 20 °C y sin viento'
        : 'clima desactivado: 20 °C y sin viento';

  const batteryDetail = feasible
    ? `Salís con ${settingsBattery(result)} % · usás ${batteryUsed} %`
    : option.chargeNeededWh > 0 && option.chargeMinutes === 0
      ? 'Ni con la batería llena alcanza'
      : `Faltan ${Math.round(option.chargeNeededWh)} Wh · cargá ${option.chargeMinutes} min`;

  const handleTabKeyDown = (event: KeyboardEvent<HTMLButtonElement>, current: TabKey) => {
    if (event.key !== 'ArrowRight' && event.key !== 'ArrowLeft' && event.key !== 'Home' && event.key !== 'End') return;
    event.preventDefault();
    const currentIndex = TABS.findIndex((t) => t.key === current);
    let nextIndex = currentIndex;
    if (event.key === 'ArrowRight') nextIndex = (currentIndex + 1) % TABS.length;
    if (event.key === 'ArrowLeft') nextIndex = (currentIndex - 1 + TABS.length) % TABS.length;
    if (event.key === 'Home') nextIndex = 0;
    if (event.key === 'End') nextIndex = TABS.length - 1;
    const next = TABS[nextIndex].key;
    setTab(next);
    tabRefs.current[next]?.focus();
  };

  const renderGroup = (group: SegmentGroup) => {
    const actualSpeed = group.distanceM > 0 && group.timeS > 0 ? (group.distanceM / group.timeS) * 3.6 : 0;
    return (
      <li className="group-row" key={group.id}>
        <span className="group-swatch" style={{ background: ROAD_BAND_LABELS[group.band].color }} aria-hidden="true" />
        <div className="group-main">
          <span className="group-title">{group.label}</span>
          <span className="group-detail">
            {group.surfaceLabel}
            {group.signals > 0 ? ` · ${group.signals} ${group.signals === 1 ? 'semáforo' : 'semáforos'}` : ''}
          </span>
        </div>
        <div className="group-metrics">
          <strong>{formatKm(group.distanceM)}</strong>
          <span>
            {formatDuration(group.timeS)} · {formatSpeed(actualSpeed)}
          </span>
        </div>
      </li>
    );
  };

  return (
    <div className="results">
      <div className="result-topline">
        <button type="button" className="back-btn" onClick={onEdit}>
          <Icon name="arrowLeft" size={18} />
          Editar recorrido
        </button>
        <div className="result-top-actions">
          <button type="button" className="icon-btn icon-btn--bordered" onClick={onSave} aria-label="Guardar recorrido" title="Guardar recorrido">
            <Icon name="bookmark" size={19} />
          </button>
          <button type="button" className="icon-btn icon-btn--bordered" onClick={onExport} aria-label="Descargar recorrido en GPX" title="Descargar GPX">
            <Icon name="download" size={19} />
          </button>
        </div>
      </div>

      <div className="result-title">
        <h1>{result.title}</h1>
        <p>
          {result.markers.length} {result.markers.length === 1 ? 'punto' : 'puntos'} · prioridad {preferenceLabel(option.preference)}
        </p>
      </div>

      {result.source === 'offline' ? (
        <div className="offline-result-note" role="status">
          <span className="offline-result-note__icon" aria-hidden="true">
            <Icon name="info" size={16} />
          </span>
          <span>
            <strong>Calculado sin conexión · sin pendientes</strong>
            <small>Usa las calles de Tandil guardadas en el teléfono. El relieve se estima en 0 m y la batería se calcula en plano.</small>
          </span>
        </div>
      ) : null}

      <section className="hero-card" aria-label="Resumen principal del recorrido">
        <div className="hero-main">
          <div className="hero-metric">
            <span className="hero-label">Tiempo estimado</span>
            <span className={`hero-value hero-value--time ${timeIsLong ? 'hero-value--long' : ''}`}>{timeText}</span>
            <span className="hero-sub">
              {formatSpeed(option.avgSpeedKmh)} promedio · tope {result.settings.speedCapKmh} km/h
            </span>
          </div>
          <div className="hero-metric hero-metric--battery">
            <span className="hero-label">Batería al llegar</span>
            <span className={`hero-value hero-value--battery hero-value--${batteryTone}`}>
              {feasible ? `${Math.round(Math.max(0, endPct))} %` : 'No alcanza'}
            </span>
            <div
              className="battery-track"
              role="progressbar"
              aria-label="Batería restante al llegar"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={Math.round(clampedEnd)}
            >
              <span className={`battery-track__fill battery-track__fill--${batteryTone}`} style={{ width: `${clampedEnd}%` }} />
            </div>
            <span className="hero-sub">{batteryDetail}</span>
          </div>
        </div>
        <div className="hero-stats">
          <div className="hero-stat">
            <span className="hero-stat__label">Distancia</span>
            <strong>{formatKm(option.distanceM)}</strong>
          </div>
          <div className="hero-stat">
            <span className="hero-stat__label">Desnivel</span>
            <strong>
              +{option.elevationGainM} m <span className="hero-stat__muted">/ −{option.elevationLossM} m</span>
            </strong>
          </div>
          <div className="hero-stat">
            <span className="hero-stat__label">Batería usada</span>
            <strong>{formatPct(option.batteryUsedPct)}</strong>
          </div>
        </div>
      </section>

      {liveBatteryPct !== null && Math.round(liveBatteryPct) !== Math.round(result.settings.batteryPct) ? (
        <div className="live-sync" role="status">
          <span className="live-dot live-dot--on" aria-hidden="true" />
          <span className="live-sync__text">
            El XT5 marca <strong>{liveBatteryPct} %</strong> ahora; este cálculo salió con{' '}
            {Math.round(result.settings.batteryPct)} %.
          </span>
          <button
            type="button"
            className="text-btn live-sync__btn"
            onClick={onRecalculateWithLive}
            disabled={recalculating}
          >
            <Icon name="refresh" size={15} />
            {recalculating ? 'Recalculando…' : 'Recalcular con batería real'}
          </button>
        </div>
      ) : null}

      {result.options.length > 1 ? (
        <section className="panel-section panel-section--tight" aria-labelledby="route-options-title">
          <div className="section-head">
            <h2 id="route-options-title">Opciones de ruta</h2>
            <span className="section-meta">{result.options.length} alternativas</span>
          </div>
          <div className="route-options" role="radiogroup" aria-labelledby="route-options-title">
            {result.options.map((candidate) => {
              const selected = candidate.id === option.id;
              const candidateFeasible = candidate.feasible;
              return (
                <button
                  key={candidate.id}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  className={`route-option ${selected ? 'is-selected' : ''}`}
                  onClick={() => onSelectOption(candidate.id)}
                >
                  <span className="route-option__radio" aria-hidden="true" />
                  <span className="route-option__content">
                    <span className="route-option__top">
                      <span className={`tag ${selected ? 'tag--ink' : 'tag--soft'}`}>{candidate.badge}</span>
                      <span className="route-option__time">{formatDuration(candidate.timeS)}</span>
                    </span>
                    <span className="route-option__meta">
                      {formatKm(candidate.distanceM)} ·{' '}
                      {candidateFeasible
                        ? `llegás con ${Math.round(Math.max(0, candidate.batteryEndPct))} % de batería`
                        : 'no alcanza la batería'}
                    </span>
                    <span className="route-option__bar" aria-hidden="true">
                      {candidate.terrain.map((bucket) => (
                        <span
                          key={bucket.key}
                          style={{ width: `${bucket.share * 100}%`, background: bucket.color }}
                        />
                      ))}
                    </span>
                  </span>
                </button>
              );
            })}
          </div>
        </section>
      ) : null}

      <div className="conditions-line">
        <span>
          Batería {settingsBattery(result)} % · tope {result.settings.speedCapKmh} km/h · {weatherText}
        </span>
        <button type="button" className="text-btn" onClick={onOpenSettings}>
          <Icon name="settings" size={15} />
          Ajustar
        </button>
      </div>

      <div className="tabs" role="tablist" aria-label="Detalle del recorrido">
        {TABS.map((item) => {
          const selected = tab === item.key;
          return (
            <button
              key={item.key}
              ref={(node) => {
                tabRefs.current[item.key] = node;
              }}
              id={`tab-${item.key}`}
              type="button"
              role="tab"
              aria-selected={selected}
              aria-controls={`panel-${item.key}`}
              tabIndex={selected ? 0 : -1}
              className={`tab ${selected ? 'is-active' : ''}`}
              onClick={() => setTab(item.key)}
              onKeyDown={(event) => handleTabKeyDown(event, item.key)}
            >
              {item.label}
              {item.key === 'resumen' && warningCount > 0 ? (
                <span className={`tab-count ${nonInfoWarnings > 0 ? 'tab-count--warn' : ''}`}>{warningCount}</span>
              ) : null}
            </button>
          );
        })}
      </div>

      <div
        className="tab-panel"
        id={`panel-${tab}`}
        role="tabpanel"
        aria-labelledby={`tab-${tab}`}
        tabIndex={0}
      >
        {tab === 'resumen' ? (
          <div className="tab-content">
            {result.settings.speedCapKmh > 25 ? (
              <div className="callout callout--info">
                <span className="callout__icon" aria-hidden="true">
                  <Icon name="info" size={19} />
                </span>
                <div>
                  <strong>Ritmo de {result.settings.speedCapKmh} km/h</strong>
                  <p>
                    Como referencia, en CABA la Ley 6164 fija hasta 25 km/h y 500 W para monopatines. Usá este ritmo
                    solo donde esté permitido y revisá la normativa vigente en tu municipio.
                  </p>
                </div>
              </div>
            ) : null}

            {result.optimization.reordered ? (
              <div className="callout callout--info">
                <span className="callout__icon" aria-hidden="true">
                  <Icon name="loop" size={19} />
                </span>
                <div>
                  <strong>Orden de paradas optimizado</strong>
                  <p>
                    {result.optimization.method === 'straight'
                      ? 'Reordenamos las visitas con distancias en línea recta porque no respondió la matriz vial. El orden es aproximado.'
                      : result.optimization.method === 'offline'
                        ? 'Reordenamos las visitas con distancias en línea recta del mapa offline de Tandil. El orden es aproximado.'
                        : result.optimization.savedSeconds >= 30
                        ? `El orden nuevo ahorra unos ${formatDurationLong(result.optimization.savedSeconds)} de referencia frente al orden que cargaste.`
                        : `Reordenamos las visitas para minimizar el tiempo total del recorrido.`}
                  </p>
                </div>
              </div>
            ) : null}

            {option.warnings.length === 0 ? (
              <div className="callout callout--ok">
                <span className="callout__icon" aria-hidden="true">
                  <Icon name="check" size={19} strokeWidth={2.5} />
                </span>
                <div>
                  <strong>Sin alertas para este recorrido</strong>
                  <p>No encontramos problemas de batería, pendientes fuertes ni superficies complicadas.</p>
                </div>
              </div>
            ) : (
              option.warnings.map((warning) => (
                <div key={warning.id} className={`callout callout--${warning.severity}`}>
                  <span className="callout__icon" aria-hidden="true">
                    <Icon name={warning.severity === 'info' ? 'info' : 'warning'} size={19} />
                  </span>
                  <div>
                    <strong>{warning.title}</strong>
                    <p>{warning.detail}</p>
                  </div>
                </div>
              ))
            )}

            {option.legs.length > 1 ? (
              <section className="legs-block" aria-labelledby="legs-title">
                <div className="section-head">
                  <h3 id="legs-title">Paradas del recorrido</h3>
                  <span className="section-meta">{option.legs.length} tramos</span>
                </div>
                <ol className="legs-list">
                  {option.legs.map((leg) => {
                    const from = markerById.get(leg.fromMarkerId);
                    const to = markerById.get(leg.toMarkerId);
                    return (
                      <li className="leg-row" key={leg.index}>
                        <div className="leg-badges" aria-hidden="true">
                          <span className={`leg-badge leg-badge--${from?.kind || 'stop'}`}>{from?.text || '·'}</span>
                          <span className="leg-line" />
                          <span className={`leg-badge leg-badge--${to?.kind || 'stop'}`}>{to?.text || '·'}</span>
                        </div>
                        <div className="leg-info">
                          <span className="leg-route">
                            {leg.fromName} <span className="leg-arrow">a</span> {leg.toName}
                          </span>
                          <span className="leg-meta">
                            {formatKm(leg.distanceM)} · {formatDuration(leg.timeS)} · batería {legBatteryText(leg.batteryStartPct, leg.batteryEndPct)}
                          </span>
                        </div>
                      </li>
                    );
                  })}
                </ol>
              </section>
            ) : (
              <div className="single-leg-note">
                <Icon name="scooter" size={18} />
                <span>
                  Un solo tramo directo. Si querés sumar visitas, volvé atrás y agregá paradas.
                </span>
              </div>
            )}
          </div>
        ) : null}

        {tab === 'tramos' ? (
          <div className="tab-content">
            <section className="terrain-block" aria-labelledby="terrain-title">
              <div className="section-head">
                <h3 id="terrain-title">Cómo se reparte el camino</h3>
              </div>
              <div
                className="terrain-bar"
                role="img"
                aria-label={option.terrain
                  .map((bucket) => `${bucket.label}: ${formatPct(bucket.share * 100)}`)
                  .join(', ')}
              >
                {option.terrain.map((bucket) => (
                  <span
                    key={bucket.key}
                    className="terrain-bar__part"
                    style={{ width: `${bucket.share * 100}%`, background: bucket.color }}
                  />
                ))}
              </div>
              <ul className="terrain-list">
                {option.terrain.map((bucket) => (
                  <li key={bucket.key}>
                    <span className="terrain-dot" style={{ background: bucket.color }} aria-hidden="true" />
                    <span className="terrain-label">{bucket.label}</span>
                    <span className="terrain-value">
                      {formatPct(bucket.share * 100)} · {formatKm(bucket.distanceM)}
                    </span>
                  </li>
                ))}
              </ul>
            </section>

            <section className="groups-block" aria-labelledby="groups-title">
              <div className="section-head">
                <h3 id="groups-title">Tramos del recorrido</h3>
                <span className="section-meta">{option.segments.length} segmentos</span>
              </div>
              {option.legs.map((leg) => {
                const from = markerById.get(leg.fromMarkerId);
                return (
                  <div key={leg.index} className="groups-leg">
                    {option.legs.length > 1 ? (
                      <div className="groups-leg__head">
                        <span className={`leg-badge leg-badge--${from?.kind || 'stop'}`} aria-hidden="true">
                          {from?.text || '·'}
                        </span>
                        <span>
                          {leg.fromName} a {leg.toName}
                        </span>
                        <span className="groups-leg__meta">{formatKm(leg.distanceM)}</span>
                      </div>
                    ) : null}
                    <ul className="groups-list">{leg.groups.map(renderGroup)}</ul>
                  </div>
                );
              })}
              <p className="helper-text helper-text--small">
                El color de cada tramo indica la velocidad estimada. Los tiempos incluyen esperas en semáforos, cruces y paradas.
              </p>
            </section>
          </div>
        ) : null}

        {tab === 'relieve' ? (
          <div className="tab-content">
            <section aria-labelledby="relief-title">
              <div className="section-head">
                <h3 id="relief-title">Altura y batería a lo largo del camino</h3>
              </div>
              <RouteChart option={option} profile={option.profile} />
              <div className="relief-stats">
                <div>
                  <span>Subida</span>
                  <strong>+{option.elevationGainM} m</strong>
                </div>
                <div>
                  <span>Bajada</span>
                  <strong>−{option.elevationLossM} m</strong>
                </div>
                <div>
                  <span>Pendiente máx.</span>
                  <strong>{formatSignedPct(Math.max(0, option.maxSlopePct))}</strong>
                </div>
              </div>
              <p className="helper-text helper-text--small">
                La línea de batería baja según el consumo del motor en cada tramo. Si cruza el 0 %, la carga actual no alcanza para llegar.
              </p>
              {result.source === 'offline' ? (
                <p className="helper-text helper-text--small">
                  Modo offline: no hay datos de pendientes reales, la altura y la pendiente se asumen en 0 m.
                </p>
              ) : null}
            </section>
          </div>
        ) : null}
      </div>

      <div className="result-actions-row">
        <button type="button" className="btn btn--secondary" onClick={onSave}>
          <Icon name="bookmark" size={18} />
          Guardar recorrido
        </button>
        <button type="button" className="btn btn--secondary" onClick={onExport}>
          <Icon name="download" size={18} />
          Descargar GPX
        </button>
      </div>
    </div>
  );
}

function settingsBattery(result: PlanResult): number {
  return result.settings.batteryPct;
}

function preferenceLabel(preference: RouteOption['preference']): string {
  switch (preference) {
    case 'balanced':
      return 'equilibrada';
    case 'fast':
      return 'rápida';
    case 'safe':
      return 'segura';
    case 'eco':
      return 'autonomía';
    default:
      return preference;
  }
}
