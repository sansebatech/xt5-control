(function () {
  try {
    var root = document.documentElement;
    var saved = localStorage.getItem('xt5-site-theme');
    var prefersLight = window.matchMedia && window.matchMedia('(prefers-color-scheme: light)').matches;
    var theme = saved || (prefersLight ? 'light' : 'dark');
    var metaTheme = document.querySelector('meta[name="theme-color"]');
    function isLight() {
      return root.getAttribute('data-theme') === 'light';
    }
    function isEnglish() {
      return String(root.lang || '').toLowerCase().indexOf('en') === 0;
    }
    function syncThemeColor() {
      if (!metaTheme) return;
      metaTheme.setAttribute('content', isLight() ? '#f4f2ec' : '#0c0d0f');
    }
    // Solo los mockups marcados con data-img-dark / data-img-light cambian de captura con el tema.
    function syncThemeImages() {
      var light = isLight();
      document.querySelectorAll('img[data-img-dark][data-img-light]').forEach(function (img) {
        var next = img.getAttribute(light ? 'data-img-light' : 'data-img-dark');
        if (next && img.getAttribute('src') !== next) img.setAttribute('src', next);
      });
    }
    if (theme === 'light') root.setAttribute('data-theme', 'light');
    syncThemeColor();
    document.addEventListener('DOMContentLoaded', function () {
      syncThemeColor();
      syncThemeImages();
      var btn = document.querySelector('[data-theme-toggle]');
      if (btn) {
        var en = isEnglish();
        function label() {
          var light = isLight();
          var nextText = light
            ? btn.getAttribute('data-label-to-dark') || (en ? '☾ Dark' : '☾ Oscuro')
            : btn.getAttribute('data-label-to-light') || (en ? '☀ Light' : '☀ Claro');
          btn.textContent = nextText;
          btn.setAttribute(
            'aria-label',
            light
              ? en
                ? 'Switch to dark theme'
                : 'Cambiar a tema oscuro'
              : en
                ? 'Switch to light theme'
                : 'Cambiar a tema claro',
          );
        }
        label();
        btn.addEventListener('click', function () {
          var light = isLight();
          if (light) root.removeAttribute('data-theme');
          else root.setAttribute('data-theme', 'light');
          try {
            localStorage.setItem('xt5-site-theme', light ? 'dark' : 'light');
          } catch (e) {}
          syncThemeColor();
          syncThemeImages();
          label();
        });
      }
      function copyText(text) {
        if (navigator.clipboard && navigator.clipboard.writeText) {
          return navigator.clipboard
            .writeText(text)
            .then(function () {
              return true;
            })
            .catch(function () {
              return fallbackCopy(text);
            });
        }
        return Promise.resolve(fallbackCopy(text));
      }
      function fallbackCopy(text) {
        try {
          var area = document.createElement('textarea');
          area.value = text;
          area.setAttribute('readonly', '');
          area.style.position = 'fixed';
          area.style.opacity = '0';
          document.body.appendChild(area);
          area.select();
          var ok = document.execCommand('copy');
          area.remove();
          return ok;
        } catch (e) {
          return false;
        }
      }
      document.querySelectorAll('[data-copy-alias]').forEach(function (copyBtn) {
        var original = copyBtn.getAttribute('data-label') || copyBtn.textContent || 'Copiar alias';
        copyBtn.addEventListener('click', function () {
          var value = copyBtn.getAttribute('data-copy-alias') || '';
          copyText(value).then(function (ok) {
            copyBtn.textContent = ok
              ? copyBtn.getAttribute('data-copied') || (isEnglish() ? 'Copied ✓' : 'Copiado ✓')
              : isEnglish()
                ? 'Could not copy'
                : 'No se pudo copiar';
            copyBtn.classList.toggle('is-copied', ok);
            window.setTimeout(function () {
              copyBtn.textContent = original;
              copyBtn.classList.remove('is-copied');
            }, 2000);
          });
        });
      });
    });
  } catch (e) {}
})();
