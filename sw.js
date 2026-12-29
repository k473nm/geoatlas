/* GeoAtlas — Service Worker (کش پوستهٔ برنامه + آفلاین) */
const CACHE_NAME = "geoatlas-shell-v12";
const RUNTIME = "geoatlas-runtime-v1";
const SHELL = [
  "./",
  "index.html",
  "favicon.svg",
  "manifest.webmanifest",
  "assets/css/style.css?v=8",
  "assets/css/country-page.css?v=1",
  "assets/js/geo-data.js?v=1",
  "assets/js/country-data.js?v=2",
  "assets/js/flag-data.js?v=1",
  "assets/js/globe.js?v=7",
  "assets/js/app.js?v=8",
  "assets/js/app.part1.js?v=8",
  "assets/js/app.part2.js?v=8",
  "assets/js/app.part3.js?v=8",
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

  // منابع بیرونی (فونت‌ها، تصاویر ماهواره‌ای): استراتژی شبکه-اول با کش پشتیبان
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

  // منابع محلی: شبکه-اول تا نسخه‌های تازه همیشه بارگذاری شوند؛ آفلاین: از کش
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
