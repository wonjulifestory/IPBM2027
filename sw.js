const CACHE_NAME = 'ipbm2027-v19';
const ASSETS = [
  './',
  './index.html',
  './manifest.json',
  './assets/favicon.png',
  './assets/logo_ipbm2027.webp',
  './assets/home_visual.webp',
  './assets/home_blossom_br.webp',
  './assets/map_b2_vista.webp',
  './assets/map_b1_grand.webp',
  './assets/map_1f_walker.webp'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(ASSETS))
  );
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

// Fast startup: Stale-While-Revalidate for HTML, Cache-First for static assets
self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  const url = new URL(event.request.url);
  if (url.origin !== self.location.origin) return;

  const isDoc =
    event.request.mode === 'navigate' ||
    url.pathname.endsWith('.html') ||
    url.pathname.endsWith('/');

  // Force-refresh URLs (?v=...) always go straight to network
  if (isDoc && url.searchParams.has('v')) {
    event.respondWith(
      fetch(event.request, { cache: 'no-store' })
        .then((res) => {
          if (res && res.status === 200 && res.type === 'basic') {
            const clone = res.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put('./index.html', clone));
          }
          return res;
        })
        .catch(() => caches.match('./index.html'))
    );
    return;
  }

  if (isDoc) {
    // Stale-While-Revalidate: return cached HTML immediately, refresh in background
    event.respondWith(
      caches.open(CACHE_NAME).then((cache) =>
        cache.match('./index.html').then((cached) => {
          const networkPromise = fetch(event.request, { cache: 'no-store' })
            .then((res) => {
              if (res && res.status === 200 && res.type === 'basic') {
                cache.put('./index.html', res.clone());
              }
              return res;
            })
            .catch(() => null);
          return cached || networkPromise.then((res) => res || caches.match('./index.html'));
        })
      )
    );
    return;
  }

  // Cache-First for images & static assets
  event.respondWith(
    caches.match(event.request).then((cached) => {
      if (cached) return cached;
      return fetch(event.request).then((res) => {
        if (res && res.status === 200 && res.type === 'basic') {
          const clone = res.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(event.request, clone));
        }
        return res;
      });
    })
  );
});
