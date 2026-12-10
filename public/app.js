// Utilidades compartidas: avisos de conexión y peticiones con mensajes claros.
(function () {
  const bar = document.createElement('div');
  bar.className = 'netbar'; bar.setAttribute('role', 'status'); bar.hidden = true;
  document.addEventListener('DOMContentLoaded', () => document.body.prepend(bar));

  function show(text, tone) { bar.textContent = text; bar.dataset.tone = tone || 'warn'; bar.hidden = false; }
  function hide() { bar.hidden = true; }

  window.addEventListener('offline', () => show('Sin conexión a internet. Revisa tu señal e intenta de nuevo.'));
  window.addEventListener('online', () => { show('Conexión recuperada.', 'ok'); setTimeout(hide, 2500); });
  if (!navigator.onLine) document.addEventListener('DOMContentLoaded', () => show('Sin conexión a internet.'));

  // fetch con tiempo límite. Si tarda, avisa que el servidor puede estar despertando.
  window.apFetch = async function (url, opt = {}) {
    const ctrl = new AbortController();
    const slow = setTimeout(() => show('Estamos despertando el servidor; puede tardar hasta un minuto…', 'info'), 4000);
    const kill = setTimeout(() => ctrl.abort(), opt.timeout || 70000);
    try {
      const r = await fetch(url, { credentials: 'same-origin', ...opt, signal: ctrl.signal,
        headers: { ...(opt.body ? { 'Content-Type': 'application/json' } : {}), ...(opt.headers || {}) } });
      if (bar.dataset.tone === 'info') hide();
      return r;
    } catch (e) {
      show(navigator.onLine ? 'No pudimos conectar con Aparta. Intenta de nuevo en un momento.' : 'Sin conexión a internet.');
      throw e;
    } finally { clearTimeout(slow); clearTimeout(kill); }
  };
  window.apNet = { show, hide };
})();
