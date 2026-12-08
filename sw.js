/* 无尽的开船 — Service Worker：离线缓存全部 HTML / CSS / JS / SVG */
'use strict';

const CACHE = 'endless-sailing-v6';
const ASSETS = [
  './',
  './index.html',
  './manifest.webmanifest',
  './css/base.css',
  './css/hud.css',
  './css/cabin.css',
  './css/shipview.css',
  './js/utils.js',
  './js/audio.js',
  './js/world.js',
  './js/ocean.js',
  './js/ship.js',
  './js/crew.js',
  './js/resources.js',
  './js/navigation.js',
  './js/events.js',
  './js/render.js',
  './js/assets.js',
  './js/profile.js',
  './js/ui.js',
  './js/shipview.js',
  './js/pwa.js',
  './js/game.js',
  './assets/icons/icon-192.png',
  './assets/icons/icon-512.png',
  './assets/svg/anchor.svg',
  './assets/svg/ballast.svg',
  './assets/svg/close.svg',
  './assets/svg/coal.svg',
  './assets/svg/compass.svg',
  './assets/svg/crew.svg',
  './assets/svg/deck-hold.svg',
  './assets/svg/deck-main.svg',
  './assets/svg/deck-upper.svg',
  './assets/svg/fire.svg',
  './assets/svg/food.svg',
  './assets/svg/ghost.svg',
  './assets/svg/install.svg',
  './assets/svg/lighthouse.svg',
  './assets/svg/locker.svg',
  './assets/svg/logo.svg',
  './assets/svg/meds.svg',
  './assets/svg/metal.svg',
  './assets/svg/port.svg',
  './assets/svg/pump.svg',
  './assets/svg/ruins.svg',
  './assets/svg/save.svg',
  './assets/svg/still.svg',
  './assets/svg/water.svg',
  './assets/svg/weather-clear.svg',
  './assets/svg/weather-cloud.svg',
  './assets/svg/weather-fog.svg',
  './assets/svg/weather-rain.svg',
  './assets/svg/weather-storm.svg',
  './assets/svg/whale.svg',
  './assets/svg/wind.svg',
  './assets/svg/wood.svg',
  './assets/svg/wreck.svg'
];

self.addEventListener('install', function (event) {
  event.waitUntil(
    caches.open(CACHE).then(function (cache) {
      return cache.addAll(ASSETS);
    }).then(function () { return self.skipWaiting(); })
  );
});

self.addEventListener('activate', function (event) {
  event.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(keys.filter(function (k) { return k !== CACHE; }).map(function (k) {
        return caches.delete(k);
      }));
    }).then(function () { return self.clients.claim(); })
  );
});

self.addEventListener('fetch', function (event) {
  const req = event.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;

  if (req.mode === 'navigate') {
    event.respondWith(
      fetch(req).then(function (res) {
        const copy = res.clone();
        caches.open(CACHE).then(function (cache) { cache.put(req, copy); });
        return res;
      }).catch(function () {
        return caches.match('./index.html');
      })
    );
    return;
  }

  event.respondWith(
    caches.match(req).then(function (cached) {
      if (cached) return cached;
      return fetch(req).then(function (res) {
        if (res && res.ok) {
          const copy = res.clone();
          caches.open(CACHE).then(function (cache) { cache.put(req, copy); });
        }
        return res;
      });
    })
  );
});
