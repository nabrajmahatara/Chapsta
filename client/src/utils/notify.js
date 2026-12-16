/**
 * Shows an out-of-app OS/browser notification using ServiceWorkerRegistration
 * (required for Android Chrome PWAs) with a Desktop Notification fallback.
 */
export async function sendSystemNotification(title, body) {
  if (typeof Notification === 'undefined' || Notification.permission !== 'granted') {
    return;
  }

  try {
    if ('serviceWorker' in navigator) {
      const reg = await navigator.serviceWorker.ready;
      if (reg?.showNotification) {
        await reg.showNotification(title, {
          body,
          icon: '/icon-192.png',
          badge: '/icon-192.png',
        });
        return;
      }
    }
    new Notification(title, { body, icon: '/icon-192.png' });
  } catch {
    // ignore if blocked by OS
  }
}
