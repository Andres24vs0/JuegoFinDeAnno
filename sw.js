const CACHE_NAME = 'ultima-ronda-2026-v2';
const ASSETS = [
  './',
  './index.html',
  './manifest.json',
  './css/styles.css',
  './data/questions.json',
  './assets/icon.svg',
  './js/app.js',
  './js/audio.js',
  './js/fireworks.js',
  './js/state.js',
  './js/utils.js',
  './js/wakelock.js',
  './js/screens/home.js',
  './js/screens/setup.js',
  './js/screens/draw.js',
  './js/screens/categorySelect.js',
  './js/screens/categoryRoulette.js',
  './js/screens/question.js',
  './js/screens/roundWinner.js',
  './js/screens/ranking.js'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(ASSETS)).catch(() => {})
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

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  event.respondWith(
    fetch(event.request)
      .then((response) => {
        if (response && response.status === 200 && response.type === 'basic') {
          const clone = response.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(event.request, clone));
        }
        return response;
      })
      .catch(() => caches.match(event.request))
  );
});
