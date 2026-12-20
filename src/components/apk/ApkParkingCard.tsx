import { useEffect, useState } from 'react';
import { reverseGeocode } from '../../lib/geocoding';
import { getLang, t } from '../../lib/i18n';
import { Xt5Native, isNativeAndroid } from '../../lib/native';
import {
  PARKING_LOW_BATTERY_PCT,
  clearParking,
  formatParkingCoords,
  formatParkingElapsed,
  loadParkingPrefs,
  parkingWatchOptions,
  saveParking,
  saveParkingPrefs,
  type ParkingState,
} from '../../lib/parking';
import { loadWatchPrefs, WATCH_TIMING } from '../../lib/watch';
import { Icon } from '../Icons';

interface ApkParkingCardProps {
  parking: ParkingState | null;
  batteryPct: number | null;
  onParkingChange: (parking: ParkingState | null) => void;
  onViewMap: () => void;
  onDirections: () => void;
  onOpenWatch: () => void;
}

export function ApkParkingCard({
  parking,
  batteryPct,
  onParkingChange,
  onViewMap,
  onDirections,
  onOpenWatch,
}: ApkParkingCardProps) {
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [armWatch, setArmWatch] = useState(() => loadParkingPrefs().armWatch);
  const [watchMsg, setWatchMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [, setTick] = useState(0);

  useEffect(() => {
    if (!parking) return undefined;
    const timer = window.setInterval(() => setTick((v) => v + 1), 30_000);
    return () => window.clearInterval(timer);
  }, [parking]);

  const updateArmWatch = (value: boolean) => {
    setArmWatch(value);
    saveParkingPrefs({ armWatch: value });
  };

  const handleSave = async () => {
    if (saving) return;
    setError(null);
    setWatchMsg(null);
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setError(t('parking.gpsNoDevice'));
      return;
    }
    setSaving(true);
    try {
      const position = await new Promise<GeolocationPosition>((resolve, reject) => {
        navigator.geolocation.getCurrentPosition(resolve, reject, {
          enableHighAccuracy: true,
          timeout: 15000,
          maximumAge: 0,
        });
      });
      const lat = Number(position.coords.latitude.toFixed(6));
      const lon = Number(position.coords.longitude.toFixed(6));
      const accuracyM = Number.isFinite(position.coords.accuracy) ? position.coords.accuracy : 0;
      let address = '';
      try {
        address = (await reverseGeocode(lon, lat)) || '';
      } catch {
        address = '';
      }
      const saved = saveParking({
        lat,
        lon,
        accuracyM,
        savedAt: Date.now(),
        address: address || undefined,
        batteryPct: batteryPct !== null ? Math.round(batteryPct) : null,
      });
      if (!saved) {
        setError(t('parking.saveError'));
        return;
      }
      onParkingChange(saved);
      const place = saved.address || saved.name || formatParkingCoords(saved.lat, saved.lon);
      const acc = Math.round(saved.accuracyM);

      // Vigilancia experimental opcional: solo si el usuario la activó.
      if (armWatch && isNativeAndroid()) {
        const opts = parkingWatchOptions(
          { armWatch: true },
          {
            ...loadWatchPrefs(),
            ...WATCH_TIMING,
          },
          getLang() === 'en' ? 'en' : 'es',
        );
        if (opts) {
          try {
            const st = await Xt5Native.startWatch(opts);
            setWatchMsg({
              ok: Boolean(st.active),
              text: st.active ? t('parking.watchArmed') : t('parking.watchNotArmed'),
            });
          } catch {
            setWatchMsg({ ok: false, text: t('parking.watchError') });
          }
        }
      }
      return { place, acc, saved };
    } catch (err) {
      const code = (err as { code?: number } | null)?.code;
      setError(
        code === 1
          ? t('parking.gpsDenied')
          : code === 2
            ? t('parking.gpsUnavailable')
            : code === 3
              ? t('parking.gpsTimeout')
              : t('parking.saveError'),
      );
      return;
    } finally {
      setSaving(false);
    }
  };

  const handleSaveWithToast = async () => {
    const res = await handleSave();
    if (!res || typeof res !== 'object') return;
    const low = typeof res.saved.batteryPct === 'number' && res.saved.batteryPct <= PARKING_LOW_BATTERY_PCT;
    const message = low
      ? t('parking.savedLowBatteryToast', { pct: Math.round(res.saved.batteryPct ?? 0) })
      : t('parking.savedToast', { place: res.place, acc: res.acc });
    window.dispatchEvent(new CustomEvent('xt5-toast', { detail: { message, tone: low ? 'info' : 'success' } }));
  };

  const handleDelete = () => {
    clearParking();
    setWatchMsg(null);
    setError(null);
    onParkingChange(null);
    window.dispatchEvent(
      new CustomEvent('xt5-toast', { detail: { message: t('parking.deletedToast'), tone: 'info' } }),
    );
  };

  const lowBattery =
    parking && typeof parking.batteryPct === 'number' && parking.batteryPct > 0 && parking.batteryPct <= PARKING_LOW_BATTERY_PCT;

  return (
    <section className="apk-parking-card" aria-labelledby="apk-parking-title">
      <div className="apk-parking-card__head">
        <span className="apk-kicker">
          <Icon name="pin" size={14} /> {t('parking.title')}
        </span>
        <span className={`apk-live-chip ${parking ? 'is-on' : ''}`}>
          <i aria-hidden="true" />
          {parking ? formatParkingElapsed(parking.savedAt, Date.now(), getLang()) : t('parking.saveCta')}
        </span>
      </div>
      <p className="apk-parking-card__lead">{t('parking.lead')}</p>

      {parking ? (
        <div className="apk-parking-state">
          <strong>{parking.address || parking.name || t('parking.noName')}</strong>
          <small>
            {t('parking.savedNow', {
              when: formatParkingElapsed(parking.savedAt, Date.now(), getLang()),
            })}{' '}
            · {formatParkingCoords(parking.lat, parking.lon)} · {t('parking.precision', { m: Math.round(parking.accuracyM) })}
          </small>
          {typeof parking.batteryPct === 'number' ? (
            <small className={lowBattery ? 'apk-parking-low' : undefined}>
              {t('parking.battery', { pct: Math.round(parking.batteryPct) })}
            </small>
          ) : null}
          {lowBattery ? (
            <p className="apk-soft-warning" role="alert">
              <Icon name="warning" size={15} />
              <span>
                {t('reminders.parkingLowBattery', {
                  pct: Math.round(parking.batteryPct as number),
                  threshold: PARKING_LOW_BATTERY_PCT,
                })}
              </span>
            </p>
          ) : null}
          <div className="apk-parking-actions">
            <button type="button" className="apk-btn apk-btn--primary apk-btn--small" onClick={onViewMap}>
              <Icon name="pin" size={15} /> {t('parking.viewMap')}
            </button>
            <button type="button" className="apk-btn apk-btn--ink apk-btn--small" onClick={onDirections}>
              <Icon name="route" size={15} /> {t('parking.directions')}
            </button>
            <button type="button" className="apk-btn apk-btn--line apk-btn--small" onClick={handleDelete}>
              {t('parking.delete')}
            </button>
          </div>
        </div>
      ) : null}

      {watchMsg ? (
        <p className={`apk-settings-hint ${watchMsg.ok ? '' : 'apk-settings-hint--warn'}`} role="status">
          {watchMsg.text}{' '}
          {!watchMsg.ok ? (
            <button type="button" className="apk-text-btn" onClick={onOpenWatch}>
              {t('parking.openWatch')}
            </button>
          ) : null}
        </p>
      ) : null}

      <label className={`apk-offline-toggle apk-parking-watch ${armWatch ? 'is-on' : ''}`}>
        <input
          type="checkbox"
          className="sr-only"
          checked={armWatch}
          onChange={(event) => updateArmWatch(event.target.checked)}
        />
        <span className="apk-offline-toggle__text">
          <b>{t('parking.armWatch')}</b>
          <small>{t('parking.armWatchHint')}</small>
        </span>
        <i className="apk-offline-switch" aria-hidden="true">
          <b />
        </i>
      </label>

      <button
        type="button"
        className={`apk-btn apk-btn--small ${parking ? 'apk-btn--line' : 'apk-btn--primary'}`}
        onClick={() => void handleSaveWithToast()}
        disabled={saving}
        aria-busy={saving}
      >
        <Icon name="pin" size={15} /> {saving ? t('parking.saving') : parking ? t('parking.resaveCta') : t('parking.saveCta')}
      </button>
      {error ? (
        <p className="apk-form-error" role="alert">
          {error}
        </p>
      ) : null}
    </section>
  );
}
