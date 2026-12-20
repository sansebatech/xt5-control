import { useMemo } from 'react';
import type { TelemetryController } from '../../hooks/useTelemetry';
import type { ScooterSettings } from '../../types';
import type { NativeTripSummary } from '../../lib/native';
import { modeLimitLabel, modeName } from '../../lib/telemetry';
import { estimateCruiseRange } from '../../lib/range';
import { loadTelemetryPrefs } from '../../lib/storage';
import { XT5_SPECS } from '../../lib/scooter';
import { getLang, t } from '../../lib/i18n';
import type { FavoriteKind, FavoritePlace } from '../../lib/places';
import type { ParkingState } from '../../lib/parking';
import type { ReminderSummary } from '../../lib/reminders';
import {
  analyzeRangeCalibration,
  calibrateModelRange,
  loadImportedCalibrationRows,
} from '../../lib/rangeCalibration';
import { Icon } from '../Icons';
import { ApkParkingCard } from './ApkParkingCard';

interface ApkGarageProps {
  telemetry: TelemetryController;
  settings: ScooterSettings;
  lastTrip: NativeTripSummary | null;
  tripActive: boolean;
  onPlanTrip: () => void;
  onStartFreeTrip: () => void;
  onOpenSummary: () => void;
  favorites: FavoritePlace[];
  goingToId: string | null;
  onGoFavorite: (favorite: FavoritePlace) => void;
  onAddFavorite: (kind?: FavoriteKind) => void;
  onEditFavorite: (favorite: FavoritePlace) => void;
  parking: ParkingState | null;
  onParkingChange: (parking: ParkingState | null) => void;
  onViewParking: () => void;
  onGoParking: () => void;
  onOpenWatch: () => void;
  trips: NativeTripSummary[];
  reminders: ReminderSummary[];
}

const locale = () => (getLang() === 'en' ? 'en-US' : 'es-AR');
const nf1 = {
  format: (value: number) =>
    new Intl.NumberFormat(locale(), { minimumFractionDigits: 1, maximumFractionDigits: 1 }).format(value),
};
const nf2 = {
  format: (value: number) =>
    new Intl.NumberFormat(locale(), { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(value),
};
const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));
const formatTime = (ts: number) => new Date(ts).toLocaleTimeString(locale(), { hour12: false });
const toggle = (v: boolean | null, on: string, off: string) => (v === null ? '--' : v ? on : off);

export function ApkGarage({
  telemetry,
  settings,
  lastTrip,
  tripActive,
  onPlanTrip,
  onStartFreeTrip,
  onOpenSummary,
  favorites,
  goingToId,
  onGoFavorite,
  onAddFavorite,
  onEditFavorite,
  parking,
  onParkingChange,
  onViewParking,
  onGoParking,
  onOpenWatch,
  trips,
  reminders,
}: ApkGarageProps) {
  const { latest, diagnostics } = telemetry.store;
  const connected = telemetry.status === 'connected';
  const connecting = telemetry.status === 'connecting';
  const reconnecting = telemetry.status === 'reconnecting';
  const busy = connecting || reconnecting;
  const demo = telemetry.demo;
  const prefs = useMemo(() => loadTelemetryPrefs(), []);
  const batteryPct = latest.battery;
  const hasReading = latest.updatedAt !== null;
  const liveBattery = telemetry.liveBatteryPct ?? batteryPct ?? settings.batteryPct;
  const quickRange = estimateCruiseRange({
    speedKmh: prefs.cruiseSpeedKmh,
    motors: prefs.motors,
    totalMassKg: XT5_SPECS.scooterMassKg + settings.riderKg + settings.cargoKg,
    batteryPct: liveBattery,
    batteryHealthPct: settings.batteryHealthPct,
    temperatureC: 20,
  });
  const importedCalibration = useMemo(() => loadImportedCalibrationRows(), []);
  const calibration = useMemo(
    () =>
      analyzeRangeCalibration(trips, importedCalibration, {
        modelWhKm: quickRange.consumptionWhPerKm,
        modelRangeKm: quickRange.rangeKm,
      }),
    [trips, importedCalibration, quickRange.consumptionWhPerKm, quickRange.rangeKm],
  );
  const calibratedRange = useMemo(
    () => calibrateModelRange(quickRange.rangeKm, calibration),
    [quickRange.rangeKm, calibration],
  );
  const limit = latest.speedLimitKmh;
  const mode = latest.mode;
  const modeText = mode !== null ? modeName(mode, getLang() === 'en' ? 'en' : 'es') : '--';
  const modeSub = mode !== null ? (modeLimitLabel(mode, getLang() === 'en' ? 'en' : 'es') ?? '') : t('garage.modeConnectHint');
  const staleFrames = connected
    ? Object.values(diagnostics).filter((f) => Date.now() - f.lastAt > 12000)
    : [];
  const stateChip = connected
    ? demo
      ? t('garage.stateDemo')
      : t('garage.stateLive')
    : connecting
      ? t('garage.stateConnecting')
      : reconnecting
        ? t('garage.stateReconnecting')
        : t('garage.stateOffline');
  const updatedText = hasReading ? t('garage.updatedAt', { time: formatTime(latest.updatedAt!) }) : t('garage.noReadings');

  const tellRows = [
    {
      key: 'lights',
      label: t('garage.tellLights'),
      value: toggle(latest.lightsOn, t('garage.on'), t('garage.off')),
      tone: latest.lightsOn === null ? 'off' : latest.lightsOn ? 'on' : 'off',
    },
    {
      key: 'lock',
      label: t('garage.tellLock'),
      value: toggle(latest.locked, t('garage.locked'), t('garage.unlocked')),
      tone: latest.locked === null ? 'off' : latest.locked ? 'warn' : 'on',
    },
    {
      key: 'motor',
      label: t('garage.tellMotor'),
      value: toggle(latest.frontMotorOn, t('garage.dual'), t('garage.rear')),
      tone: latest.frontMotorOn === null ? 'off' : latest.frontMotorOn ? 'on' : 'off',
    },
    {
      key: 'brake',
      label: t('garage.tellBrake'),
      value: toggle(latest.brake, t('garage.brakeOn'), t('garage.brakeOff')),
      tone: latest.brake === null ? 'off' : latest.brake ? 'warn' : 'off',
    },
    {
      key: 'limit',
      label: t('garage.tellLimit'),
      value:
        latest.speedLimitKmh === null
          ? '--'
          : latest.speedLimitKmh <= 25
            ? t('garage.limitOnShort')
            : t('garage.limitOffShort', { limit: latest.speedLimitKmh }),
      tone: latest.speedLimitKmh === null ? 'off' : latest.speedLimitKmh <= 25 ? 'on' : 'off',
    },
    {
      key: 'kick',
      label: t('garage.tellKick'),
      value:
        latest.kickStart === null
          ? '--'
          : latest.kickStart
            ? t('garage.kickOn')
            : t('garage.kickOff'),
      tone: latest.kickStart === null ? 'off' : latest.kickStart ? 'warn' : 'on',
    },
    {
      key: 'cruise',
      label: t('garage.tellCruise'),
      value: toggle(latest.cruise, t('garage.cruiseOn'), t('garage.cruiseOff')),
      tone: latest.cruise === null ? 'off' : latest.cruise ? 'on' : 'off',
    },
    {
      key: 'miles',
      label: t('garage.tellUnits'),
      value: toggle(latest.miles, t('garage.unitsMiles'), t('garage.unitsKm')),
      tone: 'off',
    },
  ];

  const home = favorites.find((fav) => fav.kind === 'home') ?? null;
  const sortedFavorites = home ? [home, ...favorites.filter((fav) => fav.id !== home.id)] : favorites;
  const goingBusy = goingToId !== null;
  const iconFor = (fav: FavoritePlace) => (fav.kind === 'home' ? 'home' : fav.kind === 'work' ? 'briefcase' : 'pin');

  return (
    <div className="apk-garage">
      <div className="apk-hero-head">
        <span className="apk-kicker">{t('garage.kicker')}</span>
        <span className={`apk-live-chip ${connected ? 'is-on' : ''}`}>
          <i aria-hidden="true" />
          {stateChip}
        </span>
      </div>

      <div className="apk-batt-row">
        <div className={`apk-big ${batteryPct === null ? 'is-empty' : ''}`}>
          {batteryPct !== null ? Math.round(batteryPct) : '--'}
          <span>%</span>
        </div>
        <div className="apk-batt-side">
          <b>{latest.voltageV !== null ? `${nf2.format(latest.voltageV)} V` : '--'}</b>
          <small>{t('garage.pack48')}</small>
          <span className={`apk-signal ${connected ? 'is-on' : ''}`} aria-hidden="true">
            <i /><i /><i />
          </span>
        </div>
      </div>

      <div className="apk-cells" aria-hidden="true">
        {Array.from({ length: 10 }, (_, index) => {
          const fill = batteryPct === null ? 0 : clamp(batteryPct - index * 10, 0, 10) * 10;
          return (
            <span className="apk-cell" key={index}>
              <i style={{ width: `${fill}%` }} />
            </span>
          );
        })}
      </div>

      <div className="apk-hero-foot">
        <span>{updatedText}</span>
        <span>{demo ? t('garage.simData') : connected ? t('garage.erobotConnected') : t('garage.stateOffline')}</span>
      </div>

      {!connected ? (
        <div className="apk-connect-box">
          <p>
            {reconnecting
              ? t('garage.reconnectingMsg')
              : connecting
                ? t('garage.connectingMsg')
                : telemetry.error
                  ? telemetry.error
                  : t('garage.connectHint')}
          </p>
          <div className="apk-connect-actions">
            <button
              type="button"
              className="apk-btn apk-btn--primary"
              data-tour="connect"
              onClick={telemetry.connect}
              disabled={busy || !telemetry.supported}
            >
              {reconnecting
                ? t('garage.reconnectingShort')
                : connecting
                  ? t('garage.connectingShort')
                  : telemetry.status === 'error'
                    ? t('garage.reconnect')
                    : t('garage.connect')}
            </button>
            {reconnecting ? (
              <button type="button" className="apk-btn apk-btn--line" onClick={telemetry.disconnect}>
                {t('garage.cancelReconnect')}
              </button>
            ) : (
              <button type="button" className="apk-btn apk-btn--line" data-tour="demo" onClick={telemetry.startDemo} disabled={busy}>
                {t('garage.tryDemo')}
              </button>
            )}
          </div>
          <p className="apk-connect-hint">{t('garage.autoReconnectHint')}</p>
        </div>
      ) : (
        <div className="apk-connected-actions">
          <button type="button" className="apk-text-btn" onClick={telemetry.disconnect}>
            {demo ? t('garage.stopDemo') : t('garage.disconnect')}
          </button>
          {staleFrames.length > 0 ? <span className="apk-warn-inline">{t('garage.staleReading')}</span> : null}
        </div>
      )}

      <div className="apk-duo">
        <div>
          <span className="apk-kicker">{t('garage.estimatedRange')}</span>
          <strong>{nf1.format(calibratedRange.rangeKm)} <small>km</small></strong>
          {calibratedRange.calibrated ? (
            <small className="apk-range-band">
              {t('cal.band', {
                low: nf1.format(calibratedRange.lowKm),
                high: nf1.format(calibratedRange.highKm),
                pct: calibration.uncertaintyPct !== null ? Math.round(calibration.uncertaintyPct) : 5,
              })}
            </small>
          ) : null}
        </div>
        <div>
          <span className="apk-kicker">{t('garage.odometer')}</span>
          <strong>{latest.odometerKm !== null ? `${nf1.format(latest.odometerKm)}` : '--'} <small>km</small></strong>
        </div>
      </div>

      <div className="apk-tells">
        {tellRows.map((row) => (
          <div className={`apk-tell is-${row.tone}`} key={row.key}>
            <i aria-hidden="true" />
            <span>{row.label}</span>
            <b>{row.value}</b>
          </div>
        ))}
      </div>

      <div className="apk-extra-grid">
        <div>
          <span className="apk-kicker">{t('garage.modeNow')}</span>
          <b>{mode !== null ? `${modeText} · ${modeSub}` : '--'}</b>
        </div>
        <div>
          <span className="apk-kicker">{t('garage.limit')}</span>
          <b>
            {limit !== null
              ? limit <= 25
                ? t('garage.limitWith', { limit })
                : t('garage.limitWithout', { limit })
              : '--'}
          </b>
        </div>
      </div>

      {reminders.filter((reminder) => reminder.kind !== 'battery-low').length > 0 ? (
        <div className="apk-reminders" role="status" aria-label={t('reminders.title')}>
          {reminders
            .filter((reminder) => reminder.kind !== 'battery-low')
            .slice(0, 3)
            .map((reminder, index) => (
              <p key={`${reminder.key}-${index}`} className={`apk-reminder is-${reminder.tone}`}>
                <Icon name={reminder.tone === 'warn' ? 'warning' : 'info'} size={15} />
                <span>{t(reminder.key, reminder.vars)}</span>
              </p>
            ))}
        </div>
      ) : null}

      <ApkParkingCard
        parking={parking}
        batteryPct={telemetry.liveBatteryPct ?? latest.battery}
        onParkingChange={onParkingChange}
        onViewMap={onViewParking}
        onDirections={onGoParking}
        onOpenWatch={onOpenWatch}
      />

      {lastTrip ? (
        <button type="button" className="apk-last-trip" onClick={onOpenSummary}>
          <span className="apk-last-trip__copy">
            <span className="apk-kicker">{t('garage.lastTrip')}</span>
            <strong>{lastTrip.routeName || t('garage.freeTrip')}</strong>
            <small>
              {t('garage.lastTripMeta', {
                km: nf1.format(lastTrip.distanceM / 1000),
                min: Math.round(lastTrip.durationS / 60),
                speed: nf1.format(lastTrip.avgSpeedKmh),
              })}
            </small>
          </span>
          <span aria-hidden="true">→</span>
        </button>
      ) : (
        <div className="apk-last-trip apk-last-trip--empty">
          <span className="apk-last-trip__copy">
            <span className="apk-kicker">{t('garage.lastTrip')}</span>
            <strong>{t('garage.noTripsTitle')}</strong>
            <small>{t('garage.noTripsHint')}</small>
          </span>
        </div>
      )}

      <div className="apk-home-box">
        <div className="apk-home-box__head">
          <span className="apk-kicker">{favorites.length > 0 ? t('fav.headingGeneric') : t('fav.heading')}</span>
          {home ? (
            <button type="button" className="apk-text-btn" onClick={() => onEditFavorite(home)}>
              {t('fav.changeHome')}
            </button>
          ) : (
            <button type="button" className="apk-text-btn" onClick={() => onAddFavorite('home')} disabled={tripActive}>
              {t('fav.saveHome')}
            </button>
          )}
        </div>

        {sortedFavorites.length > 0 ? (
          <>
            <div className="apk-fav-chips" role="group" aria-label={t('fav.headingGeneric')}>
              {sortedFavorites.map((fav) => (
                <button
                  key={fav.id}
                  type="button"
                  className={`apk-fav-chip ${fav.kind === 'home' ? 'is-home' : ''} ${goingToId === fav.id ? 'is-busy' : ''}`}
                  disabled={tripActive || goingBusy}
                  aria-label={
                    fav.kind === 'home' ? t('fav.goHome') : t('fav.goTo', { label: fav.label })
                  }
                  onClick={() => onGoFavorite(fav)}
                >
                  <span className="apk-fav-chip__icon" aria-hidden="true">
                    <Icon name={iconFor(fav)} size={18} />
                  </span>
                  <span className="apk-fav-chip__text">
                    <b>{goingToId === fav.id ? t('fav.calculating') : fav.label}</b>
                    <small>
                      {goingToId === fav.id
                        ? '…'
                        : fav.kind === 'home'
                          ? t('fav.goHome')
                          : fav.kind === 'work'
                            ? t('fav.work')
                            : fav.address || t('fav.custom')}
                    </small>
                  </span>
                </button>
              ))}
              <button
                type="button"
                className="apk-fav-chip apk-fav-add"
                disabled={tripActive || goingBusy}
                onClick={() => onAddFavorite('custom')}
              >
                <span className="apk-fav-chip__icon" aria-hidden="true">
                  <Icon name="plus" size={18} />
                </span>
                <span className="apk-fav-chip__text">
                  <b>{t('fav.add')}</b>
                  <small>{t('fav.headingGeneric')}</small>
                </span>
              </button>
            </div>
            {!home ? <p className="apk-home-box__hint">{t('fav.homeEmpty')}</p> : null}
          </>
        ) : (
          <>
            <p>{t('fav.homeEmpty')}</p>
            <button
              type="button"
              className="apk-btn apk-btn--ink apk-btn--small"
              onClick={() => onAddFavorite('home')}
              disabled={tripActive || goingBusy}
            >
              {t('fav.add')}
            </button>
          </>
        )}
      </div>

      <div className="apk-garage-spacer" />

      <button
        type="button"
        className="apk-btn apk-btn--primary apk-btn--tall"
        onClick={onPlanTrip}
        disabled={tripActive}
      >
        {t('garage.planTrip')}
      </button>
      <button
        type="button"
        className="apk-free-trip-btn"
        onClick={onStartFreeTrip}
        disabled={tripActive}
      >
        <span className="apk-free-trip-btn__icon" aria-hidden="true">
          <Icon name="clock" size={20} />
        </span>
        <span className="apk-free-trip-btn__text">
          <b>{tripActive ? t('garage.tripInProgress') : t('garage.startFree')}</b>
          {!tripActive ? <small>{t('garage.startFreeHint')}</small> : null}
        </span>
        <span className="apk-free-trip-btn__arrow" aria-hidden="true">→</span>
      </button>
    </div>
  );
}
