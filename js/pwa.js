// ===== PWA: service worker + instalação no celular =====
(function () {
  const installBtn = document.getElementById('btn-install-pwa');
  const installFooter = document.getElementById('pwa-install-footer');
  let deferredPrompt = null;

  function setInstallVisible(visible) {
    if (installBtn) installBtn.classList.toggle('hidden', !visible);
    if (installFooter) installFooter.classList.toggle('hidden', !visible);
  }

  window.addEventListener('beforeinstallprompt', event => {
    event.preventDefault();
    deferredPrompt = event;
    setInstallVisible(true);
  });

  window.addEventListener('appinstalled', () => {
    deferredPrompt = null;
    setInstallVisible(false);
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
      setInstallVisible(false);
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
