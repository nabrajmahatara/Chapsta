import { useEffect, useState } from 'react';

export function usePwaInstall() {
  const [deferredPrompt, setDeferredPrompt] = useState(
    () => (typeof window !== 'undefined' ? window.__chapstaInstallPrompt : null)
  );
  const [isInstalled, setIsInstalled] = useState(false);
  const [installTip, setInstallTip] = useState('');

  useEffect(() => {
    if (window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone) {
      setIsInstalled(true);
    }

    if (window.__chapstaInstallPrompt) {
      setDeferredPrompt(window.__chapstaInstallPrompt);
    }

    const onReady = () => {
      if (window.__chapstaInstallPrompt) {
        setDeferredPrompt(window.__chapstaInstallPrompt);
      }
    };

    const onBeforeInstall = (e) => {
      e.preventDefault();
      window.__chapstaInstallPrompt = e;
      setDeferredPrompt(e);
    };

    const onAppInstalled = () => {
      window.__chapstaInstallPrompt = null;
      setDeferredPrompt(null);
      setIsInstalled(true);
      setInstallTip('');
    };

    window.addEventListener('chapsta:install-ready', onReady);
    window.addEventListener('beforeinstallprompt', onBeforeInstall);
    window.addEventListener('appinstalled', onAppInstalled);
    return () => {
      window.removeEventListener('chapsta:install-ready', onReady);
      window.removeEventListener('beforeinstallprompt', onBeforeInstall);
      window.removeEventListener('appinstalled', onAppInstalled);
    };
  }, []);

  async function triggerInstall() {
    const promptEvent = deferredPrompt || window.__chapstaInstallPrompt;
    if (promptEvent) {
      promptEvent.prompt();
      const { outcome } = await promptEvent.userChoice;
      if (outcome === 'accepted') {
        window.__chapstaInstallPrompt = null;
        setDeferredPrompt(null);
      }
      return;
    }

    const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent);
    setInstallTip(
      isIOS
        ? 'On iPhone/iPad Safari: tap Share → "Add to Home Screen".'
        : 'In your browser menu (⋮), tap "Install app" or "Add to Home screen".'
    );
  }

  return {
    isInstalled,
    canPromptNative: Boolean(deferredPrompt),
    triggerInstall,
    installTip,
    setInstallTip,
  };
}
