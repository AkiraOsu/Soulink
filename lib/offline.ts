const CACHE_PREFIX = 'soulink-shell-';

export async function setupOffline() {
  if (!('serviceWorker' in navigator)) return;

  if (process.env.NODE_ENV !== 'production') {
    const registrations = await navigator.serviceWorker.getRegistrations();
    await Promise.all(
      registrations
        .filter((reg) =>
          [reg.active, reg.waiting, reg.installing].some(
            (worker) =>
              worker &&
              new URL(worker.scriptURL).origin === location.origin &&
              new URL(worker.scriptURL).pathname === '/sw.js',
          ),
        )
        .map((reg) => reg.unregister()),
    );
    if ('caches' in window) {
      const keys = await caches.keys();
      await Promise.all(
        keys
          .filter((key) => key.startsWith(CACHE_PREFIX))
          .map((key) => caches.delete(key)),
      );
    }
    return;
  }

  await navigator.serviceWorker.register('/sw.js', { updateViaCache: 'none' });
  const registration = await navigator.serviceWorker.ready;
  const urls = performance
    .getEntriesByType('resource')
    .map((entry) => entry.name)
    .filter((value) => {
      const url = new URL(value);
      return (
        url.origin === location.origin &&
        /\.(js|css|woff2?)$/.test(url.pathname)
      );
    });
  registration.active?.postMessage({ type: 'CACHE_RESOURCES', urls });
}
