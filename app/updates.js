'use strict';

(() => {
  if (!window.isSecureContext || !/^https?:$/.test(location.protocol)) return;

  const release = document.querySelector('meta[name="app-release"]').content;
  const banner = document.getElementById('app-update');
  const entry = new URL('./', location.href);
  let checking = false;
  let lastCheck = 0;

  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).catch(() => {});
  }

  async function checkRelease() {
    if (checking || !banner.hidden || document.hidden || Date.now() - lastCheck < 60000) return;
    checking = true;
    lastCheck = Date.now();
    try {
      const response = await fetch(entry, { cache: 'no-cache', signal: AbortSignal.timeout(8000) });
      if (!response.ok) return;
      const latest = new DOMParser().parseFromString(await response.text(), 'text/html')
        .querySelector('meta[name="app-release"]')?.content;
      if (latest && latest !== release) banner.hidden = false;
    } catch {
      // Volver a comprobar en el siguiente retorno a la app.
    } finally {
      checking = false;
    }
  }

  banner.querySelector('button').addEventListener('click', () => location.reload());
  document.addEventListener('visibilitychange', checkRelease);
  window.addEventListener('pageshow', checkRelease);
  window.addEventListener('online', checkRelease);
})();
