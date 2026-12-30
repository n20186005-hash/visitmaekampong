/**
 * Minimal offline-first service worker for the Mae Kampong Village guide.
 * - Precaches the app shell (home pages + legal pages + icons)
 * - Stale-while-revalidate for same-origin navigations & static assets
 * - Never caches cross-origin requests (Google Maps / fonts / GA4)
 */
const VERSION = 'mk-v2';
const SHELL_CACHE = `${VERSION}-shell`;
const RUNTIME_CACHE = `${VERSION}-runtime`;

const SHELL_ASSETS = [
  '/',
  '/th/',
  '/en/',
  '/zh/',
  '/th/privacy-policy/',
  '/en/privacy-policy/',
  '/zh/privacy-policy/',
  '/th/terms-of-service/',
  '/en/terms-of-service/',
  '/zh/terms-of-service/',
  '/th/cookie-settings/',
  '/en/cookie-settings/',
  '/zh/cookie-settings/',
  '/manifest.webmanifest',
  '/icons/icon-192.png',
  '/icons/icon-512.png',
  '/icons/apple-touch-icon.png',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(SHELL_CACHE)
      .then((cache) => cache.addAll(SHELL_ASSETS).catch(() => undefined))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => key !== SHELL_CACHE && key !== RUNTIME_CACHE)
            .map((key) => caches.delete(key))
        )
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  // A regional itinerary must never resolve to a different cached page.
  const mapPage = /^\/(th|en|zh)\/regional-map(?:\/(?:index\.html)?)?$/.exec(url.pathname);
  if (mapPage) {
    event.respondWith(fetch(request).catch(() => new Response({
      en: 'You are offline. Reconnect to load the Mae Kampong area map.',
      th: 'ออฟไลน์อยู่ กรุณาเชื่อมต่ออีกครั้งเพื่อเปิดแผนที่แม่กำปอง',
      zh: '目前離線，請重新連線以載入湄甘蓬周邊地圖。'
    }[mapPage[1]], {
      status: 503,
      headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store', 'Content-Language': mapPage[1] === 'zh' ? 'zh-Hant' : mapPage[1] }
    })));
    return;
  }

  // Navigations: network first, fall back to cached shell / home page.
  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then((response) => {
          const copy = response.clone();
          caches.open(RUNTIME_CACHE).then((cache) => cache.put(request, copy));
          return response;
        })
        .catch(() =>
          caches
            .match(request)
            .then((cached) => cached || caches.match('/en/') || caches.match('/'))
        )
    );
    return;
  }

  // Static assets: stale-while-revalidate.
  event.respondWith(
    caches.match(request).then((cached) => {
      const network = fetch(request)
        .then((response) => {
          if (response && response.status === 200 && response.type === 'basic') {
            const copy = response.clone();
            caches.open(RUNTIME_CACHE).then((cache) => cache.put(request, copy));
          }
          return response;
        })
        .catch(() => cached);
      return cached || network;
    })
  );
});
