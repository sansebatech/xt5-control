import { Xt5Native, isNativeAndroid } from './native';
import type { Lang } from './i18n';

export interface SpeakResult {
  ready: boolean;
  via: 'native' | 'web' | 'none';
}

/** Habla por el motor nativo (APK) o usa speechSynthesis como fallback en web. */
export async function speakText(text: string, lang: Lang): Promise<SpeakResult> {
  const trimmed = String(text || '').trim();
  if (!trimmed) return { ready: false, via: 'none' };
  if (isNativeAndroid()) {
    try {
      const res = await Xt5Native.speak({ text: trimmed, lang });
      return { ready: Boolean(res && res.ready), via: 'native' };
    } catch {
      return { ready: false, via: 'native' };
    }
  }
  try {
    if (
      typeof window !== 'undefined' &&
      typeof window.speechSynthesis !== 'undefined' &&
      typeof SpeechSynthesisUtterance !== 'undefined'
    ) {
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(trimmed);
      utterance.lang = lang === 'en' ? 'en-US' : 'es-AR';
      window.speechSynthesis.speak(utterance);
      return { ready: true, via: 'web' };
    }
  } catch {
    return { ready: false, via: 'web' };
  }
  return { ready: false, via: 'none' };
}

export async function stopSpeaking(): Promise<void> {
  if (isNativeAndroid()) {
    try {
      await Xt5Native.stopSpeaking();
    } catch {
      // ignorar
    }
    return;
  }
  try {
    if (typeof window !== 'undefined' && typeof window.speechSynthesis !== 'undefined') {
      window.speechSynthesis.cancel();
    }
  } catch {
    // ignorar
  }
}

export type VibratePattern = 'short' | 'right' | 'left' | 'arrive' | 'alert';

export async function vibrateNative(pattern: VibratePattern): Promise<void> {
  if (isNativeAndroid()) {
    try {
      await Xt5Native.vibrate({ pattern });
      return;
    } catch {
      // sigue al fallback web
    }
  }
  try {
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      const map: Record<VibratePattern, number | number[]> = {
        short: 60,
        left: [80, 60, 80],
        right: [80, 60, 80],
        arrive: [120, 80, 120, 80, 220],
        alert: [260, 120, 260, 120, 420],
      };
      navigator.vibrate(map[pattern]);
    }
  } catch {
    // ignorar
  }
}

export interface TurnCueLike {
  atM: number;
  dir: 'L' | 'R';
  name?: string;
}

/** Texto de voz para un giro (para el fallback web o pruebas). */
export function turnCueText(cue: Pick<TurnCueLike, 'dir' | 'name'>, lang: Lang, tFn: (key: string, vars?: Record<string, string | number>) => string): string {
  const prefix = lang === 'en' ? 'en' : 'es';
  void prefix;
  const name = cue.name?.trim();
  if (cue.dir === 'L') return name ? tFn('voice.turnLeftNamed', { name }) : tFn('voice.turnLeft');
  return name ? tFn('voice.turnRightNamed', { name }) : tFn('voice.turnRight');
}
