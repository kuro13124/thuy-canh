const installable = document.querySelector('meta[name="aquasave-installable"]');
if (!window.AquaSaveAndroid && installable && window.isSecureContext && 'serviceWorker' in navigator && /^https?:$/.test(location.protocol)) {
  const enableOffline = async () => {
    try {
      await navigator.serviceWorker.register('./sw.js', { scope: './', updateViaCache: 'none' });
      await navigator.serviceWorker.ready;
      document.documentElement.dataset.offlineReady = 'true';
    } catch (error) { console.warn('Chế độ ngoại tuyến chưa sẵn sàng.', error); }
  };
  if (document.readyState === 'complete') enableOffline();
  else window.addEventListener('load', enableOffline, { once: true });
}
