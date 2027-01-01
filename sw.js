/* GeoAtlas — Service Worker (کش پوستهٔ برنامه + آفلاین) */
const CACHE_NAME = "geoatlas-shell-v29";
const RUNTIME = "geoatlas-runtime-v1";
const SHELL = [
  "./",
  "index.html",
  "favicon.svg",
  "manifest.webmanifest",
  "assets/css/style.css?v=11",
  "assets/js/geo-data.js?v=1",
  "assets/js/country-data.js?v=2",
  "assets/js/flag-data.js?v=1",
  "assets/js/globe.js?v=20",
  "assets/js/app.js?v=10",
  "assets/js/geo-bundle.0.txt?v=20",
  "assets/js/geo-bundle.1.txt?v=20",
  "assets/js/geo-bundle.2.txt?v=20",
  "assets/js/geo-bundle.3.txt?v=20",
  "assets/js/geo-bundle.4.txt?v=20",
  "assets/js/geo-bundle.5.txt?v=20",
  "assets/js/geo-bundle.6.txt?v=20",
  "assets/js/geo-bundle.7.txt?v=20",
  "assets/js/geo-bundle.8.txt?v=20",
  