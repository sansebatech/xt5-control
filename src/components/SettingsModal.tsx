import { useState, type FormEvent } from 'react';
import type { ScooterSettings } from '../types';
import { MODEL, XT5_SPECS } from '../lib/scooter';
import { formatWeight } from '../lib/format';
import { Modal } from './Modal';

interface SettingsModalProps {
  settings: ScooterSettings;
  onSave: (next: ScooterSettings) => void;
  onClose: () => void;
}

export function SettingsModal({ settings, onSave, onClose }: SettingsModalProps) {
  const [rider, setRider] = useState(String(settings.riderKg));
  const [cargo, setCargo] = useState(String(settings.cargoKg));
  const [health, setHealth] = useState(String(settings.batteryHealthPct));
  const [useWeather, setUseWeather] = useState(settings.useWeather);
  const [errors, setErrors] = useState<Record<string, string>>({});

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
    onSave({
      ...settings,
      riderKg: Math.round(riderKg),
      cargoKg: Math.round(cargoKg),
      batteryHealthPct: Math.round(healthPct),
      useWeather,
    });
  };

  return (
    <Modal
      title="Ajustes del XT5"
      subtitle="Peso, batería y clima para calcular tiempo y autonomía."
      onClose={onClose}
      footer={
        <>
          <button type="button" className="btn btn--secondary" onClick={onClose}>
            Cancelar
          </button>
          <button type="submit" form="settings-form" className="btn btn--primary">
            Guardar ajustes
          </button>
        </>
      }
    >
      <form id="settings-form" className="settings-form" onSubmit={handleSubmit} noValidate>
        <div className="form-grid">
          <div className="field">
            <label htmlFor="rider-kg">Tu peso</label>
            <div className={`input-unit ${errors.rider ? 'has-error' : ''}`}>
              <input
                id="rider-kg"
                type="number"
                inputMode="decimal"
                min={35}
                max={130}
                step={1}
                value={rider}
                data-autofocus
                aria-invalid={errors.rider ? true : undefined}
                aria-describedby={errors.rider ? 'rider-error' : 'rider-hint'}
                onChange={(event) => {
                  setRider(event.target.value);
                  if (errors.rider) setErrors((prev) => ({ ...prev, rider: '' }));
                }}
              />
              <span>kg</span>
            </div>
            {errors.rider ? (
              <p className="field-error" id="rider-error" role="alert">
                {errors.rider}
              </p>
            ) : (
              <p className="field-hint" id="rider-hint">
                Con ropa y casco, aproximado.
              </p>
            )}
          </div>

          <div className="field">
            <label htmlFor="cargo-kg">Equipaje</label>
            <div className={`input-unit ${errors.cargo ? 'has-error' : ''}`}>
              <input
                id="cargo-kg"
                type="number"
                inputMode="decimal"
                min={0}
                max={30}
                step={1}
                value={cargo}
                aria-invalid={errors.cargo ? true : undefined}
                aria-describedby={errors.cargo ? 'cargo-error' : 'cargo-hint'}
                onChange={(event) => {
                  setCargo(event.target.value);
                  if (errors.cargo) setErrors((prev) => ({ ...prev, cargo: '' }));
                }}
              />
              <span>kg</span>
            </div>
            {errors.cargo ? (
              <p className="field-error" id="cargo-error" role="alert">
                {errors.cargo}
              </p>
            ) : (
              <p className="field-hint" id="cargo-hint">
                Mochila, candado o compras.
              </p>
            )}
          </div>
        </div>

        <div className="field">
          <label htmlFor="battery-health">Salud de la batería</label>
          <div className={`input-unit input-unit--short ${errors.health ? 'has-error' : ''}`}>
            <input
              id="battery-health"
              type="number"
              inputMode="numeric"
              min={60}
              max={100}
              step={1}
              value={health}
              aria-invalid={errors.health ? true : undefined}
              aria-describedby={errors.health ? 'health-error' : 'health-hint'}
              onChange={(event) => {
                setHealth(event.target.value);
                if (errors.health) setErrors((prev) => ({ ...prev, health: '' }));
              }}
            />
            <span>%</span>
          </div>
          {errors.health ? (
            <p className="field-error" id="health-error" role="alert">
              {errors.health}
            </p>
          ) : (
            <p className="field-hint" id="health-hint">
              Si la autonomía real ya es menor que cuando la compraste, bajala. 100 % equivale a la capacidad nominal.
            </p>
          )}
        </div>

        <label className={`toggle-card toggle-card--wide ${useWeather ? 'is-on' : ''}`}>
          <input
            type="checkbox"
            className="sr-only"
            checked={useWeather}
            onChange={(event) => setUseWeather(event.target.checked)}
          />
          <span className="toggle-card__text">
            Usar clima actual
            <small>Consulta temperatura y viento al punto de partida con Open-Meteo. Si falla, calculamos con 20 °C y sin viento.</small>
          </span>
          <span className="switch" aria-hidden="true">
            <span className="switch__knob" />
          </span>
        </label>

        <section className="specs-block" aria-labelledby="specs-title">
          <h3 id="specs-title">Ficha del Vortex XT5 Dual Pro</h3>
          <dl className="spec-grid">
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
              <dd>4 modos en el display</dd>
            </div>
          </dl>
          <p className="source-note">
            Datos de la ficha de Mixshop para el XT5 Dual Pro. Algunas publicaciones declaran 150 kg de carga y 25 kg de peso:
            si tu unidad es distinta, el cálculo se ajusta con tu peso y equipaje, pero no cambia la masa del monopatín.
          </p>
        </section>

        <div className="callout callout--info callout--compact">
          <div>
            <strong>Límite legal de referencia (CABA)</strong>
            <p>
              En CABA, la Ley 6164 fija hasta 25 km/h y 500 W para monopatines eléctricos. El XT5 declara 1600 W y
              50 km/h. Revisá la normativa vigente en tu municipio y usá el ritmo que corresponda.
            </p>
          </div>
        </div>

        <details className="model-details">
          <summary>Cómo estimamos tiempo y batería</summary>
          <div>
            <p>
              Usamos un modelo físico: masa total (monopatín de {XT5_SPECS.scooterMassKg} kg, conductor y equipaje),
              resistencia a la rodadura, aerodinámica, pendiente y eficiencia del motor del {Math.round(MODEL.efficiency * 100)} %.
              La batería útil es el {Math.round(MODEL.usableFraction * 100)} % de los {XT5_SPECS.nominalWh} Wh nominales, con
              pérdida por frío. El motor entrega hasta {XT5_SPECS.motorPowerW} W: en subidas o viento en contra, la velocidad baja
              según la potencia disponible.
            </p>
            <p>
              Las velocidades base salen del tipo de vía y la superficie. Los semáforos suman una espera media de 20 s y un
              arranque; los cruces, ceda el paso y lomos de burro suman menos. El clima actual se consulta con Open-Meteo y el
              trazado con BRouter sobre datos de OpenStreetMap. Es una estimación: presión de neumáticos, forma de manejar,
              frenadas y estado real de la batería pueden cambiarla.
            </p>
          </div>
        </details>
      </form>
    </Modal>
  );
}
