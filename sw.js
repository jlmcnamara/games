/* McNamara Arcade: network-first offline worker (v2).
   Nothing here lists games by hand. The game list comes from games.json,
   so adding or changing a game never means editing this file. */
const CACHE_NAME = 'mcnamara-arcade-v2';

const CORE_ASSETS = [
  './',
  './index.html',
  './manifest.json',
  './games.json',
  './icon-192.png',
  './icon-512.png'
];

function resolveScopedUrl(relativePath) {
  return new URL(relativePath, self.registration.scope).href;
}

function isLocalPath(path) {
  return typeof path === 'string' && path.length > 0 && !/^[a-z]+:/i.test(path) && !path.startsWith('//');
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
    // Ignore single failures while offline or on a slow connection
  }
  return false;
}

/* Reads the catalog from the network first, then from the cache. */
async function readCatalog() {
  const cache = await caches.open(CACHE_NAME);
  const url = resolveScopedUrl('./games.json');
  try {
    const response = await fetch(url, { cache: 'no-cache' });
    if (response && response.ok) {
      await cache.put(url, response.clone());
      return await response.json();
    }
  } catch (_) {}
  try {
    const cached = await cache.match(url);
    if (cached) return await cached.json();
  } catch (_) {}
  return { games: [] };
}

function catalogGames(catalog) {
  return (catalog && Array.isArray(catalog.games) ? catalog.games : [])
    .filter((g) => g && typeof g.slug === 'string');
}

/* Small tile posters: cached with the shell so the launcher looks right offline. */
function posterAssets(catalog) {
  return catalogGames(catalog)
    .map((g) => g.poster)
    .filter(isLocalPath)
    .map((p) => './' + p.replace(/^\.?\//, ''));
}

/* Game bundles: one per catalog entry that lives in this repo. */
function gameAssets(catalog) {
  return catalogGames(catalog)
    .filter((g) => !g.url || isLocalPath(g.url))
    .map((g) => (g.url ? './' + g.url.replace(/^\.?\//, '') : './' + g.slug + '/'))
    .map((p) => (p.endsWith('/') ? p + 'index.html' : p));
}

async function runPool(list, concurrency, onEach) {
  const cache = await caches.open(CACHE_NAME);
  let index = 0;
  let done = 0;
  let cachedCount = 0;
  async function worker() {
    while (index < list.length) {
      const current = list[index++];
      if (await cacheAssetSafely(cache, current)) cachedCount++;
      done++;
      if (onEach) onEach(done, cachedCount, list.length);
    }
  }
  const workers = Array.from({ length: Math.min(concurrency, list.length) }, worker);
  await Promise.allSettled(workers);
  return cachedCount;
}

async function warmGameCache(concurrency, onEach) {
  const catalog = await readCatalog();
  const list = gameAssets(catalog);
  const cached = await runPool(list, concurrency, onEach);
  return { cached, total: list.length };
}

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE_NAME);
    await Promise.allSettled(CORE_ASSETS.map((asset) => cacheAssetSafely(cache, asset)));
    const catalog = await readCatalog();
    await runPool(posterAssets(catalog), 4);
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key)));
    await self.clients.claim();
    // Warm the game bundles in the background without holding up activation
    warmGameCache(3).catch(() => {});
  })());
});

self.addEventListener('message', (event) => {
  if (!event.data || event.data.type !== 'CACHE_ALL_GAMES') return;
  const source = event.source;
  const post = (msg) => {
    if (source && typeof source.postMessage === 'function') source.postMessage(msg);
  };
  event.waitUntil(
    warmGameCache(4, (done, cached, total) => post({ type: 'CACHE_ALL_GAMES_PROGRESS', done, cached, total }))
      .then(({ cached, total }) => post({ type: 'CACHE_ALL_GAMES_DONE', cached, total }))
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const requestUrl = new URL(request.url);
  if (requestUrl.origin !== self.location.origin) return;
  // Only handle requests inside this worker's scope (works under /games/)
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
      const cached = await cache.match(request, { ignoreSearch: true });
      if (cached) return cached;

      // A folder address like ./whistler/ falls back to ./whistler/index.html
      if (requestUrl.pathname.endsWith('/')) {
        const indexUrl = new URL('index.html', requestUrl.href).href;
        const dirIndexCached = await cache.match(indexUrl, { ignoreSearch: true });
        if (dirIndexCached) return dirIndexCached;
      }

      if (request.mode === 'navigate') {
        const shell =
          (await cache.match(resolveScopedUrl('./index.html'))) ||
          (await cache.match(resolveScopedUrl('./')));
        if (shell) return shell;
      }

      return new Response('You are offline and this game is not saved on this device yet.', {
        status: 503,
        statusText: 'Service Unavailable',
        headers: { 'Content-Type': 'text/plain; charset=utf-8' }
      });
    }
  })());
});
