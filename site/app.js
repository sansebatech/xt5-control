(function () {
  try {
    var saved = localStorage.getItem('xt5-site-theme');
    var prefersLight = window.matchMedia && window.matchMedia('(prefers-color-scheme: light)').matches;
    var theme = saved || (prefersLight ? 'light' : 'dark');
    if (theme === 'light') document.documentElement.setAttribute('data-theme', 'light');
    document.addEventListener('DOMContentLoaded', function () {
      var btn = document.querySelector('[data-theme-toggle]');
      if (!btn) return;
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
        label();
      });
    });
  } catch (e) {}
})();
