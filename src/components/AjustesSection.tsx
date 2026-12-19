import { useRef, useState, type FormEvent, type KeyboardEvent } from 'react';
import type { TelemetryController } from '../hooks/useTelemetry';
import type { ScooterSettings } from '../types';
import { MODEL, XT5_SPECS } from '../lib/scooter';
import { formatWeight } from '../lib/format';
import { AppFooter } from './AppFooter';
import { DiagnosticoPanel } from './DiagnosticoPanel';

type AjustesTab = 'preferencias' | 'diagnostico' | 'ficha';

const TABS: Array<{ key: AjustesTab; label: string }> = [
  { key: 'preferencias', label: 'Preferencias' },
  { key: 'diagnostico', label: 'Diagnóstico' },
  { key: 'ficha', label: 'Ficha técnica' },
];

interface AjustesSectionProps {
  settings: ScooterSettings;
  telemetry: TelemetryController;
  onSave: (next: ScooterSettings) => void;
  offlineForced?: boolean;
  onToggleOffline?: (value: boolean) => void;
  offlineActive?: boolean;
}

export function AjustesSection({
  settings,
  telemetry,
  onSave,
  offlineForced = false,
  onToggleOffline,
  offlineActive = false,
}: AjustesSectionProps) {
  const [tab, setTab] = useState<AjustesTab>('preferencias');
  const tabRefs = useRef<Record<AjustesTab, HTMLButtonElement | null>>({
    preferencias: null,
    diagnostico: null,
    ficha: null,
  });

  const [rider, setRider] = useState(String(settings.riderKg));
  const [cargo, setCargo] = useState(String(settings.cargoKg));
  const [health, setHealth] = useState(String(settings.batteryHealthPct));
  const [reserve, setReserve] = useState(String(settings.reservePct ?? 15));
  const [useWeather, setUseWeather] = useState(settings.useWeather);
  const [errors, setErrors] = useState<Record<string, string>>({});

  const handleTabKeyDown = (event: KeyboardEvent<HTMLButtonElement>, current: AjustesTab) => {
    if (event.key !== 'ArrowRight' && event.key !== 'ArrowLeft' && event.key !== 'Home' && event.key !== 'End') return;
    event.preventDefault();
    const currentIndex = TABS.findIndex((item) => item.key === current);
    let nextIndex = currentIndex;
    if (event.key === 'ArrowRight') nextIndex = (currentIndex + 1) % TABS.length;
    if (event.key === 'ArrowLeft') nextIndex = (currentIndex - 1 + TABS.length) % TABS.length;
    if (event.key === 'Home') nextIndex = 0;
    if (event.key === 'End') nextIndex = TABS.length - 1;
    const next = TABS[nextIndex].key;
    setTab(next);
    tabRefs.current[next]?.focus();
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const nextErrors: Record<string, string> = {};
    const riderKg = Number(rider.replace(',', '.'));
    const cargoKg = Number(cargo.replace(',', '.'));
    const healthPct = Number(health.replace(',', '.'));
    if (!Number.isFinite(riderKg) || riderKg < 35 || riderKg > 130) {
      nextErrors.rider = 'Ingresá un peso entre 35 y 130 kg.';
    }
    if (!Number.isFinite(cargoKg) || cargoKg < 0 || cargoKg > 30) {
      nextErrors.cargo = 'Ingresá un equipaje entre 0 y 30 kg.';
    }
    if (!Number.isFinite(healthPct) || healthPct < 60 || healthPct > 100) {
      nextErrors.health = 'Ingresá una salud de batería entre 60 y 100 %.';
    }
    const reservePct = Number(reserve.replace(',', '.'));
    if (!Number.isFinite(reservePct) || reservePct < 5 || reservePct > 40) {
      nextErrors.reserve = 'Ingresá una reserva mínima entre 5 y 40 %.';
    }
    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      return;
    }
    if (riderKg + cargoKg > XT5_SPECS.maxLoadKg) {
      setErrors({
        rider: `La carga máxima declarada del XT5 es ${XT5_SPECS.maxLoadKg} kg y entre peso y equipaje sumás ${riderKg + cargoKg} kg.`,
      });
      return;
    }
    setErrors({});
    onSave({
      ...settings,
      riderKg: Math.round(riderKg),
      cargoKg: Math.round(cargoKg),
      batteryHealthPct: Math.round(healthPct),
      reservePct: Math.round(reservePct),
      useWeather,
    });
  };

  return (
    <div className="cc-page ajustes-page">
      <div className="cc-page__inner">
        <header className="cc-page-head">
          <div>
            <p className="cc-kicker">Sistema</p>
            <h1>Ajustes</h1>
            <p className="cc-lead">
              Peso, batería y clima para el cálculo; diagnóstico técnico del Bluetooth y ficha del XT5.
            </p>
          </div>
        </header>

        <div className="cc-subtabs" role="tablist" aria-label="Secciones de Ajustes">
          {TABS.map((item) => {
            const selected = tab === item.key;
            return (
              <button
                key={item.key}
                ref={(node) => {
                  tabRefs.current[item.key] = node;
                }}
                type="button"
                role="tab"
                id={`ajustes-tab-${item.key}`}
                aria-selected={selected}
                aria-controls={`ajustes-panel-${item.key}`}
                tabIndex={selected ? 0 : -1}
                className={`cc-subtab ${selected ? 'is-active' : ''}`}
                onClick={() => setTab(item.key)}
                onKeyDown={(event) => handleTabKeyDown(event, item.key)}
              >
                {item.label}
              </button>
            );
          })}
        </div>

        <div
          className="cc-tabpanel"
          id={`ajustes-panel-${tab}`}
          role="tabpanel"
          aria-labelledby={`ajustes-tab-${tab}`}
          tabIndex={0}
        >
          {tab === 'preferencias' ? (
            <div className="settings-layout">
              <form className="inst-panel cc-settings-form" onSubmit={handleSubmit} noValidate>
                <div className="inst-panel__head">
                  <div>
                    <p className="cc-kicker">Para el cálculo</p>
                    <h2>Tu peso y tu batería</h2>
                  </div>
                </div>

                <div className="cc-form-grid">
                  <div className="cc-field">
                    <label htmlFor="ajustes-peso">Tu peso</label>
                    <div className={`cc-input-wrap ${errors.rider ? 'has-error' : ''}`}>
                      <input
                        id="ajustes-peso"
                        type="number"
                        inputMode="decimal"
                        min={35}
                        max={130}
                        step={1}
                        value={rider}
                        aria-invalid={errors.rider ? true : undefined}
                        aria-describedby={errors.rider ? 'ajustes-peso-error' : 'ajustes-peso-hint'}
                        onChange={(event) => {
                          setRider(event.target.value);
                          if (errors.rider) setErrors((prev) => ({ ...prev, rider: '' }));
                        }}
                      />
                      <span>kg</span>
                    </div>
                    {errors.rider ? (
                      <p className="cc-field-error" id="ajustes-peso-error" role="alert">
                        {errors.rider}
                      </p>
                    ) : (
                      <p className="cc-hint" id="ajustes-peso-hint">
                        Con ropa y casco, aproximado.
                      </p>
                    )}
                  </div>

                  <div className="cc-field">
                    <label htmlFor="ajustes-equipaje">Equipaje</label>
                    <div className={`cc-input-wrap ${errors.cargo ? 'has-error' : ''}`}>
                      <input
                        id="ajustes-equipaje"
                        type="number"
                        inputMode="decimal"
                        min={0}
                        max={30}
                        step={1}
                        value={cargo}
                        aria-invalid={errors.cargo ? true : undefined}
                        aria-describedby={errors.cargo ? 'ajustes-equipaje-error' : 'ajustes-equipaje-hint'}
                        onChange={(event) => {
                          setCargo(event.target.value);
                          if (errors.cargo) setErrors((prev) => ({ ...prev, cargo: '' }));
                        }}
                      />
                      <span>kg</span>
                    </div>
                    {errors.cargo ? (
                      <p className="cc-field-error" id="ajustes-equipaje-error" role="alert">
                        {errors.cargo}
                      </p>
                    ) : (
                      <p className="cc-hint" id="ajustes-equipaje-hint">
                        Mochila, candado o compras.
                      </p>
                    )}
                  </div>
                </div>

                <div className="cc-field">
                  <label htmlFor="ajustes-salud">Salud de la batería</label>
                  <div className={`cc-input-wrap cc-input-wrap--short ${errors.health ? 'has-error' : ''}`}>
                    <input
                      id="ajustes-salud"
                      type="number"
                      inputMode="numeric"
                      min={60}
                      max={100}
                      step={1}
                      value={health}
                      aria-invalid={errors.health ? true : undefined}
                      aria-describedby={errors.health ? 'ajustes-salud-error' : 'ajustes-salud-hint'}
                      onChange={(event) => {
                        setHealth(event.target.value);
                        if (errors.health) setErrors((prev) => ({ ...prev, health: '' }));
                      }}
                    />
                    <span>%</span>
                  </div>
                  {errors.health ? (
                    <p className="cc-field-error" id="ajustes-salud-error" role="alert">
                      {errors.health}
                    </p>
                  ) : (
                    <p className="cc-hint" id="ajustes-salud-hint">
                      Si la autonomía real ya es menor que cuando la compraste, bajala. 100 % equivale a la
                      capacidad nominal.
                    </p>
                  )}
                </div>

                <div className="cc-field">
                  <label htmlFor="ajustes-reserva">Reserva mínima de batería</label>
                  <div className={`cc-input-wrap cc-input-wrap--short ${errors.reserve ? 'has-error' : ''}`}>
                    <input
                      id="ajustes-reserva"
                      type="number"
                      inputMode="numeric"
                      min={5}
                      max={40}
                      step={5}
                      value={reserve}
                      aria-invalid={errors.reserve ? true : undefined}
                      aria-describedby={errors.reserve ? 'ajustes-reserva-error' : 'ajustes-reserva-hint'}
                      onChange={(event) => {
                        setReserve(event.target.value);
                        if (errors.reserve) setErrors((prev) => ({ ...prev, reserve: '' }));
                      }}
                    />
                    <span>%</span>
                  </div>
                  {errors.reserve ? (
                    <p className="cc-field-error" id="ajustes-reserva-error" role="alert">
                      {errors.reserve}
                    </p>
                  ) : (
                    <p className="cc-hint" id="ajustes-reserva-hint">
                      Si el recorrido termina por debajo de esta reserva (por defecto 15 %), se avisa y se
                      sugieren modos de ahorro.
                    </p>
                  )}
                </div>

                <label className={`cc-toggle ${useWeather ? 'is-on' : ''}`}>
                  <input
                    type="checkbox"
                    className="sr-only"
                    checked={useWeather}
                    onChange={(event) => setUseWeather(event.target.checked)}
                  />
                  <span className="cc-toggle__text">
                    <strong>Usar clima actual</strong>
                    <small>
                      Consulta temperatura y viento al punto de partida con Open-Meteo. Si falla, calculamos con
                      20 °C y sin viento.
                    </small>
                  </span>
                  <span className="cc-switch" aria-hidden="true">
                    <span className="cc-switch__knob" />
                  </span>
                </label>

                <div className="cc-form-actions">
                  <button type="submit" className="btn btn--primary">
                    Guardar ajustes
                  </button>
                </div>
              </form>

              <aside className="inst-panel settings-aside">
                <p className="cc-kicker">Cómo se usa</p>
                <h2>Dónde impacta</h2>
                <ul className="cc-list">
                  <li>
                    <strong>Ruta:</strong> tiempo, velocidad sostenible y batería de llegada por tramo.
                  </li>
                  <li>
                    <strong>Autonomía:</strong> Wh útiles, consumo estimado y distancia alcanzable.
                  </li>
                  <li>
                    <strong>Estado:</strong> la autonomía rápida del cockpit usa estos mismos valores.
                  </li>
                  <li>
                    <strong>Batería en vivo:</strong> si el XT5 está conectado, el porcentaje real reemplaza al
                    valor manual de batería en el cálculo.
                  </li>
                </ul>
                <div className="settings-offline">
                  <p className="cc-kicker">Mapas offline</p>
                  <h2>Tandil sin conexión</h2>
                  {offlineActive ? (
                    <p className="offline-web-indicator" role="status">
                      Sin conexión: mapa y ruteo offline de Tandil activos.
                    </p>
                  ) : null}
                  <p className="cc-hint">
                    El pack de Tandil (tiles zoom 11 a 16, calles, plazas y lugares) está incluido en la app. Si no hay
                    internet se usa automáticamente; en el APK anda en modo avión sin SIM. El cálculo offline no tiene
                    pendientes reales: asume terreno plano (0 m).
                  </p>
                  {onToggleOffline ? (
                    <label className={`cc-toggle ${offlineForced ? 'is-on' : ''}`}>
                      <input
                        type="checkbox"
                        className="sr-only"
                        checked={offlineForced}
                        onChange={(event) => onToggleOffline(event.target.checked)}
                      />
                      <span className="cc-toggle__text">
                        <strong>Usar mapas offline siempre</strong>
                        <small>Fuerza mapa, búsqueda y ruteo locales de Tandil aunque haya conexión.</small>
                      </span>
                      <span className="cc-switch" aria-hidden="true">
                        <span className="cc-switch__knob" />
                      </span>
                    </label>
                  ) : null}
                </div>
                <p className="cc-hint">
                  Todo queda guardado en este dispositivo (localStorage). No hay cuentas ni backend.
                </p>
              </aside>
            </div>
          ) : null}

          {tab === 'diagnostico' ? <DiagnosticoPanel telemetry={telemetry} /> : null}

          {tab === 'ficha' ? (
            <div className="ficha-layout">
              <section className="inst-panel" aria-labelledby="ficha-title">
                <div className="inst-panel__head">
                  <div>
                    <p className="cc-kicker">Vortex XT5 Dual Pro</p>
                    <h2 id="ficha-title">Ficha técnica</h2>
                  </div>
                </div>
                <dl className="cc-spec-grid">
                  <div>
                    <dt>Motor</dt>
                    <dd>2 × 800 W (1600 W)</dd>
                  </div>
                  <div>
                    <dt>Batería</dt>
                    <dd>48 V · 15 Ah · 720 Wh</dd>
                  </div>
                  <div>
                    <dt>Velocidad máxima</dt>
                    <dd>50 km/h</dd>
                  </div>
                  <div>
                    <dt>Autonomía declarada</dt>
                    <dd>{XT5_SPECS.claimedRangeKm}</dd>
                  </div>
                  <div>
                    <dt>Peso del monopatín</dt>
                    <dd>{formatWeight(XT5_SPECS.scooterMassKg)}</dd>
                  </div>
                  <div>
                    <dt>Carga máxima</dt>
                    <dd>{XT5_SPECS.maxLoadKg} kg</dd>
                  </div>
                  <div>
                    <dt>Ruedas</dt>
                    <dd>11 pulgadas, sin cámara</dd>
                  </div>
                  <div>
                    <dt>Pendiente máxima</dt>
                    <dd>20°</dd>
                  </div>
                  <div>
                    <dt>Cargador</dt>
                    <dd>54,6 V · 2 A · carga completa 7 h</dd>
                  </div>
                  <div>
                    <dt>Modos</dt>
                    <dd>Caminar 6 · Eco 10 · D 15 · S 50 (25 c/limitador)</dd>
                  </div>
                </dl>
                <p className="cc-hint">
                  Datos de la ficha de Mixshop para el XT5 Dual Pro. El mapeo de telemetría fue confirmado en vivo:
                  modo, luces, bloqueo, freno, motor delantero, millas, zero start, cruise, limitador y odómetro.
                </p>
              </section>

              <aside className="inst-panel ficha-aside">
                <div className="cc-alert cc-alert--info">
                  <strong>Límite legal de referencia (CABA)</strong>
                  <p>
                    En CABA, la Ley 6164 fija hasta 25 km/h y 500 W para monopatines eléctricos. El XT5 declara
                    1600 W y 50 km/h. Revisá la normativa vigente en tu municipio y usá el ritmo que corresponda.
                  </p>
                </div>
                <details className="cc-details">
                  <summary>Cómo estimamos tiempo y batería</summary>
                  <div>
                    <p>
                      Usamos un modelo físico: masa total (monopatín de {XT5_SPECS.scooterMassKg} kg, conductor y
                      equipaje), resistencia a la rodadura, aerodinámica, pendiente y eficiencia del motor del{' '}
                      {Math.round(MODEL.efficiency * 100)} %. La batería útil es el{' '}
                      {Math.round(MODEL.usableFraction * 100)} % de los {XT5_SPECS.nominalWh} Wh nominales, con
                      pérdida por frío. El motor entrega hasta {XT5_SPECS.motorPowerW} W.
                    </p>
                    <p>
                      Las velocidades base salen del tipo de vía y la superficie; los semáforos y cruces suman
                      esperas y arranques. El clima actual se consulta con Open-Meteo y el trazado con BRouter sobre
                      OpenStreetMap. Es una estimación: la presión de neumáticos, la forma de manejar, las frenadas y
                      el estado real de la batería pueden cambiarla.
                    </p>
                  </div>
                </details>
              </aside>
            </div>
          ) : null}
        </div>

        <AppFooter />
      </div>
    </div>
  );
}
