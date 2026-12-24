/* WebStarts Service Worker — fast repeat visits + offline shell resilience.
 * Versioned assets (?v=<hash>) use cache-first (immutable).
 * HTML navigations use stale-while-revalidate so repeat loads are instant
 * while fresh deploys propagate in the background.
 */
const CACHE_NAME = 'ws-static-v4';
const HTML_CACHE = 'ws-html-v4';
const VERSIONED_PREFIXES = ['/downloaded_assets/', '/downloaded_images/', '/css/', '/fonts/'];
const CORE_PAGES = ['/', '/index.html', '/blog', '/pages/project', '/pages/privacy-policy', '/pages/terms-of-service'];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(HTML_CACHE)
      .then((cache) => Promise.allSettled(CORE_PAGES.map((url) => cache.add(url))))
      .catch(() => {})
      .then(() => self.skipWaiting())
  );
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

  const navigation = req.mode === 'navigate';
  const versioned = VERSIONED_PREFIXES.some(p => url.pathname.startsWith(p))
    && url.searchParams.has('v');
  if (!navigation && !versioned) return;

  const cache = caches.open(navigation ? HTML_CACHE : CACHE_NAME);
  const cached = cache.then(store => store.match(req)).catch(() => undefined);
  const network = cached.then(hit => {
    if (hit && !navigation) return;
    return fetch(req).then(response => ({
      response,
      copy: response.status === 200 && response.type === 'basic' ? response.clone() : null
    }));
  });

  // Keep the refresh and write alive even after serving a cached response.
  event.waitUntil(network.then(async result => {
    if (result?.copy) await (await cache).put(req, result.copy);
  }).catch(() => {}));
  event.respondWith(
    cached.then(hit => hit || network.then(result => result.response))
      .catch(() => navigation
        ? caches.match('/index.html').then(hit => hit || new Response('Offline', { status: 503, headers: { 'Content-Type': 'text/plain' } }))
        : new Response('Offline', { status: 503, headers: { 'Content-Type': 'text/plain' } }))
  );
});
