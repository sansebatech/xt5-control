import { Xt5Native, isNativeAndroid } from './native';

export interface SaveFileResult {
  saved: boolean;
  path?: string;
  via: 'native' | 'web';
}

/** Guarda un archivo de texto: en el APK usa Xt5Native.saveTextFile; en web descarga un blob. */
export async function saveTextFile(filename: string, content: string, mime = 'text/plain'): Promise<SaveFileResult> {
  const safeName = String(filename || 'archivo.txt').replace(/[\\/:*?"<>|]+/g, '-').replace(/^\.+/, '') || 'archivo.txt';
  if (isNativeAndroid()) {
    try {
      const res = await Xt5Native.saveTextFile({ filename: safeName, mime, content });
      return { saved: Boolean(res && res.saved), path: res?.path, via: 'native' };
    } catch {
      return { saved: false, via: 'native' };
    }
  }
  try {
    const blob = new Blob([content], { type: `${mime};charset=utf-8` });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = safeName;
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1500);
    return { saved: true, via: 'web' };
  } catch {
    return { saved: false, via: 'web' };
  }
}

function bytesToBase64(bytes: Uint8Array): string {
  let binary = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
}

/** Guarda un archivo binario (por ejemplo ZIP): en APK usa saveBinaryFile; en web descarga un blob. */
export async function saveBinaryFile(
  filename: string,
  bytes: Uint8Array,
  mime = 'application/octet-stream',
): Promise<SaveFileResult> {
  const safeName = String(filename || 'archivo.bin').replace(/[\\/:*?"<>|]+/g, '-').replace(/^\.+/, '') || 'archivo.bin';
  if (isNativeAndroid()) {
    try {
      const res = await Xt5Native.saveBinaryFile({ filename: safeName, mime, base64: bytesToBase64(bytes) });
      return { saved: Boolean(res && res.saved), path: res?.path, via: 'native' };
    } catch {
      return { saved: false, via: 'native' };
    }
  }
  try {
    const blob = new Blob([bytes as BlobPart], { type: mime });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = safeName;
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1500);
    return { saved: true, via: 'web' };
  } catch {
    return { saved: false, via: 'web' };
  }
}

export interface ShareResult {
  shared: boolean;
  via: 'native' | 'web' | 'clipboard' | 'none';
}

/** Comparte texto: APK shareText; web navigator.share y si no hay, portapapeles. */
export async function shareText(text: string, subject?: string): Promise<ShareResult> {
  if (isNativeAndroid()) {
    try {
      const res = await Xt5Native.shareText({ text, subject });
      return { shared: Boolean(res && res.shared), via: 'native' };
    } catch {
      return { shared: false, via: 'native' };
    }
  }
  try {
    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      await navigator.share({ title: subject, text });
      return { shared: true, via: 'web' };
    }
  } catch (error) {
    if (error instanceof Error && error.name === 'AbortError') return { shared: false, via: 'web' };
  }
  const copied = await copyToClipboard(text);
  return copied ? { shared: true, via: 'clipboard' } : { shared: false, via: 'none' };
}

export async function copyToClipboard(text: string): Promise<boolean> {
  try {
    if (typeof navigator !== 'undefined' && navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // probamos el fallback
  }
  try {
    if (typeof document !== 'undefined') {
      const area = document.createElement('textarea');
      area.value = text;
      area.setAttribute('readonly', '');
      area.style.position = 'fixed';
      area.style.opacity = '0';
      document.body.appendChild(area);
      area.select();
      const ok = document.execCommand('copy');
      area.remove();
      return ok;
    }
  } catch {
    // ignorar
  }
  return false;
}

export function readFileAsText(file: File): Promise<string> {
  if (typeof file.text === 'function') return file.text();
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result ?? ''));
    reader.onerror = () => reject(reader.error ?? new Error('read error'));
    reader.readAsText(file);
  });
}
