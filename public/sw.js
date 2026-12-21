// MedScript OPD - Progressive Web App Service Worker
const CACHE_NAME = 'medscript-v1.2';
const OFFLINE_URL = '/offline.html';

const STATIC_PRECACHE = [
  '/',
  '/manifest.json',
  '/icon.svg',
  '/offline.html',
  '/favicon.ico',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      return cache.addAll(STATIC_PRECACHE).catch((err) => {
        console.warn('Pre-cache warning:', err);
      });
    })
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) => {
      return Promise.all(
        keys.map((key) => {
          if (key !== CACHE_NAME) {
            return caches.delete(key);
          }
        })
      );
    })
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);

  // Ignore non-GET requests and internal Next.js dev server hot-reloading
  if (request.method !== 'GET') return;
  if (url.pathname.startsWith('/_next/webpack-hmr')) return;

  // Never intercept certificate downloads or trust scripts with offline fallback
  if (
    url.pathname.endsWith('.crt') ||
    url.pathname.startsWith('/api/ssl/') ||
    url.pathname.endsWith('.bat') ||
    url.pathname === '/trust' ||
    url.pathname === '/ssl'
  ) {
    return;
  }

  // Static assets (CSS, JS, Fonts, SVGs, Images): Stale-While-Revalidate / Cache-First
  if (
    url.pathname.startsWith('/_next/static/') ||
    url.pathname.endsWith('.svg') ||
    url.pathname.endsWith('.png') ||
    url.pathname.endsWith('.jpg') ||
    url.pathname.endsWith('.woff2') ||
    url.pathname === '/manifest.json'
  ) {
    event.respondWith(
      caches.match(request).then((cached) => {
        if (cached) return cached;
        return fetch(request).then((response) => {
          if (response && response.status === 200) {
            const clone = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(request, clone));
          }
          return response;
        });
      })
    );
    return;
  }

  // Navigation requests: Network-First with Cache / Offline fallback
  // Use follow redirect mode to prevent opaqueredirect TypeError on server 307 auth redirections
  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(
        new Request(request.url, {
          headers: request.headers,
          credentials: request.credentials,
          redirect: 'follow',
        })
      ).catch(async () => {
        const cache = await caches.open(CACHE_NAME);
        const cached = await cache.match(request);
        if (cached) return cached;
        const offline = await cache.match(OFFLINE_URL);
        return (
          offline ||
          new Response('Offline mode. Please reconnect to clinic network.', {
            status: 503,
            headers: { 'Content-Type': 'text/plain' },
          })
        );
      })
    );
    return;
  }

  // Default: Network with Cache fallback
  event.respondWith(
    fetch(request).catch(() => caches.match(request))
  );
});
