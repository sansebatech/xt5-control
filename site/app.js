(function () {
  try {
    var saved = localStorage.getItem('xt5-site-theme');
    var prefersLight = window.matchMedia && window.matchMedia('(prefers-color-scheme: light)').matches;
    var theme = saved || (prefersLight ? 'light' : 'dark');
    var metaTheme = document.querySelector('meta[name="theme-color"]');
    function syncThemeColor() {
      if (!metaTheme) return;
      metaTheme.setAttribute('content', document.documentElement.getAttribute('data-theme') === 'light' ? '#f4f2ec' : '#0c0d0f');
    }
    if (theme === 'light') document.documentElement.setAttribute('data-theme', 'light');
    syncThemeColor();
    document.addEventListener('DOMContentLoaded', function () {
      syncThemeColor();
      var btn = document.querySelector('[data-theme-toggle]');
      if (btn) {
        function label() {
          var light = document.documentElement.getAttribute('data-theme') === 'light';
          btn.textContent = light ? '☾ Oscuro' : '☀ Claro';
          btn.setAttribute('aria-label', light ? 'Cambiar a tema oscuro' : 'Cambiar a tema claro');
        }
        label();
        btn.addEventListener('click', function () {
          var light = document.documentElement.getAttribute('data-theme') === 'light';
          if (light) document.documentElement.removeAttribute('data-theme');
          else document.documentElement.setAttribute('data-theme', 'light');
          try { localStorage.setItem('xt5-site-theme', light ? 'dark' : 'light'); } catch (e) {}
          syncThemeColor();
          label();
        });
      }
      function copyText(text) {
        if (navigator.clipboard && navigator.clipboard.writeText) {
          return navigator.clipboard.writeText(text).then(function () { return true; }).catch(function () { return fallbackCopy(text); });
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
        } catch (e) { return false; }
      }
      document.querySelectorAll('[data-copy-alias]').forEach(function (copyBtn) {
        var original = copyBtn.getAttribute('data-label') || copyBtn.textContent || 'Copiar alias';
        copyBtn.addEventListener('click', function () {
          var value = copyBtn.getAttribute('data-copy-alias') || '';
          copyText(value).then(function (ok) {
            copyBtn.textContent = ok ? (copyBtn.getAttribute('data-copied') || 'Copiado ✓') : 'No se pudo copiar';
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
