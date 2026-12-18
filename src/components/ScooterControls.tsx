import type { ScooterSettings } from '../types';
import { XT5_SPECS } from '../lib/scooter';
import { formatWeight } from '../lib/format';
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
  { value: 25, name: 'Legal', hint: 'Tope 25' },
  { value: 35, name: 'Urbano', hint: 'Tope 35' },
  { value: 50, name: 'Máximo', hint: 'Tope 50' },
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
        <h2 id="xt5-controls-title">Tu XT5</h2>
        <button type="button" className="text-btn" onClick={onOpenSettings} disabled={disabled}>
          <Icon name="settings" size={16} />
          Ajustar
        </button>
      </div>

      <div className="control-block">
        <div className="control-label-row">
          <label htmlFor="battery-now" className="control-label">
            Batería ahora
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
            <span className="live-battery-row__text">
              En vivo: <strong>{liveBatteryPct} %</strong>
            </span>
            {settings.batteryPct === liveBatteryPct ? (
              <span className="live-battery-row__done">
                <Icon name="check" size={14} strokeWidth={2.6} />
                Aplicada
              </span>
            ) : (
              <button
                type="button"
                className="text-btn live-battery-row__btn"
                onClick={onUseLiveBattery}
                disabled={disabled}
              >
                Usar {liveBatteryPct} %
              </button>
            )}
          </div>
        ) : (
          <div className="live-battery-row live-battery-row--idle">
            <span className="live-dot" aria-hidden="true" />
            <span className="live-battery-row__text">Batería real por Bluetooth del XT5</span>
            <button type="button" className="text-btn live-battery-row__btn" onClick={onOpenTelemetry} disabled={disabled}>
              {telemetryConnected ? 'Ver' : 'Conectar'}
            </button>
          </div>
        )}
      </div>

      <div className="control-block">
        <div className="control-label-row">
          <span className="control-label" id="speed-label">
            Ritmo de manejo
          </span>
          <span className="control-hint">Tope usado en el cálculo</span>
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
                <span className="speed-option__name">{option.name}</span>
              </span>
            </label>
          ))}
        </div>
        <p className="legal-note">
          Referencia: en CABA (Ley 6164) el tope es 25 km/h y 500 W. Revisá la normativa de tu ciudad. El XT5
          declara 1600 W y 50 km/h.
        </p>
      </div>

      <div className="conditions-row">
        <div className="conditions-row__text">
          <span className="conditions-row__label">Condiciones</span>
          <span>
            {formatWeight(totalWeight)} totales con el XT5 ·{' '}
            {settings.useWeather ? 'clima automático al calcular' : '20 °C y sin viento'}
          </span>
        </div>
      </div>
    </section>
  );
}
