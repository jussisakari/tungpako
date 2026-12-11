// sw.js – keeps the game files on the tablet, so it works without internet.
// The release workflow puts a new CACHE name here for every release.
const CACHE = 'tungpako-release-v1';
const FILES = [
  './',
  'icon-192.png',
  'icon-512.png',
  'index.html',
  'js/actor.js',
  'js/ai.js',
  'js/audio.js',
  'js/bus.js',
  'js/camera.js',
  'js/chars/runner.js',
  'js/chars/skins.js',
  'js/chars/tung.js',
  'js/config.js',
  'js/fx.js',
  'js/grid.js',
  'js/input.js',
  'js/lib/addons/Sky.js',
  'js/lib/three.module.min.js',
  'js/main.js',
  'js/match.js',
  'js/noise.js',
  'js/storm.js',
  'js/ui/hud.js',
  'js/ui/minimap.js',
  'js/util.js',
  'js/world/grass.js',
  'js/world/nature.js',
  'js/world/places.js',
  'js/world/sky.js',
  'js/world/terrain.js',
  'js/world/water.js',
  'manifest.webmanifest',
  'style.css',
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys()
    .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return;
  e.respondWith(caches.match(e.request, { ignoreSearch: true }).then((r) => r || fetch(e.request)));
});
