(function () {
  'use strict';

  var root = document.documentElement;
  var THEME_KEY = 'xt5-site-theme';
  var ICON_SUN =
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 3v2.2M12 18.8V21M3 12h2.2M18.8 12H21M5.6 5.6l1.6 1.6M16.8 16.8l1.6 1.6M18.4 5.6l-1.6 1.6M7.2 16.8l-1.6 1.6"/></svg>';
  var ICON_MOON =
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M19.5 14.5A7.8 7.8 0 0 1 9.5 4.5a8 8 0 1 0 10 10z"/></svg>';

  var state = {
    currentRoute: normalizeRoute(location.pathname),
    navigating: false,
    navSeq: 0,
    fetchCache: new Map(),
    revealObserver: null,
  };

  var NAV_ORDER = ['home', 'features', 'story', 'downloads', 'changelog', 'donations', 'faq', 'privacy'];

  function isLight() {
    return root.getAttribute('data-theme') === 'light';
  }
  function isEnglish() {
    return String(root.lang || '').toLowerCase().indexOf('en') === 0;
  }
  function normalizeRoute(pathname) {
    var p = pathname || '/';
    if (!p.endsWith('/') && !/\.[a-z0-9]+$/i.test(p)) p += '/';
    return p;
  }
  function routeKeyFromPath(pathname) {
    var p = normalizeRoute(pathname);
    var m = p.match(/\/(funciones|historia|descargas|preguntas|privacidad|novedades|changelog|donaciones|donations)\/?$/);
    if (m) {
      return {
        funciones: 'features',
        historia: 'story',
        descargas: 'downloads',
        preguntas: 'faq',
        privacidad: 'privacy',
        novedades: 'changelog',
        changelog: 'changelog',
        donaciones: 'donations',
        donations: 'donations',
      }[m[1]];
    }
    if (/\/docs\//.test(p)) return 'docs';
    if (/\/app(\/|$)/.test(p)) return 'app';
    if (/\/panel(\/|$)/.test(p)) return 'panel';
    if (/\/packs(\/|$)/.test(p)) return '';
    return 'home';
  }
  function currentLang() {
    return document.body && document.body.dataset.lang === 'en' ? 'en' : 'es';
  }
  function pageOrder(route) {
    var idx = NAV_ORDER.indexOf(routeKeyFromPath(route));
    return idx < 0 ? 99 : idx;
  }

  /* ---------- Tema ---------- */
  function syncThemeColor() {
    var meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', isLight() ? '#efece4' : '#07090b');
  }
  function syncThemeImages(scope) {
    var light = isLight();
    (scope || document).querySelectorAll('img[data-img-dark][data-img-light]').forEach(function (img) {
      var next = img.getAttribute(light ? 'data-img-light' : 'data-img-dark');
      if (next && img.getAttribute('src') !== next) img.setAttribute('src', next);
    });
  }
  function syncThemeButton() {
    var light = isLight();
    document.querySelectorAll('[data-theme-toggle]').forEach(function (btn) {
      var label = btn.querySelector('span');
      var text = light
        ? btn.getAttribute('data-label-light') || (isEnglish() ? 'Light' : 'Claro')
        : btn.getAttribute('data-label-dark') || (isEnglish() ? 'Dark' : 'Oscuro');
      if (label) label.textContent = text;
      var svg = btn.querySelector('svg');
      var want = light ? ICON_SUN : ICON_MOON;
      if (svg && svg.outerHTML !== want) svg.outerHTML = want;
      btn.setAttribute(
        'aria-label',
        light
          ? isEnglish()
            ? 'Switch to dark theme'
            : 'Cambiar a tema oscuro'
          : isEnglish()
            ? 'Switch to light theme'
            : 'Cambiar a tema claro',
      );
    });
  }
  function toggleTheme() {
    if (isLight()) root.removeAttribute('data-theme');
    else root.setAttribute('data-theme', 'light');
    try {
      localStorage.setItem(THEME_KEY, isLight() ? 'light' : 'dark');
    } catch (e) {}
    syncThemeColor();
    syncThemeButton();
    syncThemeImages();
  }

  /* ---------- Enlaces absolutos ---------- */
  function absolutizeUrl(value, baseUrl) {
    if (!value) return value;
    if (/^(mailto:|tel:|javascript:|data:)/i.test(value)) return value;
    if (value.charAt(0) === '#') return value;
    try {
      var url = new URL(value, baseUrl || location.href);
      if (url.origin === location.origin) return normalizeRoute(url.pathname) + url.search + url.hash;
      return url.href;
    } catch (e) {
      return value;
    }
  }
  function normalizeLinks(scope, baseUrl) {
    if (!scope) return;
    scope.querySelectorAll('a[href]').forEach(function (a) {
      var href = a.getAttribute('href');
      if (!href || href.charAt(0) === '#') return;
      a.setAttribute('href', absolutizeUrl(href, baseUrl));
    });
    scope.querySelectorAll('img[src]').forEach(function (img) {
      var src = img.getAttribute('src');
      if (!src || /^(data:|https?:)/i.test(src)) return;
      img.setAttribute('src', absolutizeUrl(src, baseUrl));
      var d = img.getAttribute('data-img-dark');
      var l = img.getAttribute('data-img-light');
      if (d) img.setAttribute('data-img-dark', absolutizeUrl(d, baseUrl));
      if (l) img.setAttribute('data-img-light', absolutizeUrl(l, baseUrl));
    });
  }

  /* ---------- Enlaces del shell ---------- */
  function renderShellLinks() {
    var route = state.currentRoute;
    var lang = currentLang();
    var page = routeKeyFromPath(route);
    document.querySelectorAll('.cc-rail .cc-nav-link[aria-current], .cc-mobile-dock a[aria-current]').forEach(function (el) {
      el.removeAttribute('aria-current');
    });
    document.querySelectorAll('.cc-rail .cc-nav-link').forEach(function (a) {
      var p = normalizeRoute(new URL(a.href, location.href).pathname);
      var key = routeKeyFromPath(p);
      var aLang = p.indexOf('/en/') >= 0 || /^\/[^/]+\/en\//.test(p) ? 'en' : 'es';
      if (key === page && aLang === lang) a.setAttribute('aria-current', 'page');
    });
    document.querySelectorAll('.cc-mobile-dock a[data-nav]').forEach(function (a) {
      var p = normalizeRoute(new URL(a.href, location.href).pathname);
      if (routeKeyFromPath(p) === page) a.setAttribute('aria-current', 'page');
    });
  }

  /* ---------- Reveal ---------- */
  function initReveal(scope) {
    var items = (scope || document).querySelectorAll('[data-reveal]:not(.is-in)');
    if (!items.length) return;
    if (!('IntersectionObserver' in window)) {
      items.forEach(function (el) { el.classList.add('is-in'); });
      return;
    }
    if (!state.revealObserver) {
      state.revealObserver = new IntersectionObserver(
        function (entries) {
          entries.forEach(function (entry) {
            if (entry.isIntersecting) {
              entry.target.classList.add('is-in');
              state.revealObserver.unobserve(entry.target);
            }
          });
        },
        { threshold: 0, rootMargin: '0px 0px -4% 0px' },
      );
    }
    items.forEach(function (el) { state.revealObserver.observe(el); });
  }

  /* ---------- Feature tabs ---------- */
  function activateFeatureTab(tab, focus) {
    var list = tab.closest('.feature-tabs');
    if (!list) return;
    var view = tab.closest('.cc-view') || document;
    list.querySelectorAll('.feature-tab').forEach(function (btn) {
      var on = btn === tab;
      btn.setAttribute('aria-selected', on ? 'true' : 'false');
      btn.tabIndex = on ? 0 : -1;
      var panel = document.getElementById(btn.getAttribute('aria-controls'));
      if (panel) panel.hidden = !on;
    });
    if (focus) tab.focus();
    // Paneles dentro de esta vista que no pertenezcan a esta lista no se tocan.
    void view;
  }
  function initFeatureTabs(scope) {
    (scope || document).querySelectorAll('.feature-tabs').forEach(function (list) {
      if (list.dataset.ready === '1') return;
      list.dataset.ready = '1';
      list.addEventListener('keydown', function (ev) {
        var tabs = Array.prototype.slice.call(list.querySelectorAll('.feature-tab'));
        var idx = tabs.indexOf(document.activeElement);
        if (idx < 0) return;
        var next = -1;
        if (ev.key === 'ArrowRight') next = (idx + 1) % tabs.length;
        else if (ev.key === 'ArrowLeft') next = (idx - 1 + tabs.length) % tabs.length;
        else if (ev.key === 'Home') next = 0;
        else if (ev.key === 'End') next = tabs.length - 1;
        if (next >= 0) {
          ev.preventDefault();
          activateFeatureTab(tabs[next], true);
        }
      });
    });
  }

  /* ---------- Sheet móvil ---------- */
  function setMoreSheet(open) {
    var sheet = document.querySelector('[data-more-sheet]');
    var toggle = document.querySelector('[data-more-toggle]');
    if (!sheet || !toggle) return;
    sheet.hidden = !open;
    sheet.classList.toggle('is-open', open);
    toggle.setAttribute('aria-expanded', open ? 'true' : 'false');
    if (open) {
      var closeBtn = sheet.querySelector('[data-more-close]');
      if (closeBtn) closeBtn.focus();
    } else if (document.activeElement && sheet.contains(document.activeElement)) {
      toggle.focus();
    }
  }
  function moreSheetOpen() {
    var sheet = document.querySelector('[data-more-sheet]');
    return Boolean(sheet && sheet.classList.contains('is-open'));
  }

  /* ---------- Navegación sin recarga ---------- */
  function isShellLink(a) {
    if (!a || !a.hasAttribute('data-nav')) return false;
    if (a.target === '_blank' || a.hasAttribute('download')) return false;
    var href = a.getAttribute('href') || '';
    if (!href || href.charAt(0) === '#') return false;
    try {
      var url = new URL(a.href, location.href);
      if (url.origin !== location.origin) return false;
      var p = url.pathname;
      if (/^\/(xt5-control\/)?(app|panel|packs)\//.test(p) || /\/app\/?$/.test(p)) return false;
      return true;
    } catch (e) {
      return false;
    }
  }

  function fetchPage(url) {
    var key = url.pathname;
    if (state.fetchCache.has(key)) return Promise.resolve(state.fetchCache.get(key));
    return fetch(url.href, { headers: { Accept: 'text/html' } }).then(function (res) {
      if (!res.ok) throw new Error('HTTP ' + res.status);
      return res.text();
    }).then(function (html) {
      state.fetchCache.set(key, html);
      return html;
    });
  }

  function prefetch(url) {
    if (!url || state.fetchCache.has(url.pathname)) return;
    fetchPage(url).catch(function () {});
  }

  function setLoadbar(loading) {
    var bar = document.querySelector('[data-loadbar]');
    if (bar) bar.classList.toggle('is-loading', loading);
  }

  function normalizeRoutePathForCompare(path) {
    return normalizeRoute(path);
  }

  function navigate(href, opts) {
    opts = opts || {};
    var target;
    try {
      target = new URL(href, location.href);
    } catch (e) {
      return;
    }
    if (target.origin !== location.origin) {
      location.href = target.href;
      return;
    }
    var targetRoute = normalizeRoutePathForCompare(target.pathname);
    var samePage = targetRoute === state.currentRoute;

    if (samePage) {
      if (target.hash) {
        var el = document.getElementById(decodeURIComponent(target.hash.slice(1)));
        if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
      if (opts.push) {
        history.pushState({ route: targetRoute }, '', target.pathname + target.search + target.hash);
      }
      return;
    }

    var seq = ++state.navSeq;
    setLoadbar(true);
    var direction = pageOrder(targetRoute) >= pageOrder(state.currentRoute) ? 'forward' : 'backward';
    if (pageOrder(targetRoute) === pageOrder(state.currentRoute)) direction = 'fade';

    fetchPage(target)
      .then(function (html) {
        if (seq !== state.navSeq) return;
        var doc = new DOMParser().parseFromString(html, 'text/html');
        var fetchedStack = doc.querySelector('[data-view-stack]');
        var fetchedStage = doc.querySelector('[data-stage]');
        if (!fetchedStack || !fetchedStage || !doc.body || !doc.body.dataset.page) {
          // No es una página del shell: navegación normal.
          location.href = target.href;
          return;
        }
        var stage = document.querySelector('[data-stage]');
        var stack = stage ? stage.querySelector('[data-view-stack]') : null;
        if (!stage || !stack) {
          location.href = target.href;
          return;
        }
        var oldView = stack.querySelector('.cc-view');
        var holder = document.createElement('div');
        holder.innerHTML = fetchedStack.innerHTML;
        var newView = holder.querySelector('.cc-view');
        if (!newView) {
          location.href = target.href;
          return;
        }
        normalizeLinks(newView, target.href);
        newView.querySelectorAll('.feature-tabs').forEach(function (l) { delete l.dataset.ready; });
        initFeatureTabs(newView);

        // Cambios de documento y shell (el idioma también actualiza rail, topbar, dock y pie).
        document.title = doc.title;
        document.querySelectorAll('meta[name], meta[property]').forEach(function (meta) {
          var name = meta.getAttribute('name');
          var prop = meta.getAttribute('property');
          var sel = name ? 'meta[name="' + name + '"]' : 'meta[property="' + prop + '"]';
          var next = doc.querySelector(sel);
          if (next) meta.setAttribute('content', next.getAttribute('content') || '');
        });
        var canonical = document.querySelector('link[rel="canonical"]');
        var newCanonical = doc.querySelector('link[rel="canonical"]');
        if (canonical && newCanonical) canonical.setAttribute('href', newCanonical.getAttribute('href') || '');
        var curAlts = document.querySelectorAll('link[rel="alternate"]');
        var newAlts = doc.querySelectorAll('link[rel="alternate"]');
        if (curAlts.length === newAlts.length) {
          curAlts.forEach(function (link, i) {
            ['href', 'hreflang'].forEach(function (attr) {
              if (newAlts[i].hasAttribute(attr)) link.setAttribute(attr, newAlts[i].getAttribute(attr));
            });
          });
        }
        var curLd = document.querySelectorAll('script[type="application/ld+json"]');
        var newLd = doc.querySelectorAll('script[type="application/ld+json"]');
        if (curLd.length === newLd.length) {
          curLd.forEach(function (script, i) { script.textContent = newLd[i].textContent; });
        }
        root.lang = doc.documentElement.lang || root.lang;
        document.body.dataset.page = doc.body.dataset.page || '';
        document.body.dataset.lang = doc.body.dataset.lang || currentLang();
        document.body.dataset.route = doc.body.dataset.route || targetRoute;

        // Reemplazamos los bloques del shell que dependen del idioma o de la ruta.
        var syncBlock = function (selector) {
          var cur = document.querySelector(selector);
          var next = doc.querySelector(selector);
          if (!cur || !next) return;
          cur.innerHTML = next.innerHTML;
          normalizeLinks(cur, target.href);
        };
        var newRail = doc.querySelector('.cc-rail');
        var curRail = document.querySelector('.cc-rail');
        if (curRail && newRail) {
          curRail.setAttribute('aria-label', newRail.getAttribute('aria-label') || '');
          curRail.innerHTML = newRail.innerHTML;
          normalizeLinks(curRail, target.href);
        }
        syncBlock('.cc-topbar');
        syncBlock('.cc-more-sheet__panel');
        syncBlock('.cc-mobile-dock');
        syncBlock('.cc-statusbar');
        var newSkip = doc.querySelector('a.skip');
        var curSkip = document.querySelector('a.skip');
        if (newSkip && curSkip) curSkip.textContent = newSkip.textContent;

        // Animación de cambio de vista.
        var reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        state.currentRoute = targetRoute;
        renderShellLinks();

        if (oldView && !reduced) {
          oldView.classList.add('is-leaving');
          if (direction === 'forward') oldView.classList.add('to-left');
          else if (direction === 'backward') oldView.classList.add('to-right');
          newView.classList.add('is-entering');
          if (direction === 'forward') newView.classList.add('from-right');
          else if (direction === 'backward') newView.classList.add('from-left');
          stack.appendChild(newView);
          var cleanup = function () {
            if (oldView.parentNode) oldView.parentNode.removeChild(oldView);
            newView.classList.remove('is-entering', 'from-right', 'from-left');
          };
          var done = false;
          var finish = function () {
            if (done) return;
            done = true;
            cleanup();
          };
          oldView.addEventListener('animationend', finish, { once: true });
          window.setTimeout(finish, 320);
        } else {
          if (oldView) oldView.parentNode.removeChild(oldView);
          stack.appendChild(newView);
        }

        if (opts.push) {
          history.pushState({ route: targetRoute }, '', target.pathname + target.search + target.hash);
        } else if (opts.replace) {
          history.replaceState({ route: targetRoute }, '', target.pathname + target.search + target.hash);
        }

        // Estado inicial de la nueva vista.
        syncThemeImages(newView);
        syncThemeButton();
        if (window.XT5Analytics && typeof window.XT5Analytics.refreshDownloadCounts === 'function') {
          window.XT5Analytics.refreshDownloadCounts();
        }
        initReveal(newView);
        initFeatureTabs(newView);
        initHeroCard(newView);
        initCockpit(newView);
        initErobot(newView);
        if (!reduced) {
          requestAnimationFrame(function () { stage.scrollTop = 0; });
        } else {
          stage.scrollTop = 0;
        }
        if (target.hash) {
          window.setTimeout(function () {
            var el = document.getElementById(decodeURIComponent(target.hash.slice(1)));
            if (el) el.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'start' });
          }, 60);
        }
        stage.focus({ preventScroll: true });
        if (window.goatcounter && typeof window.goatcounter.count === 'function') {
          try {
            window.goatcounter.count({ path: target.pathname });
          } catch (e) {}
        }
      })
      .catch(function () {
        if (seq === state.navSeq) location.href = target.href;
      })
      .then(function () {
        if (seq === state.navSeq) setLoadbar(false);
      });
  }

  /* ---------- Cockpit interactivo: mismo modelo físico que la app ---------- */
  function fmtDec(value, lang, digits) {
    var d = digits == null ? 1 : digits;
    try {
      return Number(value).toLocaleString(lang === 'en' ? 'en-US' : 'es-AR', {
        minimumFractionDigits: d,
        maximumFractionDigits: d,
      });
    } catch (e) {
      return Number(value).toFixed(d);
    }
  }
  function computeCockpitModel(input) {
    var wetness = input.rain ? 0.75 : 0;
    var g = 9.81;
    var rho = 101325 / (287.05 * (273.15 + 20));
    var crr = 0.016 * (1 + 0.22 * wetness);
    var eff = 0.78 * (1 - 0.08 * wetness);
    var wetSpeedFactor = 1 - 0.07 * wetness;
    var maxMechW = 1600 * eff;
    var targetV = (input.speedKmh / 3.6) * wetSpeedFactor;
    var resistance = function (v) {
      return input.weightKg * g * crr + 0.5 * rho * 0.6 * v * v;
    };
    var v = targetV;
    if (resistance(v) * v > maxMechW) {
      var lo = 0;
      var hi = v;
      for (var i = 0; i < 24; i += 1) {
        var mid = (lo + hi) / 2;
        if (resistance(mid) * mid > maxMechW) hi = mid;
        else lo = mid;
      }
      v = Math.max(1.1, lo);
    }
    var speedEffKmh = v * 3.6;
    var mechW = resistance(v) * v;
    var whPerKm = (mechW / eff + 30) / speedEffKmh;
    var usableWh = 720 * 0.9 * (input.batteryPct / 100);
    var rangeKm = usableWh / whPerKm;
    var usableReserveWh = 720 * 0.9 * (Math.max(0, input.batteryPct - 15) / 100);
    var reserveKm = usableReserveWh / whPerKm;
    return { whPerKm: whPerKm, rangeKm: rangeKm, reserveKm: reserveKm, usableWh: usableWh };
  }
  /* ---------- Conexión real con el EROBOT (Web Bluetooth, solo lectura) ---------- */
  var bleState = {
    status: 'disconnected',
    errorName: '',
    deviceName: '',
    connection: null,
    readers: [],
    last: { info1: null, info2: null, info3: null, rawHex: '' },
  };
  function bleIsSupported() {
    return !!(window.XT5Ble && window.XT5Ble.isSupported());
  }
  function bleEmptyLast() {
    return { info1: null, info2: null, info3: null, rawHex: '' };
  }
  function bleSnapshot() {
    return {
      status: bleState.status,
      deviceName: bleState.deviceName,
      last: bleState.last,
      supported: bleIsSupported(),
    };
  }
  function bleEmit() {
    bleState.readers = bleState.readers.filter(function (fn) {
      try {
        return fn(bleSnapshot()) !== false;
      } catch (e) {
        return true;
      }
    });
  }
  function bleAddReader(fn) {
    bleState.readers.push(fn);
    try {
      fn(bleSnapshot());
    } catch (e) {}
  }
  function setTextIn(scope, sel, value) {
    var el = scope.querySelector(sel);
    if (el) el.textContent = value;
  }
  function bleConnect() {
    if (bleState.connection || bleState.status === 'connecting') return;
    if (!bleIsSupported()) {
      bleState.status = 'unsupported';
      bleState.errorName = '';
      bleEmit();
      return;
    }
    bleState.status = 'connecting';
    bleState.errorName = '';
    bleEmit();
    window.XT5Ble.connect(
      function (frame) {
        if (frame.kind === 'info1' || frame.kind === 'info2' || frame.kind === 'info3') {
          bleState.last[frame.kind] = frame;
          bleState.last.rawHex = frame.rawHex;
        }
        bleEmit();
      },
      function () {
        bleState.connection = null;
        bleState.status = 'disconnected';
        bleState.deviceName = '';
        bleState.last = bleEmptyLast();
        bleEmit();
      },
    )
      .then(function (conn) {
        bleState.connection = conn;
        bleState.deviceName = conn.deviceName || 'EROBOT';
        bleState.status = 'connected';
        bleEmit();
      })
      .catch(function (err) {
        bleState.connection = null;
        if (err && err.name === 'NotFoundError') {
          bleState.status = 'disconnected';
          bleState.errorName = '';
          bleEmit();
          return;
        }
        bleState.status = 'error';
        bleState.errorName = (err && err.name) || 'Error';
        bleEmit();
      });
  }
  function bleDisconnect() {
    var conn = bleState.connection;
    bleState.connection = null;
    if (conn && typeof conn.disconnect === 'function') {
      try {
        conn.disconnect();
      } catch (e) {}
    }
    bleState.status = 'disconnected';
    bleState.deviceName = '';
    bleState.last = bleEmptyLast();
    bleEmit();
  }
  function bleTexts() {
    var en = currentLang() === 'en';
    return {
      connect: en ? 'Connect my XT5' : 'Conectar mi XT5',
      disconnect: en ? 'Disconnect' : 'Desconectar',
      connecting: en ? 'Connecting…' : 'Conectando…',
      connected: en ? 'Connected' : 'Conectado',
      offline: en ? 'Not connected' : 'Sin conexión',
      liveText: en
        ? 'Connect your XT5 over Bluetooth from the browser (Chrome or Edge on Android or Windows) and the calculator uses your real battery.'
        : 'Conectá tu XT5 por Bluetooth desde el navegador (Chrome o Edge en Android o Windows) y la calculadora usa tu batería real.',
      connectedText: en
        ? 'Live data from your XT5. The calculator now uses the real battery level.'
        : 'Datos reales de tu XT5. La calculadora ahora usa tu batería real.',
      connectedHero: en
        ? 'Live data from your XT5. The range estimate uses your real battery.'
        : 'Datos reales de tu XT5. La autonomía estimada usa tu batería real.',
      heroLiveText: en
        ? 'Works in Chrome or Edge (Android or Windows). The connection is read-only.'
        : 'Funciona en Chrome o Edge (Android o Windows). La conexión es solo de lectura.',
      rangePrefix: en ? 'With your real battery: ≈' : 'Con tu batería real: ≈',
      rangeSuffix: en ? 'km of range at 25 km/h' : 'km de autonomía a 25 km/h',
      unsupported: en
        ? 'This browser does not have Web Bluetooth. Open the site in Chrome or Edge (Android or Windows) to connect your XT5.'
        : 'Este navegador no tiene Web Bluetooth. Abrí el sitio en Chrome o Edge (Android o Windows) para conectar tu XT5.',
      error: en
        ? 'Could not connect. Try again with the XT5 turned on and nearby.'
        : 'No se pudo conectar. Probá de nuevo con el XT5 encendido y cerca.',
      locked: en ? 'Locked' : 'Bloqueado',
      unlocked: en ? 'Unlocked' : 'Desbloqueado',
      simSource: en ? 'Illustrative simulation' : 'Simulación ilustrativa',
      realSource: en ? 'Real data' : 'Datos reales',
      simLabel: en ? 'See simulation' : 'Ver simulación',
    };
  }
  function bleModeLabel(mode, speedLimitKmh, lang) {
    var label = window.XT5Ble && window.XT5Ble.modeName ? window.XT5Ble.modeName(mode, lang) : String(mode);
    return speedLimitKmh ? label + ' · ' + speedLimitKmh + ' km/h' : label;
  }

  function initHeroCard(scope) {
    (scope || document).querySelectorAll('[data-hero-live]').forEach(function (live) {
      if (live.dataset.ready === '1') return;
      live.dataset.ready = '1';
      var stage = live.closest('.hero-stage');
      var connectBtn = live.querySelector('[data-hero-connect]');
      var connectLabel = live.querySelector('[data-hero-connect-label]');
      var disconnectBtn = live.querySelector('[data-hero-disconnect]');
      var stateEl = live.querySelector('[data-hero-live-state]');
      var textEl = live.querySelector('[data-hero-live-text]');
      var rangeEl = live.querySelector('[data-hero-live-range]');
      var calcLink = live.querySelector('.hero-live__calc');
      var placeholders = [
        '[data-hero-live-batt]',
        '[data-hero-live-volt]',
        '[data-hero-live-speed]',
        '[data-hero-live-odo]',
        '[data-hero-live-mode]',
        '[data-hero-live-lock]',
      ];
      var lastBattery = null;

      if (connectBtn) connectBtn.addEventListener('click', bleConnect);
      if (disconnectBtn) disconnectBtn.addEventListener('click', bleDisconnect);
      if (calcLink) {
        calcLink.addEventListener('click', function (ev) {
          ev.preventDefault();
          var target = document.getElementById('calculadora');
          if (target) {
            var reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
            target.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'start' });
          }
        });
      }

      function resetPlaceholders() {
        placeholders.forEach(function (sel) {
          setTextIn(live, sel, '--');
        });
        if (rangeEl) rangeEl.textContent = '--';
      }

      function applyHeroLive(snap) {
        if (!live.isConnected) return false;
        var txt = bleTexts();
        var lang = currentLang();
        var connected = snap.status === 'connected';
        live.setAttribute('data-live-state', snap.status);
        if (stage) stage.classList.toggle('is-connected', connected);
        if (stateEl) {
          stateEl.textContent = connected
            ? txt.connected
            : snap.status === 'connecting'
              ? txt.connecting
              : txt.offline;
        }
        if (textEl) {
          textEl.textContent =
            snap.status === 'unsupported'
              ? txt.unsupported
              : snap.status === 'error'
                ? txt.error
                : connected
                  ? txt.connectedHero
                  : txt.heroLiveText;
        }
        if (connectBtn) {
          connectBtn.hidden = connected || snap.status === 'unsupported';
          connectBtn.disabled = snap.status === 'connecting';
        }
        if (connectLabel) {
          connectLabel.textContent = snap.status === 'connecting' ? txt.connecting : txt.connect;
        }
        if (disconnectBtn) disconnectBtn.hidden = !connected;
        if (connected && snap.last.info1) {
          var info1 = snap.last.info1;
          setTextIn(live, '[data-hero-live-batt]', Math.round(info1.battery) + ' %');
          setTextIn(live, '[data-hero-live-speed]', fmtDec(info1.speed, lang, 1) + ' km/h');
          setTextIn(live, '[data-hero-live-mode]', bleModeLabel(info1.mode, info1.speedLimitKmh, lang));
          setTextIn(live, '[data-hero-live-lock]', info1.locked ? txt.locked : txt.unlocked);
          if (lastBattery !== info1.battery) {
            lastBattery = info1.battery;
            var res = computeCockpitModel({
              batteryPct: info1.battery,
              weightKg: 112,
              speedKmh: 25,
              rain: false,
            });
            if (rangeEl) rangeEl.textContent = fmtDec(res.rangeKm, lang, 1);
          }
        }
        if (connected && snap.last.info2) {
          setTextIn(live, '[data-hero-live-volt]', fmtDec(snap.last.info2.voltage, lang, 2) + ' V');
          setTextIn(live, '[data-hero-live-odo]', Math.round(snap.last.info2.odometerKm) + ' km');
        }
        if (!connected) {
          lastBattery = null;
          resetPlaceholders();
        }
        return true;
      }

      bleAddReader(applyHeroLive);
    });
  }

  function initCockpit(scope) {
    (scope || document).querySelectorAll('[data-cockpit]').forEach(function (box) {
      if (box.dataset.ready === '1') return;
      box.dataset.ready = '1';
      var battery = box.querySelector('[data-cockpit-battery]');
      var weight = box.querySelector('[data-cockpit-weight]');
      var rain = box.querySelector('[data-cockpit-rain]');
      if (!battery || !weight || !rain) return;
      var speedBtns = Array.prototype.slice.call(box.querySelectorAll('[data-cockpit-speed-btn]'));
      var state = { speed: 25, rain: false };
      var cells = box.querySelector('[data-cockpit-cells]');
      if (cells && !cells.children.length) {
        for (var i = 0; i < 10; i += 1) {
          var cell = document.createElement('span');
          cell.innerHTML = '<i></i>';
          cells.appendChild(cell);
        }
      }
      function setText(sel, value) {
        var el = box.querySelector(sel);
        if (el) el.textContent = value;
      }
      function compute() {
        var lang = currentLang();
        var batteryPct = Number(battery.value);
        var weightKg = Number(weight.value);
        var res = computeCockpitModel({
          batteryPct: batteryPct,
          weightKg: weightKg,
          speedKmh: state.speed,
          rain: state.rain,
        });
        var chargeMinutes = Math.round(720 * ((100 - batteryPct) / 100) * 0.6);
        var perKmPct = (res.whPerKm * 100) / 648;
        setText('[data-cockpit-batt]', String(Math.round(batteryPct)));
        setText('[data-cockpit-batt-label]', Math.round(batteryPct) + ' %');
        setText('[data-cockpit-weight-label]', Math.round(weightKg) + ' kg');
        setText('[data-cockpit-speed]', String(state.speed));
        setText('[data-cockpit-speed-label]', state.speed + ' km/h');
        setText('[data-cockpit-range]', fmtDec(res.rangeKm, lang, 1));
        setText('[data-cockpit-reserve]', fmtDec(res.reserveKm, lang, 1));
        setText(
          '[data-cockpit-charge]',
          batteryPct >= 99.5 ? (lang === 'en' ? 'Ready' : 'Lista') : '~' + chargeMinutes + ' min',
        );
        setText('[data-cockpit-per-km]', fmtDec(perKmPct, lang, 1));
        if (cells) {
          Array.prototype.forEach.call(cells.children, function (cell, index) {
            var fill = Math.max(0, Math.min(10, batteryPct - index * 10)) * 10;
            var bar = cell.firstChild;
            if (bar) bar.style.width = fill + '%';
          });
        }
        var arc = box.querySelector('[data-cockpit-arc]');
        if (arc) {
          var frac = Math.max(0, Math.min(1, res.rangeKm / 65));
          arc.style.strokeDashoffset = String(320.4 * (1 - frac));
        }
        var badge = box.querySelector('[data-cockpit-rainbadge]');
        if (badge) badge.hidden = !state.rain;
        setText(
          '[data-cockpit-note]',
          state.rain
            ? lang === 'en'
              ? 'With rain it uses more battery and goes less; the app uses real weather when planning.'
              : 'Con lluvia gasta más y rinde menos; la app usa el clima real al planificar.'
            : lang === 'en'
              ? 'Flat asphalt, 20 °C, no wind, no traffic lights.'
              : 'Asfalto plano, 20 °C, sin viento ni semáforos.',
        );
      }
      battery.addEventListener('input', compute);
      weight.addEventListener('input', compute);
      rain.addEventListener('change', function () {
        state.rain = rain.checked;
        compute();
      });
      speedBtns.forEach(function (btn) {
        btn.addEventListener('click', function () {
          state.speed = Number(btn.getAttribute('data-cockpit-speed-btn'));
          speedBtns.forEach(function (b) {
            b.setAttribute('aria-pressed', b === btn ? 'true' : 'false');
          });
          compute();
        });
      });

      var live = box.querySelector('[data-cockpit-live]');
      var connectBtn = box.querySelector('[data-cockpit-connect]');
      var disconnectBtn = box.querySelector('[data-cockpit-disconnect]');
      var liveData = box.querySelector('[data-cockpit-live-data]');
      var liveBadge = box.querySelector('[data-cockpit-livebadge]');
      var liveStateEl = box.querySelector('[data-cockpit-live-state]');
      var liveTextEl = box.querySelector('[data-cockpit-live-text]');
      var lastLiveBattery = null;
      if (connectBtn) connectBtn.addEventListener('click', bleConnect);
      if (disconnectBtn) disconnectBtn.addEventListener('click', bleDisconnect);

      function applyLive(snap) {
        if (!box.isConnected) return false;
        var txt = bleTexts();
        var lang = currentLang();
        var connected = snap.status === 'connected';
        if (live) live.setAttribute('data-live-state', snap.status);
        if (liveStateEl) {
          liveStateEl.textContent = connected
            ? txt.connected
            : snap.status === 'connecting'
              ? txt.connecting
              : txt.offline;
        }
        if (liveTextEl) {
          liveTextEl.textContent =
            snap.status === 'unsupported'
              ? txt.unsupported
              : snap.status === 'error'
                ? txt.error
                : connected
                  ? txt.connectedText
                  : txt.liveText;
        }
        if (connectBtn) {
          connectBtn.hidden = connected || snap.status === 'unsupported';
          connectBtn.disabled = snap.status === 'connecting';
          connectBtn.textContent = snap.status === 'connecting' ? txt.connecting : txt.connect;
        }
        if (disconnectBtn) disconnectBtn.hidden = !connected;
        if (liveData) liveData.hidden = !connected;
        if (liveBadge) liveBadge.hidden = !connected;
        if (connected && snap.last.info1) {
          var info1 = snap.last.info1;
          var roundedBattery = Math.round(info1.battery);
          setText('[data-cockpit-live-batt]', roundedBattery + ' %');
          setText('[data-cockpit-live-speed]', fmtDec(info1.speed, lang, 1) + ' km/h');
          setText('[data-cockpit-live-mode]', bleModeLabel(info1.mode, info1.speedLimitKmh, lang));
          setText('[data-cockpit-live-lock]', info1.locked ? txt.locked : txt.unlocked);
          if (lastLiveBattery !== info1.battery) {
            lastLiveBattery = info1.battery;
            var nextBattery = Math.max(5, Math.min(100, roundedBattery));
            if (Number(battery.value) !== nextBattery) {
              battery.value = String(nextBattery);
              compute();
            }
          }
        }
        if (connected && snap.last.info2) {
          setText('[data-cockpit-live-volt]', fmtDec(snap.last.info2.voltage, lang, 2) + ' V');
          setText('[data-cockpit-live-odo]', Math.round(snap.last.info2.odometerKm) + ' km');
        }
        if (!connected) lastLiveBattery = null;
        return true;
      }

      compute();
      bleAddReader(applyLive);
    });
  }

  /* ---------- Demo interactiva del EROBOT ---------- */
  function erobotStop(box) {
    if (box && box._erobotTimer) {
      window.clearInterval(box._erobotTimer);
      box._erobotTimer = null;
    }
  }
  function erobotStart(box) {
    if (!box) return;
    erobotStop(box);
    var en = currentLang() === 'en';
    var samples = [
      { b: '87 %', v: en ? '52.96 V' : '52,96 V' },
      { b: '86 %', v: en ? '52.74 V' : '52,74 V' },
      { b: '87 %', v: en ? '52.88 V' : '52,88 V' },
      { b: '86 %', v: en ? '52.80 V' : '52,80 V' },
    ];
    var index = 0;
    box._erobotTimer = window.setInterval(function () {
      if (!box.isConnected) {
        erobotStop(box);
        return;
      }
      var sample = samples[index % samples.length];
      index += 1;
      var batt = box.querySelector('[data-erobot-battery]');
      var volt = box.querySelector('[data-erobot-voltage]');
      if (batt) batt.textContent = sample.b;
      if (volt) volt.textContent = sample.v;
    }, 800);
  }
  function erobotResetBox(box, keepSource) {
    erobotStop(box);
    box._erobotMode = null;
    var panelR = box.querySelector('[data-erobot-panel]');
    var foundR = box.querySelector('[data-erobot-found]');
    var scanStateR = box.querySelector('[data-erobot-scan-state]');
    var scanBtnR = box.querySelector('[data-erobot-scan]');
    var realBtnR = box.querySelector('[data-erobot-real]');
    var statusR = box.querySelector('[data-erobot-status]');
    var sourceR = box.querySelector('[data-erobot-source]');
    if (panelR) panelR.hidden = true;
    if (foundR) foundR.hidden = true;
    if (scanStateR) scanStateR.hidden = false;
    if (statusR) statusR.hidden = true;
    if (scanBtnR) {
      scanBtnR.disabled = false;
      scanBtnR.textContent = bleTexts().simLabel;
    }
    if (realBtnR) realBtnR.disabled = false;
    if (sourceR && !keepSource) sourceR.textContent = bleTexts().simSource;
  }
  function erobotApplyLive(box, snap) {
    if (!box.isConnected) return false;
    var txt = bleTexts();
    var statusEl = box.querySelector('[data-erobot-status]');
    var realBtn = box.querySelector('[data-erobot-real]');
    var scanBtn = box.querySelector('[data-erobot-scan]');
    var scanState = box.querySelector('[data-erobot-scan-state]');
    var found = box.querySelector('[data-erobot-found]');
    var panel = box.querySelector('[data-erobot-panel]');
    var source = box.querySelector('[data-erobot-source]');
    if (snap.status === 'connecting') {
      if (statusEl) {
        statusEl.hidden = false;
        statusEl.textContent = txt.connecting;
      }
      if (realBtn) realBtn.disabled = true;
      if (scanBtn) scanBtn.disabled = true;
      return true;
    }
    if (realBtn) realBtn.disabled = false;
    if (scanBtn) scanBtn.disabled = false;
    if (snap.status === 'unsupported') {
      if (statusEl) {
        statusEl.hidden = false;
        statusEl.textContent = txt.unsupported;
      }
      return true;
    }
    if (snap.status === 'error') {
      if (statusEl) {
        statusEl.hidden = false;
        statusEl.textContent = txt.error;
      }
      return true;
    }
    if (snap.status === 'connected' && box._erobotMode !== 'sim') {
      box._erobotMode = 'real';
      if (scanState) scanState.hidden = true;
      if (found) found.hidden = true;
      if (panel) panel.hidden = false;
      if (statusEl) statusEl.hidden = true;
      if (source) source.textContent = txt.realSource;
      var info1 = snap.last.info1;
      var info2 = snap.last.info2;
      if (info1) {
        var batt = box.querySelector('[data-erobot-battery]');
        if (batt) batt.textContent = Math.round(info1.battery) + ' %';
        var mode = box.querySelector('[data-erobot-mode]');
        if (mode) mode.textContent = bleModeLabel(info1.mode, info1.speedLimitKmh, currentLang());
        var lock = box.querySelector('[data-erobot-lock]');
        if (lock) lock.textContent = info1.locked ? txt.locked : txt.unlocked;
      }
      if (info2) {
        var volt = box.querySelector('[data-erobot-voltage]');
        if (volt) volt.textContent = fmtDec(info2.voltage, currentLang(), 2) + ' V';
      }
      if (snap.last.rawHex) {
        var frame = box.querySelector('[data-erobot-frame]');
        if (frame) frame.textContent = snap.last.rawHex;
      }
      return true;
    }
    if (snap.status === 'disconnected' && box._erobotMode === 'real') {
      erobotResetBox(box);
      return true;
    }
    if (snap.status === 'disconnected' && statusEl && !statusEl.hidden) {
      statusEl.hidden = true;
    }
    return true;
  }
  function initErobot(scope) {
    (scope || document).querySelectorAll('[data-erobot]').forEach(function (box) {
      var scanBtn = box.querySelector('[data-erobot-scan]');
      if (scanBtn && !scanBtn.dataset.label) scanBtn.dataset.label = scanBtn.textContent;
      bleAddReader(function (snap) {
        return erobotApplyLive(box, snap);
      });
    });
  }

  /* ---------- Eventos globales ---------- */
  document.addEventListener('click', function (ev) {
    var t = ev.target;
    if (!t || !t.closest) return;

    var themeBtn = t.closest('[data-theme-toggle]');
    if (themeBtn) {
      toggleTheme();
      return;
    }
    var copyBtn = t.closest('[data-copy-alias]');
    if (copyBtn) {
      handleCopy(copyBtn);
      return;
    }
    var ftab = t.closest('.feature-tab');
    if (ftab) {
      activateFeatureTab(ftab, false);
      return;
    }
    var erReal = t.closest('[data-erobot-real]');
    if (erReal) {
      bleConnect();
      return;
    }
    var erScan = t.closest('[data-erobot-scan]');
    if (erScan) {
      var box = erScan.closest('[data-erobot]');
      if (box) {
        box._erobotMode = 'sim';
        erScan.disabled = true;
        erScan.textContent = isEnglish() ? 'Scanning…' : 'Buscando…';
        window.setTimeout(function () {
          if (!box.isConnected) return;
          var scanState = box.querySelector('[data-erobot-scan-state]');
          var found = box.querySelector('[data-erobot-found]');
          if (scanState) scanState.hidden = true;
          if (found) found.hidden = false;
        }, 700);
      }
      return;
    }
    var erConnect = t.closest('[data-erobot-connect]');
    if (erConnect) {
      var boxC = erConnect.closest('[data-erobot]');
      if (boxC) {
        boxC._erobotMode = 'sim';
        erobotStop(boxC);
        var foundC = boxC.querySelector('[data-erobot-found]');
        var panelC = boxC.querySelector('[data-erobot-panel]');
        var sourceC = boxC.querySelector('[data-erobot-source]');
        if (foundC) foundC.hidden = true;
        if (panelC) panelC.hidden = false;
        if (sourceC) sourceC.textContent = bleTexts().simSource;
        erobotStart(boxC);
      }
      return;
    }
    var erReset = t.closest('[data-erobot-reset]');
    if (erReset) {
      var boxR = erReset.closest('[data-erobot]');
      if (boxR) {
        var wasReal = boxR._erobotMode === 'real';
        erobotResetBox(boxR);
        if (wasReal) bleDisconnect();
      }
      return;
    }
    var moreToggle = t.closest('[data-more-toggle]');
    if (moreToggle) {
      setMoreSheet(!moreSheetOpen());
      return;
    }
    if (t.closest('[data-more-close]')) {
      setMoreSheet(false);
      return;
    }
    var sheet = t.closest('[data-more-sheet]');
    if (sheet && t === sheet) {
      setMoreSheet(false);
      return;
    }
    var link = t.closest('a[data-nav]');
    if (link && isShellLink(link)) {
      if (ev.metaKey || ev.ctrlKey || ev.shiftKey || ev.altKey || ev.button === 1) return;
      var href = link.getAttribute('href') || '';
      if (href.charAt(0) === '#') return;
      ev.preventDefault();
      if (moreSheetOpen()) setMoreSheet(false);
      navigate(link.href, { push: true });
    }
  });

  function handleCopy(btn) {
    var value = btn.getAttribute('data-copy-alias') || '';
    var doneText = btn.getAttribute('data-copied') || (isEnglish() ? 'Copied ✓' : 'Copiado ✓');
    var failText = isEnglish() ? 'Could not copy' : 'No se pudo copiar';
    var original = btn.getAttribute('data-label') || btn.textContent;
    function show(ok) {
      btn.textContent = ok ? doneText : failText;
      btn.classList.toggle('is-copied', ok);
      window.setTimeout(function () {
        btn.textContent = original;
        btn.classList.remove('is-copied');
      }, 2000);
    }
    function fallback() {
      try {
        var area = document.createElement('textarea');
        area.value = value;
        area.setAttribute('readonly', '');
        area.style.position = 'fixed';
        area.style.opacity = '0';
        document.body.appendChild(area);
        area.select();
        var ok = document.execCommand('copy');
        area.remove();
        show(ok);
      } catch (e) {
        show(false);
      }
    }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(value).then(function () { show(true); }).catch(fallback);
    } else {
      fallback();
    }
  }

  document.addEventListener('keydown', function (ev) {
    if (ev.key === 'Escape') {
      if (moreSheetOpen()) setMoreSheet(false);
    }
  });

  document.addEventListener('pointerenter', function (ev) {
    var t = ev.target;
    if (!t || !t.closest) return;
    var link = t.closest('a[data-nav]');
    if (link && isShellLink(link)) prefetch(new URL(link.href, location.href));
  }, true);
  document.addEventListener('focusin', function (ev) {
    var t = ev.target;
    if (!t || !t.closest) return;
    var link = t.closest('a[data-nav]');
    if (link && isShellLink(link)) prefetch(new URL(link.href, location.href));
  });

  window.addEventListener('popstate', function () {
    var route = normalizeRoute(location.pathname);
    if (route === state.currentRoute) return;
    navigate(location.href, { push: false });
  });

  // Al volver a la pestaña del navegador, refrescar el tema por si cambió en otra pestaña.
  window.addEventListener('storage', function (ev) {
    if (ev.key !== THEME_KEY) return;
    var light = ev.newValue === 'light';
    if (light) root.setAttribute('data-theme', 'light');
    else root.removeAttribute('data-theme');
    syncThemeColor();
    syncThemeButton();
    syncThemeImages();
  });

  /* ---------- Arranque ---------- */
  function init() {
    syncThemeColor();
    syncThemeButton();
    syncThemeImages();
    // Fijar assets del head como absolutos para que el navegador no los re-resuelva al cambiar la URL con pushState.
    document.querySelectorAll('link[rel="icon"][href], link[rel="stylesheet"][href], link[rel="preload"][href], script[src]').forEach(function (el) {
      var attr = el.hasAttribute('href') ? 'href' : 'src';
      el.setAttribute(attr, absolutizeUrl(el.getAttribute(attr)));
    });
    normalizeLinks(document);
    absolutizeCurrentHashLinks();
    state.currentRoute = normalizeRoute(location.pathname);
    history.replaceState({ route: state.currentRoute }, '', location.href);
    renderShellLinks();
    initReveal(document);
    initFeatureTabs(document);
    initHeroCard(document);
    initCockpit(document);
    initErobot(document);
  }

  function absolutizeCurrentHashLinks() {
    document.querySelectorAll('a[href^="#"]').forEach(function (a) {
      var href = a.getAttribute('href');
      if (href && href.length > 1) a.setAttribute('href', location.pathname + location.search + href);
    });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();

  // Expuesto para pruebas de humo.
  window.XT5Site = {
    navigate: navigate,
    state: state,
  };
})();
