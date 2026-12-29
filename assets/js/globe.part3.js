/* بخش 3 */
function showRoute(lat1, lon1, lat2, lon2) {
clearRoute();
var g = state.routeGroup;
if (!g) return;
var v1 = latLonToVec3(lat1, lon1, 1), v2 = latLonToVec3(lat2, lon2, 1);
var ang = v1.angleTo(v2);
var n = 96;
var pts = [];
var lift = 0.012 + Math.min(0.075, ang * 0.05);
for (var i = 0; i <= n; i++) {
var t = i / n;
var a = Math.sin((1 - t) * ang) / Math.sin(ang), b = Math.sin(t * ang) / Math.sin(ang);
if (!isFinite(a) || !isFinite(b)) { a = 1 - t; b = t; }
var x = v1.x * a + v2.x * b, y = v1.y * a + v2.y * b, z = v1.z * a + v2.z * b;
var len = Math.sqrt(x * x + y * y + z * z) || 1;
var rr = 1 + lift * Math.sin(Math.PI * t);
pts.push(new THREE.Vector3(x / len * rr, y / len * rr, z / len * rr));
}
var line = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color: 0xffd166, transparent: true, opacity: 0.95 }));
line.renderOrder = 4;
g.add(line);
var dotMat = new THREE.MeshBasicMaterial({ color: 0xffd166 });
[latLonToVec3(lat1, lon1, 1.015), latLonToVec3(lat2, lon2, 1.015)].forEach(function (p) {
var m = new THREE.Mesh(new THREE.SphereGeometry(0.014, 14, 10), dotMat);
m.position.copy(p);
m.renderOrder = 4;
g.add(m);
});
state.dirty = true;
}
function setWeatherVisible(on) {
state.wxOn = !!on;
if (state.wxMesh) { state.wxMesh.visible = state.wxOn && !!state.wxMesh.material.map; state.dirty = true; }
}
function setWeatherOverlay(url) {
var mesh = state.wxMesh;
if (!mesh) return Promise.resolve(false);
if (!url) {
mesh.visible = false;
if (mesh.material.map) { mesh.material.map.dispose(); mesh.material.map = null; mesh.material.needsUpdate = true; }
return Promise.resolve(true);
}
return new Promise(function (resolve) {
var img = new Image();
img.crossOrigin = "anonymous";
img.onload = function () {
if (state.destroyed) { resolve(false); return; }
var tex = new THREE.Texture(img);
tex.needsUpdate = true;
tex.minFilter = THREE.LinearFilter;
tex.magFilter = THREE.LinearFilter;
tex.wrapS = THREE.ClampToEdgeWrapping;
tex.wrapT = THREE.ClampToEdgeWrapping;
if (mesh.material.map) mesh.material.map.dispose();
mesh.material.map = tex;
mesh.material.needsUpdate = true;
mesh.visible = state.wxOn;
state.dirty = true;
resolve(true);
};
img.onerror = function () { resolve(false); };
img.src = url;
});
}
function highlightCountry(feature) {
var g = state.highlightGroup;
var mat = new THREE.LineBasicMaterial({ color: 0xff2eff });
var R = 1.004;
feature.polygons.forEach(function (poly) {
poly.forEach(function (ring) {
var pts = [];
for (var i = 0; i < ring.length; i++) {
var p = ring[i];
if (i > 0 && Math.abs(p[0] - ring[i - 1][0]) > 180) {
if (pts.length > 1) g.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), mat));
pts = [];
}
pts.push(latLonToVec3(p[1], p[0], R));
}
if (pts.length > 1) g.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), mat));
});
});
showCountryFill(feature);
state.marker.position.copy(latLonToVec3(feature.center.lat, feature.center.lon, 1.02));
state.marker.material.color.setHex(0xff2eff);
state.marker.visible = true;
}
function findCountryFeature(name) {
for (var i = 0; i < state.features.length; i++) {
if (state.features[i].name === name) return state.features[i];
}
return null;
}
function getCountryGeo(name) {
var f = findCountryFeature(name);
if (!f) return null;
return { name: f.name, center: f.center, bbox: f.bbox, polygons: f.polygons };
}
function countryPayload(feature) {
var fa = global.GEO_DATA.COUNTRY_FA;
var iso = global.GEO_NE_TO_ISO ? global.GEO_NE_TO_ISO[feature.name] : null;
return {
type: "country",
name: feature.name,
iso: iso || null,
fa: fa[feature.name] || feature.name,
lat: feature.center.lat,
lon: feature.center.lon,
bbox: feature.bbox
};
}
function selectCountryByName(name, opts) {
opts = opts || {};
var feature = findCountryFeature(name);
if (!feature) return false;
clearHighlight();
highlightCountry(feature);
state.selected = { type: "country", feature: feature };
if (opts.fly !== false) flyTo(feature.center.lat, feature.center.lon, { zoom: Math.min(state.zoom, 0.92) });
emitSelect(countryPayload(feature));
state.dirty = true;
return true;
}
function selectPin(pin, opts) {
opts = opts || {};
clearHighlight();
state.marker.position.copy(latLonToVec3(pin.lat, pin.lon, 1.02));
state.marker.material.color.setHex(0x2bf8f8);
state.marker.visible = true;
state.selected = { type: "pin", pin: pin };
if (opts.fly !== false) flyTo(pin.lat, pin.lon, { zoom: Math.min(state.zoom, 0.9) });
emitSelect({ type: "pin", pin: pin });
state.dirty = true;
}
function selectPoint(lat, lon) {
clearHighlight();
state.marker.position.copy(latLonToVec3(lat, lon, 1.02));
state.marker.material.color.setHex(0xdfe9ff);
state.marker.visible = true;
state.selected = { type: "point", lat: lat, lon: lon };
emitSelect({ type: "point", lat: lat, lon: lon });
state.dirty = true;
}
function emitSelect(info) { if (state.callbacks.onSelect) state.callbacks.onSelect(info); }
function emitHover(info, x, y) { if (state.callbacks.onHover) state.callbacks.onHover(info, x, y); }
function pick(clientX, clientY) {
var rect = state.canvas.getBoundingClientRect();
if (!rect.width || !rect.height) return null;
state.ndc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
state.ndc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
state.raycaster.setFromCamera(state.ndc, state.camera);
var hits = state.raycaster.intersectObject(state.globeMesh, false);
if (!hits.length) return null;
var local = state.globeGroup.worldToLocal(hits[0].point.clone());
return vec3ToLatLon(local);
}
function hitAt(clientX, clientY) {
var p = pick(clientX, clientY);
if (!p) return null;
var pin = findPin(p.lat, p.lon, 3.0);
if (pin) return { type: "pin", pin: pin };
var f = findCountry(p.lat, p.lon);
if (f) return { type: "country", feature: f };
return { type: "point", lat: p.lat, lon: p.lon };
}
function bindEvents() {
var el = state.canvas;
el.addEventListener("pointerdown", function (e) {
if (e.button !== undefined && e.button !== 0 && e.pointerType === "mouse") return;
el.setPointerCapture(e.pointerId);
state.pointers[e.pointerId] = { x: e.clientX, y: e.clientY };
var ids = Object.keys(state.pointers);
if (ids.length === 1) {
state.dragging = true;
state.moved = 0;
state.downTime = performance.now();
state.lastDX = 0; state.lastDY = 0;
state.lastPX = null; state.lastPY = null;
state.lastMoveTime = performance.now();
state.velX = state.velY = 0;
state.anim = null;
} else if (ids.length === 2) {
state.dragging = false;
var a = state.pointers[ids[0]], b = state.pointers[ids[1]];
state.pinchStart = Math.hypot(a.x - b.x, a.y - b.y);
state.pinchZoom0 = state.zoom;
}
});
el.addEventListener("pointermove", function (e) {
if (state.pointers[e.pointerId]) {
state.pointers[e.pointerId].x = e.clientX;
state.pointers[e.pointerId].y = e.clientY;
}
var ids = Object.keys(state.pointers);
if (ids.length === 2) {
var a = state.pointers[ids[0]], b = state.pointers[ids[1]];
var d = Math.hypot(a.x - b.x, a.y - b.y);
if (state.pinchStart > 0) {
state.zoom = clamp(state.pinchZoom0 * (state.pinchStart / Math.max(d, 1)), state.minZoom, state.maxZoom);
applyZoom();
}
state.dirty = true;
return;
}
if (state.dragging) {
var dx = e.clientX - (state.lastPX != null ? state.lastPX : e.clientX);
var dy = e.clientY - (state.lastPY != null ? state.lastPY : e.clientY);
state.lastPX = e.clientX; state.lastPY = e.clientY;
var sens = 0.0052;
state.rotY += dx * sens;
state.rotX = clamp(state.rotX + dy * sens, -1.35, 1.35);
state.moved += Math.abs(dx) + Math.abs(dy);
state.lastDX = dx; state.lastDY = dy;
state.lastMoveTime = performance.now();
state.lastInteract = performance.now();
emitHover(null);
state.dirty = true;
return;
}
var now = performance.now();
if (now - state.hoverTick < 70) return;
state.hoverTick = now;
var hit = hitAt(e.clientX, e.clientY);
var hover = null;
if (hit) {
if (hit.type === "pin") hover = { type: "pin", fa: hit.pin.fa, en: hit.pin.en, pin: hit.pin };
else if (hit.type === "country") {
var fa = global.GEO_DATA.COUNTRY_FA;
hover = { type: "country", fa: fa[hit.feature.name] || hit.feature.name, en: hit.feature.name, feature: hit.feature };
} else hover = { type: "point", lat: hit.lat, lon: hit.lon };
}
el.style.cursor = hover && hover.type !== "point" ? "pointer" : "grab";
emitHover(hover, e.clientX, e.clientY);
});
function endPointer(e) {
if (!state.pointers[e.pointerId]) return;
delete state.pointers[e.pointerId];
var ids = Object.keys(state.pointers);
if (ids.length === 0) {
var wasDragging = state.dragging;
state.dragging = false;
state.lastPX = null; state.lastPY = null;
state.lastInteract = performance.now();
if (wasDragging) {
var dt = performance.now() - state.lastMoveTime;
if (dt < 90 && state.moved > 4) {
state.velX = state.lastDX * 0.0052;
state.velY = state.lastDY * 0.0052;
}
var dur = performance.now() - state.downTime;
if (state.moved < 6 && dur < 600) handleClick(e.clientX, e.clientY);
}
} else {
state.pinchStart = 0;
}
}
el.addEventListener("pointerup", endPointer);
el.addEventListener("pointercancel", endPointer);
el.addEventListener("pointerleave", function () { emitHover(null); });
el.addEventListener("wheel", function (e) {
e.preventDefault();
var factor = Math.exp(clamp(e.deltaY, -120, 120) * 0.0016);
zoomBy(factor);
state.lastInteract = performance.now();
}, { passive: false });
el.addEventListener("touchstart", function (e) { if (e.touches.length > 1) e.preventDefault(); }, { passive: false });
}
function handleClick(clientX, clientY) {
var hit = hitAt(clientX, clientY);
if (!hit) { clearHighlight(); emitSelect(null); state.dirty = true; return; }
if (hit.type === "pin") selectPin(hit.pin, { fly: false });
else if (hit.type === "country") {
clearHighlight();
highlightCountry(hit.feature);
state.selected = { type: "country", feature: hit.feature };
emitSelect(countryPayload(hit.feature));
state.dirty = true;
} else selectPoint(hit.lat, hit.lon);
}
var lastFrame = 0;
function tick(now) {
if (state.destroyed) return;
state.raf = requestAnimationFrame(tick);
var dt = Math.min(50, now - (lastFrame || now));
lastFrame = now;
var needs = state.dirty;
if (state.anim) {
var a = state.anim;
var t = clamp((now - a.t0) / a.dur, 0, 1);
var e = easeInOut(t);
state.rotX = a.from.rx + (a.to.rx - a.from.rx) * e;
state.rotY = a.from.ry + (a.to.ry - a.from.ry) * e;
state.zoom = a.from.zoom + (a.to.zoom - a.from.zoom) * e;
applyZoom();
needs = true;
if (t >= 1) { state.anim = null; state.lastInteract = now; }
} else if (!state.dragging) {
if (Math.abs(state.velX) > 0.00012 || Math.abs(state.velY) > 0.00012) {
state.rotY += state.velX;
state.rotX = clamp(state.rotX + state.velY, -1.35, 1.35);
var decay = Math.pow(0.92, dt / 16.67);
state.velX *= decay; state.velY *= decay;
needs = true;
} else if (state.autoRotate && state.zoom > 0.82 && now - state.lastInteract > 1800 && Object.keys(state.pointers).length === 0) {
state.rotY += 0.00022 * dt;
needs = true;
}
}
updateDetail(now);
state.globeGroup.rotation.x = state.rotX;
state.globeGroup.rotation.y = state.rotY;
if (state.labelContainer) state.globeGroup.updateMatrixWorld();
if (state.labelsOn && state.labelContainer && state.labels.length) {
var _w = state.worldW, _h = state.worldH;
var _cam = state.camera;
function _labVisible(type, zoom) {
if (type === "natural") return zoom < 1.15;
if (type === "country") return zoom < 0.82;
if (type === "capital") return zoom < 0.62;
if (type === "city") return zoom < 0.48;
return true;
}
for (var li = 0; li < state.labels.length; li++) {
var L = state.labels[li];
var show = _labVisible(L.type, state.zoom);
if (show) {
var pw = latLonToVec3(L.lat, L.lon, 1.012).clone();
pw.applyMatrix4(state.globeGroup.matrixWorld);
if (pw.dot(_cam.position) <= 0) { L.el.style.display = "none"; continue; }
var vv = pw.clone();
vv.project(_cam);
if (vv.z <= 1 && vv.z >= -1) {
var sx = (vv.x * 0.5 + 0.5) * _w;
var sy = (-vv.y * 0.5 + 0.5) * _h;
if (sx >= -30 && sx <= _w + 30 && sy >= -15 && sy <= _h + 15) {
L.el.style.transform = "translate(" + sx.toFixed(1) + "px," + sy.toFixed(1) + "px) translate(-50%,-50%)";
L.el.style.display = "";
continue;
}
}
}
L.el.style.display = "none";
}
}
if (needs || state.dirty) {
if (state.marker && state.marker.visible) state.marker.scale.setScalar(clamp(state.camDist * 0.5, 0.4, 1));
state.renderer.render(state.scene, state.camera);
state.dirty = false;
}
}
function init(opts) {
state.canvas = opts.canvas;
state.stage = opts.stage;
state.callbacks = {
onSelect: opts.onSelect || null,
onHover: opts.onHover || null,
onReady: opts.onReady || null,
onError: opts.onError || null
};
try {
state.renderer = new THREE.WebGLRenderer({ canvas: state.canvas, antialias: true, alpha: true, powerPreference: "high-performance" });
} catch (err) {
return Promise.reject(new Error("webgl"));
}
state.texAniso = Math.min(16, state.renderer.capabilities.getMaxAnisotropy());
var loader = new THREE.TextureLoader();
return Promise.all([
loadTexture(loader, DAY, state.renderer),
loadTexture(loader, NIGHT, state.renderer),
loadTexture(loader, DARK, state.renderer),
loadTexture(loader, TOPO, state.renderer),
loadTexture(loader, WATER, state.renderer),
loadJSON(COUNTRIES)
]).then(function (res) {
try {
buildScene({ day: res[0], night: res[1], dark: res[2], topo: res[3], water: res[4] }, res[5]);
} catch (err) {
throw new Error("scene");
}
resize();
applyZoom();
bindEvents();
state.ready = true;
state.lastInteract = performance.now() - 5000;
if (window.ResizeObserver) {
state._ro = new ResizeObserver(function () { resize(); });
state._ro.observe(state.stage);
} else {
state._onResize = function () { resize(); };
window.addEventListener("resize", state._onResize);
}
state.globeGroup.rotation.x = state.rotX;
state.globeGroup.rotation.y = state.rotY;
state.renderer.render(state.scene, state.camera);
state.raf = requestAnimationFrame(tick);
if (opts.onReady) opts.onReady();
});
}
function destroy() {
state.destroyed = true;
cancelAnimationFrame(state.raf);
if (state._ro) state._ro.disconnect();
if (state._onResize) window.removeEventListener("resize", state._onResize);
if (state.labelContainer && state.labelContainer.parentNode) state.labelContainer.parentNode.removeChild(state.labelContainer);
state.labelContainer = null;
}