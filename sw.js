/* McNamara Arcade — Network-First Offline Service Worker */
const CACHE_NAME = 'mcnamara-arcade-v2';

const CORE_ASSETS = [
  './',
  './index.html',
  './manifest.json',
  './icon-192.png',
  './icon-512.png'
];

const GAME_ASSETS = [
  './pocket-bowl/index.html',
  './king-of-the-preppies/classic/index.html',
  './king-of-the-preppies/index.html',
  './golden-hour-california/index.html',
  './beans-musical-fruit/index.html',
  './brainiac/index.html',
  './canyon-ball/index.html',
  './canyon-ball-claude/index.html',
  './color-cruise/index.html',
  './corked-screw/index.html',
  './cozy-hut/index.html',
  './dragons-lair-26/index.html',
  './el-pescador-beach-dig/index.html',
  './fat-chance/index.html',
  './griffith-canopy/index.html',
  './hollow-reach/index.html',
  './liegenkrieg/index.html',
  './map-room/index.html',
  './mario-forgiveness/index.html',
  './one-more-ride/index.html',
  './opening-day/index.html',
  './palm-springs/index.html',
  './quinns-arcade/index.html',
  './roof-club/index.html',
  './roof-run/index.html',
  './side-door-1990/index.html',
  './square-wave/index.html',
  './sugarfin/index.html',
  './tagesgaehn/index.html',
  './teed-off/index.html',
  './treadmill-cake/index.html',
  './tunnel-to-china/index.html',
  './unfold-and-play/index.html',
  './wheres-my-gate/index.html',
  './whistler/index.html'
];

function resolveScopedUrl(relativePath) {
  return new URL(relativePath, self.registration.scope).href;
}

async function cacheAssetSafely(cache, relativePath) {
  try {
    const url = resolveScopedUrl(relativePath);
    const existing = await cache.match(url);
    if (existing) return true;
    const response = await fetch(url, { cache: 'no-cache' });
    if (response && response.ok) {
      await cache.put(url, response.clone());
      return true;
    }
  } catch (_) {
    // Resiliently ignore individual fetch errors while offline or slow
  }
  return false;
}

async function warmGameCache(concurrency = 3) {
  const cache = await caches.open(CACHE_NAME);
  let index = 0;
  let cachedCount = 0;

  async function worker() {
    while (index < GAME_ASSETS.length) {
      const current = GAME_ASSETS[index++];
      const ok = await cacheAssetSafely(cache, current);
      if (ok) cachedCount++;
    }
  }

  const workers = Array.from({ length: Math.min(concurrency, GAME_ASSETS.length) }, worker);
  await Promise.allSettled(workers);
  return cachedCount;
}

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE_NAME);
    await Promise.allSettled(
      CORE_ASSETS.map((asset) => cacheAssetSafely(cache, asset))
    );
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(
      keys
        .filter((key) => key !== CACHE_NAME)
        .map((key) => caches.delete(key))
    );
    await self.clients.claim();
    // Resiliently pre-cache game HTML bundles in background without blocking activation
    warmGameCache(3).catch(() => {});
  })());
});

self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'CACHE_ALL_GAMES') {
    event.waitUntil(
      warmGameCache(4).then((count) => {
        if (event.source && typeof event.source.postMessage === 'function') {
          event.source.postMessage({
            type: 'CACHE_ALL_GAMES_DONE',
            cached: count,
            total: GAME_ASSETS.length
          });
        }
      })
    );
  }
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const requestUrl = new URL(request.url);
  if (requestUrl.origin !== self.location.origin) return;

  // Only intercept requests within this service worker's scope (compatible with /games/)
  if (!requestUrl.href.startsWith(self.registration.scope)) return;

  event.respondWith((async () => {
    const cache = await caches.open(CACHE_NAME);

    try {
      const networkResponse = await fetch(request);
      if (networkResponse && networkResponse.ok && networkResponse.type !== 'opaque') {
        cache.put(request, networkResponse.clone()).catch(() => {});
      }
      return networkResponse;
    } catch (_) {
      // Offline fallback: exact match first
      const cached = await cache.match(request, { ignoreSearch: true });
      if (cached) return cached;

      // Match directory URL (e.g. ./whistler/) to cached ./whistler/index.html
      if (requestUrl.pathname.endsWith('/')) {
        const indexUrl = new URL('index.html', requestUrl.href).href;
        const dirIndexCached = await cache.match(indexUrl, { ignoreSearch: true });
        if (dirIndexCached) return dirIndexCached;
      }

      // Navigation fallback to launcher shell
      if (request.mode === 'navigate') {
        const shell =
          (await cache.match(resolveScopedUrl('./index.html'))) ||
          (await cache.match(resolveScopedUrl('./')));
        if (shell) return shell;
      }

      return new Response('Offline — this game has not been cached yet.', {
        status: 503,
        statusText: 'Service Unavailable',
        headers: { 'Content-Type': 'text/plain; charset=utf-8' }
      });
    }
  })());
});
