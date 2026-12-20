import { useEffect, useState, type FormEvent } from 'react';
import type { ScooterSettings } from '../../types';
import { t } from '../../lib/i18n';
import { parseWeightSetup } from '../../lib/onboarding';
import { XT5_SPECS } from '../../lib/scooter';

interface ApkWeightCardProps {
  settings: ScooterSettings;
  onSettingsChange: (patch: Partial<ScooterSettings>) => void;
}

/** Peso del conductor y equipaje habitual: siempre editable en Ajustes → Scooter. */
export function ApkWeightCard({ settings, onSettingsChange }: ApkWeightCardProps) {
  const [rider, setRider] = useState(String(settings.riderKg));
  const [cargo, setCargo] = useState(String(settings.cargoKg));
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    setRider(String(settings.riderKg));
    setCargo(String(settings.cargoKg));
  }, [settings.riderKg, settings.cargoKg]);

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const res = parseWeightSetup(rider, cargo);
    if (!res.ok || res.riderKg === undefined || res.cargoKg === undefined) {
      setError(t(res.errorKey ?? 'setup.errorWeight'));
      setSaved(false);
      return;
    }
    setError(null);
    onSettingsChange({ riderKg: res.riderKg, cargoKg: res.cargoKg });
    setSaved(true);
    window.setTimeout(() => setSaved(false), 2200);
  };

  return (
    <section className="apk-settings-card" id="apk-weight-card">
      <h3>{t('settings.weightTitle')}</h3>
      <p className="apk-settings-hint">{t('settings.weightHint')}</p>
      <form className="apk-weight-form" onSubmit={handleSubmit} noValidate>
        <label htmlFor="apk-weight-rider">
          <span>{t('settings.weightRider')}</span>
          <input
            id="apk-weight-rider"
            type="number"
            inputMode="decimal"
            min={35}
            max={130}
            step={1}
            value={rider}
            onChange={(event) => {
              setRider(event.target.value);
              setSaved(false);
              if (error) setError(null);
            }}
          />
        </label>
        <label htmlFor="apk-weight-cargo">
          <span>{t('settings.weightCargo')}</span>
          <input
            id="apk-weight-cargo"
            type="number"
            inputMode="decimal"
            min={0}
            max={30}
            step={1}
            value={cargo}
            onChange={(event) => {
              setCargo(event.target.value);
              setSaved(false);
              if (error) setError(null);
            }}
          />
        </label>
        <button type="submit" className="apk-btn apk-btn--primary apk-btn--small">
          {saved ? t('settings.weightSaved') : t('settings.weightSave')}
        </button>
      </form>
      <p className="apk-settings-hint">{t('setup.maxLoad', { max: XT5_SPECS.maxLoadKg })}</p>
      {error ? (
        <p className="apk-form-error" role="alert">
          {error}
        </p>
      ) : null}
    </section>
  );
}
