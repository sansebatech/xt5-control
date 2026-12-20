import { describe, expect, it, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const analyticsCode = readFileSync(path.join(ROOT, 'site', 'analytics.js'), 'utf8');
const configCode = readFileSync(path.join(ROOT, 'site', 'analytics-config.js'), 'utf8');

function runAnalytics(cfg, opts = {}) {
  const appended = [];
  const listeners = {};
  const nodes = opts.nodes || [];
  const document = {
    documentElement: { lang: opts.lang || 'es-AR' },
    readyState: 'complete',
    head: {
      appendChild(el) {
        appended.push(el);
        return el;
      },
    },
    body: { appendChild: (el) => el },
    createElement(tag) {
      return {
        tagName: tag.toUpperCase(),
        attrs: {},
        setAttribute(k, v) {
          this.attrs[k] = v;
        },
      };
    },
    addEventListener(type, fn) {
      (listeners[type] ||= []).push(fn);
    },
    querySelectorAll(sel) {
      return sel === '[data-download-count]' ? nodes : [];
    },
  };
  const store = opts.store || new Map();
  const sessionStorage = {
    getItem: (k) => (store.has(k) ? store.get(k) : null),
    setItem: (k, v) => store.set(k, String(v)),
  };
  const window = {
    location: {
      hostname: opts.hostname || 'sansebatech.github.io',
      protocol: opts.protocol || 'https:',
    },
    sessionStorage,
  };
  window.XT5_ANALYTICS = cfg;
  const sandbox = {
    window,
    document,
    sessionStorage,
    fetch: opts.fetch,
    JSON,
    Date,
    Number,
    Array,
    String,
    RegExp,
    console,
    setTimeout,
  };
  vm.runInNewContext(analyticsCode, sandbox);
  return { window, document, appended, listeners, store };
}

describe('analíticas del sitio (GoatCounter + descargas GitHub)', () => {
  it('la configuración tiene el código real de GoatCounter y el repo de GitHub', () => {
    const window = {};
    vm.runInNewContext(configCode, { window });
    expect(window.XT5_ANALYTICS).toEqual({
      goatcounter: 'sansebatech',
      githubRepo: 'sansebatech/xt5-control',
      githubDownloads: true,
    });
  });

  it('normaliza el código de GoatCounter y no carga nada si está vacío o es local', () => {
    const off = runAnalytics({ goatcounter: '', githubDownloads: false });
    expect(off.appended).toHaveLength(0);
    expect(off.listeners.click).toBeUndefined();
    expect(off.window.XT5Analytics.normalizeGoatcounter('https://XT5Control.goatcounter.com/')).toBe(
      'xt5control',
    );
    expect(off.window.XT5Analytics.normalizeGoatcounter('xt5 control!')).toBe('xt5control');

    const local = runAnalytics(
      { goatcounter: 'xt5control', githubDownloads: false },
      { hostname: 'localhost' },
    );
    expect(local.appended).toHaveLength(0);
    expect(local.listeners.click).toBeUndefined();

    const active = runAnalytics({ goatcounter: 'xt5control', githubDownloads: false });
    expect(active.appended).toHaveLength(1);
  });

  it('clasifica los clics en descargas, panel, GitHub y docs', () => {
    const { window } = runAnalytics({ githubDownloads: false });
    const classify = window.XT5Analytics.classifyHref;
    expect(
      classify(
        'https://github.com/sansebatech/xt5-control/releases/download/v1.1.0/xt5-control-1.1.0.apk',
      ),
    ).toBe('descarga-apk');
    expect(
      classify(
        'https://github.com/sansebatech/xt5-control/releases/download/v1.1.0/xt5-control-pc-1.1.0.zip',
      ),
    ).toBe('descarga-pc');
    expect(
      classify(
        'https://github.com/sansebatech/xt5-control/releases/download/v1.1.5/xt5-control-desktop-1.1.5.exe',
      ),
    ).toBe('descarga-pc');
    expect(classify('../panel/')).toBe('panel-web');
    expect(classify('panel/index.html')).toBe('panel-web');
    expect(classify('docs/app.html')).toBe('docs');
    expect(classify('../docs/en/app.html')).toBe('docs');
    expect(classify('https://github.com/sansebatech/xt5-control')).toBe('github');
    expect(classify('#donar')).toBe('');
    expect(classify('mailto:hola@example.com')).toBe('');
  });

  it('con código carga count.js y envía eventos cuando termina de cargar', () => {
    const { window, appended, listeners } = runAnalytics(
      { goatcounter: 'xt5control', githubDownloads: false },
      {},
    );
    expect(appended).toHaveLength(1);
    const script = appended[0];
    expect(script.src).toBe('https://gc.zgo.at/count.js');
    expect(script.attrs['data-goatcounter']).toBe('https://xt5control.goatcounter.com/count');
    expect(script.async).toBe(true);

    const click = listeners.click[0];
    const clickHref = (href) => {
      click({
        target: {
          closest: () => ({
            getAttribute: (name) => (name === 'href' ? href : null),
          }),
        },
      });
    };
    clickHref('https://github.com/sansebatech/xt5-control/releases/download/v1.1.0/xt5-control-1.1.0.apk');
    clickHref('../panel/');

    const count = vi.fn();
    window.goatcounter = { count };
    script.onload();
    expect(count).toHaveBeenCalledWith({
      path: 'event/descarga-apk',
      title: 'descarga-apk',
      event: true,
    });
    expect(count).toHaveBeenCalledWith({
      path: 'event/panel-web',
      title: 'panel-web',
      event: true,
    });

    click({
      target: {
        closest: () => ({
          getAttribute: (name) => (name === 'data-track' ? 'donar' : 'https://example.com'),
        }),
      },
    });
    expect(count).toHaveBeenLastCalledWith({ path: 'event/donar', title: 'donar', event: true });
  });

  it('suma descargas de APK y PC desde GitHub Releases y las muestra con caché', async () => {
    const releases = [
      {
        assets: [
          { name: 'xt5-control-1.1.0.apk', download_count: 2 },
          { name: 'xt5-control-pc-1.1.0.zip', download_count: 3 },
          { name: 'xt5-control-desktop-1.1.5.exe', download_count: 2 },
        ],
      },
      {
        assets: [
          { name: 'xt5-control-1.0.0.apk', download_count: 4 },
          { name: 'xt5-control-pc-1.0.0.zip', download_count: 1 },
          { name: 'otro.zip', download_count: 99 },
        ],
      },
    ];
    const fetchMock = vi.fn(async () => ({ ok: true, json: async () => releases }));
    const nodes = [
      { attrs: { 'data-download-count': 'apk' }, hidden: true, textContent: '' },
      { attrs: { 'data-download-count': 'pc' }, hidden: true, textContent: '' },
      { attrs: { 'data-download-count': 'total' }, hidden: true, textContent: '' },
    ].map((n) => ({
      ...n,
      getAttribute: (k) => n.attrs[k] || null,
    }));

    const { window, store } = runAnalytics(
      { goatcounter: '', githubRepo: 'sansebatech/xt5-control', githubDownloads: true },
      { nodes, fetch: fetchMock, lang: 'es-AR' },
    );
    await new Promise((r) => setTimeout(r, 10));

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock.mock.calls[0][0]).toBe(
      'https://api.github.com/repos/sansebatech/xt5-control/releases?per_page=100',
    );
    expect(nodes.map((n) => n.textContent)).toEqual([
      '6 descargas de la app',
      '6 descargas para PC',
      '12 descargas',
    ]);
    expect(nodes.every((n) => n.hidden === false)).toBe(true);
    expect(store.has('xt5.downloads.v1')).toBe(true);

    const format = window.XT5Analytics.formatDownloads;
    expect(format('apk', 1, 'en')).toBe('1 app download');
    expect(format('pc', 1, 'es')).toBe('1 descarga para PC');
    expect(format('total', 2, 'en')).toBe('2 downloads');

    // Segunda carga dentro de los 10 minutos: usa caché y no llama a la API.
    const fetchMock2 = vi.fn();
    const cachedNodes = [
      { kind: 'apk', hidden: true, textContent: '' },
      { kind: 'pc', hidden: true, textContent: '' },
    ].map((n) => ({
      ...n,
      getAttribute: (k) => (k === 'data-download-count' ? n.kind : null),
    }));
    runAnalytics(
      { goatcounter: '', githubRepo: 'sansebatech/xt5-control', githubDownloads: true },
      { nodes: cachedNodes, fetch: fetchMock2, store },
    );
    await new Promise((r) => setTimeout(r, 10));
    expect(fetchMock2).not.toHaveBeenCalled();
    expect(cachedNodes.map((n) => n.textContent)).toEqual([
      '6 descargas de la app',
      '6 descargas para PC',
    ]);
    expect(cachedNodes.every((n) => n.hidden === false)).toBe(true);
  });

  it('la suma ignora respuestas vacías o inválidas', () => {
    const { window } = runAnalytics({ githubDownloads: false });
    expect(window.XT5Analytics.sumDownloads(null)).toEqual({ apk: 0, pc: 0 });
    expect(window.XT5Analytics.sumDownloads([{ assets: [{ name: 'x.apk', download_count: 1 }] }])).toEqual({
      apk: 1,
      pc: 0,
    });
  });
});
