/*
 * Analíticas simples y privadas para el sitio de XT5 Control.
 * Configuración en analytics-config.js. Sin cookies ni datos personales.
 */
(function () {
  'use strict';
  var cfg = (typeof window !== 'undefined' && window.XT5_ANALYTICS) || {};
  var doc = typeof document !== 'undefined' ? document : null;
  function currentLang() {
    return doc && doc.documentElement && /^en/i.test(doc.documentElement.lang || '') ? 'en' : 'es';
  }

  function normalizeGoatcounter(code) {
    if (typeof code !== 'string') return '';
    return code
      .trim()
      .toLowerCase()
      .replace(/^https?:\/\//, '')
      .replace(/\.goatcounter\.com.*$/, '')
      .split('/')[0]
      .replace(/[^a-z0-9-]/g, '');
  }

  function classifyHref(href) {
    if (!href || typeof href !== 'string') return '';
    var h = href.trim();
    if (!h || /^(mailto|tel|javascript):/i.test(h)) return '';
    if (/github\.com\/sansebatech\/xt5-control\/releases\/download\//i.test(h)) {
      if (/\.apk(?:[?#]|$)/i.test(h)) return 'descarga-apk';
      if (
        /\.zip(?:[?#]|$)/i.test(h) ||
        (/\.exe(?:[?#]|$)/i.test(h) && /desktop|windows|(?:^|[-_.])pc(?:[-_.]|$)/i.test(h))
      ) {
        return 'descarga-pc';
      }
      return 'github';
    }
    if (/github\.com\/sansebatech\/xt5-control/i.test(h)) return 'github';
    if (/(?:^|\/)panel\/(?:index\.html)?(?:[?#]|$)/i.test(h)) return 'panel-web';
    if (/(?:^|\/)docs\/(?:en\/)?app\.html(?:[?#]|$)/i.test(h)) return 'docs';
    return '';
  }

  function sumDownloads(releases) {
    var result = { apk: 0, pc: 0 };
    if (!Array.isArray(releases)) return result;
    releases.forEach(function (rel) {
      if (!rel || !Array.isArray(rel.assets)) return;
      rel.assets.forEach(function (asset) {
        if (!asset || typeof asset.download_count !== 'number') return;
        var name = String(asset.name || '').toLowerCase();
        if (/\.apk$/.test(name)) {
          result.apk += asset.download_count;
        } else if (
          (/\.zip$/.test(name) &&
            (/(?:^|[-_.])pc(?:[-_.]|$)/.test(name) || /portable|windows/.test(name))) ||
          (/\.exe$/.test(name) && /desktop|windows|(?:^|[-_.])pc(?:[-_.]|$)/.test(name))
        ) {
          result.pc += asset.download_count;
        }
      });
    });
    return result;
  }

  function formatDownloads(kind, count, localeLang) {
    var n = Number(count) || 0;
    var formatted = n.toLocaleString(localeLang === 'en' ? 'en-US' : 'es-AR');
    if (localeLang === 'en') {
      if (kind === 'apk') return formatted + (n === 1 ? ' app download' : ' app downloads');
      if (kind === 'pc') return formatted + (n === 1 ? ' PC download' : ' PC downloads');
      return formatted + (n === 1 ? ' download' : ' downloads');
    }
    if (kind === 'apk') return formatted + (n === 1 ? ' descarga de la app' : ' descargas de la app');
    if (kind === 'pc') return formatted + (n === 1 ? ' descarga para PC' : ' descargas para PC');
    return formatted + (n === 1 ? ' descarga' : ' descargas');
  }

  function isLocalPage() {
    try {
      var loc = window.location;
      if (!loc) return true;
      if (loc.protocol === 'file:') return true;
      return /^(localhost|127\.0\.0\.1|\[::1\]|0\.0\.0\.0)$/i.test(loc.hostname || '');
    } catch (e) {
      return true;
    }
  }

  // --- GoatCounter: visitas + eventos de clic ---
  var gcReady = false;
  var gcEnabled = false;
  var gcQueue = [];
  var MAX_QUEUE = 20;

  function sendEvent(name) {
    if (!gcEnabled || !name) return;
    var payload = { path: 'event/' + name, title: name, event: true };
    if (gcReady && window.goatcounter && typeof window.goatcounter.count === 'function') {
      try {
        window.goatcounter.count(payload);
      } catch (e) {}
      return;
    }
    gcQueue.push(payload);
    if (gcQueue.length > MAX_QUEUE) gcQueue.shift();
  }

  function initGoatcounter(rawCode) {
    var code = normalizeGoatcounter(rawCode);
    if (!code || !doc || isLocalPage()) return;
    gcEnabled = true;

    var script = doc.createElement('script');
    script.async = true;
    script.setAttribute('data-goatcounter', 'https://' + code + '.goatcounter.com/count');
    script.src = 'https://gc.zgo.at/count.js';
    script.onload = function () {
      gcReady = true;
      while (gcQueue.length) {
        var payload = gcQueue.shift();
        try {
          window.goatcounter.count(payload);
        } catch (e) {}
      }
    };
    (doc.head || doc.body || doc.documentElement).appendChild(script);

    doc.addEventListener(
      'click',
      function (ev) {
        var target = ev && ev.target;
        var anchor = target && target.closest ? target.closest('a[href], [data-track]') : null;
        if (!anchor) return;
        var explicit = anchor.getAttribute('data-track');
        var name = explicit || classifyHref(anchor.getAttribute('href'));
        if (name) sendEvent(name);
      },
      true,
    );
  }

  // --- Contador de descargas de GitHub Releases (API pública) ---
  function initDownloadCounts(repo) {
    if (!doc || typeof doc.querySelectorAll !== 'function' || typeof fetch !== 'function') return;
    var nodes = doc.querySelectorAll('[data-download-count]');
    if (!nodes || !nodes.length) return;
    var safeRepo = typeof repo === 'string' ? repo.trim() : '';
    if (!/^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/.test(safeRepo)) return;

    var CACHE_KEY = 'xt5.downloads.v1';
    var MAX_AGE_MS = 10 * 60 * 1000;

    function render(data) {
      if (!data) return;
      var total = (Number(data.apk) || 0) + (Number(data.pc) || 0);
      if (!total) return;
      var current = doc.querySelectorAll('[data-download-count]');
      for (var i = 0; i < current.length; i++) {
        var kind = current[i].getAttribute('data-download-count') || 'total';
        var n = kind === 'apk' ? data.apk : kind === 'pc' ? data.pc : total;
        if (typeof n !== 'number') continue;
        current[i].textContent = formatDownloads(kind, n, currentLang());
        current[i].hidden = false;
      }
    }

    function load() {
      try {
        var raw = window.sessionStorage && window.sessionStorage.getItem(CACHE_KEY);
        if (raw) {
          var cached = JSON.parse(raw);
          if (
            cached &&
            typeof cached.at === 'number' &&
            Date.now() - cached.at < MAX_AGE_MS &&
            cached.data
          ) {
            render(cached.data);
            return;
          }
        }
      } catch (e) {}

      fetch('https://api.github.com/repos/' + safeRepo + '/releases?per_page=100', {
        headers: { Accept: 'application/vnd.github+json' },
      })
        .then(function (res) {
          return res && res.ok ? res.json() : null;
        })
        .then(function (releases) {
          if (!releases) return;
          var data = sumDownloads(releases);
          if (!data.apk && !data.pc) return;
          render(data);
          try {
            window.sessionStorage.setItem(
              CACHE_KEY,
              JSON.stringify({ at: Date.now(), data: data }),
            );
          } catch (e) {}
        })
        .catch(function () {});
    }

    if (doc.readyState === 'loading') doc.addEventListener('DOMContentLoaded', load);
    else load();
  }

  initGoatcounter(cfg.goatcounter);
  var downloadsRepo = cfg.githubRepo || 'sansebatech/xt5-control';
  if (cfg.githubDownloads !== false) {
    initDownloadCounts(downloadsRepo);
  }

  // Expuesto para depuración, pruebas y refresco tras navegación sin recarga.
  window.XT5Analytics = {
    normalizeGoatcounter: normalizeGoatcounter,
    classifyHref: classifyHref,
    sumDownloads: sumDownloads,
    formatDownloads: formatDownloads,
    refreshDownloadCounts: function () {
      if (cfg.githubDownloads !== false) initDownloadCounts(downloadsRepo);
    },
  };
})();
