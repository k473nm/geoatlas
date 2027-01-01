/* GeoAtlas — Service Worker (کش پوستهٔ برنامه + آفلاین) */
const CACHE_NAME = "geoatlas-shell-v26";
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
  "assets/js/globe.js?v=19",
  "assets/js/app.js?v=9",
  "assets/js/app.js?v=19",
  "assets/js/geo-bundle.0.txt?v=19",
  "assets/js/geo-bundle.1.txt?v=19",
  "assets/js/geo-bundle.2.txt?v=19",
  "assets/js/geo-bundle.3.txt?v=19",
  "assets/js/geo-bundle.4.txt?v=19",
  "assets/js/geo-bundle.5.txt?v=19",
  "assets/js/geo-bundle.6.txt?v=19",
  "assets/js/geo-bundle.7.txt?v=19",
  "assets/js/geo-bundle.8.txt?v=19",
  "assets/js/geo-bundle.9.txt?v=19",
  "assets/js/geo-bundle.10.txt?v=19",
  "assets/js/geo-bundle.11.txt?v=19",
  "assets/js/geo-bundle.12.txt?v=19",
  "assets/js/geo-bundle.13.txt?v=19",
  "assets/js/geo-bundle.14.txt?v=19",
  "assets/js/geo-bundle.15.txt?v=19",
  "assets/js/geo-bundle.16.txt?v=19",
  "assets/js/geo-bundle.17.txt?v=19",
  "assets/js/geo-bundle.18.txt?v=19",
  "assets/js/geo-bundle.19.txt?v=19",
  "assets/js/geo-bundle.20.txt?v=19",
  "assets/js/geo-bundle.21.txt?v=19",
  "assets/js/geo-bundle.22.txt?v=19",
  "assets/js/geo-bundle.23.txt?v=19",
  "assets/js/geo-bundle.24.txt?v=19",
  "assets/js/geo-bundle.25.txt?v=19",
  "assets/js/geo-bundle.26.txt?v=19",
  "assets/js/geo-bundle.27.txt?v=19",
  "assets/js/geo-bundle.28.txt?v=19",
  "assets/js/geo-bundle.29.txt?v=19",
  "assets/js/geo-bundle.30.txt?v=19",
  "assets/js/geo-bundle.31.txt?v=19",
  "assets/js/geo-bundle.32.txt?v=19",
  "assets/js/geo-bundle.33.txt?v=19",
  "assets/js/geo-bundle.34.txt?v=19",
  "assets/js/geo-bundle.35.txt?v=19",
  "assets/js/geo-bundle.36.txt?v=19",
  "assets/js/geo-bundle.37.txt?v=19",
  "assets/js/geo-plus.0.txt?v=22",
  "assets/js/geo-plus.1.txt?v=22",
  "assets/js/geo-plus.2.txt?v=22",
  "assets/js/geo-plus.3.txt?v=22",
  "assets/js/geo-plus.4.txt?v=22",
  "assets/js/geo-plus.5.txt?v=22",
  "assets/js/geo-plus.6.txt?v=22",
  "assets/js/geo-plus.7.txt?v=22",
  "assets/js/geo-plus.8.txt?v=22",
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
