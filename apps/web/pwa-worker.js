// The production build injects ASSETS and VERSION, both derived from the Vite bundle.
const PREFIX = 'nhatlee-public-shell-';
const CACHE = PREFIX + VERSION;
const shell = [
  '/index.html',
  '/manifest.webmanifest',
  '/brand/nhatlee-192.png',
  '/brand/nhatlee-512.png',
  ...ASSETS,
];
const photos = ['shoyu', 'miso', 'tantan', 'gyoza'].map((name) => '/images/menu/' + name + '.jpg');
self.addEventListener('install', (event) =>
  event.waitUntil(
    (async () => {
      const cache = await caches.open(CACHE);
      await cache.addAll(shell.map((url) => new Request(url, { cache: 'reload' })));
      await Promise.allSettled(
        photos.map(async (path) => {
          const response = await fetch(path, { credentials: 'omit' });
          if (response.ok && response.headers.get('content-type')?.startsWith('image/'))
            await cache.put(path, response);
        }),
      );
    })(),
  ),
);
self.addEventListener('activate', (event) =>
  event.waitUntil(
    (async () => {
      const names = await caches.keys();
      await Promise.all(
        names
          .filter((key) => key.startsWith(PREFIX) && key !== CACHE)
          .map((key) => caches.delete(key)),
      );
      await self.clients.claim();
    })(),
  ),
);
self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin || url.pathname.startsWith('/api/')) return;
  if (request.mode === 'navigate') {
    // No account, table or workspace navigation is ever persisted.
    if (url.pathname !== '/' && !/^\/thuc-don(?:\/|$)/.test(url.pathname)) return;
    event.respondWith(
      fetch(request)
        .then((response) => {
          if (response.status >= 500) throw new Error('Unavailable');
          return response;
        })
        .catch(async () => {
          if (url.pathname === '/')
            return Response.redirect(new URL('/thuc-don', self.location.origin).href);
          const page = await (await caches.open(CACHE)).match('/index.html');
          return page ?? Response.error();
        }),
    );
    return;
  }
  if (
    !url.search &&
    (ASSETS.includes(url.pathname) || photos.includes(url.pathname) || shell.includes(url.pathname))
  ) {
    event.respondWith(
      (async () => (await (await caches.open(CACHE)).match(request)) ?? fetch(request))(),
    );
  }
});
