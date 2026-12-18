/* WebStarts Service Worker — fast repeat visits + offline shell resilience.
 * Versioned assets (?v=<hash>) use cache-first (immutable).
 * HTML navigations use stale-while-revalidate so repeat loads are instant
 * while fresh deploys propagate in the background.
 */
const CACHE_NAME = 'ws-static-v2';
const HTML_CACHE = 'ws-html-v2';
const VERSIONED_PREFIXES = ['/downloaded_assets/', '/downloaded_images/', '/css/', '/fonts/'];

self.addEventListener('install', () => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter((k) => k.startsWith('ws-') && k !== CACHE_NAME && k !== HTML_CACHE)
          .map((k) => caches.delete(k))
      )
    ).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  let url;
  try {
    url = new URL(req.url);
  } catch {
    return;
  }
  if (url.origin !== self.location.origin) return;

  // Navigation requests: stale-while-revalidate
  if (req.mode === 'navigate') {
    event.respondWith(
      caches.open(HTML_CACHE).then((cache) =>
        cache.match(req).then((cached) => {
          const networkFetch = fetch(req)
            .then((res) => {
              if (res && res.status === 200 && res.type === 'basic') {
                cache.put(req, res.clone()).catch(() => {});
              }
              return res;
            })
            .catch(() => cached);
          return cached || networkFetch;
        })
      )
    );
    return;
  }

  // Content-hashed static assets: cache-first (immutable)
  const isAsset = VERSIONED_PREFIXES.some((p) => url.pathname.startsWith(p));
  if (isAsset && url.searchParams.has('v')) {
    event.respondWith(
      caches.open(CACHE_NAME).then((cache) =>
        cache.match(req).then((cached) => {
          if (cached) return cached;
          return fetch(req).then((res) => {
            if (res && res.status === 200 && res.type === 'basic') {
              cache.put(req, res.clone()).catch(() => {});
            }
            return res;
          });
        })
      )
    );
  }
});
