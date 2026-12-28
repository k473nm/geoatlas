# GeoAtlas | اطلس تعاملی زمین

An interactive Persian (RTL) geography atlas with a real-time 3D globe, built as a static site for GitHub Pages.

## Features

- **3D Earth** rendered with Three.js: drag to rotate, wheel or pinch to zoom, inertia, auto-rotation and smooth fly-to animations.
- **Map layers** on the same globe:
  - **Natural Earth** — NASA Blue Marble satellite imagery.
  - **Political** — dark basemap with Natural Earth country borders; click a country to see its Persian and English name and coordinates.
  - **Topography** — hypsometric tinting from the elevation texture (green lowlands to white peaks).
  - **Climate** — simplified, educational climate zones.
  - **Biomes** — simplified, educational biomes.
  - **Night lights** — NASA night imagery.
- **Search** in Persian or English for countries, landmarks and records; the globe flies to the result.
- **Geographic records** — highest peaks, longest rivers, largest deserts, oceans, lakes and islands; click any row to fly there.
- **Responsive layout**, PWA manifest and service worker, no backend and no paid API.

## Data sources

- Earth textures: NASA Blue Marble, NASA Night Lights (via the `three-globe` example assets).
- Country borders: [Natural Earth](https://www.naturalearthdata.com/) 110m, via `world-atlas`.
- Climate and biomes layers are simplified and derived procedurally for education; they are not survey-grade maps.

## Technology

- HTML, CSS and vanilla JavaScript; Three.js r128 and topojson-client are vendored locally under `assets/vendor/`.
- Custom GLSL shader for the globe layers; no `eval`.
- Service worker caches the app shell and textures.

## Run locally

Serve the folder with any static server (for example `python3 -m http.server 8000`) and open `index.html`.

## Project status

Version **1.0.0** — initial release.
