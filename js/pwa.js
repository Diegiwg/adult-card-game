// ===== PWA: service worker + instalação no celular =====
(function () {
  const installBtn = document.getElementById('btn-install-pwa');
  let deferredPrompt = null;

  window.addEventListener('beforeinstallprompt', event => {
    event.preventDefault();
    deferredPrompt = event;
    if (installBtn) installBtn.classList.remove('hidden');
  });

  window.addEventListener('appinstalled', () => {
    deferredPrompt = null;
    if (installBtn) installBtn.classList.add('hidden');
  });

  if (installBtn) {
    installBtn.addEventListener('click', async () => {
      if (!deferredPrompt) return;
      deferredPrompt.prompt();
      try {
        await deferredPrompt.userChoice;
      } catch {
        // ignore
      }
      deferredPrompt = null;
      installBtn.classList.add('hidden');
    });
  }

  if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
      const versionMeta = document.querySelector('meta[name="app-version"]');
      const version = versionMeta && versionMeta.getAttribute('content');
      const swUrl = version && version !== '__BUILD__'
        ? `./sw.js?v=${encodeURIComponent(version)}`
        : './sw.js';

      navigator.serviceWorker.register(swUrl, {
        scope: './',
        updateViaCache: 'none'
      }).catch(error => {
        console.warn('Falha ao registrar service worker:', error);
      });
    });
  }
})();
