/* McNamara Arcade: network-first offline worker (v4).
   Nothing here lists games by hand. The game list comes from games.json,
   so adding or changing a game never means editing this file.
   A game counts as saved only when every file it needs is in the cache,
   including extra scripts, styles, and engine files beside index.html. */
const CACHE_NAME = 'mcnamara-arcade-v4';

/* First-visit background warming skips huge engine files so a phone does not
   pull tens of megabytes until someone taps Save for offline or opens the game. */
const BACKGROUND_MAX_BYTES = 8 * 1024 * 1024;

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

function isCacheableRef(ref) {
  if (!ref || typeof ref !== 'string') return false;
  const trimmed = ref.trim();
  if (!trimmed || trimmed.startsWith('#') || trimmed.startsWith('data:') || trimmed.startsWith('blob:') || trimmed.startsWith('mailto:') || trimmed.startsWith('javascript:')) return false;
  if (/^[a-z]+:/i.test(trimmed) || trimmed.startsWith('//')) return false;
  return true;
}

function normalizeGamePath(fromPath, ref) {
  try {
    const base = resolveScopedUrl(fromPath);
    const url = new URL(ref, base);
    if (url.origin !== self.location.origin) return null;
    if (!url.href.startsWith(self.registration.scope)) return null;
    let path = url.pathname.slice(new URL(self.registration.scope).pathname.length);
    if (path.startsWith('/')) path = path.slice(1);
    return './' + path;
  } catch (_) {
    return null;
  }
}

function dirOf(gamePath) {
  const clean = gamePath.replace(/^\.\//, '');
  const slash = clean.lastIndexOf('/');
  return slash === -1 ? './' : './' + clean.slice(0, slash + 1);
}

function scopedPath(url) {
  try {
    const scopePath = new URL(self.registration.scope).pathname;
    let path = new URL(url, self.registration.scope).pathname;
    if (path.startsWith(scopePath)) path = path.slice(scopePath.length);
    return path.replace(/^\//, '');
  } catch (_) {
    return '';
  }
}

/* Files this release changed, plus the launcher shell. Never copy these from an older cache. */
function mustRefreshOnUpdate(url) {
  const path = scopedPath(url);
  if (!path || path === 'index.html' || path === 'games.json' || path === 'manifest.json' || path === 'sw.js') return true;
  return path === 'mcginley-three-way' || path.startsWith('mcginley-three-way/')
    || path === 'palm-springs' || path.startsWith('palm-springs/')
    || path === 'tunnel-to-china' || path.startsWith('tunnel-to-china/');
}

async function adoptUnchangedFromOldCaches(newCache) {
  const keys = await caches.keys();
  for (const key of keys) {
    if (key === CACHE_NAME) continue;
    const oldCache = await caches.open(key);
    const requests = await oldCache.keys();
    for (const request of requests) {
      if (mustRefreshOnUpdate(request.url)) continue;
      if (await newCache.match(request)) continue;
      const response = await oldCache.match(request);
      if (response) await newCache.put(request, response);
    }
  }
}

async function recacheFresh(cache, relativePath) {
  try {
    const url = resolveScopedUrl(relativePath);
    const response = await fetch(url, { cache: 'no-cache' });
    if (response && response.ok) {
      await cache.put(url, response.clone());
      return true;
    }
  } catch (_) {}
  return false;
}

async function cacheAssetSafely(cache, relativePath, options) {
  const opts = options || {};
  try {
    const url = resolveScopedUrl(relativePath);
    const existing = await cache.match(url);
    if (existing) return true;
    if (opts.maxBytes) {
      try {
        const head = await fetch(url, { method: 'HEAD', cache: 'no-cache' });
        const len = Number(head && head.headers && head.headers.get('content-length'));
        if (Number.isFinite(len) && len > opts.maxBytes) return false;
      } catch (_) {}
    }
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

async function readTextAsset(cache, relativePath) {
  const url = resolveScopedUrl(relativePath);
  try {
    const cached = await cache.match(url);
    if (cached) return await cached.clone().text();
  } catch (_) {}
  try {
    const response = await fetch(url, { cache: 'no-cache' });
    if (response && response.ok) {
      await cache.put(url, response.clone());
      return await response.text();
    }
  } catch (_) {}
  return '';
}

function looksLikeAssetPath(ref) {
  if (!isCacheableRef(ref)) return false;
  if (/[${}\s]/.test(ref)) return false;
  return /\.(html?|js|mjs|css|json|wasm|pck|png|jpe?g|webp|gif|svg|ico|mp3|ogg|wav|woff2?|ttf|glb|gltf)(\?|$)/i.test(ref);
}

function collectRefs(text, fromPath) {
  const found = new Set();
  if (!text) return found;
  const patterns = [
    /<script\b[^>]*\ssrc\s*=\s*["']([^"']+)["']/gi,
    /<link\b[^>]*\shref\s*=\s*["']([^"']+)["']/gi,
    /<img\b[^>]*\ssrc\s*=\s*["']([^"']+)["']/gi,
    /<source\b[^>]*\ssrc\s*=\s*["']([^"']+)["']/gi,
    /<(?:audio|video)\b[^>]*\ssrc\s*=\s*["']([^"']+)["']/gi,
    /(?:from|import)\s*\(?\s*["'](\.[^"']+)["']/gi,
    /url\(\s*["']?(\.[^"')]+)["']?\s*\)/gi
  ];
  for (const re of patterns) {
    let match;
    while ((match = re.exec(text))) {
      const ref = match[1];
      if (!looksLikeAssetPath(ref)) continue;
      const path = normalizeGamePath(fromPath, ref);
      if (path) found.add(path);
    }
  }
  // Godot web exports name the engine, pack and audio worklets from the executable.
  if (text.includes('GODOT_CONFIG')) {
    const exeMatch = text.match(/"executable"\s*:\s*"([^"]+)"/);
    const exe = exeMatch ? exeMatch[1] : 'index';
    const folder = dirOf(fromPath);
    for (const name of [
      exe + '.js',
      exe + '.wasm',
      exe + '.pck',
      exe + '.audio.worklet.js',
      exe + '.audio.position.worklet.js',
      exe + '.png',
      exe + '.icon.png',
      exe + '.apple-touch-icon.png'
    ]) {
      found.add(folder + name);
    }
    const sizes = text.match(/"fileSizes"\s*:\s*\{([^}]*)\}/);
    if (sizes) {
      for (const item of sizes[1].matchAll(/"([^"]+)"\s*:/g)) {
        found.add(folder + item[1].replace(/^\.\//, ''));
      }
    }
  }
  return found;
}

function shouldScan(path) {
  return /\.(html?|js|mjs|css)$/i.test(path);
}

async function discoverGameFiles(cache, pagePath) {
  const files = new Set([pagePath]);
  const queue = [pagePath];
  const seen = new Set();
  while (queue.length) {
    const current = queue.shift();
    if (seen.has(current)) continue;
    seen.add(current);
    if (!shouldScan(current)) continue;
    const text = await readTextAsset(cache, current);
    for (const ref of collectRefs(text, current)) {
      if (!files.has(ref)) {
        files.add(ref);
        if (shouldScan(ref)) queue.push(ref);
      }
    }
  }
  return [...files];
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

function gamePagePath(game) {
  if (game.url && isLocalPath(game.url)) {
    const p = './' + game.url.replace(/^\.?\//, '');
    return p.endsWith('/') ? p + 'index.html' : p;
  }
  return './' + game.slug + '/index.html';
}

/* Game bundles: one per catalog entry that lives in this repo. */
function localGames(catalog) {
  return catalogGames(catalog).filter((g) => !g.url || isLocalPath(g.url));
}

async function cacheGame(cache, game, options) {
  const page = gamePagePath(game);
  const files = await discoverGameFiles(cache, page);
  let saved = 0;
  for (const file of files) {
    if (await cacheAssetSafely(cache, file, options)) saved++;
  }
  return saved === files.length;
}

async function runPool(list, concurrency, onEach) {
  let index = 0;
  let done = 0;
  let cachedCount = 0;
  async function worker() {
    while (index < list.length) {
      const current = list[index++];
      if (await current()) cachedCount++;
      done++;
      if (onEach) onEach(done, cachedCount, list.length);
    }
  }
  const workers = Array.from({ length: Math.min(concurrency, Math.max(list.length, 1)) }, worker);
  await Promise.allSettled(workers);
  return cachedCount;
}

async function warmGameCache(concurrency, onEach, options) {
  const catalog = await readCatalog();
  const cache = await caches.open(CACHE_NAME);
  const games = localGames(catalog);
  const list = games.map((game) => () => cacheGame(cache, game, options));
  const cached = await runPool(list, concurrency, onEach);
  return { cached, total: games.length };
}

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE_NAME);
    await Promise.allSettled(CORE_ASSETS.map((asset) => cacheAssetSafely(cache, asset)));
    const catalog = await readCatalog();
    const posters = posterAssets(catalog);
    await runPool(posters.map((asset) => () => cacheAssetSafely(cache, asset)), 4);
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE_NAME);
    // Keep unchanged files the device already saved, including a large engine such as Godot's wasm.
    await adoptUnchangedFromOldCaches(cache);
    const keys = await caches.keys();
    await Promise.all(keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key)));
    // Refresh the launcher and the games this release changed, even when they are large.
    await Promise.allSettled([
      './',
      './index.html',
      './games.json',
      './manifest.json',
      './mcginley-three-way/',
      './mcginley-three-way/index.html',
      './palm-springs/',
      './palm-springs/index.html',
      './tunnel-to-china/',
      './tunnel-to-china/index.html'
    ].map((asset) => recacheFresh(cache, asset)));
    await self.clients.claim();
    // Warm small game files in the background. Huge engine files wait for Save or a visit.
    warmGameCache(3, null, { maxBytes: BACKGROUND_MAX_BYTES }).catch(() => {});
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
