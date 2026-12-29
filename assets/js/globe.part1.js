/* GeoAtlas — کرهٔ سه‌بعدی زمین (Three.js + شیدرهای سفارشی)
وابسته به: three.min.js، topojson-client.min.js، assets/data/countries-110m.json */
(function (global) {
"use strict";
var DEG = Math.PI / 180;
var MODE = { natural: 0, political: 1, elevation: 2, climate: 3, biomes: 4, night: 5 };
function latLonToVec3(lat, lon, r) {
var phi = (90 - lat) * DEG;
var theta = (lon + 180) * DEG;
return new THREE.Vector3(
-r * Math.sin(phi) * Math.cos(theta),
r * Math.cos(phi),
r * Math.sin(phi) * Math.sin(theta)
);
}
function vec3ToLatLon(v) {
var r = v.length();
var lat = Math.asin(Math.max(-1, Math.min(1, v.y / r))) / DEG;
var lon = Math.atan2(v.z, -v.x) / DEG - 180;
if (lon < -180) lon += 360;
return { lat: lat, lon: lon };
}
function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
function shortestDelta(from, to) {
var d = (to - from) % (Math.PI * 2);
if (d > Math.PI) d -= Math.PI * 2;
if (d < -Math.PI) d += Math.PI * 2;
return d;
}
function easeInOut(t) { return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; }
function inRing(lon, lat, ring) {
var inside = false;
for (var i = 0, j = ring.length - 1; i < ring.length; j = i++) {
var xi = ring[i][0], yi = ring[i][1], xj = ring[j][0], yj = ring[j][1];
if (((yi > lat) !== (yj > lat)) && (lon < (xj - xi) * (lat - yi) / (yj - yi) + xi)) inside = !inside;
}
return inside;
}
function inPolygon(lon, lat, polygon) {
if (!inRing(lon, lat, polygon[0])) return false;
for (var i = 1; i < polygon.length; i++) {
if (inRing(lon, lat, polygon[i])) return false;
}
return true;
}
function ringCentroid(ring) {
var a = 0, cx = 0, cy = 0;
for (var i = 0, j = ring.length - 1; i < ring.length; j = i++) {
var f = ring[j][0] * ring[i][1] - ring[i][0] * ring[j][1];
a += f;
cx += (ring[j][0] + ring[i][0]) * f;
cy += (ring[j][1] + ring[i][1]) * f;
}
if (Math.abs(a) < 1e-9) return { lon: ring[0][0], lat: ring[0][1] };
a *= 0.5;
return { lon: cx / (6 * a), lat: cy / (6 * a) };
}
var GLOBE_VERT = [
"varying vec2 vUv;",
"varying vec3 vNormalW;",
"varying vec3 vPosW;",
"void main(){",
"  vUv = uv;",
"  vNormalW = normalize(mat3(modelMatrix) * normal);",
"  vec4 wp = modelMatrix * vec4(position, 1.0);",
"  vPosW = wp.xyz;",
"  gl_Position = projectionMatrix * viewMatrix * wp;",
"}"
].join("\n");
var GLOBE_FRAG = [
"precision highp float;",
"uniform sampler2D dayMap;",
"uniform sampler2D nightMap;",
"uniform sampler2D darkMap;",
"uniform sampler2D topoMap;",
"uniform sampler2D waterMap;",
"uniform sampler2D detailMap;",
"uniform vec4 detailRect;",
"uniform float detailMix;",
"uniform int mode;",
"uniform vec3 lightDir;",
"varying vec2 vUv;",
"varying vec3 vNormalW;",
"varying vec3 vPosW;",
"float inBox(float lat, float lon, float la, float lb, float lo, float lc){",
"  return step(la, lat) * step(lat, lb) * step(lo, lon) * step(lon, lc);",
"}",
"float hash2(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }",
"float vnoise(vec2 p){",
"  vec2 i = floor(p); vec2 f = fract(p); f = f * f * (3.0 - 2.0 * f);",
"  float a = hash2(i), b = hash2(i + vec2(1.0, 0.0)), c = hash2(i + vec2(0.0, 1.0)), d = hash2(i + vec2(1.0, 1.0));",
"  return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);",
"}",
"void main(){",
"  float water = texture2D(waterMap, vUv).r;",
"  float topo = texture2D(topoMap, vUv).r;",
"  float latDeg = (vUv.y - 0.5) * 180.0;",
"  float lonDeg = vUv.x * 360.0 - 180.0;",
"  float a = abs(latDeg);",
"  float diff = clamp(dot(normalize(vNormalW), normalize(lightDir)), 0.0, 1.0);",
"  float shade = 0.58 + 0.52 * diff;",
"  vec3 col = vec3(0.0);",
"  if(mode == 0){",
"    col = texture2D(dayMap, vUv).rgb * shade;",
"    if(detailMix > 0.002){",
"      float dnX = (lonDeg - detailRect.x) / max(detailRect.y - detailRect.x, 0.0001);",
"      float dnY = (latDeg - detailRect.z) / max(detailRect.w - detailRect.z, 0.0001);",
"      float inside = step(0.0, dnX) * step(dnX, 1.0) * step(0.0, dnY) * step(dnY, 1.0);",
"      float edge = smoothstep(0.0, 0.08, dnX) * smoothstep(1.0, 0.92, dnX) * smoothstep(0.0, 0.08, dnY) * smoothstep(1.0, 0.92, dnY);",
"      vec3 dcol = texture2D(detailMap, vec2(dnX, dnY)).rgb * (0.9 + 0.16 * diff);",
"      col = mix(col, dcol, inside * edge * detailMix);",
"    }",
"  } else if(mode == 5){",
"    vec3 n = texture2D(nightMap, vUv).rgb;",
"    col = n * 1.2 + vec3(0.006, 0.010, 0.020);",
"  } else if(mode == 1){",
"    vec3 d = texture2D(darkMap, vUv).rgb;",
"    col = d * (1.15 + 0.75 * shade);",
"    col += vec3(0.0, 0.010, 0.018);",
"  } else if(mode == 2){",
"    if(water > 0.5){",
"      col = vec3(0.05, 0.16, 0.28) * (0.72 + 0.45 * diff);",
"    } else {",
"      float h = clamp(topo, 0.012, 1.0);",
"      col = vec3(0.18, 0.49, 0.20);",
"      col = mix(col, vec3(0.42, 0.62, 0.26), smoothstep(0.03, 0.10, h));",
"      col = mix(col, vec3(0.79, 0.71, 0.35), smoothstep(0.10, 0.22, h));",
"      col = mix(col, vec3(0.65, 0.38, 0.23), smoothstep(0.22, 0.42, h));",
"      col = mix(col, vec3(0.55, 0.36, 0.28), smoothstep(0.42, 0.62, h));",
"      col = mix(col, vec3(0.62, 0.58, 0.55), smoothstep(0.62, 0.80, h));",
"      col = mix(col, vec3(0.95, 0.96, 0.97), smoothstep(0.80, 0.95, h));",
"      col *= shade;",
"    }",
"  } else {",
"    if(water > 0.5){",
"      col = vec3(0.045, 0.15, 0.26) * (0.72 + 0.45 * diff);",
"    } else {",
"      float wob = vnoise(vec2(lonDeg * 0.32, latDeg * 0.42)) - 0.5;",
"      float wob2 = vnoise(vec2(lonDeg * 0.75 + 11.0, latDeg * 0.7 + 5.0)) - 0.5;",
"      float mLat = latDeg + wob * 7.0 + wob2 * 2.5;",
"      float mLon = lonDeg + wob2 * 10.0 - wob * 4.0;",
"      float desert = clamp(",
"        inBox(mLat, mLon, 15.0, 31.0, -17.0, 35.0) +",
"        inBox(mLat, mLon, 13.0, 32.0, 35.0, 60.0) +",
"        inBox(mLat, mLon, 30.0, 36.0, 51.0, 62.0) +",
"        inBox(mLat, mLon, 36.0, 47.0, 80.0, 110.0) +",
"        inBox(mLat, mLon, 24.0, 30.0, 66.0, 75.0) +",
"        inBox(mLat, mLon, -30.0, -18.0, -73.0, -68.0) +",
"        inBox(mLat, mLon, -29.0, -19.0, 12.0, 25.0) +",
"        inBox(mLat, mLon, -30.0, -20.0, 118.0, 143.0) +",
"        inBox(mLat, mLon, 25.0, 37.0, -117.0, -103.0) +",
"        inBox(mLat, mLon, 36.0, 46.0, 52.0, 70.0), 0.0, 1.0);",
"      float rain = clamp(",
"        inBox(mLat, mLon, -12.0, 4.0, -77.0, -48.0) +",
"        inBox(mLat, mLon, -6.0, 5.0, 8.0, 31.0) +",
"        inBox(mLat, mLon, -10.0, 12.0, 95.0, 150.0) +",
"        inBox(mLat, mLon, 7.0, 22.0, -95.0, -77.0) +",
"        inBox(mLat, mLon, -25.0, -12.0, 46.0, 51.0), 0.0, 1.0);",
"      float med = clamp(",
"        inBox(mLat, mLon, 32.0, 42.0, -10.0, 36.0) +",
"        inBox(mLat, mLon, 32.0, 42.0, -124.0, -117.0) +",
"        inBox(mLat, mLon, -38.0, -30.0, -73.0, -70.0) +",
"        inBox(mLat, mLon, -35.0, -32.0, 17.0, 21.0) +",
"        inBox(mLat, mLon, -35.0, -30.0, 114.0, 122.0), 0.0, 1.0);",
"      float steppe = clamp(",
"        inBox(mLat, mLon, 40.0, 52.0, 45.0, 95.0) +",
"        inBox(mLat, mLon, 30.0, 50.0, -105.0, -97.0) +",
"        inBox(mLat, mLon, -50.0, -40.0, -72.0, -66.0), 0.0, 1.0);",
"      float highland = smoothstep(0.30, 0.46, topo);",
"      if(mode == 3){",
"        col = vec3(0.35, 0.66, 0.31);",
"        if(a < 20.0) col = vec3(0.91, 0.77, 0.42);",
"        if(rain > 0.5) col = vec3(0.055, 0.54, 0.31);",
"        if(med > 0.5) col = vec3(0.70, 0.31, 0.63);",
"        if(desert > 0.5) col = vec3(0.89, 0.50, 0.23);",
"        if(a > 50.0) col = vec3(0.18, 0.56, 0.56);",
"        if(a > 66.0) col = vec3(0.55, 0.72, 0.80);",
"        col = mix(col, vec3(0.62, 0.55, 0.47), highland * (1.0 - step(72.0, latDeg) * (1.0 - step(-63.0, latDeg))));",
"        if(latDeg > 72.0 || latDeg < -63.0) col = vec3(0.90, 0.94, 0.98);",
"      } else {",
"        float mtn = smoothstep(0.42, 0.60, topo);",
"        float snow = smoothstep(0.74, 0.88, topo);",
"        col = vec3(0.31, 0.65, 0.31);",
"        if(a < 18.0) col = vec3(0.85, 0.70, 0.30);",
"        if(rain > 0.5) col = vec3(0.043, 0.48, 0.27);",
"        if(steppe > 0.5) col = vec3(0.73, 0.77, 0.42);",
"        if(desert > 0.5) col = vec3(0.89, 0.50, 0.23);",
"        if(a > 50.0) col = vec3(0.18, 0.50, 0.50);",
"        if(a > 66.0) col = vec3(0.56, 0.72, 0.79);",
"        col = mix(col, vec3(0.48, 0.42, 0.35), mtn * (1.0 - step(74.0, latDeg) * (1.0 - step(-62.0, latDeg))));",
"        col = mix(col, vec3(0.90, 0.90, 0.88), snow * (1.0 - step(74.0, latDeg) * (1.0 - step(-62.0, latDeg))));",
"        if(latDeg > 74.0 || latDeg < -62.0) col = vec3(0.93, 0.96, 0.98);",
"      }",
"      col *= shade;",
"    }",
"  }",
"  gl_FragColor = vec4(col, 1.0);",
"}"
].join("\n");
var GLOW_VERT = [
"varying vec3 vNormal;",
"void main(){",
"  vNormal = normalize(normalMatrix * normal);",
"  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);",
"}"
].join("\n");
var GLOW_FRAG = [
"precision mediump float;",
"varying vec3 vNormal;",
"uniform vec3 glowColor;",
"void main(){",
"  float intensity = pow(0.62 - dot(vNormal, vec3(0.0, 0.0, 1.0)), 3.0);",
"  gl_FragColor = vec4(glowColor, 1.0) * intensity;",
"}"
].join("\n");
var state = {
renderer: null, scene: null, camera: null, canvas: null, stage: null,
globeGroup: null, globeMesh: null, borders: null, highlightGroup: null, marker: null,
uniforms: null,
mode: 0, bordersOn: true, bordersAllowed: false,
rotX: 26 * DEG, rotY: -(12 + 90) * DEG,
velX: 0, velY: 0,
camDist: 3.3, zoom: 1, baseDist: 3.3, minZoom: 0.16, maxZoom: 1.32,
detailMap: null, detailMix: 0, detailTarget: 0, detailReq: null, detailPending: false,
detailToken: 0, detailCache: [], detailTex: null, detailFailUntil: 0, texAniso: 8,
autoRotate: true, lastInteract: 0,
anim: null, dragging: false, pointers: {}, pinchStart: 0, pinchZoom0: 1,
moved: 0, downTime: 0, lastDX: 0, lastDY: 0, lastPX: null, lastPY: null, lastMoveTime: 0,
features: [], pins: [], labels: [], labelsOn: true, labelContainer: null, worldW: 1, worldH: 1,
raycaster: null, ndc: null,
selected: null, hovered: null,
hoverTick: 0, dirty: true, ready: false, destroyed: false, raf: 0,
callbacks: { onSelect: null, onHover: null, onReady: null, onError: null }
};
var DAY = "assets/img/earth-blue-marble.jpg";
var NIGHT = "assets/img/earth-night.jpg";
var DARK = "assets/img/earth-dark.jpg";
var TOPO = "assets/img/earth-topology.png";
var WATER = "assets/img/earth-water.png";
var COUNTRIES = "assets/data/countries-110m.json";
function loadTexture(loader, url, renderer) {
return new Promise(function (resolve, reject) {
loader.load(url, function (tex) {
tex.wrapS = THREE.RepeatWrapping;
tex.wrapT = THREE.ClampToEdgeWrapping;
tex.minFilter = THREE.LinearMipmapLinearFilter;
tex.magFilter = THREE.LinearFilter;
tex.anisotropy = Math.min(16, renderer.capabilities.getMaxAnisotropy());
resolve(tex);
}, undefined, function () { reject(new Error("texture " + url)); });
});
}
function loadJSON(url) {
return fetch(url).then(function (r) {
if (!r.ok) throw new Error("json " + url);
return r.json();
});
}
function prepareCountries(topo) {
var geo = topojson.feature(topo, topo.objects.countries);
var feats = geo.features;
var list = [];
var positions = [];
var R = 1.0016;
feats.forEach(function (f) {
if (!f.geometry) return;
var polys = f.geometry.type === "Polygon" ? [f.geometry.coordinates] : f.geometry.coordinates;
var best = null, bestArea = -1, bestBBox = null;
polys.forEach(function (poly) {
var outer = poly[0];
var lonMin = 999, lonMax = -999, latMin = 999, latMax = -999;
outer.forEach(function (p) {
lonMin = Math.min(lonMin, p[0]); lonMax = Math.max(lonMax, p[0]);
latMin = Math.min(latMin, p[1]); latMax = Math.max(latMax, p[1]);
});
var area = (lonMax - lonMin) * (latMax - latMin);
if (area > bestArea) {
bestArea = area; best = poly;
bestBBox = { minLon: lonMin, maxLon: lonMax, minLat: latMin, maxLat: latMax };
}
poly.forEach(function (ring) {
for (var i = 0; i < ring.length - 1; i++) {
var p1 = ring[i], p2 = ring[i + 1];
if (Math.abs(p2[0] - p1[0]) > 180) continue; // پرش روی خط تاریخ
var a = latLonToVec3(p1[1], p1[0], R);
var b = latLonToVec3(p2[1], p2[0], R);
positions.push(a.x, a.y, a.z, b.x, b.y, b.z);
}
});
});
var c = ringCentroid(best[0]);
list.push({
name: f.properties.name,
polygons: polys,
center: c,
bbox: bestBBox
});
});
return { list: list, positions: positions };
}
function findCountry(lat, lon) {
var feats = state.features;
for (var i = 0; i < feats.length; i++) {
var polys = feats[i].polygons;
for (var j = 0; j < polys.length; j++) {
if (inPolygon(lon, lat, polys[j])) return feats[i];
}
}
return null;
}
function findPin(lat, lon, maxDeg) {
var best = null, bestD = maxDeg || 3.2;
state.pins.forEach(function (pin) {
var d = Math.hypot(pin.lat - lat, (pin.lon - lon) * Math.cos(lat * DEG));
if (d < bestD) { bestD = d; best = pin; }
});
return best;
}
function buildScene(textures, topo) {
var renderer = state.renderer;
renderer.setClearColor(0x000000, 0);
var scene = new THREE.Scene();
state.scene = scene;
var camera = new THREE.PerspectiveCamera(38, 1, 0.05, 160);
camera.position.set(0, 0, 3.3);
state.camera = camera;
var group = new THREE.Group();
group.rotation.order = "XYZ";
scene.add(group);
state.globeGroup = group;
state.uniforms = {
dayMap: { value: textures.day },
nightMap: { value: textures.night },
darkMap: { value: textures.dark },
topoMap: { value: textures.topo },
waterMap: { value: textures.water },
detailMap: { value: null },
detailRect: { value: new THREE.Vector4(0, 1, 0, 1) },
detailMix: { value: 0 },
mode: { value: 0 },
lightDir: { value: new THREE.Vector3(0.62, 0.4, 0.68).normalize() }
};
var globeMat = new THREE.ShaderMaterial({
uniforms: state.uniforms,
vertexShader: GLOBE_VERT,
fragmentShader: GLOBE_FRAG
});
var globeMesh = new THREE.Mesh(new THREE.SphereGeometry(1, 256, 160), globeMat);
group.add(globeMesh);
state.globeMesh = globeMesh;
var glow = new THREE.Mesh(
new THREE.SphereGeometry(1.085, 64, 48),
new THREE.ShaderMaterial({
uniforms: { glowColor: { value: new THREE.Color(0x35d07f) } },
vertexShader: GLOW_VERT,
fragmentShader: GLOW_FRAG,
side: THREE.BackSide,
blending: THREE.AdditiveBlending,
transparent: true,
depthWrite: false
})
);
group.add(glow);
var prepared = prepareCountries(topo);
state.features = prepared.list;
var borderGeo = new THREE.BufferGeometry();
borderGeo.setAttribute("position", new THREE.Float32BufferAttribute(prepared.positions, 3));
var borderMat = new THREE.LineBasicMaterial({ color: 0x00e676, transparent: true, opacity: 0.85 });
var borders = new THREE.LineSegments(borderGeo, borderMat);
borders.visible = false;
group.add(borders);
state.borders = borders;
state.highlightGroup = new THREE.Group();
group.add(state.highlightGroup);