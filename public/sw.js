const CACHE_NAME = 'ascend-pwa-v5';

const STATIC_ASSET_PREFIXES = ['/build/', '/icons/'];
const STATIC_EXACT_PATHS = ['/favicon.svg', '/manifest.webmanifest'];

self.addEventListener('install', () => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    )
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  // Never intercept cross-origin requests (Google OAuth, Leaflet map tiles, Google Fonts)
  if (url.origin !== self.location.origin) return;

  // Never cache auth, AI, or dynamic Inertia JSON/HTML routes
  const isStaticAsset =
    STATIC_EXACT_PATHS.includes(url.pathname) ||
    STATIC_ASSET_PREFIXES.some((prefix) => url.pathname.startsWith(prefix));

  if (!isStaticAsset) return;

  event.respondWith(
    caches.open(CACHE_NAME).then(async (cache) => {
      const cached = await cache.match(request);
      const networkFetch = fetch(request)
        .then((response) => {
          if (response && response.ok && response.type === 'basic') {
            cache.put(request, response.clone());
          }
          return response;
        })
        .catch(() => cached);

      return cached || networkFetch;
    })
  );
});
