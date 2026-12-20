import { useMemo, useState, type CSSProperties } from 'react';
import type { TelemetryController } from '../hooks/useTelemetry';
import type { ScooterSettings } from '../types';
import type { SectionKey } from '../navigation';
import { formatDuration } from '../lib/format';
import { MODE_META, modeName } from '../lib/telemetry';
import { getLang } from '../lib/i18n';
import { computeRideStats } from '../lib/telemetryStore';
import { estimateCruiseRange, type MotorCount } from '../lib/range';
import { loadTelemetryPrefs, saveTelemetryPrefs } from '../lib/storage';
import { XT5_SPECS } from '../lib/scooter';
import { AppFooter } from './AppFooter';

interface AutonomiaSectionProps {
  telemetry: TelemetryController;
  settings: ScooterSettings;
  onNavigate: (section: SectionKey) => void;
}

const nf1 = new Intl.NumberFormat('es-AR', { minimumFractionDigits: 1, maximumFractionDigits: 1 });

function fmt1(value: number): string {
  return nf1.format(value);
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

export function AutonomiaSection({ telemetry, settings, onNavigate }: AutonomiaSectionProps) {
  const initialPrefs = useMemo(() => loadTelemetryPrefs(), []);
  const [motors, setMotors] = useState<MotorCount>(initialPrefs.motors);
  const [cruiseSpeedKmh, setCruiseSpeedKmh] = useState(initialPrefs.cruiseSpeedKmh);
  const [needKm, setNeedKm] = useState(initialPrefs.needKm);
  const [needKmText, setNeedKmText] = useState(String(initialPrefs.needKm));
  const [manualBatteryText, setManualBatteryText] = useState(String(Math.round(settings.batteryPct)));

  const liveBatteryPct = telemetry.liveBatteryPct;
  const latest = telemetry.store.latest;
  const stats = useMemo(() => computeRideStats(telemetry.store.samples, XT5_SPECS.nominalWh), [telemetry.store.samples]);

  const parsedManualBattery = Number(manualBatteryText.replace(',', '.'));
  const manualBatteryPct =
    manualBatteryText.trim() !== '' && Number.isFinite(parsedManualBattery)
      ? clamp(parsedManualBattery, 5, 100)
      : clamp(settings.batteryPct, 5, 100);

  const batteryUsed = liveBatteryPct ?? manualBatteryPct;
  const totalMassKg = XT5_SPECS.scooterMassKg + settings.riderKg + settings.cargoKg;

  const estimate = useMemo(
    () =>
      estimateCruiseRange({
        speedKmh: cruiseSpeedKmh,
        motors,
        totalMassKg,
        batteryPct: batteryUsed,
        batteryHealthPct: settings.batteryHealthPct,
        temperatureC: 20,
      }),
    [cruiseSpeedKmh, motors, totalMassKg, batteryUsed, settings.batteryHealthPct],
  );

  let needResult: string;
  if (needKm <= 0) {
    needResult = 'Ingresá una distancia para saber si alcanza.';
  } else if (estimate.rangeKm >= needKm) {
    needResult = `Alcanza: te sobran ${fmt1(estimate.rangeKm - needKm)} km.`;
  } else {
    needResult = `No alcanza: te faltan ${fmt1(needKm - estimate.rangeKm)} km.`;
  }

  const persist = (next: { motors: MotorCount; cruiseSpeedKmh: number; needKm: number }) => {
    saveTelemetryPrefs(next);
  };

  const handleMotorsChange = (value: MotorCount) => {
    setMotors(value);
    persist({ motors: value, cruiseSpeedKmh, needKm });
  };

  const handleSpeedChange = (value: number) => {
    setCruiseSpeedKmh(value);
    persist({ motors, cruiseSpeedKmh: value, needKm });
  };

  const handleNeedKmChange = (raw: string) => {
    setNeedKmText(raw);
    const value = Number(raw.replace(',', '.'));
    if (raw.trim() !== '' && Number.isFinite(value) && value >= 0 && value <= 300) {
      const rounded = Math.round(value * 10) / 10;
      setNeedKm(rounded);
      persist({ motors, cruiseSpeedKmh, needKm: rounded });
    }
  };

  const observedWhPerKm = stats.observedWhPerKm;
  const currentMode = telemetry.status === 'connected' ? latest.mode : null;
  const modeEntries = Object.entries(MODE_META)
    .map(([key, meta]) => ({ value: Number(key), meta }))
    .sort((a, b) => a.value - b.value);

  return (
    <div className="cc-page autonomy-page">
      <div className="cc-page__inner">
        <header className="cc-page-head">
          <div>
            <p className="cc-kicker">Antes de salir</p>
            <h1>Autonomía estimada</h1>
            <p className="cc-lead">
              Elegí motores y velocidad aproximada. La cuenta usa tu peso, equipaje y salud de batería de Ajustes;
              no necesitás saber cuántos Wh/km consume.
            </p>
          </div>
          <span className="cc-updated">Llano · sin viento · 20 °C</span>
        </header>

        <div className="autonomy-layout">
          <section className="inst-card autonomy-result" aria-labelledby="autonomy-result-title">
            <p className="inst-kicker" id="autonomy-result-title">
              Con {batteryUsed} % de batería te quedan aproximadamente
            </p>
            <div className="autonomy-huge">
              <strong>{fmt1(estimate.rangeKm)}</strong>
              <span>km</span>
            </div>
            <p className="autonomy-capacity">
              {batteryUsed} % de {Math.round(estimate.usableWh)} Wh útiles (720 Wh × 90 % × salud{' '}
              {settings.batteryHealthPct} %) · batería {liveBatteryPct !== null ? 'en vivo' : 'manual'}
            </p>

            <div className="autonomy-readouts">
              <div>
                <span className="inst-kicker">Consumo estimado</span>
                <strong>{fmt1(estimate.consumptionWhPerKm)} Wh/km</strong>
              </div>
              <div>
                <span className="inst-kicker">Potencia de crucero</span>
                <strong>{Math.round(estimate.cruisePowerW)} W</strong>
              </div>
              <div>
                <span className="inst-kicker">Duración aprox.</span>
                <strong>{formatDuration(estimate.durationS)}</strong>
                <small>a {fmt1(estimate.effectiveSpeedKmh)} km/h</small>
              </div>
            </div>

            {estimate.limitedByMotor ? (
              <p className="cc-alert cc-alert--warn" role="status">
                Con {motors === 1 ? '1 motor' : '2 motores'} el XT5 sostiene hasta ≈{' '}
                {fmt1(estimate.maxSustainableSpeedKmh)} km/h en llano; calculamos a esa velocidad.
              </p>
            ) : null}

            <p className="autonomy-need" role="status">
              {needResult}
            </p>
          </section>

          <form className="inst-card autonomy-controls" onSubmit={(event) => event.preventDefault()}>
            <fieldset className="cc-field">
              <legend>Motores</legend>
              <div className="cc-segmented" role="radiogroup" aria-label="Cantidad de motores">
                {([1, 2] as MotorCount[]).map((count) => (
                  <label key={count} className="cc-segmented__option">
                    <input
                      type="radio"
                      name="autonomia-motores"
                      value={count}
                      className="sr-only"
                      checked={motors === count}
                      onChange={() => handleMotorsChange(count)}
                    />
                    <span className="cc-segmented__body">
                      <span className="cc-segmented__top">
                        <strong>{count}</strong>
                        <span>{count === 1 ? 'motor' : 'motores'}</span>
                      </span>
                      <small>{count === 1 ? '800 W' : '1600 W'}</small>
                    </span>
                  </label>
                ))}
              </div>
            </fieldset>

            <div className="cc-field">
              <div className="cc-field__row">
                <label htmlFor="autonomia-velocidad">Velocidad aproximada</label>
                <output htmlFor="autonomia-velocidad">{cruiseSpeedKmh} km/h</output>
              </div>
              <input
                id="autonomia-velocidad"
                className="cc-range"
                type="range"
                min={10}
                max={50}
                step={5}
                value={cruiseSpeedKmh}
                onChange={(event) => handleSpeedChange(Number(event.target.value))}
                style={{ ['--pct' as string]: `${((cruiseSpeedKmh - 10) / 40) * 100}%` } as CSSProperties}
              />
              <div className="cc-range-scale" aria-hidden="true">
                <span>10</span>
                <span>30</span>
                <span>50 km/h</span>
              </div>
            </div>

            {liveBatteryPct === null ? (
              <div className="cc-field">
                <label htmlFor="autonomia-bateria">Batería ahora (%)</label>
                <input
                  id="autonomia-bateria"
                  className="cc-input"
                  type="number"
                  inputMode="numeric"
                  min={5}
                  max={100}
                  step={1}
                  value={manualBatteryText}
                  onChange={(event) => setManualBatteryText(event.target.value)}
                  onBlur={() => setManualBatteryText(String(Math.round(manualBatteryPct)))}
                />
                <p className="cc-hint">
                  Sin lectura en vivo: se usa la batería que cargues acá o la de Ajustes. Con el XT5 conectado se
                  toma automáticamente.
                </p>
              </div>
            ) : (
              <div className="live-battery-chip" role="status">
                <span className="cc-live-dot" aria-hidden="true" />
                <span>
                  Batería en vivo: <strong>{liveBatteryPct} %</strong>
                </span>
              </div>
            )}

            <div className="cc-field">
              <label htmlFor="autonomia-necesarios">¿Cuántos km necesitás?</label>
              <input
                id="autonomia-necesarios"
                className="cc-input"
                type="number"
                inputMode="decimal"
                min={0}
                max={300}
                step={1}
                value={needKmText}
                onChange={(event) => handleNeedKmChange(event.target.value)}
                onBlur={() => setNeedKmText(String(needKm))}
              />
            </div>

            <button type="button" className="quick-link" onClick={() => onNavigate('estado')}>
              Volver al estado del XT5
              <span aria-hidden="true">·</span>
              {liveBatteryPct !== null ? 'Lectura en vivo activa' : 'Conectá el scooter para usar la batería real'}
            </button>
          </form>
        </div>

        <section className="inst-panel modes-panel" aria-labelledby="modes-panel-title">
          <div className="inst-panel__head">
            <div>
              <p className="cc-kicker">Velocidad máxima por modo</p>
              <h2 id="modes-panel-title">Topes del XT5</h2>
            </div>
          </div>
          <div className="mode-cards">
            {modeEntries.map(({ value, meta }) => (
              <div className={`mode-card ${currentMode === value ? 'is-current' : ''}`} key={value}>
                <span className="mode-card__name">{modeName(value, getLang() === 'en' ? 'en' : 'es')}</span>
                <strong>{meta.maxSpeedKmh} km/h</strong>
                <small>
                  {meta.limiterKmh !== undefined
                    ? `${meta.limiterKmh} km/h con limitador encendido`
                    : 'Tope del modo'}
                </small>
                {currentMode === value ? <span className="mode-card__badge">Modo actual</span> : null}
              </div>
            ))}
          </div>
        </section>

        <p className="cc-note">
          Cálculo en llano, sin viento y a velocidad constante (20 °C). Peso usado: {settings.riderKg} kg de conductor +{' '}
          {settings.cargoKg} kg de equipaje + {XT5_SPECS.scooterMassKg} kg del XT5 = {totalMassKg} kg (se ajusta en
          Ajustes). A velocidad de crucero, 1 o 2 motores consumen parecido: la diferencia está en la potencia y en
          la velocidad máxima sostenible. En ciudad, con frenadas y arranques, el consumo sube.
        </p>

        {observedWhPerKm !== null ? (
          <div className="observed-card">
            <div>
              <span className="inst-kicker">Consumo real observado en este viaje</span>
              <strong>{fmt1(observedWhPerKm)} Wh/km</strong>
            </div>
            <p>
              Aproximado, con {fmt1(stats.distanceKm)} km recorridos y {Math.round(stats.energyWh)} Wh de caída de
              batería desde que se conectó la app.
            </p>
          </div>
        ) : null}

        <AppFooter />
      </div>
    </div>
  );
}
