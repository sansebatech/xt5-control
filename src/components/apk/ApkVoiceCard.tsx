import { useState } from 'react';
import { getLang, t } from '../../lib/i18n';
import { speakText, stopSpeaking } from '../../lib/voice';

export type TtsStatus = 'unknown' | 'ready' | 'unavailable' | 'web';

interface ApkVoiceCardProps {
  voiceEnabled: boolean;
  vibrateTurns: boolean;
  voiceUnavailable: boolean;
  ttsStatus: TtsStatus;
  onTtsStatus: (status: TtsStatus) => void;
  onToggleVoice: (value: boolean) => void;
  onToggleVibrate: (value: boolean) => void;
}

export function ApkVoiceCard({
  voiceEnabled,
  vibrateTurns,
  voiceUnavailable,
  ttsStatus,
  onTtsStatus,
  onToggleVoice,
  onToggleVibrate,
}: ApkVoiceCardProps) {
  const [testing, setTesting] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  const handleTest = async () => {
    if (testing) return;
    setTesting(true);
    setMessage(null);
    try {
      const res = await speakText(t('voice.testText'), getLang());
      if (res.via === 'web') {
        onTtsStatus(res.ready ? 'web' : 'unavailable');
        setMessage(res.ready ? t('voice.ttsWebMsg') : t('voice.ttsNotReadyMsg'));
      } else if (res.ready) {
        onTtsStatus('ready');
        setMessage(t('voice.ttsReadyMsg'));
      } else {
        onTtsStatus('unavailable');
        setMessage(t('voice.ttsNotReadyMsg'));
      }
    } finally {
      setTesting(false);
    }
  };

  const statusLabel =
    ttsStatus === 'ready' || ttsStatus === 'web'
      ? t('voice.ttsReady')
      : ttsStatus === 'unavailable'
        ? t('voice.ttsUnavailable')
        : t('voice.ttsNotTested');

  return (
    <section className="apk-settings-card" id="apk-voice-card">
      <h3>{t('voice.title')}</h3>

      <label className={`apk-offline-toggle ${voiceEnabled ? 'is-on' : ''}`}>
        <input
          type="checkbox"
          className="sr-only"
          checked={voiceEnabled}
          onChange={(event) => onToggleVoice(event.target.checked)}
        />
        <span className="apk-offline-toggle__text">
          <b>{t('voice.voiceToggle')}</b>
          <small>{t('voice.voiceDesc')}</small>
        </span>
        <i className="apk-offline-switch" aria-hidden="true">
          <b />
        </i>
      </label>

      <label className={`apk-offline-toggle ${vibrateTurns ? 'is-on' : ''}`} style={{ marginTop: 8 }}>
        <input
          type="checkbox"
          className="sr-only"
          checked={vibrateTurns}
          onChange={(event) => onToggleVibrate(event.target.checked)}
        />
        <span className="apk-offline-toggle__text">
          <b>{t('voice.vibrateToggle')}</b>
          <small>{t('voice.vibrateDesc')}</small>
        </span>
        <i className="apk-offline-switch" aria-hidden="true">
          <b />
        </i>
      </label>

      <div className="apk-voice-status">
        <span>{t('voice.ttsTitle')}</span>
        <b className={`apk-voice-badge is-${ttsStatus === 'ready' || ttsStatus === 'web' ? 'ok' : ttsStatus === 'unavailable' ? 'bad' : 'idle'}`}>
          {statusLabel}
        </b>
      </div>

      <button
        type="button"
        className="apk-btn apk-btn--ink apk-btn--small"
        style={{ marginTop: 9 }}
        onClick={() => void handleTest()}
        disabled={testing}
      >
        {testing ? t('voice.testing') : t('voice.test')}
      </button>
      {ttsStatus !== 'unknown' && ttsStatus !== 'ready' ? (
        <button
          type="button"
          className="apk-text-btn"
          style={{ marginLeft: 10 }}
          onClick={() => void stopSpeaking()}
        >
          {t('trip.stopped')}
        </button>
      ) : null}

      {message ? (
        <div className={`apk-test-result ${ttsStatus === 'unavailable' ? 'is-bad' : 'is-ok'}`} style={{ marginTop: 10, marginBottom: 0 }}>
          <span>{message}</span>
        </div>
      ) : null}
      {voiceEnabled && voiceUnavailable ? (
        <div className="apk-test-result is-bad" style={{ marginTop: 10, marginBottom: 0 }}>
          <span>{t('voice.unavailableWarn')}</span>
        </div>
      ) : null}
      <p className="apk-settings-hint">{t('voice.ttsReadyMsg')} / {t('voice.ttsNotReadyMsg')}</p>
    </section>
  );
}
