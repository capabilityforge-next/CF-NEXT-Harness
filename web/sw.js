const build = self.CF_NEXT_SHELL;
const appCache = 'cfnext-shell-' + build.revision;
const ocrCache = 'cfnext-ocr-' + build.ocrRevision;
const readinessMessage = 'cfnext:cache-readiness';
const ocrEnginePaths = ['/assets/ocr/worker.min.js', '/assets/ocr/tesseract-core-lstm.wasm.js'];

function verifiedRequest(path, integrity) {
  return new Request(new URL(path, self.location.origin), {
    cache: 'reload',
    integrity,
    mode: 'same-origin',
    redirect: 'error',
  });
}

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const existed = await caches.has(appCache);
    const cache = await caches.open(appCache);
    try {
      await cache.addAll(Object.entries(build.shell).map(([path, integrity]) =>
        verifiedRequest(path, integrity),
      ));
    } catch (error) {
      if (!existed) await caches.delete(appCache);
      throw error;
    }
  })());
});

self.addEventListener('activate', (event) => {
  // The browser activates an update after the last client of the old version closes.
  event.waitUntil((async () => {
    const names = await caches.keys();
    await Promise.all(names.filter((name) =>
      (name.startsWith('cfnext-shell-') && name !== appCache) ||
      (name.startsWith('cfnext-ocr-') && name !== ocrCache),
    ).map((name) => caches.delete(name)));
    await self.clients.claim();
  })());
});

async function readVerified(cacheName, path, integrity) {
  const cache = await caches.open(cacheName);
  const hit = await cache.match(path);
  if (hit) return hit;
  const req = verifiedRequest(path, integrity);
  const response = await fetch(req);
  if (!response.ok) return response;
  try {
    await cache.put(req, response.clone());
  } catch {
    // This request can still use the verified bytes when storage is full.
  }
  return response;
}

self.addEventListener('fetch', (event) => {
  const req = event.request;
  const { origin, pathname } = new URL(req.url);
  if (req.method !== 'GET' || origin !== self.location.origin || pathname.startsWith('/api/')) return;
  if (Object.hasOwn(build.shell, pathname)) {
    event.respondWith(readVerified(appCache, pathname, build.shell[pathname]));
  } else if (Object.hasOwn(build.ocr, pathname)) {
    event.respondWith(readVerified(ocrCache, pathname, build.ocr[pathname]));
  }
});

async function cachedAssets(cacheName, paths) {
  if (!paths.length) return 'unavailable';
  try {
    // A named CacheStorage lookup does not create a cache or download missing assets.
    const matches = await Promise.all(paths.map((path) => caches.match(path, { cacheName })));
    return matches.every((response) => response?.ok) ? 'ready' : 'pending';
  } catch {
    return 'unavailable';
  }
}

function cachedOcr(language) {
  const paths = [...ocrEnginePaths, '/assets/ocr/' + language + '.traineddata'];
  if (!paths.every((path) => Object.hasOwn(build.ocr, path))) return 'unavailable';
  return cachedAssets(ocrCache, paths);
}

async function cacheReadiness() {
  const [shell, eng, jpn] = await Promise.all([
    cachedAssets(appCache, Object.keys(build.shell)),
    cachedOcr('eng'),
    cachedOcr('jpn'),
  ]);
  // The course packs and their translations are installed in the same verified shell.
  return { type: readinessMessage, revision: build.revision, shell, courses: shell, ocr: { eng, jpn } };
}

self.addEventListener('message', (event) => {
  if (event.data?.type === 'cfnext:clear-ocr-cache') event.waitUntil(caches.delete(ocrCache));
  if (event.data?.type === readinessMessage && event.ports[0]) {
    event.waitUntil(cacheReadiness().then((result) => event.ports[0].postMessage(result)));
  }
});
