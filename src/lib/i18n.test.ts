import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { DICTIONARIES, LANG_STORAGE_KEY, applyDocumentLang, getLang, getLangPref, setLang, t } from './i18n';

function makeStorage() {
  const map = new Map<string, string>();
  return {
    getItem: (key: string) => (map.has(key) ? (map.get(key) as string) : null),
    setItem: (key: string, value: string) => {
      map.set(key, String(value));
    },
    removeItem: (key: string) => {
      map.delete(key);
    },
    clear: () => map.clear(),
  };
}

let storage: ReturnType<typeof makeStorage>;

beforeEach(() => {
  storage = makeStorage();
  vi.stubGlobal('localStorage', storage);
  vi.stubGlobal('navigator', { language: 'en-US' });
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('i18n', () => {
  it('por defecto usa el idioma del sistema: en-US → en, es-AR → es', () => {
    expect(getLangPref()).toBe('system');
    expect(getLang()).toBe('en');

    vi.stubGlobal('navigator', { language: 'es-AR' });
    expect(getLang()).toBe('es');

    vi.stubGlobal('navigator', { language: 'pt-BR' });
    expect(getLang()).toBe('en');
  });

  it('sin navigator cae a español', () => {
    vi.stubGlobal('navigator', undefined);
    expect(getLang()).toBe('es');
  });

  it('setLang persiste en xt5.lang y cambia las traducciones', () => {
    setLang('es');
    expect(storage.getItem(LANG_STORAGE_KEY)).toBe('es');
    expect(getLang()).toBe('es');
    expect(t('nav.garage')).toBe('Garaje');
    expect(t('fav.goHome')).toBe('Volver a casa');

    setLang('en');
    expect(storage.getItem(LANG_STORAGE_KEY)).toBe('en');
    expect(getLang()).toBe('en');
    expect(t('nav.garage')).toBe('Garage');
    expect(t('fav.goHome')).toBe('Go home');

    setLang('system');
    expect(storage.getItem(LANG_STORAGE_KEY)).toBe('system');
    expect(getLang()).toBe('en');
  });

  it('ignora valores inválidos guardados y vuelve a system', () => {
    storage.setItem(LANG_STORAGE_KEY, 'fr');
    expect(getLangPref()).toBe('system');
  });

  it('interpola variables y no devuelve claves crudas', () => {
    setLang('en');
    expect(t('garage.updatedAt', { time: '10:30' })).toBe('Updated 10:30');
    expect(t('trip.etaAt', { time: '12:45' })).toBe('Estimated arrival at 12:45');
    expect(t('clave.que.no.existe')).toBe('');
  });

  it('ambos diccionarios tienen exactamente las mismas claves y ningún texto vacío', () => {
    const esKeys = Object.keys(DICTIONARIES.es).sort();
    const enKeys = Object.keys(DICTIONARIES.en).sort();
    expect(enKeys).toEqual(esKeys);
    for (const key of esKeys) {
      expect(DICTIONARIES.es[key].trim().length, `es:${key}`).toBeGreaterThan(0);
      expect(DICTIONARIES.en[key].trim().length, `en:${key}`).toBeGreaterThan(0);
    }
  });

  it('los placeholders {variable} coinciden entre español e inglés', () => {
    const placeholders = (text: string) => [...new Set([...text.matchAll(/\{[^}]+\}/g)].map((m) => m[0]))].sort();
    for (const key of Object.keys(DICTIONARIES.es)) {
      expect(placeholders(DICTIONARIES.en[key]), `placeholders:${key}`).toEqual(placeholders(DICTIONARIES.es[key]));
    }
  });

  it('applyDocumentLang no falla sin documento', () => {
    expect(() => applyDocumentLang('en')).not.toThrow();
  });
});
