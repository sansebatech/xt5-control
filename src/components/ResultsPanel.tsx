import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import type { PlanResult, RouteOption, RouteWarning, SegmentGroup } from '../types';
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
import { t } from '../lib/i18n';
import { computeSavingsComparison, evaluateReserve, reservePctOf } from '../lib/reserve';
import { ROAD_BAND_LABELS } from '../lib/scooter';
import { Icon } from './Icons';
import { RouteChart } from './RouteChart';

type TabKey = 'resumen' | 'tramos' | 'relieve';

const TAB_KEYS: Array<{ key: TabKey; labelKey: string }> = [
  { key: 'resumen', labelKey: 'res.tabSummary' },
  { key: 'tramos', labelKey: 'res.tabLegs' },
  { key: 'relieve', labelKey: 'res.tabRelief' },
];

const ROAD_LABEL_KEYS: Record<string, string> = {
  Ciclovía: 'road.cycleway',
  Avenida: 'road.avenue',
  'Avenida principal': 'road.avenueMain',
  'Avenida con ciclovía': 'road.avenueBike',
  'Calle con ciclovía': 'road.streetBike',
  'Ruta con ciclovía': 'road.routeBike',
  'Vía con ciclovía': 'road.wayBike',
  'Calle residencial': 'road.residential',
  'Calle compartida': 'road.living',
  'Ruta o acceso principal': 'road.trunk',
  Autopista: 'road.motorway',
  'Calle de servicio': 'road.service',
  'Camino o sendero': 'road.track',
  Senda: 'road.path',
  Vereda: 'road.footway',
  Peatonal: 'road.pedestrian',
  Escaleras: 'road.steps',
  Ferry: 'road.ferry',
  'Calle sin clasificar': 'road.other',
};

const SURFACE_KEYS: Record<string, string> = {
  Asfalto: 'surface.asphalt',
  Hormigón: 'surface.concrete',
  Losetas: 'surface.paving',
  'Adoquín o empedrado': 'surface.cobblestone',
  'Tierra o ripio': 'surface.unpaved',
  'Terreno suelto': 'surface.rough',
  Escaleras: 'surface.steps',
  Ferry: 'surface.ferry',
  'Sin dato de superficie': 'surface.unknown',
};

const BADGE_KEYS: Record<string, string> = {
  Recomendada: 'res.badgeRecommended',
  'Menor consumo': 'res.badgeLowest',
  'Única opción': 'res.badgeOnly',
  'Más rápida': 'res.badgeFastest',
  'Más ciclovías': 'res.badgeBike',
  Alternativa: 'res.badgeAlt',
};

function localizeRoad(label: string): string {
  const key = ROAD_LABEL_KEYS[label];
  return key ? t(key) || label : label;
}

function localizeSurface(label: string): string {
  const key = SURFACE_KEYS[label];
  return key ? t(key) || label : label;
}

function localizeBadge(badge: string): string {
  const key = BADGE_KEYS[badge];
  return key ? t(key) || badge : badge;
}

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
  if (startPct <= 0) return t('res.legBatteryNone');
  if (endPct < 0) return t('res.legBatteryToEmpty', { start: Math.round(startPct) });
  return t('res.legBattery', { start: Math.round(startPct), end: Math.round(endPct) });
}

function localizeWarning(
  warning: RouteWarning,
  option: RouteOption,
  reservePct: number,
): { title: string; detail: string } {
  const d = warning.data || {};
  const title = (key: string) => t(key) || warning.title;
  const detail = (key: string, vars?: Record<string, string | number>) => t(key, vars) || warning.detail;
  switch (warning.id) {
    case 'battery-insufficient':
      if (option.chargeNeededWh > 0 && option.chargeMinutes === 0) {
        return {
          title: title('res.warnBatteryInsufficientTitle'),
          detail: detail('res.warnBatteryInsufficientDetail', {
            total: d.total ?? Math.round(option.energyWh),
            usable: d.usable ?? Math.round(option.usableWh),
          }),
        };
      }
      return {
        title: title('res.warnBatteryInsufficientTitle'),
        detail: detail('res.warnBatteryInsufficientCharge', {
          wh: d.wh ?? Math.round(option.chargeNeededWh),
          min: d.min ?? option.chargeMinutes,
        }),
      };
    case 'battery-low':
      return {
        title: title('res.warnBatteryLowTitle'),
        detail: detail('res.warnBatteryLowDetail', {
          end: d.end ?? Math.max(0, Math.round(option.batteryEndPct)),
          reserve: d.reserve ?? reservePct,
          min: d.min ?? 5,
        }),
      };
    case 'below-reserve':
      return {
        title: title('res.warnBelowReserveTitle'),
        detail: detail('res.warnBelowReserveDetail', {
          end: d.end ?? Math.round(option.batteryEndPct),
          reserve: d.reserve ?? reservePct,
        }),
      };
    case 'motorway':
      return { title: title('res.warnMotorwayTitle'), detail: detail('res.warnMotorwayDetail', { m: d.m ?? 0 }) };
    case 'trunk':
      return { title: title('res.warnTrunkTitle'), detail: detail('res.warnTrunkDetail', { m: d.m ?? 0 }) };
    case 'slope-limit':
      return { title: title('res.warnSlopeLimitTitle'), detail: detail('res.warnSlopeLimitDetail', { pct: d.pct ?? 0 }) };
    case 'slope-strong':
      return { title: title('res.warnSlopeStrongTitle'), detail: detail('res.warnSlopeStrongDetail', { pct: d.pct ?? 0, m: d.m ?? 0 }) };
    case 'steps':
      return { title: title('res.warnStepsTitle'), detail: detail('res.warnStepsDetail', { m: d.m ?? 0 }) };
    case 'rough-surface':
      return { title: title('res.warnRoughTitle'), detail: detail('res.warnRoughDetail', { pct: d.pct ?? 0 }) };
    case 'avenues':
      return { title: title('res.warnAvenuesTitle'), detail: detail('res.warnAvenuesDetail', { pct: d.pct ?? 0 }) };
    case 'avenues-some':
      return { title: title('res.warnAvenuesSomeTitle'), detail: detail('res.warnAvenuesSomeDetail', { pct: d.pct ?? 0 }) };
    case 'rain':
      return {
        title: title('res.warnRainTitle'),
        detail: detail('res.warnRainDetail', { pct: d.wetness ?? 0, prob: d.prob ?? 0 }),
      };
    default:
      return { title: warning.title, detail: warning.detail };
  }
}

function preferenceLabel(preference: RouteOption['preference']): string {
  switch (preference) {
    case 'balanced':
      return t('res.prefBalanced');
    case 'fast':
      return t('res.prefFast');
    case 'safe':
      return t('res.prefSafe');
    case 'eco':
      return t('res.prefEco');
    default:
      return preference;
  }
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
  const reservePct = reservePctOf(result.settings);
  const reserve = evaluateReserve(endPct, reservePct);
  const clampedEnd = Math.max(0, Math.min(100, endPct));
  const batteryTone = !feasible ? 'empty' : reserve.belowReserve ? 'low' : 'good';
  const batteryUsed = Math.max(0, Math.round(option.batteryUsedPct));
  const warningCount = option.warnings.length;
  const nonInfoWarnings = option.warnings.filter((w) => w.severity !== 'info').length;

  const savings = useMemo(
    () =>
      result.source === 'offline' || reserve.belowReserve
        ? computeSavingsComparison({ distanceM: option.distanceM, settings: result.settings, endBatteryPct: endPct })
        : null,
    [result.source, result.settings, option.distanceM, endPct, reserve.belowReserve],
  );

  const timeText = formatDuration(option.timeS);
  const timeIsLong = timeText.length > 7;

  const usedWeather = result.weatherUsed;
  const rainProb = Math.round(usedWeather.precipitationProbabilityPct ?? 0);
  const rainSuffix =
    usedWeather.source !== 'assumed' && (rainProb >= 20 || (usedWeather.wetness ?? 0) > 0)
      ? ` · ${t('res.rainProb', { prob: rainProb })}`
      : '';
  const forecastTime =
    usedWeather.source === 'forecast' && usedWeather.forecastFor
      ? new Date(usedWeather.forecastFor).toLocaleString(undefined, {
          weekday: 'short',
          hour: '2-digit',
          minute: '2-digit',
          hour12: false,
        })
      : '';
  const weatherText =
    usedWeather.source === 'forecast'
      ? `${t('res.weatherForecast', {
          time: forecastTime,
          temp: formatTemperature(usedWeather.temperatureC),
          wind: Math.round(usedWeather.windSpeedKmh),
          dir: compassLabel(usedWeather.windDirectionDeg),
        })}${rainSuffix}`
      : usedWeather.source === 'live'
        ? `${t('res.weatherLive', {
            temp: formatTemperature(usedWeather.temperatureC),
            wind: Math.round(usedWeather.windSpeedKmh),
            dir: compassLabel(usedWeather.windDirectionDeg),
          })}${rainSuffix}`
        : result.settings.useWeather
          ? t('res.weatherAssumed')
          : t('res.weatherOff');

  const batteryDetail = feasible
    ? t('res.batteryDetail', { start: settingsBattery(result), used: batteryUsed })
    : option.chargeNeededWh > 0 && option.chargeMinutes === 0
      ? t('res.batteryNoneFull')
      : t('res.batteryCharge', { wh: Math.round(option.chargeNeededWh), min: option.chargeMinutes });

  const handleTabKeyDown = (event: KeyboardEvent<HTMLButtonElement>, current: TabKey) => {
    if (event.key !== 'ArrowRight' && event.key !== 'ArrowLeft' && event.key !== 'Home' && event.key !== 'End') return;
    event.preventDefault();
    const currentIndex = TAB_KEYS.findIndex((tabItem) => tabItem.key === current);
    let nextIndex = currentIndex;
    if (event.key === 'ArrowRight') nextIndex = (currentIndex + 1) % TAB_KEYS.length;
    if (event.key === 'ArrowLeft') nextIndex = (currentIndex - 1 + TAB_KEYS.length) % TAB_KEYS.length;
    if (event.key === 'Home') nextIndex = 0;
    if (event.key === 'End') nextIndex = TAB_KEYS.length - 1;
    const next = TAB_KEYS[nextIndex].key;
    setTab(next);
    tabRefs.current[next]?.focus();
  };

  const renderGroup = (group: SegmentGroup) => {
    const actualSpeed = group.distanceM > 0 && group.timeS > 0 ? (group.distanceM / group.timeS) * 3.6 : 0;
    const surfaceText = localizeSurface(group.surfaceLabel);
    return (
      <li className="group-row" key={group.id}>
        <span className="group-swatch" style={{ background: ROAD_BAND_LABELS[group.band].color }} aria-hidden="true" />
        <div className="group-main">
          <span className="group-title">{localizeRoad(group.label)}</span>
          <span className="group-detail">
            {group.surfaceLabel === 'Sin dato de superficie' ? t('res.surfaceUnknown') : surfaceText}
            {group.signals > 0
              ? ` · ${group.signals === 1 ? t('res.groupSignalsOne', { count: group.signals }) : t('res.groupSignals', { count: group.signals })}`
              : ''}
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

  const modeLabel = (speedKmh: number): string => {
    if (speedKmh === 15) return t('res.savingsMode15');
    if (speedKmh === 25) return t('res.savingsMode25');
    return t('res.savingsCurrent', { cap: speedKmh });
  };

  return (
    <div className="results">
      <div className="result-topline">
        <button type="button" className="back-btn" onClick={onEdit}>
          <Icon name="arrowLeft" size={18} />
          {t('res.edit')}
        </button>
        <div className="result-top-actions">
          <button type="button" className="icon-btn icon-btn--bordered" onClick={onSave} aria-label={t('res.saveAria')} title={t('res.saveAria')}>
            <Icon name="bookmark" size={19} />
          </button>
          <button type="button" className="icon-btn icon-btn--bordered" onClick={onExport} aria-label={t('res.exportAria')} title={t('res.exportTitle')}>
            <Icon name="download" size={19} />
          </button>
        </div>
      </div>

      <div className="result-title">
        <h1>{result.title}</h1>
        <p>
          {result.markers.length} {result.markers.length === 1 ? t('res.pointSingular') : t('res.pointPlural')} · {t('res.priority')}{' '}
          {preferenceLabel(option.preference)}
        </p>
      </div>

      {result.source === 'offline' ? (
        <div className="offline-result-note" role="status">
          <span className="offline-result-note__icon" aria-hidden="true">
            <Icon name="info" size={16} />
          </span>
          <span>
            <strong>{t('res.offlineTitle')}</strong>
            <small>{t('res.offlineText')}</small>
          </span>
        </div>
      ) : null}

      <section className="hero-card" aria-label={t('res.heroAria')}>
        <div className="hero-main">
          <div className="hero-metric">
            <span className="hero-label">{t('res.estTime')}</span>
            <span className={`hero-value hero-value--time ${timeIsLong ? 'hero-value--long' : ''}`}>{timeText}</span>
            <span className="hero-sub">
              {t('res.avgCap', { speed: formatSpeed(option.avgSpeedKmh), cap: result.settings.speedCapKmh })}
            </span>
          </div>
          <div className="hero-metric hero-metric--battery">
            <span className="hero-label">{t('res.batteryAtArrival')}</span>
            <span className={`hero-value hero-value--battery hero-value--${batteryTone}`}>
              {feasible ? `${Math.round(Math.max(0, endPct))} %` : t('res.notEnough')}
            </span>
            <div
              className="battery-track"
              role="progressbar"
              aria-label={t('res.batteryArrivalAria')}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={Math.round(clampedEnd)}
            >
              <span className={`battery-track__fill battery-track__fill--${batteryTone}`} style={{ width: `${clampedEnd}%` }} />
            </div>
            <span className="hero-sub">{batteryDetail}</span>
            <span className={`hero-sub reserve-line ${reserve.belowReserve ? 'is-low' : ''}`}>
              {feasible
                ? t('res.reserveLine', { end: Math.round(Math.max(0, endPct)), reserve: reservePct })
                : t('res.legBatteryNone')}
              {feasible && reserve.belowReserve ? ` · ${t('res.reserveBelow', { reserve: reservePct })}` : ''}
            </span>
          </div>
        </div>
        <div className="hero-stats">
          <div className="hero-stat">
            <span className="hero-stat__label">{t('res.distance')}</span>
            <strong>{formatKm(option.distanceM)}</strong>
          </div>
          <div className="hero-stat">
            <span className="hero-stat__label">{t('res.elevation')}</span>
            <strong>
              +{option.elevationGainM} m <span className="hero-stat__muted">/ −{option.elevationLossM} m</span>
            </strong>
          </div>
          <div className="hero-stat">
            <span className="hero-stat__label">{t('res.batteryUsed')}</span>
            <strong>{formatPct(option.batteryUsedPct)}</strong>
          </div>
        </div>
      </section>

      {liveBatteryPct !== null && Math.round(liveBatteryPct) !== Math.round(result.settings.batteryPct) ? (
        <div className="live-sync" role="status">
          <span className="live-dot live-dot--on" aria-hidden="true" />
          <span className="live-sync__text">
            {t('res.liveBattery', { live: liveBatteryPct, used: Math.round(result.settings.batteryPct) })}
          </span>
          <button
            type="button"
            className="text-btn live-sync__btn"
            onClick={onRecalculateWithLive}
            disabled={recalculating}
          >
            <Icon name="refresh" size={15} />
            {recalculating ? t('res.recalculating') : t('res.recalculate')}
          </button>
        </div>
      ) : null}

      {result.options.length > 1 ? (
        <section className="panel-section panel-section--tight" aria-labelledby="route-options-title">
          <div className="section-head">
            <h2 id="route-options-title">{t('res.routeOptions')}</h2>
            <span className="section-meta">{t('res.alternatives', { count: result.options.length })}</span>
          </div>
          <div className="route-options" role="radiogroup" aria-labelledby="route-options-title">
            {result.options.map((candidate) => {
              const selected = candidate.id === option.id;
              const candidateFeasible = candidate.feasible;
              const candidateBelow = candidateFeasible && candidate.batteryEndPct < reservePct;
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
                      <span className={`tag ${selected ? 'tag--ink' : 'tag--soft'}`}>{localizeBadge(candidate.badge)}</span>
                      <span className="route-option__time">{formatDuration(candidate.timeS)}</span>
                    </span>
                    <span className="route-option__meta">
                      {formatKm(candidate.distanceM)} ·{' '}
                      {candidateFeasible
                        ? t('res.arriveWith', { pct: Math.round(Math.max(0, candidate.batteryEndPct)) })
                        : t('res.noBattery')}
                      {candidateBelow ? ` · ${t('res.reserveBelow', { reserve: reservePct })}` : ''}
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
          {t('res.conditions', {
            battery: settingsBattery(result),
            cap: result.settings.speedCapKmh,
            weather: weatherText,
          })}
        </span>
        <button type="button" className="text-btn" onClick={onOpenSettings}>
          <Icon name="settings" size={15} />
          {t('res.adjust')}
        </button>
      </div>

      <div className="tabs" role="tablist" aria-label={t('res.tabsAria')}>
        {TAB_KEYS.map((item) => {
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
              {t(item.labelKey)}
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
                  <strong>{t('res.speedPace', { cap: result.settings.speedCapKmh })}</strong>
                  <p>{t('res.speedPaceText')}</p>
                </div>
              </div>
            ) : null}

            {result.optimization.reordered ? (
              <div className="callout callout--info">
                <span className="callout__icon" aria-hidden="true">
                  <Icon name="loop" size={19} />
                </span>
                <div>
                  <strong>{t('res.orderOptimized')}</strong>
                  <p>
                    {result.optimization.method === 'straight'
                      ? t('res.orderStraight')
                      : result.optimization.method === 'offline'
                        ? t('res.orderOffline')
                        : result.optimization.savedSeconds >= 30
                          ? t('res.orderSaved', { time: formatDurationLong(result.optimization.savedSeconds) })
                          : t('res.orderMin')}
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
                  <strong>{t('res.noWarnings')}</strong>
                  <p>{t('res.noWarningsText')}</p>
                </div>
              </div>
            ) : (
              option.warnings.map((warning) => {
                const localized = localizeWarning(warning, option, reservePct);
                return (
                  <div key={warning.id} className={`callout callout--${warning.severity}`}>
                    <span className="callout__icon" aria-hidden="true">
                      <Icon name={warning.severity === 'info' ? 'info' : 'warning'} size={19} />
                    </span>
                    <div>
                      <strong>{localized.title}</strong>
                      <p>{localized.detail}</p>
                    </div>
                  </div>
                );
              })
            )}

            {savings ? (
              <section className="savings-block" aria-labelledby="savings-title">
                <div className="section-head">
                  <h3 id="savings-title">{t('res.savingsTitle')}</h3>
                </div>
                <p className="savings-intro">{t('res.savingsIntro')}</p>
                <ul className="savings-list">
                  {savings.modes.map((mode) => {
                    const current = mode.speedKmh === savings.currentSpeedCapKmh;
                    return (
                      <li key={mode.speedKmh} className={current ? 'is-current' : ''}>
                        <span className="savings-mode">
                          {current ? t('res.savingsCurrent', { cap: mode.speedKmh }) : modeLabel(mode.speedKmh)}
                        </span>
                        <b>{t('res.savingsLine', { wh: mode.consumptionWhPerKm.toFixed(1), range: mode.rangeKm.toFixed(1) })}</b>
                      </li>
                    );
                  })}
                </ul>
                {(() => {
                  const currentMode =
                    savings.modes.find((mode) => mode.speedKmh === savings.currentSpeedCapKmh) ?? savings.modes[savings.modes.length - 1];
                  const verdict = currentMode.meetsReserve ? t('res.savingsEnough') : t('res.savingsTight');
                  return (
                    <p className="savings-estimate">
                      {t('res.savingsEstimate', {
                        dist: formatKm(option.distanceM),
                        wh: Math.round(currentMode.energyForRouteWh),
                        pct: Math.round(Math.max(0, currentMode.batteryUsedPct)),
                        verdict,
                      })}
                    </p>
                  );
                })()}
                {savings.recommendation === 'slow-down' ? (
                  <div className="callout callout--warning savings-tip">
                    <span className="callout__icon" aria-hidden="true">
                      <Icon name="warning" size={19} />
                    </span>
                    <div>
                      <strong>{t('res.savingsTitle')}</strong>
                      <p>{t('res.savingsTip')}</p>
                    </div>
                  </div>
                ) : null}
                <p className="helper-text helper-text--small">{t('res.note')}</p>
              </section>
            ) : null}

            {option.legs.length > 1 ? (
              <section className="legs-block" aria-labelledby="legs-title">
                <div className="section-head">
                  <h3 id="legs-title">{t('res.legsTitle')}</h3>
                  <span className="section-meta">{t('res.legsCount', { count: option.legs.length })}</span>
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
                          <span className="leg-route">{t('res.legFromTo', { from: leg.fromName, to: leg.toName })}</span>
                          <span className="leg-meta">
                            {formatKm(leg.distanceM)} · {formatDuration(leg.timeS)} · {legBatteryText(leg.batteryStartPct, leg.batteryEndPct)}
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
                <span>{t('res.singleLeg')}</span>
              </div>
            )}
          </div>
        ) : null}

        {tab === 'tramos' ? (
          <div className="tab-content">
            <section className="terrain-block" aria-labelledby="terrain-title">
              <div className="section-head">
                <h3 id="terrain-title">{t('res.terrainTitle')}</h3>
              </div>
              <div
                className="terrain-bar"
                role="img"
                aria-label={option.terrain
                  .map((bucket) => `${t(`infra.${bucket.key}`) || bucket.label}: ${formatPct(bucket.share * 100)}`)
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
                    <span className="terrain-label">{t(`infra.${bucket.key}`) || bucket.label}</span>
                    <span className="terrain-value">
                      {formatPct(bucket.share * 100)} · {formatKm(bucket.distanceM)}
                    </span>
                  </li>
                ))}
              </ul>
            </section>

            <section className="groups-block" aria-labelledby="groups-title">
              <div className="section-head">
                <h3 id="groups-title">{t('res.groupsTitle')}</h3>
                <span className="section-meta">{t('res.groupsCount', { count: option.segments.length })}</span>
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
                        <span>{t('res.legFromTo', { from: leg.fromName, to: leg.toName })}</span>
                        <span className="groups-leg__meta">{formatKm(leg.distanceM)}</span>
                      </div>
                    ) : null}
                    <ul className="groups-list">{leg.groups.map(renderGroup)}</ul>
                  </div>
                );
              })}
              <p className="helper-text helper-text--small">{t('res.groupsHint')}</p>
            </section>
          </div>
        ) : null}

        {tab === 'relieve' ? (
          <div className="tab-content">
            <section aria-labelledby="relief-title">
              <div className="section-head">
                <h3 id="relief-title">{t('res.reliefTitle')}</h3>
              </div>
              <RouteChart option={option} profile={option.profile} />
              <div className="relief-stats">
                <div>
                  <span>{t('res.climb')}</span>
                  <strong>+{option.elevationGainM} m</strong>
                </div>
                <div>
                  <span>{t('res.drop')}</span>
                  <strong>−{option.elevationLossM} m</strong>
                </div>
                <div>
                  <span>{t('res.maxSlope')}</span>
                  <strong>{formatSignedPct(Math.max(0, option.maxSlopePct))}</strong>
                </div>
              </div>
              <p className="helper-text helper-text--small">{t('res.reliefHint')}</p>
              {result.source === 'offline' ? (
                <p className="helper-text helper-text--small">{t('res.reliefOffline')}</p>
              ) : null}
            </section>
          </div>
        ) : null}
      </div>

      <div className="result-actions-row">
        <button type="button" className="btn btn--secondary" onClick={onSave}>
          <Icon name="bookmark" size={18} />
          {t('res.save')}
        </button>
        <button type="button" className="btn btn--secondary" onClick={onExport}>
          <Icon name="download" size={18} />
          {t('res.export')}
        </button>
      </div>
    </div>
  );
}

function settingsBattery(result: PlanResult): number {
  return result.settings.batteryPct;
}
