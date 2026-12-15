import { useEffect, useState } from 'react';

export function usePwaInstall() {
  const [deferredPrompt, setDeferredPrompt] = useState(null);
  const [isInstalled, setIsInstalled] = useState(false);
  const [installTip, setInstallTip] = useState('');

  useEffect(() => {
    if (window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone) {
      setIsInstalled(true);
    }

    const onBeforeInstall = (e) => {
      e.preventDefault();
      setDeferredPrompt(e);
    };

    const onAppInstalled = () => {
      setDeferredPrompt(null);
      setIsInstalled(true);
      setInstallTip('');
    };

    window.addEventListener('beforeinstallprompt', onBeforeInstall);
    window.addEventListener('appinstalled', onAppInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', onBeforeInstall);
      window.removeEventListener('appinstalled', onAppInstalled);
    };
  }, []);

  async function triggerInstall() {
    if (deferredPrompt) {
      deferredPrompt.prompt();
      const { outcome } = await deferredPrompt.userChoice;
      if (outcome === 'accepted') {
        setDeferredPrompt(null);
      }
      return;
    }

    const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent);
    setInstallTip(
      isIOS
        ? 'On iPhone/iPad Safari: tap the Share button and choose "Add to Home Screen".'
        : 'In Chrome/Edge: click the Install icon in the address bar or browser menu → "Install Chapsta".'
    );
  }

  return { isInstalled, canPromptNative: Boolean(deferredPrompt), triggerInstall, installTip, setInstallTip };
}
