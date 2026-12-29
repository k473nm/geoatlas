/* GeoAtlas — Service Worker (کش پوستهٔ برنامه + آفلاین) */
const CACHE_NAME = "geoatlas-shell-v13";
const RUNTIME = "geoatlas-runtime-v1";
const SHELL = [
  "./",
  "index.html",
  "favicon.svg",
  "manifest.webmanifest",
  "assets/css/style.css?v=9",
  "assets/css/country-page.css?v=2",
  "assets/js/geo-data.js?v=1",
  "assets/js/country-data.js?v=2",
  "assets/js/flag-data.js?v=1",
  "assets/js/extra-data.js?v=1",
  "assets/js/econ-data.js?v=1",
  "assets/js/history-a.js?v=1",
  "assets/js/history-b.js?v=1",
  "assets/js/history-c.js?v=1",
  "assets/js/globe.js?v=8",
  "assets/js/globe.part1.js?v=1",
  "assets/js/globe.part2.js?v=1",
  "assets/js/globe.part3.js?v=1",
  "assets/js/globe.part4.js?v=1",
  "assets/js/app.js?v=9",
  "assets/js/app.part1.js?v=10",
  "assets/js/app.part2.js?v=10",
  "assets/js/app.part3.js?v=10",
  "assets/js/app.part4.js?v=10",
  "assets/js/app.part5.js?v=10",
  "assets/js/app.part6.js?v=10",
  "assets/js/game.js?v=3",
  "assets/js/geoquiz.js?v=4",
  "assets/js/sfx.js?v=1",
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
      Promise.all(keys.filter((k) => k !== CACHE_NAME && k !== RUNTIME).map((k) => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);

  if (url.origin !== location.origin) {
    event.respondWith(
      fetch(req).then((res) => {
        if (res && res.ok) {
          const copy = res.clone();
          caches.open(RUNTIME).then((cache) => cache.put(req, copy));
        }
        return res;
      }).catch(() => caches.match(req))
    );
    return;
  }

  event.respondWith(
    fetch(req, { cache: "no-cache" }).then((res) => {
      if (res && res.ok) {
        const copy = res.clone();
        caches.open(CACHE_NAME).then((cache) => cache.put(req, copy));
      }
      return res;
    }).catch(() =>
      caches.match(req).then((cached) =>
        cached || (req.mode === "navigate" ? caches.match("index.html") : undefined)
      )
    )
  );
});
