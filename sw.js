'use strict';

const CACHE_NAME = 'verdure-cache-v2';
const APP_URLS = [
  './',
  './index.html',
  './app.js',
  './svg-assets.js',
  './tailwind-config.js',
  './favicon.svg',
  './manifest.json'
];
const IMMUTABLE_URLS = [
  './vendor/tailwindcss-3.4.17.js',
  './fonts/ZenKakuGothicNew-Regular.ttf',
  './fonts/ZenKakuGothicNew-Medium.ttf',
  './fonts/ZenKakuGothicNew-Bold.ttf'
];

let immutablePathSet = null;
function getImmutablePathSet() {
  if (!immutablePathSet) {
    immutablePathSet = new Set(
      IMMUTABLE_URLS.map((path) => new URL(path, self.registration.scope).pathname)
    );
  }
  return immutablePathSet;
}

self.addEventListener('install', (event) => {
  const precacheTargets = [
    ...APP_URLS.map((url) => new Request(url, { cache: 'no-cache' })),
    ...IMMUTABLE_URLS
  ];
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => cache.addAll(precacheTargets))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(
        keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key))
      ))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  const url = new URL(event.request.url);
  if (url.origin !== self.location.origin) return;

  if (getImmutablePathSet().has(url.pathname)) {
    event.respondWith(
      caches.match(event.request).then((cached) => {
        if (cached) return cached;
        return fetch(event.request).then((response) => {
          if (response && response.ok && response.type === 'basic') {
            const copy = response.clone();
            caches.open(CACHE_NAME)
              .then((cache) => cache.put(event.request, copy))
              .catch(() => {});
          }
          return response;
        });
      })
    );
    return;
  }

  event.respondWith(
    fetch(event.request.url, { cache: 'no-cache', credentials: 'same-origin' })
      .then((response) => {
        if (event.request.mode === 'navigate' && response.redirected) {
          return Response.redirect(response.url, 302);
        }
        if (response && response.ok && response.type === 'basic') {
          const copy = response.clone();
          caches.open(CACHE_NAME)
            .then((cache) => cache.put(event.request, copy))
            .catch(() => {});
        }
        return response;
      })
      .catch(() => caches.match(event.request).then((cached) => {
        if (cached) return cached;
        if (event.request.mode === 'navigate') {
          return caches.match('./index.html');
        }
        return Response.error();
      }))
  );
});
