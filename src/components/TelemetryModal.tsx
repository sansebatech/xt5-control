import { useEffect, useMemo, useRef, useState } from 'react';
import type { TelemetryController } from '../hooks/useTelemetry';
import { formatDuration } from '../lib/format';
import { XT5_SPECS } from '../lib/scooter';
import { modeName } from '../lib/telemetry';
import { computeRideStats } from '../lib/telemetryStore';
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

  const { latest, history, samples, logRows } = telemetry.store;
  const liveBatteryPct = telemetry.liveBatteryPct;
  const connected = telemetry.status === 'connected';
  const connecting = telemetry.status === 'connecting';
  const demo = telemetry.demo;
  const tone = statusTone(telemetry);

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
      sub: 'Total acumulado',
    },
    {
      key: 'mode',
      label: 'Modo',
      value: latest.mode !== null ? modeName(latest.mode) : '—',
      sub: 'Marcha seleccionada',
    },
    {
      key: 'speedLimit',
      label: 'Límite de velocidad',
      value: latest.maxSpeedKmh !== null ? String(latest.maxSpeedKmh) : '—',
      unit: 'km/h',
      sub: 'Tope configurado',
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
      sub: 'Código sin decodificar',
    },
  ];

  const rows: Array<[string, string]> = [
    ['Batería', latest.battery !== null ? `${latest.battery} %` : '—'],
    ['Velocidad', latest.speedKmh !== null ? `${fmt1(latest.speedKmh)} km/h` : '—'],
    [
      'Límite de velocidad',
      latest.maxSpeedKmh !== null ? `${latest.maxSpeedKmh} km/h (tope configurado, no la velocidad alcanzada)` : '—',
    ],
    ['Voltaje', latest.voltageV !== null ? `${fmt2(latest.voltageV)} V` : '—'],
    ['Odómetro', latest.odometerKm !== null ? `${fmt1(latest.odometerKm)} km` : '—'],
    ['Modo', latest.mode !== null ? `${modeName(latest.mode)} (${latest.mode})` : '—'],
    [
      'Temperaturas (aprox.)',
      latest.temp1C !== null && latest.temp2C !== null ? `${latest.temp1C} / ${latest.temp2C} °C` : '—',
    ],
    [
      'Estado (código)',
      latest.state !== null ? `${latest.state} — sin descripción confirmada` : '—',
    ],
  ];

  const rawRows: Array<[string, string]> = [
    ['Flags A · byte 0 (crudo)', latest.flags0 !== null ? `0x${hex2(latest.flags0)}` : '—'],
    ['Flags B · byte 1 (crudo)', latest.flags1 !== null ? `0x${hex2(latest.flags1)}` : '—'],
    ['Byte 2 (crudo)', latest.faultByte !== null ? `0x${hex2(latest.faultByte)}` : '—'],
    [
      'Bytes 10–11 (crudo)',
      latest.field10_11 !== null
        ? `0x${latest.field10_11.toString(16).padStart(4, '0').toUpperCase()} (${latest.field10_11})`
        : '—',
    ],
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
            Ajustes). A velocidad de crucero, 1 o 2 motores consumen parecido: la diferencia está en la potencia y
            en la velocidad máxima sostenible. En ciudad, con frenadas y arranques, el consumo sube.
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
              {rawRows.map(([label, value]) => (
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
            Las tramas 0x20, 0x21 y 0x22 son las que la app original llama Info1, Info2 e Info3. Los campos marcados
            como crudos no tienen etiqueta confirmada en esta unidad: se muestran tal cual llegan para no inventar
            significados.
          </p>
        </section>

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
