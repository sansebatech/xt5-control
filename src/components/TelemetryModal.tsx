import { useEffect, useMemo, useRef, useState } from 'react';
import type { TelemetryController } from '../hooks/useTelemetry';
import { formatDuration } from '../lib/format';
import { XT5_SPECS } from '../lib/scooter';
import { modeLimitLabel, modeName } from '../lib/telemetry';
import { computeRideStats, type FrameDiagnostics } from '../lib/telemetryStore';
import { estimateCruiseRange, type MotorCount } from '../lib/range';
import { loadTelemetryPrefs, saveTelemetryPrefs } from '../lib/storage';
import { Icon } from './Icons';
import { Modal } from './Modal';
import { TelemetryChart } from './TelemetryChart';

interface TelemetryModalProps {
  telemetry: TelemetryController;
  batteryHealthPct: number;
  riderKg: number;
  cargoKg: number;
  defaultBatteryPct: number;
  canApplyToPlan: boolean;
  onApplyBattery: (pct: number) => void;
  onClose: () => void;
}

const nf1 = new Intl.NumberFormat('es-AR', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const nf2 = new Intl.NumberFormat('es-AR', { minimumFractionDigits: 1, maximumFractionDigits: 2 });

function fmt1(value: number): string {
  return nf1.format(value);
}

function fmt2(value: number): string {
  return nf2.format(value);
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function formatTime(timestamp: number): string {
  return new Date(timestamp).toLocaleTimeString('es-AR', { hour12: false });
}

function hex2(value: number): string {
  return (value & 0xff).toString(16).padStart(2, '0').toUpperCase();
}

function ageLabel(timestamp: number, now: number): string {
  const seconds = Math.max(0, Math.round((now - timestamp) / 1000));
  if (seconds < 2) return 'recién';
  if (seconds < 60) return `hace ${seconds} s`;
  const minutes = Math.round(seconds / 60);
  return `hace ${minutes} min`;
}

const FRAME_STALE_MS = 10_000;

function statusLabel(telemetry: TelemetryController): string {
  if (telemetry.status === 'unsupported') return 'Web Bluetooth no disponible';
  if (telemetry.status === 'connecting') return 'Conectando…';
  if (telemetry.status === 'connected') {
    return telemetry.demo ? 'Demo en curso' : `Conectado · ${telemetry.deviceName || 'EROBOT'}`;
  }
  if (telemetry.status === 'error') return 'Error de conexión';
  return 'Sin conectar';
}

function statusTone(telemetry: TelemetryController): 'on' | 'connecting' | 'demo' | 'error' | 'off' {
  if (telemetry.status === 'connected') return telemetry.demo ? 'demo' : 'on';
  if (telemetry.status === 'connecting') return 'connecting';
  if (telemetry.status === 'error' || telemetry.status === 'unsupported') return 'error';
  return 'off';
}

export function TelemetryModal({
  telemetry,
  batteryHealthPct,
  riderKg,
  cargoKg,
  defaultBatteryPct,
  canApplyToPlan,
  onApplyBattery,
  onClose,
}: TelemetryModalProps) {
  const initialPrefs = useMemo(() => loadTelemetryPrefs(), []);
  const [motors, setMotors] = useState<MotorCount>(initialPrefs.motors);
  const [cruiseSpeedKmh, setCruiseSpeedKmh] = useState(initialPrefs.cruiseSpeedKmh);
  const [needKm, setNeedKm] = useState(initialPrefs.needKm);
  const [needKmText, setNeedKmText] = useState(String(initialPrefs.needKm));
  const [manualBatteryText, setManualBatteryText] = useState(String(Math.round(defaultBatteryPct)));
  const logRef = useRef<HTMLDivElement>(null);

  const { latest, history, samples, logRows, diagnostics, recentChanges } = telemetry.store;
  const liveBatteryPct = telemetry.liveBatteryPct;
  const connected = telemetry.status === 'connected';
  const connecting = telemetry.status === 'connecting';
  const demo = telemetry.demo;
  const tone = statusTone(telemetry);
  const now = Date.now();
  const diagFrames: FrameDiagnostics[] = Object.values(diagnostics).sort((a, b) => a.cmd - b.cmd);
  const staleFrames = connected
    ? diagFrames.filter((frame) => now - frame.lastAt > FRAME_STALE_MS)
    : [];

  const stats = useMemo(() => computeRideStats(samples, XT5_SPECS.nominalWh), [samples]);

  const parsedManualBattery = Number(manualBatteryText.replace(',', '.'));
  const manualBatteryPct =
    manualBatteryText.trim() !== '' && Number.isFinite(parsedManualBattery)
      ? clamp(parsedManualBattery, 5, 100)
      : clamp(defaultBatteryPct, 5, 100);
  const batteryUsed = liveBatteryPct ?? manualBatteryPct;
  const totalMassKg = XT5_SPECS.scooterMassKg + riderKg + cargoKg;

  const estimate = useMemo(
    () =>
      estimateCruiseRange({
        speedKmh: cruiseSpeedKmh,
        motors,
        totalMassKg,
        batteryPct: batteryUsed,
        batteryHealthPct,
        temperatureC: 20,
      }),
    [cruiseSpeedKmh, motors, totalMassKg, batteryUsed, batteryHealthPct],
  );

  let needResult: string;
  if (needKm <= 0) {
    needResult = 'Ingresá una distancia.';
  } else if (estimate.rangeKm >= needKm) {
    needResult = `Alcanza: te sobran ${fmt1(estimate.rangeKm - needKm)} km.`;
  } else {
    needResult = `No alcanza: te faltan ${fmt1(needKm - estimate.rangeKm)} km.`;
  }

  const observedWhPerKm = stats.observedWhPerKm;

  useEffect(() => {
    const node = logRef.current;
    if (!node) return;
    node.scrollTop = node.scrollHeight;
  }, [logRows.length]);

  const persistPrefs = (next: { motors: MotorCount; cruiseSpeedKmh: number; needKm: number }) => {
    saveTelemetryPrefs(next);
  };

  const handleMotorsChange = (value: MotorCount) => {
    setMotors(value);
    persistPrefs({ motors: value, cruiseSpeedKmh, needKm });
  };

  const handleSpeedChange = (value: number) => {
    setCruiseSpeedKmh(value);
    persistPrefs({ motors, cruiseSpeedKmh: value, needKm });
  };

  const handleNeedKmChange = (raw: string) => {
    setNeedKmText(raw);
    const value = Number(raw.replace(',', '.'));
    if (raw.trim() !== '' && Number.isFinite(value) && value >= 0 && value <= 300) {
      const rounded = Math.round(value * 10) / 10;
      setNeedKm(rounded);
      persistPrefs({ motors, cruiseSpeedKmh, needKm: rounded });
    }
  };

  const toggleLabel = (value: boolean | null, on: string, off: string): string =>
    value === null ? '—' : value ? on : off;

  const cards: Array<{
    key: string;
    label: string;
    value: string;
    unit?: string;
    sub: string;
    bar?: number;
  }> = [
    {
      key: 'battery',
      label: 'Batería',
      value: latest.battery !== null ? String(latest.battery) : '—',
      unit: '%',
      sub: 'Carga restante',
      bar: latest.battery !== null ? clamp(latest.battery, 0, 100) : undefined,
    },
    {
      key: 'speed',
      label: 'Velocidad',
      value: latest.speedKmh !== null ? fmt1(latest.speedKmh) : '—',
      unit: 'km/h',
      sub: 'En movimiento',
    },
    {
      key: 'voltage',
      label: 'Voltaje',
      value: latest.voltageV !== null ? fmt2(latest.voltageV) : '—',
      unit: 'V',
      sub: 'Pack de 48 V',
    },
    {
      key: 'odometer',
      label: 'Odómetro',
      value: latest.odometerKm !== null ? fmt1(latest.odometerKm) : '—',
      unit: 'km',
      sub: 'Trama 0x21 bytes 8–9',
    },
    {
      key: 'mode',
      label: 'Modo',
      value: latest.mode !== null ? modeName(latest.mode) : '—',
      sub: latest.mode !== null ? (modeLimitLabel(latest.mode) ?? 'Marcha seleccionada') : 'Marcha seleccionada',
    },
    {
      key: 'speedLimit',
      label: 'Límite de velocidad',
      value: latest.speedLimitKmh !== null ? String(latest.speedLimitKmh) : '—',
      unit: 'km/h',
      sub:
        latest.speedLimitKmh === null
          ? 'Tope configurado'
          : latest.speedLimitKmh <= 25
            ? 'Limitador encendido'
            : 'Sin limitador',
    },
    {
      key: 'temps',
      label: 'Temperaturas',
      value:
        latest.temp1C !== null && latest.temp2C !== null ? `${latest.temp1C} / ${latest.temp2C}` : '—',
      unit: '°C',
      sub: 'Temp. 1 / Temp. 2 (aprox.)',
    },
    {
      key: 'state',
      label: 'Estado',
      value: latest.state !== null ? String(latest.state) : '—',
      sub: 'Trama 0x22 · sin decodificar',
    },
  ];

  const rows: Array<[string, string]> = [
    ['Batería', latest.battery !== null ? `${latest.battery} %` : '—'],
    ['Velocidad', latest.speedKmh !== null ? `${fmt1(latest.speedKmh)} km/h` : '—'],
    [
      'Límite de velocidad',
      latest.speedLimitKmh !== null
        ? `${latest.speedLimitKmh} km/h (${latest.speedLimitKmh <= 25 ? 'limitador encendido' : 'sin limitador'})`
        : '—',
    ],
    ['Voltaje', latest.voltageV !== null ? `${fmt2(latest.voltageV)} V` : '—'],
    [
      'Odómetro (trama 0x21, bytes 8–9)',
      latest.odometerKm !== null ? `${fmt1(latest.odometerKm)} km (coincide con la pantalla)` : '—',
    ],
    [
      'Bytes 14–15 de 0x21 (sin explicar)',
      latest.auxReading !== null ? `${fmt1(latest.auxReading)} (crudo ÷10)` : '—',
    ],
    [
      'Modo (trama 0x20)',
      latest.mode !== null
        ? `${modeName(latest.mode)} (${latest.mode}) · ${modeLimitLabel(latest.mode) ?? 'tope sin dato'}`
        : '—',
    ],
    ['Luces', toggleLabel(latest.lightsOn, 'Encendidas', 'Apagadas')],
    ['Bloqueo', toggleLabel(latest.locked, 'Bloqueado', 'Desbloqueado')],
    ['Freno', toggleLabel(latest.brake, 'Apretado', 'Libre')],
    ['Motor delantero', toggleLabel(latest.frontMotorOn, 'Encendido', 'Apagado')],
    ['Control de crucero', toggleLabel(latest.cruise, 'Activado', 'Desactivado')],
    ['Zero start', toggleLabel(latest.kickStart, 'Desactivado (kick start)', 'Activado')],
    ['Unidades', toggleLabel(latest.miles, 'Millas (mi)', 'Kilómetros (km)')],
    [
      'Temperaturas (aprox.)',
      latest.temp1C !== null && latest.temp2C !== null ? `${latest.temp1C} / ${latest.temp2C} °C` : '—',
    ],
    [
      'Estado (trama 0x22)',
      latest.state !== null ? `${latest.state} — sin cambios en las pruebas` : '—',
    ],
  ];

  const stateItems: Array<{
    label: string;
    value: string;
    tone: 'on' | 'off' | 'warn' | 'neutral';
  }> = [
    {
      label: 'Luces',
      value: toggleLabel(latest.lightsOn, 'Encendidas', 'Apagadas'),
      tone: latest.lightsOn ? 'on' : 'off',
    },
    {
      label: 'Bloqueo',
      value: toggleLabel(latest.locked, 'Bloqueado', 'Desbloqueado'),
      tone: latest.locked ? 'warn' : 'on',
    },
    {
      label: 'Freno',
      value: toggleLabel(latest.brake, 'Apretado', 'Libre'),
      tone: latest.brake ? 'warn' : 'neutral',
    },
    {
      label: 'Motor delantero',
      value: toggleLabel(latest.frontMotorOn, 'Encendido', 'Apagado'),
      tone: latest.frontMotorOn ? 'on' : 'off',
    },
    {
      label: 'Control de crucero',
      value: toggleLabel(latest.cruise, 'Activado', 'Desactivado'),
      tone: latest.cruise ? 'on' : 'off',
    },
    {
      label: 'Zero start',
      value: toggleLabel(latest.kickStart, 'Desactivado (kick start)', 'Activado'),
      tone: latest.kickStart ? 'neutral' : 'on',
    },
    {
      label: 'Unidades',
      value: toggleLabel(latest.miles, 'Millas (mi)', 'Kilómetros (km)'),
      tone: 'neutral',
    },
    {
      label: 'Limitador',
      value:
        latest.speedLimitKmh === null
          ? '—'
          : latest.speedLimitKmh <= 25
            ? 'Encendido (25 km/h)'
            : 'Apagado (50 km/h)',
      tone: latest.speedLimitKmh !== null && latest.speedLimitKmh <= 25 ? 'on' : 'neutral',
    },
  ];

  return (
    <Modal
      title="Telemetría en vivo"
      subtitle="Estado del Vortex XT5 por Bluetooth LE (EROBOT). Solo lectura."
      onClose={onClose}
      wide
      footer={
        <>
          <button type="button" className="btn btn--secondary" onClick={onClose}>
            Cerrar
          </button>
          {canApplyToPlan && liveBatteryPct !== null ? (
            <button type="button" className="btn btn--primary" onClick={() => onApplyBattery(liveBatteryPct)}>
              Usar {liveBatteryPct} % en el planificador
            </button>
          ) : null}
        </>
      }
    >
      <div className="telemetry">
        <section className="telemetry-connect" aria-label="Conexión Bluetooth">
          <div className="telemetry-connect__bar">
            <span className={`telemetry-pill telemetry-pill--${tone}`} role="status" aria-live="polite">
              <span className="telemetry-pill__dot" aria-hidden="true" />
              {statusLabel(telemetry)}
            </span>
            <div className="telemetry-connect__actions">
              {!connected ? (
                <>
                  <button
                    type="button"
                    className="btn btn--primary btn--sm"
                    onClick={telemetry.connect}
                    disabled={connecting || !telemetry.supported}
                  >
                    {connecting ? 'Conectando…' : 'Conectar EROBOT'}
                  </button>
                  <button
                    type="button"
                    className="btn btn--secondary btn--sm"
                    onClick={telemetry.connectAny}
                    disabled={connecting || !telemetry.supported}
                  >
                    Mostrar todos los BLE
                  </button>
                  <button
                    type="button"
                    className="btn btn--secondary btn--sm"
                    onClick={telemetry.startDemo}
                    disabled={connecting}
                  >
                    <Icon name="scooter" size={16} />
                    Probar demo
                  </button>
                </>
              ) : (
                <button type="button" className="btn btn--secondary btn--sm" onClick={telemetry.disconnect}>
                  {demo ? 'Detener demo' : 'Desconectar'}
                </button>
              )}
            </div>
          </div>

          {telemetry.status === 'unsupported' ? (
            <div className="callout callout--warning callout--compact">
              <span className="callout__icon" aria-hidden="true">
                <Icon name="warning" size={18} />
              </span>
              <div>
                <strong>Web Bluetooth no está disponible en este navegador</strong>
                <p>
                  Abrí ScooterMaps en Chrome o Edge (Android o Windows). En iPhone, iPad y Firefox no funciona.
                  Igual podés probar la demo con datos simulados.
                </p>
              </div>
            </div>
          ) : null}

          {telemetry.status === 'error' ? (
            <div className="callout callout--error callout--compact" role="alert">
              <span className="callout__icon" aria-hidden="true">
                <Icon name="warning" size={18} />
              </span>
              <div>
                <strong>No pudimos conectar con el XT5</strong>
                <p>
                  {telemetry.error || 'Error de conexión.'} Revisá que el monopatín esté encendido, cerca y sin
                  emparejar desde los ajustes de Bluetooth, y probá de nuevo.
                </p>
              </div>
            </div>
          ) : null}

          <p className="telemetry-hint">
            Solo lectura: el XT5 transmite batería, velocidad, voltaje y odómetro por BLE; no acepta comandos de
            control. No lo emparejes desde los ajustes de Bluetooth del sistema: conectalo desde acá.
          </p>
        </section>

        <section aria-label="Estado del scooter">
          <div className="telemetry-cards">
            {cards.map((card) => (
              <article className="telemetry-card" key={card.key}>
                <p className="telemetry-card__label">{card.label}</p>
                <p className="telemetry-card__value">
                  <span>{card.value}</span>
                  {card.unit ? <span className="telemetry-card__unit">{card.unit}</span> : null}
                </p>
                {card.bar !== undefined ? (
                  <div className="telemetry-card__bar" aria-hidden="true">
                    <span style={{ width: `${card.bar}%` }} />
                  </div>
                ) : null}
                <p className="telemetry-card__sub">{card.sub}</p>
              </article>
            ))}
          </div>
          <div className="telemetry-states" aria-label="Estados del XT5">
            {stateItems.map((item) => (
              <div className="telemetry-state" key={item.label}>
                <span className="telemetry-state__label">{item.label}</span>
                <span className={`telemetry-state__value telemetry-state__value--${item.tone}`}>
                  {item.value}
                </span>
              </div>
            ))}
          </div>
          {staleFrames.length > 0 ? (
            <p className="telemetry-stale-note" role="status">
              La trama {staleFrames.map((frame) => `0x${hex2(frame.cmd)}`).join(', ')} no se actualiza hace más de
              10 s: los datos que salen de ella (modo, voltaje, odómetro, estado) pueden estar viejos. Mirá el
              diagnóstico en vivo más abajo.
            </p>
          ) : null}
        </section>

        <section className="telemetry-block" aria-labelledby="telemetry-range-title">
          <div className="section-head">
            <div>
              <p className="telemetry-eyebrow">Antes de salir</p>
              <h3 id="telemetry-range-title">Autonomía estimada</h3>
            </div>
            <span className="telemetry-meta">Llano · sin viento · 20 °C</span>
          </div>

          <div className="telemetry-range">
            <div className="telemetry-range__result">
              <span className="telemetry-range__label">
                Con {batteryUsed} % de batería te quedan aproximadamente
              </span>
              <p className="telemetry-range__number">
                <strong>{fmt1(estimate.rangeKm)}</strong>
                <span>km</span>
              </p>
              <p className="telemetry-range__note">
                {batteryUsed} % de {Math.round(estimate.usableWh)} Wh útiles (720 Wh × 90 % × salud{' '}
                {batteryHealthPct} %) · batería {liveBatteryPct !== null ? 'en vivo' : 'manual'}
              </p>
              <p className="telemetry-range__derived">
                Consumo estimado <strong>{fmt1(estimate.consumptionWhPerKm)} Wh/km</strong> · Potencia de
                crucero <strong>{Math.round(estimate.cruisePowerW)} W</strong> · Duración aprox.{' '}
                <strong>{formatDuration(estimate.durationS)}</strong> a {fmt1(estimate.effectiveSpeedKmh)} km/h
              </p>
            </div>

            <div className="telemetry-range__controls">
              <div className="telemetry-field">
                <span className="telemetry-field__label" id="telemetry-motors-label">
                  Motores
                </span>
                <div
                  className="speed-options speed-options--two"
                  role="radiogroup"
                  aria-labelledby="telemetry-motors-label"
                >
                  {([1, 2] as MotorCount[]).map((count) => (
                    <label key={count} className="speed-option">
                      <input
                        type="radio"
                        name="telemetry-motors"
                        value={count}
                        className="sr-only"
                        checked={motors === count}
                        onChange={() => handleMotorsChange(count)}
                      />
                      <span className="speed-option__body">
                        <span className="speed-option__top">
                          <span className="speed-option__num">{count}</span>
                          <span className="speed-option__unit">{count === 1 ? 'motor' : 'motores'}</span>
                        </span>
                        <span className="speed-option__name">{count === 1 ? '800 W' : '1600 W'}</span>
                      </span>
                    </label>
                  ))}
                </div>
              </div>

              <div className="telemetry-field">
                <div className="telemetry-field__row">
                  <label htmlFor="telemetry-speed">Velocidad aproximada</label>
                  <output htmlFor="telemetry-speed" className="telemetry-field__output">
                    {cruiseSpeedKmh} km/h
                  </output>
                </div>
                <input
                  id="telemetry-speed"
                  className="range"
                  type="range"
                  min={10}
                  max={50}
                  step={5}
                  value={cruiseSpeedKmh}
                  onChange={(event) => handleSpeedChange(Number(event.target.value))}
                  style={{ ['--range-progress' as string]: `${((cruiseSpeedKmh - 10) / 40) * 100}%` }}
                />
                <div className="range-scale" aria-hidden="true">
                  <span>10</span>
                  <span>30</span>
                  <span>50 km/h</span>
                </div>
              </div>

              {liveBatteryPct === null ? (
                <div className="telemetry-field">
                  <label htmlFor="telemetry-manual-battery">Batería ahora (%)</label>
                  <input
                    id="telemetry-manual-battery"
                    type="number"
                    inputMode="numeric"
                    min={5}
                    max={100}
                    step={1}
                    value={manualBatteryText}
                    onChange={(event) => setManualBatteryText(event.target.value)}
                    onBlur={() => setManualBatteryText(String(Math.round(manualBatteryPct)))}
                  />
                </div>
              ) : (
                <div className="telemetry-live-battery" role="status">
                  <span className="live-dot live-dot--on" aria-hidden="true" />
                  <span>
                    Batería en vivo: <strong>{liveBatteryPct} %</strong>
                  </span>
                </div>
              )}

              <div className="telemetry-field">
                <label htmlFor="telemetry-need">¿Cuántos km necesitás?</label>
                <input
                  id="telemetry-need"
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
              <p className="telemetry-range__need" role="status">
                {needResult}
              </p>
            </div>
          </div>

          {estimate.limitedByMotor ? (
            <p className="telemetry-limit-note" role="status">
              Con {motors === 1 ? '1 motor' : '2 motores'} el XT5 sostiene hasta ≈{' '}
              {fmt1(estimate.maxSustainableSpeedKmh)} km/h en llano; calculamos a esa velocidad.
            </p>
          ) : null}

          <p className="telemetry-note">
            Cálculo en llano, sin viento y a velocidad constante (20 °C). Peso usado: {riderKg} kg de conductor +{' '}
            {cargoKg} kg de equipaje + {XT5_SPECS.scooterMassKg} kg del XT5 = {totalMassKg} kg (se ajusta en
            Ajustes). Topes de velocidad por modo del XT5: Caminar 6 km/h · Eco 10 km/h · D 15 km/h · S 50 km/h
            (25 km/h con limitador encendido). A velocidad de crucero, 1 o 2 motores consumen parecido: la
            diferencia está en la potencia y en la velocidad máxima sostenible. En ciudad, con frenadas y
            arranques, el consumo sube.
          </p>

          {observedWhPerKm !== null ? (
            <div className="telemetry-observed">
              <span>
                Consumo real observado en este viaje: <strong>{fmt1(observedWhPerKm)} Wh/km</strong> (aprox.,{' '}
                {fmt1(stats.distanceKm)} km y {Math.round(stats.energyWh)} Wh).
              </span>
            </div>
          ) : null}
        </section>

        <section className="telemetry-block" aria-labelledby="telemetry-chart-title">
          <div className="section-head">
            <div>
              <p className="telemetry-eyebrow">Últimos 2 minutos</p>
              <h3 id="telemetry-chart-title">Velocidad y batería</h3>
            </div>
          </div>
          <div className="chart-legend" aria-hidden="true">
            <span className="chart-legend__item">
              <span className="chart-legend__line telemetry-legend__speed" />
              Velocidad (km/h)
            </span>
            <span className="chart-legend__item">
              <span className="chart-legend__line telemetry-legend__battery" />
              Batería (%)
            </span>
          </div>
          <TelemetryChart history={history} />
        </section>

        <section className="telemetry-block" aria-labelledby="telemetry-data-title">
          <div className="section-head">
            <div>
              <p className="telemetry-eyebrow">Decodificado</p>
              <h3 id="telemetry-data-title">Todos los datos</h3>
            </div>
            <span className="telemetry-meta">
              {latest.updatedAt !== null ? `Actualizado ${formatTime(latest.updatedAt)}` : 'Sin datos todavía'}
            </span>
          </div>
          <table className="telemetry-data-table">
            <tbody>
              {rows.map(([label, value]) => (
                <tr key={label}>
                  <th scope="row">{label}</th>
                  <td>{value}</td>
                </tr>
              ))}
              <tr>
                <th scope="row">Trama 0x20 cruda</th>
                <td className="telemetry-hex">{latest.rawInfo1 ?? '—'}</td>
              </tr>
              <tr>
                <th scope="row">Trama 0x21 cruda</th>
                <td className="telemetry-hex">{latest.rawInfo2 ?? '—'}</td>
              </tr>
              <tr>
                <th scope="row">Trama 0x22 cruda</th>
                <td className="telemetry-hex">{latest.rawInfo3 ?? '—'}</td>
              </tr>
            </tbody>
          </table>
          <p className="telemetry-note">
            Mapeo confirmado en vivo con el XT5: el modo, el motor delantero, las millas y el zero start salen del
            byte 10 de la trama 0x20; las luces del byte 0; bloqueo, freno y control de crucero del byte 1; el
            límite (50/25) del byte 7. El odómetro total son los bytes 8–9 de la trama 0x21 en km (42 km coincidió
            con la pantalla; el valor viejo 386,1 de los bytes 14–15 queda como dato sin explicar). Quedan sin
            explicar también el bit fijo 0x02 de la trama 0x20 y el código de la trama 0x22 (siempre 1 en las
            pruebas). El detalle de cada byte está en Diagnóstico en vivo.
          </p>
        </section>

        <section className="telemetry-block" aria-labelledby="telemetry-diag-title">
          <div className="section-head">
            <div>
              <p className="telemetry-eyebrow">Para entender cada byte</p>
              <h3 id="telemetry-diag-title">Diagnóstico en vivo</h3>
            </div>
            <button
              type="button"
              className="btn btn--secondary btn--sm"
              onClick={telemetry.exportCapture}
              disabled={logRows.length === 0}
            >
              <Icon name="download" size={16} />
              Exportar captura
            </button>
          </div>
          <p className="telemetry-note telemetry-note--tight">
            Cambiá algo en el scooter (modo, luces, freno, limitador) y mirá qué byte se resalta: cada trama se
            compara con la anterior del mismo comando. Si un byte cambia, aparece abajo en “Cambios recientes”.
            “Exportar captura” baja todas las tramas crudas para revisarlas.
          </p>

          {diagFrames.length === 0 ? (
            <div className="chart-empty">
              Todavía no llegaron tramas. Conectá el EROBOT o probá la demo.
            </div>
          ) : (
            <div className="telemetry-diag-grid">
              {diagFrames.map((frame) => {
                const isStale = connected && now - frame.lastAt > FRAME_STALE_MS;
                return (
                  <article className={`telemetry-diag-card ${isStale ? 'is-stale' : ''}`} key={frame.cmd}>
                    <header className="telemetry-diag-card__head">
                      <span className="telemetry-diag-card__title">Trama 0x{hex2(frame.cmd)}</span>
                      <span className="telemetry-diag-card__count">
                        {frame.count} {frame.count === 1 ? 'recibida' : 'recibidas'}
                      </span>
                    </header>
                    <p className={`telemetry-diag-card__time ${isStale ? 'is-stale' : ''}`}>
                      Última: {formatTime(frame.lastAt)} ({ageLabel(frame.lastAt, now)})
                      {isStale ? ' · sin actualizar' : ''}
                    </p>
                    <div className="telemetry-diag-bytes">
                      {frame.payload.map((byte, index) => {
                        const changedPos = frame.changedIndexes.indexOf(index);
                        const changed = changedPos >= 0;
                        const prev = changed ? frame.previousValues[changedPos] : null;
                        return (
                          <span
                            key={index}
                            className={`telemetry-diag-byte ${changed ? 'is-changed' : ''}`}
                            title={`Byte ${index}: 0x${hex2(byte)}${
                              changed ? ` (antes ${prev !== null ? `0x${hex2(prev)}` : 'no existía'})` : ''
                            }`}
                          >
                            <span className="telemetry-diag-byte__index">{index}</span>
                            <span className="telemetry-diag-byte__value">{hex2(byte)}</span>
                            {changed ? (
                              <span className="telemetry-diag-byte__delta">
                                {prev !== null ? hex2(prev) : 'nuevo'}
                              </span>
                            ) : null}
                          </span>
                        );
                      })}
                    </div>
                  </article>
                );
              })}
            </div>
          )}

          <div className="telemetry-changes">
            <h4>Cambios recientes</h4>
            {recentChanges.length === 0 ? (
              <p className="telemetry-note">
                Todavía no cambió ningún byte entre dos tramas del mismo comando.
              </p>
            ) : (
              <ul className="telemetry-changes__list">
                {recentChanges
                  .slice(-12)
                  .reverse()
                  .map((change, index) => (
                    <li key={`${change.t}-${change.cmd}-${change.index}-${index}`}>
                      <span className="telemetry-changes__time">{formatTime(change.t)}</span>
                      <span>
                        Trama 0x{hex2(change.cmd)} · byte {change.index}:
                      </span>
                      <strong>
                        {change.from !== null ? `0x${hex2(change.from)}` : '—'} →{' '}
                        {change.to !== null ? `0x${hex2(change.to)}` : '—'}
                      </strong>
                    </li>
                  ))}
              </ul>
            )}
          </div>

          <p className="telemetry-note">
            Mapeo confirmado en vivo: modo = byte 10 de 0x20 (bits bajos: 0 Caminar · 1 Eco · 2 D · 3 S); mismo
            byte bit 0x08 = millas y bit 0x10 = motor delantero; byte 0 bit 0x10 = luces; byte 1 bit 0x20 =
            bloqueo, bit 0x08 = freno y bit 0x40 = cruise; byte 11 bit 0x80 = zero start desactivado (kick start) y
            bit 0x40 = espejo de cruise; byte 7 = límite 50/25 km/h. El odómetro son los bytes 8–9 de 0x21 en km
            (el byte 8 valía 0x2A = 42 km; por eso la app vieja lo confundía con modo D). Sin explicar: bit fijo
            0x02 de Flags B, byte 2, bytes 14–15 de 0x21 (386,1) y el código de la trama 0x22 (siempre 1).
          </p>
          <p className="telemetry-note">
            Al encender, el XT5 arranca en <strong>Caminar</strong> (tope 6 km/h) y bloqueado. Las luces pueden
            prenderse solas por el sensor de luz: si cambia el bit 0x10 de Flags A sin tocar nada, es eso. La demo
            también arranca en Caminar y pasa a S a los 2 s para mostrar la detección de cambio de modo.
          </p>
        </section>

        <details className="telemetry-shortcuts">
          <summary>
            <span className="telemetry-shortcuts__title">Atajos de la botonera M</span>
            <span className="telemetry-shortcuts__hint">M solo · freno + M</span>
            <span className="telemetry-shortcuts__chevron" aria-hidden="true">
              <Icon name="chevronDown" size={18} />
            </span>
          </summary>
          <div className="telemetry-shortcuts__body">
            <div className="telemetry-shortcuts__grid">
              <div>
                <h4>Botón M solo</h4>
                <table className="telemetry-data-table telemetry-shortcuts__table">
                  <thead>
                    <tr>
                      <th scope="col">Toques</th>
                      <th scope="col">Qué hace</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr>
                      <td>Mantener apretado</td>
                      <td>Enciende / apaga el monopatín</td>
                    </tr>
                    <tr>
                      <td>1</td>
                      <td>Cambia de modo (Caminar → Eco → D → S)</td>
                    </tr>
                    <tr>
                      <td>2</td>
                      <td>Activa / desactiva el motor delantero</td>
                    </tr>
                    <tr>
                      <td>3</td>
                      <td>Cambia entre km y millas</td>
                    </tr>
                    <tr>
                      <td>4</td>
                      <td>Prende / apaga el zero start</td>
                    </tr>
                    <tr>
                      <td>5</td>
                      <td>Prende / apaga el control de crucero</td>
                    </tr>
                    <tr>
                      <td>6</td>
                      <td>Cambia entre trip y odómetro</td>
                    </tr>
                    <tr>
                      <td>9</td>
                      <td>Muestra C0 en la pantalla para vincular un tag NFC</td>
                    </tr>
                  </tbody>
                </table>
              </div>
              <div>
                <h4>Freno apretado + M</h4>
                <table className="telemetry-data-table telemetry-shortcuts__table">
                  <thead>
                    <tr>
                      <th scope="col">Toques</th>
                      <th scope="col">Qué hace</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr>
                      <td>5 + freno</td>
                      <td>Prende / apaga el limitador de 25 km/h en modo S</td>
                    </tr>
                    <tr className="is-danger">
                      <td>8 + freno</td>
                      <td>⚠️ Reinicio de fábrica (también desvincula los tags NFC). No usarlo en pruebas.</td>
                    </tr>
                    <tr>
                      <td>10 + freno</td>
                      <td>Reinicia / vuelve a encender el limitador</td>
                    </tr>
                    <tr>
                      <td>11 + freno</td>
                      <td>Igual que 10</td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>
            <p className="telemetry-note">
              La botonera M no se maneja por Bluetooth: estos atajos se usan en el scooter. La app solo refleja los
              cambios en la telemetría cuando el scooter los aplica. Cuidado con 8 + freno: es reinicio de fábrica.
            </p>
          </div>
        </details>

        <section className="telemetry-block" aria-labelledby="telemetry-log-title">
          <div className="section-head">
            <div>
              <p className="telemetry-eyebrow">Tramas BLE</p>
              <h3 id="telemetry-log-title">Registro</h3>
            </div>
            <div className="telemetry-log-actions">
              <button
                type="button"
                className="btn btn--secondary btn--sm"
                onClick={telemetry.exportCsv}
                disabled={samples.length === 0}
              >
                <Icon name="download" size={16} />
                Exportar CSV
              </button>
              <button
                type="button"
                className="btn btn--secondary btn--sm"
                onClick={telemetry.clear}
                disabled={samples.length === 0 && logRows.length === 0}
              >
                <Icon name="trash" size={16} />
                Limpiar
              </button>
            </div>
          </div>
          <div className="telemetry-log" ref={logRef} aria-live="off">
            {logRows.length === 0 ? (
              <div className="telemetry-log__empty">Sin tramas todavía.</div>
            ) : (
              logRows.map((row, index) => (
                <div className="telemetry-log__row" key={`${row.t}-${index}`}>
                  <span className="telemetry-log__time">{formatTime(row.t)}</span>
                  <span className="telemetry-log__kind">Trama 0x{hex2(row.cmd)}</span>
                  <span className="telemetry-log__hex">{row.hex}</span>
                </div>
              ))
            )}
          </div>
        </section>
      </div>
    </Modal>
  );
}
