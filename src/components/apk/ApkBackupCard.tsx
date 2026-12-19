import { useRef, useState, type ChangeEvent } from 'react';
import { Xt5Native, isNativeAndroid, type NativeTripSummary } from '../../lib/native';
import {
  backupFilename,
  collectBackupLocalStorage,
  createBackup,
  parseBackup,
  restoreLocalStorage,
  serializeBackup,
} from '../../lib/backup';
import { getLang, t } from '../../lib/i18n';
import { readFileAsText, saveTextFile } from '../../lib/fileOps';

interface ApkBackupCardProps {
  trips: NativeTripSummary[];
  onRestored: () => void;
}

export function ApkBackupCard({ trips, onRestored }: ApkBackupCardProps) {
  const [busy, setBusy] = useState<'create' | 'restore' | null>(null);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const handleCreate = async () => {
    if (busy) return;
    setBusy('create');
    setMsg(null);
    try {
      const files: Array<Record<string, unknown>> = [];
      if (isNativeAndroid()) {
        try {
          const list = await Xt5Native.listTrips();
          for (const summary of list.trips || []) {
            try {
              const res = await Xt5Native.getTripFile({ name: `trip-${summary.id}.json` });
              if (res.trip) files.push(res.trip);
            } catch {
              // Un viaje ilegible no frena el respaldo.
            }
          }
        } catch {
          // Sin lista nativa: seguimos con preferencias y lugares.
        }
      }
      const backup = createBackup({
        localStorageDump: collectBackupLocalStorage(),
        trips: files,
        lang: getLang(),
      });
      const filename = backupFilename();
      const res = await saveTextFile(filename, serializeBackup(backup), 'application/json');
      if (!res.saved) {
        setMsg({ ok: false, text: t('backup.error') });
      } else {
        setMsg({ ok: true, text: t('backup.created', { name: filename }) });
      }
    } catch {
      setMsg({ ok: false, text: t('backup.error') });
    } finally {
      setBusy(null);
    }
  };

  const handleFile = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    setBusy('restore');
    setMsg(null);
    try {
      const text = await readFileAsText(file);
      const parsed = parseBackup(text);
      if (!parsed.ok || !parsed.backup) {
        const versionError = parsed.errors.find((err) => err.startsWith('version'));
        const message = versionError
          ? t('backup.versionError', { version: versionError.split(':')[1] ?? '?' })
          : t('backup.invalid');
        setMsg({ ok: false, text: message });
        return;
      }
      const backup = parsed.backup;
      if (Object.keys(backup.data.localStorage).length === 0 && backup.data.trips.length === 0) {
        setMsg({ ok: false, text: t('backup.empty') });
        return;
      }
      const restored = restoreLocalStorage(backup);
      onRestored();
      const first = t('backup.restored', {
        settings: restored.restoredKeys,
        favs: restored.favorites,
        trips: restored.trips,
      });
      const second =
        restored.trips > 0
          ? t('backup.nativeTripsNote', { count: restored.trips })
          : t('backup.noNativeTrips');
      setMsg({ ok: true, text: `${first} ${second}` });
    } catch {
      setMsg({ ok: false, text: t('backup.readError') });
    } finally {
      setBusy(null);
    }
  };

  return (
    <section className="apk-settings-card" id="apk-backup-card">
      <h3>{t('backup.title')}</h3>
      <p className="apk-settings-lead apk-settings-lead--small">{t('backup.lead')}</p>
      <ul className="apk-backup-info">
        <li>{t('backup.includeTrips')} · {t('backup.tripsCount', { count: trips.length })}</li>
        <li>{t('backup.pcConfigNote')}</li>
      </ul>
      <div className="apk-backup-actions">
        <button
          type="button"
          className="apk-btn apk-btn--primary apk-btn--small"
          onClick={() => void handleCreate()}
          disabled={busy !== null}
        >
          {busy === 'create' ? t('backup.creating') : t('backup.create')}
        </button>
        <button
          type="button"
          className="apk-btn apk-btn--ink apk-btn--small"
          onClick={() => inputRef.current?.click()}
          disabled={busy !== null}
        >
          {t('backup.restore')}
        </button>
        <input
          ref={inputRef}
          type="file"
          accept="application/json,.json"
          className="sr-only"
          onChange={(event) => void handleFile(event)}
          tabIndex={-1}
          aria-hidden="true"
        />
      </div>
      {msg ? (
        <div className={`apk-test-result ${msg.ok ? 'is-ok' : 'is-bad'}`} style={{ marginTop: 10, marginBottom: 0 }}>
          <span>{msg.text}</span>
        </div>
      ) : null}
    </section>
  );
}
