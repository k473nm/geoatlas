# GeoAtlas | اطلس تعاملی زمین

An interactive Persian (RTL) geography atlas with a real-time 3D globe, built as a static site for GitHub Pages.

## Features

- **3D Earth** rendered with Three.js: drag to rotate, wheel or pinch to zoom, inertia, auto-rotation and smooth fly-to animations.
- **Google-Earth-like zoom**: when you zoom in on the Natural layer, sharper satellite tiles (Esri World Imagery) are loaded for the area you are looking at and blended onto the globe. Base textures are 4096×2048 NASA Blue Marble / Night Lights.
- **Map layers** on the same globe:
  - **Natural Earth** — NASA Blue Marble satellite imagery.
  - **Political** — dark basemap with Natural Earth country borders.
  - **Topography** — hypsometric tinting from the elevation texture (green lowlands to white peaks).
  - **Climate** — simplified, educational climate zones.
  - **Biomes** — simplified, educational biomes.
  - **Night lights** — NASA night imagery.
- **Light / dark theme** with a toggle in the header (saved in `localStorage`, follows the system preference on first visit).
- **Country sheet**: click any country (or search it) to open a card that slides up with its flag, capital, population, area, continent, languages, currency, neighbours, a Persian summary and images (satellite view, flag, regional satellite view, Wikipedia photo). Small countries that are not in the 110m geometry still open their card and fly to their coordinates.
- **Flag encyclopedia** (دانشنامهٔ پرچم): all 204 flags with continent filters and search, color-family guide (pan-Arab, pan-African, pan-Slavic, Nordic cross, …), and a detail window with the meaning of colors and symbols, sampled dominant colors, a Persian Wikipedia summary and a "show on globe" button.
- **FlagFinder game** (بازی پرچم‌یاب): 4-choice quiz in three levels (Easy / Hard / Expert) with timers, streaks, XP, ranks, best scores and mixed "name → flag" questions on the expert level. Progress is saved in `localStorage`.
- **Search** in Persian or English for countries, landmarks and records.
- **Geographic records** — highest peaks, longest rivers, largest deserts, oceans, lakes and islands.
- **Responsive layout**, PWA manifest and service worker, no backend and no paid API.

## Data sources

- Earth textures: NASA Blue Marble, NASA Night Lights (via the `three-globe` example assets).
- Country borders: [Natural Earth](https://www.naturalearthdata.com/) 110m, via `world-atlas`.
- Country facts: [world-countries](https://www.npmjs.com/package/world-countries) (mledoze) and World Bank `SP.POP.TOTL` (2023).
- Flags: [flagcdn.com](https://flagcdn.com/) — stored locally under `assets/flags/` (w320 PNG).
- Zoom satellite tiles and country satellite snapshots: Esri World Imagery (loaded at runtime, needs internet).
- Persian summaries: Persian Wikipedia API (loaded at runtime, needs internet; the site works without it).
- Climate and biomes layers are simplified and derived procedurally for education; they are not survey-grade maps.

## Technology

- HTML, CSS and vanilla JavaScript; Three.js r128 and topojson-client are vendored locally under `assets/vendor/`.
- Custom GLSL shader for the globe layers (including the detail-tile blend); no `eval`.
- Service worker caches the app shell and textures; flags are cached on first use.

## Run locally

Serve the folder with any static server (for example `python3 -m http.server 8000`) and open `index.html`.

## Project status

Version **2.0.0** — dark mode, high-quality zoom, country sheets, flag encyclopedia and FlagFinder game.
