/* GeoAtlas — Service Worker (کش پوستهٔ برنامه) */
const CACHE_NAME = "geoatlas-shell-v5";
const SHELL = [
  "./",
  "index.html",
  "favicon.svg",
  "manifest.webmanifest",
  "assets/css/style.css?v=4",
  "assets/js/geo-data.js?v=1",
  "assets/js/country-data.js?v=1",
  "assets/js/flag-data.js?v=1",
  "assets/js/globe.js?v=4",
  "assets/js/app.js?v=4",
  "assets/js/game.js?v=2",
  "assets/js/geoquiz.js?v=1",
  "assets/vendor/three.min.js",
  "assets/vendor/topojson-client.min.js",
  "assets/data/countries-110m.json",
  "assets/img/earth-blue-marble.jpg",
  "assets/img/earth-night.jpg",
  "assets/img/earth-dark.jpg",
  "assets/img/earth-topology.png",
  "assets/img/earth-water.png"
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(SHELL)).then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return; // فونت‌ها، پرچم‌ها? خیر: پرچم‌ها محلی‌اند؛ منابع بیرونی از شبکه

  event.respondWith(
    caches.match(req).then((cached) => {
      const fetchPromise = fetch(req).then((res) => {
        if (res && res.ok) {
          const copy = res.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(req, copy));
        }
        return res;
      }).catch(() => cached);
      return cached || fetchPromise;
    })
  );
});
