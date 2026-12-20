import { useState, type FormEvent } from 'react';
import { t } from '../../lib/i18n';
import { parseWeightSetup } from '../../lib/onboarding';
import { XT5_SPECS } from '../../lib/scooter';
import { Modal } from '../Modal';

interface ApkSetupModalProps {
  onSave: (values: { riderKg: number; cargoKg: number }) => void;
}

/** Configuración inicial obligatoria: peso del conductor y equipaje habitual. */
export function ApkSetupModal({ onSave }: ApkSetupModalProps) {
  const [rider, setRider] = useState('');
  const [cargo, setCargo] = useState('');
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const res = parseWeightSetup(rider, cargo);
    if (!res.ok || res.riderKg === undefined || res.cargoKg === undefined) {
      setError(t(res.errorKey ?? 'setup.errorWeight'));
      return;
    }
    setError(null);
    onSave({ riderKg: res.riderKg, cargoKg: res.cargoKg });
  };

  return (
    <Modal
      title={t('setup.title')}
      subtitle={t('setup.lead')}
      onClose={() => undefined}
      closable={false}
      footer={
        <button type="submit" form="apk-setup-form" className="btn btn--primary" data-autofocus>
          {t('setup.save')}
        </button>
      }
    >
      <form id="apk-setup-form" className="apk-setup-form" onSubmit={handleSubmit} noValidate>
        <span className="apk-kicker">{t('setup.kicker')}</span>
        <label htmlFor="setup-rider">{t('setup.weightLabel')}</label>
        <input
          id="setup-rider"
          type="number"
          inputMode="decimal"
          min={35}
          max={130}
          step={1}
          placeholder="75"
          value={rider}
          onChange={(event) => {
            setRider(event.target.value);
            if (error) setError(null);
          }}
        />
        <p className="apk-settings-hint">{t('setup.weightHint')}</p>
        <label htmlFor="setup-cargo">{t('setup.cargoLabel')}</label>
        <input
          id="setup-cargo"
          type="number"
          inputMode="decimal"
          min={0}
          max={30}
          step={1}
          placeholder="5"
          value={cargo}
          onChange={(event) => {
            setCargo(event.target.value);
            if (error) setError(null);
          }}
        />
        <p className="apk-settings-hint">{t('setup.cargoHint')}</p>
        <p className="apk-settings-hint">{t('setup.maxLoad', { max: XT5_SPECS.maxLoadKg })}</p>
        {error ? (
          <p className="apk-form-error" role="alert">
            {error}
          </p>
        ) : null}
        <p className="apk-settings-hint apk-setup-later">{t('setup.later')}</p>
      </form>
    </Modal>
  );
}
