import { useMemo } from 'react';
import type { TelemetryController } from '../hooks/useTelemetry';
import type { ScooterSettings } from '../types';
import type { SectionKey } from '../navigation';
import { modeLimitLabel, modeName } from '../lib/telemetry';
import { estimateCruiseRange } from '../lib/range';
import { loadTelemetryPrefs } from '../lib/storage';
import { XT5_SPECS } from '../lib/scooter';
import { getLang } from '../lib/i18n';
import { Icon } from './Icons';
import { TelemetryChart } from './TelemetryChart';
import { ScooterSchematic } from './ScooterSchematic';
import { AppFooter } from './AppFooter';

interface EstadoSectionProps {
  telemetry: TelemetryController;
  settings: ScooterSettings;
  onNavigate: (section: SectionKey) => void;
}

const nf1 = new Intl.NumberFormat('es-AR', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const nf2 = new Intl.NumberFormat('es-AR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const fmt1 = (value: number) => nf1.format(value);
const fmt2 = (value: number) => nf2.format(value);
const formatTime = (timestamp: number) => new Date(timestamp).toLocaleTimeString('es-AR', { hour12: false });
const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));
const toggleLabel = (value: boolean | null, on: string, off: string) => (value === null ? '--' : value ? on : off);
const FRAME_STALE_MS = 10_000;
const TOP_SPEED_KMH = 50;

const MODES = [
  { id: 0, name: 'Caminar', limit: '6' },
  { id: 1, name: 'Eco', limit: '10' },
  { id: 2, name: 'D', limit: '15' },
  { id: 3, name: 'S', limit: '50' },
] as const;

const TAPE_TICKS = Array.from({ length: 11 }, (_, index) => index * 5);
const BATTERY_CELLS = Array.from({ length: 10 }, (_, index) => index);

export function EstadoSection({ telemetry, settings, onNavigate }: EstadoSectionProps) {
  const { latest, history, diagnostics } = telemetry.store;
  const { status } = telemetry;
  const connected = status === 'connected';
  const connecting = status === 'connecting';
  const demo = telemetry.demo;
  const liveBatteryPct = telemetry.liveBatteryPct;
  const prefs = useMemo(() => loadTelemetryPrefs(), []);
  const now = Date.now();
  const staleFrames = connected
    ? Object.values(diagnostics).filter((frame) => now - frame.lastAt > FRAME_STALE_MS)
    : [];

  const batteryPct = latest.battery;
  const hasReading = latest.updatedAt !== null;
  const speedKmh = latest.speedKmh;
  const speedLabel = speedKmh !== null ? fmt1(speedKmh) : '--';
  const batteryLabel = batteryPct !== null ? String(batteryPct) : '--';
  const speedPct = clamp(((speedKmh ?? 0) / TOP_SPEED_KMH) * 100, 0, 100);

  const quickBattery = connected ? (liveBatteryPct ?? batteryPct ?? settings.batteryPct) : settings.batteryPct;
  const quickRange = estimateCruiseRange({
    speedKmh: prefs.cruiseSpeedKmh,
    motors: prefs.motors,
    totalMassKg: XT5_SPECS.scooterMassKg + settings.riderKg + settings.cargoKg,
    batteryPct: quickBattery,
    batteryHealthPct: settings.batteryHealthPct,
    temperatureC: 20,
  });

  const mode = latest.mode;
  const activeMode = mode !== null && mode >= 0 && mode <= 3 ? mode : null;
  const modeText = mode !== null ? modeName(mode, getLang() === 'en' ? 'en' : 'es') : '--';
  const modeSub = mode !== null ? (modeLimitLabel(mode, getLang() === 'en' ? 'en' : 'es') ?? 'Marcha seleccionada') : 'Sin datos del scooter';
  const limitValue = latest.speedLimitKmh;
  const limitText = limitValue !== null ? `${limitValue} km/h` : '--';
  const limitSub =
    limitValue === 25 ? 'Limitador encendido' : limitValue === 50 ? 'Sin limitador' : 'Tope configurado';

  const updatedText = hasReading ? `Actualizado ${formatTime(latest.updatedAt!)}` : 'Sin datos todavía';
  const connectionLabel = connected
    ? demo
      ? 'Demo en curso'
      : `Conectado · ${telemetry.deviceName || 'EROBOT'}`
    : connecting
      ? 'Buscando EROBOT…'
      : 'XT5 sin conexión';
  const freshnessText = connected
    ? updatedText
    : hasReading
      ? `Última lectura ${formatTime(latest.updatedAt!)}`
      : 'Sin lecturas todavía';

  const states: Array<{ key: string; label: string; value: string; tone: 'on' | 'off' | 'warn' | 'neutral' }> = [
    {
      key: 'lights',
      label: 'Luces',
      value: toggleLabel(latest.lightsOn, 'Encendidas', 'Apagadas'),
      tone: latest.lightsOn === null ? 'off' : latest.lightsOn ? 'on' : 'off',
    },
    {
      key: 'lock',
      label: 'Bloqueo',
      value: toggleLabel(latest.locked, 'Bloqueado', 'Desbloqueado'),
      tone: latest.locked === null ? 'off' : latest.locked ? 'warn' : 'on',
    },
    {
      key: 'brake',
      label: 'Freno',
      value: toggleLabel(latest.brake, 'Apretado', 'Libre'),
      tone: latest.brake === null ? 'off' : latest.brake ? 'warn' : 'off',
    },
    {
      key: 'frontMotor',
      label: 'Motor delantero',
      value: toggleLabel(latest.frontMotorOn, 'Encendido', 'Apagado'),
      tone: latest.frontMotorOn === null ? 'off' : latest.frontMotorOn ? 'on' : 'off',
    },
    {
      key: 'cruise',
      label: 'Control de crucero',
      value: toggleLabel(latest.cruise, 'Activado', 'Desactivado'),
      tone: latest.cruise === null ? 'off' : latest.cruise ? 'on' : 'off',
    },
    {
      key: 'zeroStart',
      label: 'Zero start',
      value:
        latest.kickStart === null ? '--' : latest.kickStart ? 'Desactivado (kick start)' : 'Activado',
      tone: latest.kickStart === null ? 'off' : latest.kickStart ? 'neutral' : 'on',
    },
    {
      key: 'units',
      label: 'Unidades',
      value: toggleLabel(latest.miles, 'Millas (mi)', 'Kilómetros (km)'),
      tone: latest.miles === null ? 'off' : 'neutral',
    },
    {
      key: 'limiter',
      label: 'Limitador 25 km/h',
      value: limitValue === null ? '--' : limitValue <= 25 ? 'Encendido' : 'Apagado',
      tone: limitValue !== null && limitValue <= 25 ? 'on' : 'off',
    },
  ];

  return (
    <div className="cc-page ix-page">
      <div className="ix-wrap">
        <header className="ix-bar" aria-label="Conexión y estado de actualización">
          <div className="ix-bar__status">
            <span className={`ix-status ${connected ? 'is-live' : ''} ${connecting ? 'is-connecting' : ''}`}>
              <i aria-hidden="true" />
              {connectionLabel}
            </span>
            <span className="ix-bar__meta">{freshnessText}</span>
          </div>

          <div className="ix-bar__actions">
            {connected ? (
              <>
                <button type="button" className="btn btn--secondary btn--sm" onClick={telemetry.disconnect}>
                  {demo ? 'Detener demo' : 'Desconectar'}
                </button>
              </>
            ) : (
              <>
                {telemetry.supported ? (
                  <>
                    <button
                      type="button"
                      className="btn btn--primary btn--sm"
                      onClick={telemetry.connect}
                      disabled={connecting}
                    >
                      {connecting ? 'Conectando…' : 'Conectar EROBOT'}
                    </button>
                    <button
                      type="button"
                      className="btn btn--secondary btn--sm"
                      onClick={telemetry.connectAny}
                      disabled={connecting}
                    >
                      Mostrar todos los BLE
                    </button>
                    <button
                      type="button"
                      className="btn btn--ghost btn--sm"
                      onClick={telemetry.startDemo}
                      disabled={connecting}
                    >
                      Probar demo
                    </button>
                  </>
                ) : (
                  <button type="button" className="btn btn--primary btn--sm" onClick={telemetry.startDemo}>
                    Probar demo
                  </button>
                )}
              </>
            )}
          </div>
        </header>

        {!connected ? (
          <p className="ix-bar__hint">
            {status === 'unsupported'
              ? 'Este navegador no tiene Web Bluetooth. Abrí XT5 Control en Chrome o Edge (Android o Windows) o probá la demo.'
              : 'Vinculá el EROBOT para ver el estado real del scooter. Solo lectura por Bluetooth: no lo emparejes desde los ajustes del sistema.'}
          </p>
        ) : null}

        {staleFrames.length > 0 ? (
          <p className="ix-alert" role="status">
            {staleFrames.map((frame) => `0x${frame.cmd.toString(16).padStart(2, '0').toUpperCase()}`).join(', ')} sin
            actualizar. Mirá Ajustes → Diagnóstico.
          </p>
        ) : null}

        {status === 'error' ? (
          <p className="ix-alert is-error" role="alert">
            No pudimos conectar: {telemetry.error || 'error de conexión'}. Revisá que el scooter esté encendido, cerca y
            sin emparejar en Windows, y volvé a intentar.
          </p>
        ) : null}

        <section className="ix-cluster" aria-label="Tablero en vivo">
          <div className="ix-pod ix-speed-pod">
            <div className="ix-pod__top">
              <span className="ix-label">Modo de marcha</span>
              <ol className="ix-modes" aria-label="Modos del XT5">
                {MODES.map((item) => (
                  <li
                    key={item.id}
                    className={`ix-mode ${activeMode === item.id ? 'is-active' : ''}`}
                    aria-current={activeMode === item.id ? 'true' : undefined}
                  >
                    <span>{item.name}</span>
                    <small>{item.limit}</small>
                  </li>
                ))}
              </ol>
            </div>

            <div className="ix-speed-main">
              <div className="ix-speed-value" role="img" aria-label={`Velocidad ${speedLabel} kilómetros por hora`}>
                <strong key={speedLabel}>{speedLabel}</strong>
                <span>km/h</span>
              </div>
              <div className="ix-limit">
                <span className="ix-label">Límite configurado</span>
                <strong>{limitText}</strong>
                <small>{limitSub}</small>
              </div>
            </div>

            <div className="ix-tape" aria-hidden="true">
              <div className="ix-tape__track">
                <span className="ix-tape__fill" style={{ width: `${speedPct}%` }} />
                <span className="ix-tape__needle" style={{ left: `${speedPct}%` }} />
                {TAPE_TICKS.map((tick) => (
                  <span
                    key={tick}
                    className={[
                      'ix-tape__tick',
                      tick % 10 === 0 ? 'is-major' : '',
                      limitValue === tick ? 'is-limit' : '',
                    ]
                      .filter(Boolean)
                      .join(' ')}
                    style={{ left: `${(tick / TOP_SPEED_KMH) * 100}%` }}
                  >
                    {tick % 10 === 0 ? <em>{tick}</em> : null}
                  </span>
                ))}
              </div>
            </div>

            <p className="ix-speed-sub">
              <strong>{modeText}</strong>
              <span>{mode !== null ? modeSub : 'Conectá el XT5 para leer la marcha'}</span>
            </p>
          </div>

          <div className="ix-pod ix-batt-pod">
            <div className="ix-batt-head">
              <span className="ix-label">Batería</span>
              <div className="ix-batt-value" role="img" aria-label={`Batería ${batteryLabel} por ciento`}>
                <strong key={batteryLabel}>{batteryLabel}</strong>
                <span>%</span>
              </div>
            </div>

            <div
              className={`ix-cells ${batteryPct !== null && batteryPct <= 20 ? 'is-low' : ''}`}
              role="meter"
              aria-label="Carga de batería"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={batteryPct ?? undefined}
            >
              {BATTERY_CELLS.map((cell) => {
                const fill = batteryPct === null ? 0 : clamp(batteryPct - cell * 10, 0, 10) * 10;
                return (
                  <span key={cell} className="ix-cell">
                    <i style={{ height: `${fill}%` }} />
                  </span>
                );
              })}
            </div>

            <div className="ix-batt-foot">
              <div>
                <span className="ix-label">Autonomía estimada</span>
                <strong className="ix-range">
                  {fmt1(quickRange.rangeKm)}
                  <small> km</small>
                </strong>
              </div>
              <button type="button" className="ix-link" onClick={() => onNavigate('autonomia')}>
                Calculadora
                <Icon name="arrowRight" size={14} />
              </button>
            </div>
          </div>
        </section>

        <section className="ix-panel ix-machine" aria-labelledby="ix-machine-title">
          <div className="ix-panel__head">
            <div>
              <p className="ix-kicker">Lecturas en vivo</p>
              <h2 id="ix-machine-title">Sistema XT5</h2>
            </div>
            <span className="ix-panel__meta">{connected ? (demo ? 'Demo en vivo' : 'En vivo') : 'Sin conexión'}</span>
          </div>

          <div className="ix-machine__body">
            <div className="ix-machine__stage">
              <ScooterSchematic
                lightsOn={latest.lightsOn === true}
                frontMotorOn={latest.frontMotorOn === true}
                locked={latest.locked === true}
                brake={latest.brake === true}
                speedKmh={speedKmh ?? 0}
              />
            </div>

            <ul className="ix-tells" aria-label="Estados del XT5">
              {states.map((state) => (
                <li className={`ix-tell is-${state.tone}`} key={state.key}>
                  <i aria-hidden="true" />
                  <span className="ix-tell__label">{state.label}</span>
                  <strong className="ix-tell__value">{state.value}</strong>
                </li>
              ))}
            </ul>
          </div>
        </section>

        <div className="ix-metrics" aria-label="Otras lecturas">
          <div className="ix-metric">
            <span className="ix-label">Odómetro</span>
            <strong>{latest.odometerKm !== null ? `${fmt1(latest.odometerKm)} km` : '--'}</strong>
            <small>Total del XT5</small>
          </div>
          <div className="ix-metric">
            <span className="ix-label">Voltaje</span>
            <strong>{latest.voltageV !== null ? `${fmt2(latest.voltageV)} V` : '--'}</strong>
            <small>Pack de 48 V</small>
          </div>
          <div className="ix-metric">
            <span className="ix-label">Temperaturas</span>
            <strong>
              {latest.temp1C !== null && latest.temp2C !== null ? `${latest.temp1C} / ${latest.temp2C} °C` : '--'}
            </strong>
            <small>Temp. 1 / Temp. 2 (aprox.)</small>
          </div>
        </div>

        <section className="ix-panel ix-chart" aria-labelledby="ix-chart-title">
          <div className="ix-panel__head">
            <div>
              <p className="ix-kicker">Últimos 2 minutos</p>
              <h2 id="ix-chart-title">Velocidad y batería</h2>
            </div>
            <div className="cc-chart-legend" aria-hidden="true">
              <span>
                <i className="cc-chart-legend__line cc-chart-legend__line--speed" />
                Velocidad (km/h)
              </span>
              <span>
                <i className="cc-chart-legend__line cc-chart-legend__line--battery" />
                Batería (%)
              </span>
            </div>
          </div>
          <TelemetryChart history={history} />
        </section>

        <AppFooter />
      </div>
    </div>
  );
}
