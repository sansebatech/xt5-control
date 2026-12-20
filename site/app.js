(function () {
  'use strict';

  var root = document.documentElement;
  var TABS_KEY = 'xt5.site.tabs.v1';
  var THEME_KEY = 'xt5-site-theme';
  var ICON_SUN =
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 3v2.2M12 18.8V21M3 12h2.2M18.8 12H21M5.6 5.6l1.6 1.6M16.8 16.8l1.6 1.6M18.4 5.6l-1.6 1.6M7.2 16.8l-1.6 1.6"/></svg>';
  var ICON_MOON =
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M19.5 14.5A7.8 7.8 0 0 1 9.5 4.5a8 8 0 1 0 10 10z"/></svg>';

  var state = {
    currentRoute: normalizeRoute(location.pathname),
    openTabs: [],
    navigating: false,
    navSeq: 0,
    fetchCache: new Map(),
    revealObserver: null,
    lightbox: null,
  };

  var NAV_ORDER = ['home', 'features', 'story', 'downloads', 'faq', 'privacy'];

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
    var m = p.match(/\/(funciones|historia|descargas|preguntas|privacidad)\/?$/);
    if (m) {
      return {
        funciones: 'features',
        historia: 'story',
        descargas: 'downloads',
        preguntas: 'faq',
        privacidad: 'privacy',
      }[m[1]];
    }
    if (/\/(docs|app|panel|packs)\//.test(p)) return '';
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
    if (meta) meta.setAttribute('content', isLight() ? '#f4f1ea' : '#0b0c0f');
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
    scope.querySelectorAll('button[data-lightbox-src]').forEach(function (btn) {
      var s = btn.getAttribute('data-lightbox-src');
      if (s) btn.setAttribute('data-lightbox-src', absolutizeUrl(s, baseUrl));
    });
  }

  /* ---------- Pestañas (stack de navegación) ---------- */
  function loadTabs() {
    try {
      var raw = sessionStorage.getItem(TABS_KEY);
      if (!raw) return [];
      var arr = JSON.parse(raw);
      return Array.isArray(arr) ? arr.filter(function (t) { return t && t.route && t.label; }) : [];
    } catch (e) {
      return [];
    }
  }
  function saveTabs() {
    try {
      sessionStorage.setItem(TABS_KEY, JSON.stringify(state.openTabs.slice(-12)));
    } catch (e) {}
  }
  function tabMetaFromDom(doc, routeOverride) {
    var d = doc || document;
    var route = normalizeRoute(routeOverride || location.pathname);
    var crumb = d.querySelector('[data-crumb]');
    var serverTab = d.querySelector('.cc-tabstrip .cc-tab a');
    var label = crumb ? crumb.textContent.trim() : 'Inicio';
    var lang = d.body ? d.body.dataset.lang || currentLang() : currentLang();
    var page = d.body ? d.body.dataset.page || routeKeyFromPath(route) : 'home';
    var iconEl = serverTab ? serverTab.querySelector('svg') : null;
    return {
      route: route,
      label: label,
      lang: lang,
      page: page,
      icon: iconEl ? iconEl.outerHTML : '',
    };
  }
  function upsertTab(meta) {
    if (!meta || !meta.route) return;
    var idx = state.openTabs.findIndex(function (t) { return t.route === meta.route; });
    if (idx >= 0) {
      state.openTabs[idx] = Object.assign({}, state.openTabs[idx], meta);
    } else {
      state.openTabs.push(meta);
    }
    state.openTabs = state.openTabs.slice(-12);
    saveTabs();
  }
  function visibleTabs() {
    var lang = currentLang();
    var list = state.openTabs.filter(function (t) { return t.lang === lang; });
    if (!list.some(function (t) { return t.route === state.currentRoute; })) {
      list.push(tabMetaFromDom(document));
    }
    return list;
  }
  function renderTabs(newlyOpenedRoute) {
    var strip = document.querySelector('[data-tabstrip]');
    if (!strip) return;
    var tabs = visibleTabs();
    strip.innerHTML = '';
    tabs.forEach(function (tab) {
      var active = tab.route === state.currentRoute;
      var wrap = document.createElement('div');
      wrap.className = 'cc-tab' + (active ? ' is-active' : '') + (tab.route === newlyOpenedRoute ? ' is-opening' : '');
      wrap.setAttribute('role', 'presentation');
      var link = document.createElement('a');
      link.href = tab.route;
      link.setAttribute('data-nav', '');
      if (active) link.setAttribute('aria-current', 'page');
      var iconWrap = document.createElement('span');
      iconWrap.innerHTML = tab.icon || '';
      if (iconWrap.firstChild) link.appendChild(iconWrap.firstChild);
      var span = document.createElement('span');
      span.textContent = tab.label;
      link.appendChild(span);
      wrap.appendChild(link);
      if (tabs.length > 1) {
        var close = document.createElement('button');
        close.type = 'button';
        close.className = 'cc-tab__close';
        close.setAttribute('data-tab-close', tab.route);
        close.setAttribute('aria-label', (isEnglish() ? 'Close ' : 'Cerrar pestaña ') + tab.label);
        close.innerHTML = '&times;';
        wrap.appendChild(close);
      }
      strip.appendChild(wrap);
    });
    var activeEl = strip.querySelector('.cc-tab.is-active');
    if (activeEl && activeEl.scrollIntoView) {
      activeEl.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    }
  }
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
        { threshold: 0.08, rootMargin: '0px 0px -4% 0px' },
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

  /* ---------- Lightbox ---------- */
  function openLightbox(btn) {
    var dialog = document.querySelector('[data-lightbox]');
    if (!dialog) return;
    var img = dialog.querySelector('[data-lightbox-img]');
    var cap = dialog.querySelector('[data-lightbox-caption]');
    if (img) {
      img.src = btn.getAttribute('data-lightbox-src') || '';
      img.alt = btn.getAttribute('data-lightbox-caption') || '';
    }
    if (cap) cap.textContent = btn.getAttribute('data-lightbox-caption') || '';
    if (typeof dialog.showModal === 'function') {
      if (!dialog.open) dialog.showModal();
    } else {
      dialog.setAttribute('open', '');
    }
  }
  function closeLightbox() {
    var dialog = document.querySelector('[data-lightbox]');
    if (!dialog) return;
    if (typeof dialog.close === 'function' && dialog.open) dialog.close();
    else dialog.removeAttribute('open');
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
      if (/^\/(xt5-control\/)?(app|panel|docs|packs)\//.test(p) || /\/app\/?$/.test(p)) return false;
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

        // Cambios de documento y shell.
        document.title = doc.title;
        var metaDesc = document.querySelector('meta[name="description"]');
        var newDesc = doc.querySelector('meta[name="description"]');
        if (metaDesc && newDesc) metaDesc.setAttribute('content', newDesc.getAttribute('content') || '');
        var canonical = document.querySelector('link[rel="canonical"]');
        var newCanonical = doc.querySelector('link[rel="canonical"]');
        if (canonical && newCanonical) canonical.setAttribute('href', newCanonical.getAttribute('href') || '');
        root.lang = doc.documentElement.lang || root.lang;
        document.body.dataset.page = doc.body.dataset.page || '';
        document.body.dataset.lang = doc.body.dataset.lang || currentLang();
        document.body.dataset.route = doc.body.dataset.route || targetRoute;
        var crumb = document.querySelector('[data-crumb]');
        var newCrumb = doc.querySelector('[data-crumb]');
        if (crumb && newCrumb) crumb.textContent = newCrumb.textContent;

        // El shell tiene enlaces absolutos; actualizamos solo lo que depende del idioma/ruta.
        var newLangLink = doc.querySelector('.cc-lang-btn');
        var curLangLink = document.querySelector('.cc-lang-btn');
        if (newLangLink && curLangLink) {
          curLangLink.setAttribute('href', absolutizeUrl(newLangLink.getAttribute('href'), target.href));
          curLangLink.setAttribute('lang', newLangLink.getAttribute('lang') || '');
          curLangLink.setAttribute('hreflang', newLangLink.getAttribute('hreflang') || '');
          curLangLink.textContent = (newLangLink.textContent || '').trim();
          curLangLink.setAttribute('aria-label', newLangLink.getAttribute('aria-label') || '');
          curLangLink.setAttribute('title', newLangLink.getAttribute('title') || '');
        }
        var newCta = doc.querySelector('.cc-cta-btn');
        var curCta = document.querySelector('.cc-cta-btn');
        if (newCta && curCta) {
          curCta.setAttribute('href', absolutizeUrl(newCta.getAttribute('href'), target.href));
          curCta.textContent = (newCta.textContent || '').trim();
        }
        var newTheme = doc.querySelector('[data-theme-toggle]');
        var curTheme = document.querySelector('[data-theme-toggle]');
        if (newTheme && curTheme) {
          ['data-label-light', 'data-label-dark'].forEach(function (attr) {
            if (newTheme.hasAttribute(attr)) curTheme.setAttribute(attr, newTheme.getAttribute(attr));
          });
        }
        var newSkip = doc.querySelector('a.skip');
        var curSkip = document.querySelector('a.skip');
        if (newSkip && curSkip) curSkip.textContent = newSkip.textContent;
        var newMoreTitle = doc.querySelector('#cc-more-title');
        var curMoreTitle = document.querySelector('#cc-more-title');
        if (newMoreTitle && curMoreTitle) curMoreTitle.textContent = newMoreTitle.textContent;
        var newLightbox = doc.querySelector('[data-lightbox]');
        var curLightbox = document.querySelector('[data-lightbox]');
        if (newLightbox && curLightbox) {
          curLightbox.setAttribute('aria-label', newLightbox.getAttribute('aria-label') || '');
        }
        var newMore = doc.querySelector('[data-more-sheet] .cc-more-sheet__grid');
        var curMore = document.querySelector('[data-more-sheet] .cc-more-sheet__grid');
        if (newMore && curMore) {
          curMore.innerHTML = newMore.innerHTML;
          normalizeLinks(curMore, target.href);
        }
        // Enlaces del rail: href absolutos ya son estables; solo actualizamos si el idioma cambió.
        var newRail = doc.querySelector('.cc-rail');
        var curRail = document.querySelector('.cc-rail');
        if (newRail && curRail) {
          var newLinks = newRail.querySelectorAll('.cc-nav-link');
          var curLinks = curRail.querySelectorAll('.cc-nav-link');
          if (newLinks.length === curLinks.length) {
            curLinks.forEach(function (a, i) {
              a.setAttribute('href', absolutizeUrl(newLinks[i].getAttribute('href'), target.href));
            });
          }
          var newFoot = newRail.querySelector('.cc-rail-foot');
          var curFoot = curRail.querySelector('.cc-rail-foot');
          if (newFoot && curFoot) {
            curFoot.innerHTML = newFoot.innerHTML;
            normalizeLinks(curFoot, target.href);
          }
        }
        var newDock = doc.querySelector('.cc-mobile-dock');
        var curDock = document.querySelector('.cc-mobile-dock');
        if (newDock && curDock) {
          var newDockLinks = newDock.querySelectorAll('a');
          var curDockLinks = curDock.querySelectorAll('a');
          newDockLinks.forEach(function (a, i) {
            if (curDockLinks[i]) curDockLinks[i].setAttribute('href', absolutizeUrl(a.getAttribute('href'), target.href));
          });
          var newMoreBtn = newDock.querySelector('[data-more-toggle] span');
          var curMoreBtn = curDock.querySelector('[data-more-toggle] span');
          if (newMoreBtn && curMoreBtn) curMoreBtn.textContent = newMoreBtn.textContent;
        }
        var newStatus = doc.querySelector('.cc-statusbar');
        var curStatus = document.querySelector('.cc-statusbar');
        if (newStatus && curStatus) curStatus.innerHTML = newStatus.innerHTML;

        // Animación de cambio de vista.
        var reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        state.currentRoute = targetRoute;
        upsertTab(tabMetaFromDom(doc, targetRoute));
        renderTabs(targetRoute);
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

  function closeTab(route) {
    var idx = state.openTabs.findIndex(function (t) { return t.route === route; });
    if (idx < 0) return;
    var strip = document.querySelector('[data-tabstrip]');
    var el = strip ? strip.querySelector('[data-tab-close="' + CSS.escape(route) + '"]') : null;
    var wrap = el ? el.closest('.cc-tab') : null;
    var active = route === state.currentRoute;
    state.openTabs.splice(idx, 1);
    saveTabs();
    if (!active) {
      if (wrap) {
        wrap.classList.add('is-closing');
        window.setTimeout(function () {
          state.openTabs = state.openTabs.filter(function (t) { return t.route !== route; });
          renderTabs();
        }, 150);
      } else {
        renderTabs();
      }
      return;
    }
    var remaining = state.openTabs.filter(function (t) { return t.lang === currentLang(); });
    var fallback = remaining.length ? remaining[Math.max(0, Math.min(idx, remaining.length - 1))].route : null;
    if (!fallback) {
      // Si no quedan pestañas, vamos al inicio del idioma actual.
      fallback = isEnglish() ? document.querySelector('.cc-topbar__brand') && absolutizeUrl(document.querySelector('.cc-topbar__brand').getAttribute('href')) : absolutizeUrl(document.querySelector('.cc-topbar__brand').getAttribute('href'));
    }
    navigate(fallback || '/', { push: true });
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
    var shot = t.closest('[data-lightbox-src]');
    if (shot) {
      openLightbox(shot);
      return;
    }
    if (t.closest('[data-lightbox-close]') || t.matches('[data-lightbox]')) {
      closeLightbox();
      return;
    }
    var ftab = t.closest('.feature-tab');
    if (ftab) {
      activateFeatureTab(ftab, false);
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
    var tabClose = t.closest('[data-tab-close]');
    if (tabClose) {
      ev.preventDefault();
      closeTab(tabClose.getAttribute('data-tab-close'));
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
      var dialog = document.querySelector('[data-lightbox]');
      if (dialog && dialog.open) closeLightbox();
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
    state.openTabs = loadTabs();
    state.currentRoute = normalizeRoute(location.pathname);
    upsertTab(tabMetaFromDom(document));
    history.replaceState({ route: state.currentRoute }, '', location.href);
    renderTabs();
    renderShellLinks();
    initReveal(document);
    initFeatureTabs(document);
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
    closeTab: closeTab,
    state: state,
  };
})();
