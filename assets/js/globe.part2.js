/* بخش 2 */
var fillCanvas = document.createElement("canvas");
fillCanvas.width = 2048; fillCanvas.height = 1024;
state.fillCanvas = fillCanvas;
state.fillCtx = fillCanvas.getContext("2d");
state.fillTexture = new THREE.CanvasTexture(fillCanvas);
var fillMesh = new THREE.Mesh(
new THREE.SphereGeometry(1.0028, 128, 80),
new THREE.MeshBasicMaterial({ map: state.fillTexture, transparent: true, depthWrite: false })
);
fillMesh.renderOrder = 3;
fillMesh.visible = false;
group.add(fillMesh);
state.fillMesh = fillMesh;
state.fillActive = false;
var wxMesh = new THREE.Mesh(
new THREE.SphereGeometry(1.0012, 128, 80),
new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.85, depthWrite: false })
);
wxMesh.renderOrder = 1;
wxMesh.visible = false;
group.add(wxMesh);
state.wxMesh = wxMesh;
state.wxOn = false;
state.routeGroup = new THREE.Group();
group.add(state.routeGroup);
borders.renderOrder = 2;
var marker = new THREE.Mesh(
new THREE.SphereGeometry(0.016, 18, 14),
new THREE.MeshBasicMaterial({ color: 0x2bf8f8 })
);
marker.visible = false;
group.add(marker);
state.marker = marker;
var starCount = 1300;
var sp = new Float32Array(starCount * 3);
for (var i = 0; i < starCount; i++) {
var u = Math.random() * 2 - 1, t = Math.random() * Math.PI * 2;
var rad = 26 + Math.random() * 24;
var s = Math.sqrt(1 - u * u);
sp[i * 3] = rad * s * Math.cos(t);
sp[i * 3 + 1] = rad * u;
sp[i * 3 + 2] = rad * s * Math.sin(t);
}
var starGeo = new THREE.BufferGeometry();
starGeo.setAttribute("position", new THREE.BufferAttribute(sp, 3));
var stars = new THREE.Points(starGeo, new THREE.PointsMaterial({
color: 0xdfe9ff, size: 0.11, sizeAttenuation: true, transparent: true, opacity: 0.75, depthWrite: false
}));
scene.add(stars);
state.raycaster = new THREE.Raycaster();
state.ndc = new THREE.Vector2();
state.pins = (global.GEO_DATA && global.GEO_DATA.PINS) ? global.GEO_DATA.PINS.slice() : [];
if (!state.labelContainer && state.stage) {
var lc = document.createElement("div");
lc.className = "globe-labels";
lc.setAttribute("aria-hidden", "true");
state.stage.appendChild(lc);
state.labelContainer = lc;
}
state.labels = [];
if (state.labelContainer) {
state.labelContainer.innerHTML = "";
function addLabel(fa, en, lat, lon, type) {
if (!fa || lat == null || lon == null) return;
var el = document.createElement("div");
el.className = "globe-label globe-label--" + type;
el.textContent = fa;
state.labelContainer.appendChild(el);
state.labels.push({ fa: fa, en: en || "", lat: lat, lon: lon, type: type, el: el });
}
var pins = (global.GEO_DATA && global.GEO_DATA.PINS) ? global.GEO_DATA.PINS : [];
pins.forEach(function (p) { addLabel(p.fa, p.en, p.lat, p.lon, "natural"); });
var cfa = (global.GEO_DATA && global.GEO_DATA.COUNTRY_FA) ? global.GEO_DATA.COUNTRY_FA : {};
state.features.forEach(function (f) {
addLabel(cfa[f.name] || f.name, f.name, f.center.lat, f.center.lon, "country");
});
var CREF = global.GEO_COUNTRIES || {};
Object.keys(CREF).forEach(function (iso) {
var c = CREF[iso];
if (c && c.cap && c.lat != null && c.lon != null) {
addLabel(c.cap, c.capEn || c.cap, c.lat, c.lon, "capital");
}
});
var cities = (global.GEO_DATA && global.GEO_DATA.CITIES) ? global.GEO_DATA.CITIES : [];
cities.forEach(function (ci) { addLabel(ci.fa, ci.en, ci.lat, ci.lon, "city"); });
}
state.dirty = true;
}
function resize() {
if (!state.renderer || !state.stage) return;
var w = state.stage.clientWidth, h = state.stage.clientHeight;
if (!w || !h) return;
state.worldW = w; state.worldH = h;
state.renderer.setPixelRatio(Math.min(2, Math.max(1.5, window.devicePixelRatio || 1)));
state.renderer.setSize(w, h, false);
state.camera.aspect = w / h;
state.camera.updateProjectionMatrix();
var aspect = w / h;
var halfTan = Math.tan(38 * DEG / 2);
var base = Math.max(2.62, 1.04 / (halfTan * aspect));
if (aspect < 1) base = Math.max(base, 1.04 / (halfTan * Math.max(aspect, 0.62)) * 0.98);
state.baseDist = clamp(base, 2.5, 5.6);
state.minZoom = clamp(1.18 / state.baseDist, 0.22, 0.46);
state.zoom = clamp(state.zoom, state.minZoom, state.maxZoom);
state.dirty = true;
}
function applyZoom() {
state.camDist = clamp(state.baseDist * state.zoom, 1.12, state.baseDist * state.maxZoom);
state.camera.position.z = state.camDist;
}
function setLayer(key) {
if (!(key in MODE)) return;
state.mode = MODE[key];
if (state.uniforms) state.uniforms.mode.value = state.mode;
var layerDef = global.GEO_DATA && global.GEO_DATA.LAYERS[key];
state.bordersAllowed = !!(layerDef && layerDef.borders);
updateBorders();
if (state.mode !== 0 && state.uniforms) state.uniforms.detailMix.value = 0;
state.dirty = true;
}
function viewCenterLL() {
var q = new THREE.Quaternion().setFromEuler(new THREE.Euler(state.rotX, state.rotY, 0, "XYZ"));
var v = new THREE.Vector3(0, 0, 1).applyQuaternion(q.invert());
return vec3ToLatLon(v);
}
function applyDetailTex(tex, rect) {
if (!state.uniforms) return;
state.detailTex = tex;
state.uniforms.detailMap.value = tex;
state.uniforms.detailRect.value.set(rect[0], rect[2], rect[1], rect[3]);
state.dirty = true;
}
function fetchDetail(latMin, latMax, lonMin, lonMax) {
var latSpan = latMax - latMin, lonSpan = lonMax - lonMin;
var closeness = clamp(1 - state.zoom, 0, 1);
var imgW = closeness > 0.55 ? 4096 : (closeness > 0.3 ? 2048 : 1024);
var imgH = clamp(Math.round(imgW * latSpan / lonSpan), 256, 4096);
lonSpan = latSpan * imgW / imgH;
var clon = (lonMin + lonMax) / 2;
lonMin = clon - lonSpan / 2; lonMax = clon + lonSpan / 2;
if (lonMin < -180) { lonMin = -180; lonMax = lonMin + lonSpan; }
if (lonMax > 180) { lonMax = 180; lonMin = lonMax - lonSpan; }
var key = [lonMin, latMin, lonMax, latMax].map(function (v) { return v.toFixed(3); }).join(",");
state.detailReq = { latMin: latMin, latMax: latMax, lonMin: lonMin, lonMax: lonMax, latSpan: latSpan, lonSpan: lonSpan, key: key };
for (var i = 0; i < state.detailCache.length; i++) {
if (state.detailCache[i].key === key) { applyDetailTex(state.detailCache[i].tex, state.detailCache[i].rect); return; }
}
var token = ++state.detailToken;
state.detailPending = true;
var img = new Image();
img.crossOrigin = "anonymous";
img.decoding = "async";
img.onload = function () {
if (token !== state.detailToken || state.destroyed) return;
state.detailPending = false;
var tex = new THREE.Texture(img);
tex.wrapS = THREE.ClampToEdgeWrapping;
tex.wrapT = THREE.ClampToEdgeWrapping;
tex.minFilter = THREE.LinearMipmapLinearFilter;
tex.magFilter = THREE.LinearFilter;
tex.generateMipmaps = true;
tex.anisotropy = state.texAniso;
tex.needsUpdate = true;
var rect = [lonMin, latMin, lonMax, latMax];
state.detailCache.unshift({ key: key, tex: tex, rect: rect });
while (state.detailCache.length > 5) {
var old = state.detailCache.pop();
if (old.tex !== state.detailTex) old.tex.dispose();
}
applyDetailTex(tex, rect);
};
img.onerror = function () {
if (token !== state.detailToken) return;
state.detailPending = false;
state.detailReq = null;
state.detailFailUntil = performance.now() + 20000;
};
img.src = "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/export" +
"?bbox=" + [lonMin, latMin, lonMax, latMax].map(function (v) { return v.toFixed(5); }).join(",") +
"&bboxSR=4326&imageSR=4326&size=" + imgW + "," + imgH + "&format=jpg&f=image&dpi=96";
}
function updateDetail(now) {
if (!state.uniforms || !state.ready) return;
var target = (state.mode === 0 && state.zoom < 0.98) ? 1 : 0;
state.detailTarget = target;
if (Math.abs(state.detailMix - target) > 0.002) {
var diff = target - state.detailMix;
state.detailMix += diff * 0.14;
if (Math.abs(target - state.detailMix) < 0.012) state.detailMix = target;
state.uniforms.detailMix.value = state.detailMix;
state.dirty = true;
}
if (target === 0) return;
if (state.zoom > 0.92) return;
if (state.detailPending || now < state.detailFailUntil) return;
if (now - state.lastInteract < 140) return;
if (navigator.onLine === false) return;
var c = viewCenterLL();
var D = state.camDist;
var tanY = Math.tan(38 * DEG / 2);
var aspect = state.worldW / Math.max(1, state.worldH);
var latHalf = Math.atan(Math.max(0.004, (D - 1) * tanY)) / DEG * 1.14;
var lonHalf = Math.atan(Math.max(0.004, (D - 1) * tanY * aspect)) / DEG * 1.14;
var cosLat = Math.max(0.2, Math.cos(c.lat * DEG));
lonHalf = Math.min(170, lonHalf / cosLat);
latHalf = Math.min(80, latHalf);
var latMin = clamp(c.lat - latHalf, -84, 84);
var latMax = clamp(c.lat + latHalf, -84, 84);
var lonMin = c.lon - lonHalf, lonMax = c.lon + lonHalf;
if (lonMin < -180) { lonMin = -180; lonMax = Math.min(180, lonMin + lonHalf * 2); }
if (lonMax > 180) { lonMax = 180; lonMin = Math.max(-180, lonMax - lonHalf * 2); }
var latSpan = Math.max(0.35, latMax - latMin);
var last = state.detailReq;
if (last) {
var mLat = Math.abs((latMin + latMax) / 2 - (last.latMin + last.latMax) / 2) / last.latSpan;
var mLon = Math.abs((lonMin + lonMax) / 2 - (last.lonMin + last.lonMax) / 2) / last.lonSpan;
var ratio = last.latSpan / latSpan;
if (mLat < 0.14 && mLon < 0.14 && ratio > 0.84 && ratio < 1.2) return;
}
fetchDetail(latMin, latMax, lonMin, lonMax);
}
function updateBorders() {
if (!state.borders) return;
var show = state.bordersOn;
if (state.bordersAllowed) {
state.borders.material.color.setHex(0x00e676);
state.borders.material.opacity = 0.88;
} else {
state.borders.material.color.setHex(0xdfe9ff);
state.borders.material.opacity = 0.4;
}
state.borders.visible = show;
state.dirty = true;
}
function setBorders(on) {
state.bordersOn = !!on;
updateBorders();
}
function setAutoRotate(on) {
state.autoRotate = !!on;
state.lastInteract = 0;
}
function flyTo(lat, lon, opts) {
opts = opts || {};
var target = {
rx: clamp(lat * DEG, -1.35, 1.35),
ry: state.rotY + shortestDelta(state.rotY, -(lon + 90) * DEG),
zoom: opts.zoom != null ? clamp(opts.zoom, state.minZoom, state.maxZoom) : Math.min(state.zoom, 1.0)
};
state.anim = {
t0: performance.now(),
dur: opts.duration || 950,
from: { rx: state.rotX, ry: state.rotY, zoom: state.zoom },
to: target
};
state.velX = state.velY = 0;
state.dirty = true;
}
function resetView() {
state.zoom = 1;
applyZoom();
var targetRy = -(15 + 90) * DEG;
state.anim = {
t0: performance.now(),
dur: 800,
from: { rx: state.rotX, ry: state.rotY, zoom: state.zoom },
to: { rx: 26 * DEG, ry: state.rotY + shortestDelta(state.rotY, targetRy), zoom: 1 }
};
state.velX = state.velY = 0;
state.dirty = true;
}
function zoomBy(factor) {
state.zoom = clamp(state.zoom * factor, state.minZoom, state.maxZoom);
state.anim = null;
applyZoom();
state.dirty = true;
}
function clearHighlight() {
var g = state.highlightGroup;
while (g.children.length) {
var c = g.children.pop();
c.geometry.dispose();
c.material.dispose();
}
state.marker.visible = false;
state.selected = null;
clearFill();
}
var CONT_COLORS = { as: "#ffb703", eu: "#4cc9f0", af: "#ff6b35", na: "#b388ff", sa: "#2dd4bf", oc: "#ff5d8f", an: "#9aa7b2" };
function hexToRgba(hex, a) {
var h = String(hex || "#ff2eff").replace("#", "");
if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
var n = parseInt(h, 16) || 0xff2eff;
return "rgba(" + ((n >> 16) & 255) + "," + ((n >> 8) & 255) + "," + (n & 255) + "," + a + ")";
}
function clearFill() {
if (!state.fillMesh) return;
if (state.fillActive) {
state.fillCtx.clearRect(0, 0, state.fillCanvas.width, state.fillCanvas.height);
state.fillTexture.needsUpdate = true;
}
state.fillMesh.visible = false;
state.fillActive = false;
state.dirty = true;
}
function drawFill(rings, color, alpha) {
if (!state.fillMesh || !rings || !rings.length) return;
var ctx = state.fillCtx, W = state.fillCanvas.width, H = state.fillCanvas.height;
ctx.clearRect(0, 0, W, H);
var polys;
if (typeof rings[0][0] === "number") polys = [[rings]];
else if (typeof rings[0][0][0] === "number") polys = [rings];
else polys = rings;
ctx.lineJoin = "round";
ctx.fillStyle = hexToRgba(color, alpha == null ? 0.42 : alpha);
ctx.strokeStyle = hexToRgba(color, 0.95);
ctx.lineWidth = 2.2;
for (var p = 0; p < polys.length; p++) {
var poly = polys[p];
var pl = (typeof poly[0][0] === "number") ? [poly] : poly;
ctx.beginPath();
for (var r = 0; r < pl.length; r++) {
var ring = pl[r];
for (var i = 0; i < ring.length; i++) {
var x = (ring[i][0] + 180) / 360 * W;
var y = (90 - ring[i][1]) / 180 * H;
if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
}
ctx.closePath();
}
ctx.fill("nonzero");
ctx.stroke();
}
state.fillTexture.needsUpdate = true;
state.fillMesh.visible = true;
state.fillActive = true;
state.dirty = true;
}
function showCountryFill(feature) {
if (!feature || !feature.polygons) return;
drawFill(feature.polygons, "#ff3ea5", 0.4);
}
function setContinentFill(key) {
if (!state.features || !(key in CONT_COLORS)) return;
clearHighlight();
var isoMap = global.GEO_NE_TO_ISO || {};
var cref = global.GEO_COUNTRIES || {};
var polys = [];
for (var i = 0; i < state.features.length; i++) {
var f = state.features[i];
var iso = isoMap[f.name];
var c = iso ? cref[iso] : null;
if (!c && f.name === "Antarctica") c = { cont: "an" };
if (c && c.cont === key) polys = polys.concat(f.polygons);
}
if (!polys.length) return;
drawFill(polys, CONT_COLORS[key], 0.42);
}
function showTerritory(rings, color) {
clearHighlight();
drawFill(rings, color || "#ffb703", 0.5);
}
function clearRoute() {
var g = state.routeGroup;
if (!g) return;
while (g.children.length) {
var c = g.children.pop();
if (c.geometry) c.geometry.dispose();
if (c.material) c.material.dispose();
}
state.dirty = true;
}