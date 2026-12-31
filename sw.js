/* GeoAtlas — Service Worker (کش پوستهٔ برنامه + آفلاین) */
const CACHE_NAME = "geoatlas-shell-v20";
const RUNTIME = "geoatlas-runtime-v1";
const SHELL = [
  "./",
  "index.html",
  "favicon.svg",
  "manifest.webmanifest",
  "assets/css/style.css?v=9",
  "assets/js/geo-data.js?v=1",
  "assets/js/country-data.js?v=2",
  "assets/js/flag-data.js?v=1",
  "assets/js/globe.js?v=15",
  "assets/js/app.js?v=15",
  "assets/js/geo-bundle.0.txt?v=15",
  "assets/js/geo-bundle.1.txt?v=15",
  "assets/js/geo-bundle.2.txt?v=15",
  "assets/js/geo-bundle.3.txt?v=15",
  "assets/js/geo-bundle.4.txt?v=15",
  "assets/js/geo-bundle.5.txt?v=15",
  "assets/js/geo-bundle.6.txt?v=15",
  "assets/js/geo-bundle.7.txt?v=15",
  "assets/js/geo-bundle.8.txt?v=15",
  "assets/js/geo-bundle.9.txt?v=15",
  "assets/js/geo-bundle.10.txt?v=15",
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

  // منابع بیرونی: شبکه-اول با کش پشتیبان (APIها و تصاویر ماهواره‌ای کش نمی‌شوند)
  if (url.origin !== location.origin) {
    const noCache = url.hostname.indexOf("api.") === 0 || url.hostname.indexOf("wikipedia") >= 0 || url.hostname.indexOf("arcgisonline") >= 0 || url.hostname.indexOf("gibs.") >= 0;
    event.respondWith(
      fetch(req).then((res) => {
        if (res && res.ok && !noCache) {
          const copy = res.clone();
          caches.open(RUNTIME).then((cache) => cache.put(req, copy));
        }
        return res;
      }).catch(() => caches.match(req))
    );
    return;
  }

  // فایل‌های نسخه‌دار (?v=): اول کش؛ نسخهٔ تازه آدرس تازه دارد
  if (url.searchParams.has("v")) {
    event.respondWith(
      caches.match(req).then((cached) => cached || fetch(req).then((res) => {
        if (res && res.ok) {
          const copy = res.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(req, copy));
        }
        return res;
      }))
    );
    return;
  }

  // صفحه‌ها و بقیهٔ منابع محلی: شبکه-اول؛ آفلاین: از کش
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
