import type { ScooterSettings } from '../types';
import { XT5_SPECS } from '../lib/scooter';
import { formatWeight } from '../lib/format';
import { t } from '../lib/i18n';
import { Icon } from './Icons';

interface ScooterControlsProps {
  settings: ScooterSettings;
  disabled?: boolean;
  onChange: (patch: Partial<ScooterSettings>) => void;
  onOpenSettings: () => void;
  liveBatteryPct: number | null;
  telemetryConnected: boolean;
  onUseLiveBattery: () => void;
  onOpenTelemetry: () => void;
}

const SPEED_OPTIONS = [
  { value: 25, nameKey: 'plan.speedLegal' },
  { value: 35, nameKey: 'plan.speedUrban' },
  { value: 50, nameKey: 'plan.speedMax' },
];

export function ScooterControls({
  settings,
  disabled = false,
  onChange,
  onOpenSettings,
  liveBatteryPct,
  telemetryConnected,
  onUseLiveBattery,
  onOpenTelemetry,
}: ScooterControlsProps) {
  const totalWeight = XT5_SPECS.scooterMassKg + settings.riderKg + settings.cargoKg;
  const batteryProgress = Math.max(0, Math.min(100, settings.batteryPct));

  return (
    <section className="panel-section" aria-labelledby="xt5-controls-title">
      <div className="section-head">
        <h2 id="xt5-controls-title">{t('plan.xt5Title')}</h2>
        <button type="button" className="text-btn" onClick={onOpenSettings} disabled={disabled}>
          <Icon name="settings" size={16} />
          {t('plan.adjust')}
        </button>
      </div>

      <div className="control-block">
        <div className="control-label-row">
          <label htmlFor="battery-now" className="control-label">
            {t('plan.batteryNow')}
          </label>
          <output htmlFor="battery-now" className="control-value">
            {settings.batteryPct} %
          </output>
        </div>
        <input
          id="battery-now"
          className="range"
          type="range"
          min={5}
          max={100}
          step={5}
          value={settings.batteryPct}
          disabled={disabled}
          onChange={(event) => onChange({ batteryPct: Number(event.target.value) })}
          style={{ ['--range-progress' as string]: `${batteryProgress}%` }}
        />
        <div className="range-scale" aria-hidden="true">
          <span>5 %</span>
          <span>50 %</span>
          <span>100 %</span>
        </div>
        {liveBatteryPct !== null ? (
          <div className="live-battery-row" role="status" aria-live="polite">
            <span className="live-dot live-dot--on" aria-hidden="true" />
            <span className="live-battery-row__text">{t('plan.liveBattery', { pct: liveBatteryPct })}</span>
            {settings.batteryPct === liveBatteryPct ? (
              <span className="live-battery-row__done">
                <Icon name="check" size={14} strokeWidth={2.6} />
                {t('plan.liveApplied')}
              </span>
            ) : (
              <button
                type="button"
                className="text-btn live-battery-row__btn"
                onClick={onUseLiveBattery}
                disabled={disabled}
              >
                {t('plan.useLiveBattery', { pct: liveBatteryPct })}
              </button>
            )}
          </div>
        ) : (
          <div className="live-battery-row live-battery-row--idle">
            <span className="live-dot" aria-hidden="true" />
            <span className="live-battery-row__text">{t('plan.liveBatteryHint')}</span>
            <button type="button" className="text-btn live-battery-row__btn" onClick={onOpenTelemetry} disabled={disabled}>
              {telemetryConnected ? t('plan.liveBatteryView') : t('plan.liveBatteryConnect')}
            </button>
          </div>
        )}
      </div>

      <div className="control-block">
        <div className="control-label-row">
          <span className="control-label" id="speed-label">
            {t('plan.paceLabel')}
          </span>
          <span className="control-hint">{t('plan.paceHint')}</span>
        </div>
        <div className="speed-options" role="radiogroup" aria-labelledby="speed-label">
          {SPEED_OPTIONS.map((option) => (
            <label key={option.value} className="speed-option">
              <input
                type="radio"
                name="speed-cap"
                value={option.value}
                className="sr-only"
                checked={settings.speedCapKmh === option.value}
                disabled={disabled}
                onChange={() => onChange({ speedCapKmh: option.value })}
              />
              <span className="speed-option__body">
                <span className="speed-option__top">
                  <span className="speed-option__num">{option.value}</span>
                  <span className="speed-option__unit">km/h</span>
                </span>
                <span className="speed-option__name">{t(option.nameKey)}</span>
              </span>
            </label>
          ))}
        </div>
        <p className="legal-note">{t('plan.legalNote')}</p>
      </div>

      <div className="conditions-row">
        <div className="conditions-row__text">
          <span className="conditions-row__label">{t('plan.conditions')}</span>
          <span>
            {t('plan.conditionsText', {
              weight: formatWeight(totalWeight),
              weather: settings.useWeather ? t('plan.weatherAuto') : t('plan.weatherOff'),
            })}
          </span>
        </div>
      </div>
    </section>
  );
}
