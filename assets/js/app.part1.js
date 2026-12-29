(function () {
"use strict";
var D = window.GEO_DATA;
var C = window.GEO_COUNTRIES || {};
var N2I = window.GEO_NE_TO_ISO || {};
var CONT = window.GEO_CONTINENTS || [{ key: "all", fa: "همه" }];
var FLAG_NOTES = window.GEO_FLAG_NOTES || {};
var FLAG_FAMILIES = window.GEO_FLAG_FAMILIES || [];
var ECON = window.GEO_ECON || {};
var CAPS = window.GEO_CAPS || {};
var HIST = window.GEO_HISTORY || {};
var $ = function (sel, root) { return (root || document).querySelector(sel); };
var $$ = function (sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); };
var FA_DIGITS = "۰۱۲۳۴۵۶۷۸۹";
var state = {
layer: "natural",
bordersOn: false,
autoRotate: true,
recordTab: D.RECORD_TABS[0].key,
globeReady: false,
sheetKind: null,
sheetToken: 0,
flagModalIso: null,
wxKind: "temp",
contFill: null
};
function toEnDigits(s) {
return String(s).replace(/[۰-۹]/g, function (c) { return String("۰۱۲۳۴۵۶۷۸۹".indexOf(c)); })
.replace(/[٠-٩]/g, function (c) { return String("٠١٢٣٤٥٦٧٨٩".indexOf(c)); });
}
function toFaDigits(s) {
return String(s).replace(/[0-9]/g, function (c) { return FA_DIGITS[+c]; });
}
function normalize(s) {
return toEnDigits(s || "")
.toLowerCase()
.replace(/[\u064B-\u065F\u0670\u200c\u200d]/g, " ")
.replace(/ي/g, "ی").replace(/ك/g, "ک").replace(/ى/g, "ی").replace(/ة/g, "ه").replace(/أ|إ|آ/g, "ا")
.replace(/[’']/g, "")
.normalize("NFD").replace(/[\u0300-\u036f]/g, "")
.replace(/\s+/g, " ")
.trim();
}
function esc(s) {
return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
});
}
function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
function fmtCoords(lat, lon) {
var ns = lat >= 0 ? "N" : "S";
var ew = lon >= 0 ? "E" : "W";
return Math.abs(lat).toFixed(2) + "° " + ns + " · " + Math.abs(lon).toFixed(2) + "° " + ew;
}
function fmtNum(n) {
if (n == null || isNaN(n)) return "—";
n = +n;
if (n <= 0) return "—";
if (n >= 1000) return toFaDigits(Math.round(n).toLocaleString("en-US").replace(/,/g, "٬"));
return toFaDigits(n.toFixed(n < 10 ? 1 : 0));
}
function flagUrl(iso) { return "assets/flags/" + String(iso || "").toLowerCase() + ".png"; }
function contFa(key) {
for (var i = 0; i < CONT.length; i++) if (CONT[i].key === key) return CONT[i].fa;
return "";
}
function fmtUsd(n) {
if (n == null || isNaN(n) || n <= 0) return "";
n = +n;
if (n >= 1e12) return toFaDigits((n / 1e12).toFixed(2)) + " تریلیون دلار";
if (n >= 1e9) return toFaDigits((n / 1e9).toFixed(1)) + " میلیارد دلار";
if (n >= 1e6) return toFaDigits(Math.round(n / 1e6).toLocaleString("en-US").replace(/,/g, "٬")) + " میلیون دلار";
return toFaDigits(Math.round(n).toLocaleString("en-US").replace(/,/g, "٬")) + " دلار";
}
function fmtPct(v) {
if (v == null || isNaN(v)) return "";
return toFaDigits(Number(v).toFixed(1)) + "٪";
}
function econFacts(c) {
var e = c ? ECON[c.iso3] : null;
if (!e) return "";
var out = "";
if (e.g != null) out += factHtml("تولید ناخالص داخلی" + (e.y ? " (" + toFaDigits(e.y) + ")" : ""), fmtUsd(e.g * 1e6));
if (e.p != null) out += factHtml("سرانهٔ تولید ناخالص", fmtUsd(e.p));
if (e.r != null) out += factHtml("رشد اقتصادی", fmtPct(e.r));
if (e.i != null) out += factHtml("نرخ تورم", fmtPct(e.i));
if (e.u != null) out += factHtml("نرخ بیکاری", fmtPct(e.u));
return out;
}
var wxCache = {};
var WMO = { 0: "صاف", 1: "کمی ابری", 2: "نیمه‌ابری", 3: "ابری", 45: "مه", 48: "مه یخ‌زده", 51: "رطوبت سبک", 53: "رطوبت", 55: "رطوبت شدید", 61: "باران سبک", 63: "باران", 65: "باران شدید", 71: "برف سبک", 73: "برف", 75: "برف سنگین", 80: "رگبار", 81: "رگبار شدید", 82: "رگبار بسیار شدید", 95: "توفان تندری", 96: "توفان با تگرگ", 99: "توفان شدید با تگرگ" };
function wxDesc(code) {
code = +code;
if (WMO[code]) return WMO[code];
if (code >= 51 && code <= 57) return "رطوبت" ;
if (code >= 61 && code <= 67) return "باران";
if (code >= 71 && code <= 77) return "برف";
if (code >= 80 && code <= 82) return "رگبار";
if (code >= 95) return "توفان تندری";
return "";
}
function fetchWeather(lat, lon) {
var key = (+lat).toFixed(1) + "," + (+lon).toFixed(1);
if (!wxCache[key]) {
var url = "https://api.open-meteo.com/v1/forecast?latitude=" + (+lat).toFixed(3) + "&longitude=" + (+lon).toFixed(3) +
"&current=temperature_2m,relative_humidity_2m,weather_code,wind_speed_10m";
wxCache[key] = fetch(url).then(function (r) { return r.ok ? r.json() : null; }).then(function (j) {
var cu = j && j.current;
if (!cu) return null;
return { t: cu.temperature_2m, hum: cu.relative_humidity_2m, wind: cu.wind_speed_10m, code: cu.weather_code };
}).catch(function () { return null; });
}
return wxCache[key];
}
function addWeatherFact(lat, lon, token) {
var box = document.createElement("div");
box.className = "fact is-wide is-wx";
box.innerHTML = '<b>آب و هوای فعلی</b><span>در حال خواندن…</span>';
sheetFacts.appendChild(box);
fetchWeather(lat, lon).then(function (w) {
if (token != null && token !== state.sheetToken) return;
var sp = box.querySelector("span");
if (!sp) return;
if (!w) { box.parentNode && box.parentNode.removeChild(box); return; }
var parts = [];
if (w.t != null) parts.push(toFaDigits(Number(w.t).toFixed(1)) + "°C");
if (wxDesc(w.code)) parts.push(wxDesc(w.code));
if (w.hum != null) parts.push("رطوبت " + toFaDigits(Math.round(w.hum)) + "٪");
if (w.wind != null) parts.push("باد " + toFaDigits(Math.round(w.wind)) + " کیلومتر بر ساعت");
sp.textContent = parts.join(" · ");
});
}
function countryName(iso3) {
for (var k in C) if (C[k].iso3 === iso3) return C[k].fa;
return "";
}
function scrollToStage() {
var stage = $("#stage");
if (stage && stage.scrollIntoView) stage.scrollIntoView({ behavior: "smooth", block: "center" });
}
var themeBtn = $("#themeBtn"), metaTheme = $("#metaTheme");
function applyTheme(t, save) {
document.documentElement.setAttribute("data-theme", t);
if (save) { try { localStorage.setItem("geoatlas-theme", t); } catch (e) {} }
if (metaTheme) metaTheme.setAttribute("content", t === "dark" ? "#07090b" : "#f7f7f7");
if (themeBtn) {
themeBtn.textContent = t === "dark" ? "☀" : "☾";
themeBtn.title = t === "dark" ? "حالت روشن" : "حالت تاریک";
themeBtn.setAttribute("aria-pressed", t === "dark" ? "true" : "false");
themeBtn.setAttribute("aria-label", t === "dark" ? "رفتن به حالت روشن" : "رفتن به حالت تاریک");
}
}
applyTheme(document.documentElement.getAttribute("data-theme") === "dark" ? "dark" : "light", false);
if (themeBtn) themeBtn.addEventListener("click", function () {
applyTheme(document.documentElement.getAttribute("data-theme") === "dark" ? "light" : "dark", true);
});
var layerBar = $("#layerBar");
var layerCards = $$(".layer-card");
var legendEl = $("#legend");
var noteEl = $("#layerNote");
var btnBorders = $("#btnBorders");
var WX_DEF = {
fa: "آب و هوا", en: "WEATHER", icon: "☁",
desc: "نقشهٔ آب‌وهوای امروز: دمای سطح خشکی‌ها و بارش از تصاویر ماهواره‌ای ناسا روی کره.",
note: "تصاویر ماهواره‌ای ناسا (GIBS): دمای سطح خشکی و بارش. تصویر ممکن است مربوط به یکی دو روز پیش باشد. آب‌وهوای زندهٔ هر کشور و نقطه در کارت آن نمایش داده می‌شود.",
borders: false, legend: []
};
var wxLoaded = null;
function wxUrl(kind) {
var d = new Date(Date.now() - 2 * 86400000);
var ds = d.toISOString().slice(0, 10);
return "https://gibs.earthdata.nasa.gov/wms/epsg4326/best/wms.cgi?SERVICE=WMS&REQUEST=GetMap&VERSION=1.3.0&LAYERS=" +
(kind === "rain" ? "IMERG_Precipitation_Rate" : "MODIS_Aqua_Land_Surface_Temp_Day") +
"&FORMAT=image/png&TRANSPARENT=TRUE&WIDTH=2048&HEIGHT=1024&BBOX=-180,-90,180,90&CRS=EPSG:4326&TIME=" + ds;
}
function loadWeatherOverlay(force) {
if (!state.globeReady) return;
var kind = state.wxKind || "temp";
window.GeoGlobe.setWeatherVisible(true);
if (!force && wxLoaded === kind) return;
wxLoaded = kind;
var wl = $("#wxStatus"); if (wl) wl.textContent = "در حال بارگذاری تصویر ماهواره‌ای…";
window.GeoGlobe.setWeatherOverlay(wxUrl(kind)).then(function (ok) {
if (state.layer !== "weather" || (state.wxKind || "temp") !== kind) return;
var s = $("#wxStatus");
if (!s) return;
s.textContent = ok ? "" : "تصویر این روز در دسترس نیست؛ کمی بعد دوباره امتحان کن.";
});
}
function renderWeatherLegend() {
if (!legendEl) return;
legendEl.innerHTML =
'<span class="wx-switch"><button type="button" data-wx="temp" class="' + (state.wxKind !== "rain" ? "is-on" : "") + '">دما</button>' +
'<button type="button" data-wx="rain" class="' + (state.wxKind === "rain" ? "is-on" : "") + '">بارش</button></span>' +
(state.wxKind === "rain"
? '<span><b style="background:#a7f3d0"></b>بارش سبک</span><span><b style="background:#22c55e"></b>بارش</span><span><b style="background:#1d4ed8"></b>بارش شدید</span>'
: '<span><b style="background:#3b82f6"></b>سرد</span><span><b style="background:#22c55e"></b>معتدل</span><span><b style="background:#facc15"></b>گرم</span><span><b style="background:#dc2626"></b>بسیار گرم</span>') +
'<span class="wx-status" id="wxStatus"></span>';
legendEl.hidden = false;
$$("[data-wx]", legendEl).forEach(function (b) {
b.addEventListener("click", function () {
state.wxKind = b.getAttribute("data-wx");
renderWeatherLegend();
loadWeatherOverlay(true);
});
});
}
function buildLayerBar() {
D.LAYER_ORDER.forEach(function (key) {
var def = D.LAYERS[key];
var b = document.createElement("button");
b.type = "button";
b.className = "layer-chip" + (key === state.layer ? " is-active" : "");
b.setAttribute("data-layer", key);
b.setAttribute("aria-pressed", key === state.layer ? "true" : "false");
b.innerHTML = '<span class="ch-ic" aria-hidden="true">' + def.icon + '</span>' + def.fa;
b.addEventListener("click", function () { setLayer(key); });
layerBar.appendChild(b);
});
var wb = document.createElement("button");
wb.type = "button";
wb.className = "layer-chip";
wb.setAttribute("data-layer", "weather");
wb.setAttribute("aria-pressed", "false");
wb.innerHTML = '<span class="ch-ic" aria-hidden="true">' + WX_DEF.icon + '</span>' + WX_DEF.fa;
wb.addEventListener("click", function () { setLayer("weather"); });
layerBar.appendChild(wb);
}
function renderLegend(key) {
var def = key === "weather" ? WX_DEF : D.LAYERS[key];
if (key === "weather") { renderWeatherLegend(); return; }
if (!def.legend || !def.legend.length) { legendEl.hidden = true; legendEl.innerHTML = ""; return; }
legendEl.innerHTML = def.legend.map(function (l) {
return '<span><b style="background:' + l.color + '"></b>' + l.label + "</span>";
}).join("");
legendEl.hidden = false;
}
function setLayer(key) {
var def = key === "weather" ? WX_DEF : D.LAYERS[key];
if (!def) return;
state.layer = key;
state.bordersOn = !!def.borders;
$$(".layer-chip", layerBar).forEach(function (b) {
var on = b.getAttribute("data-layer") === key;
b.classList.toggle("is-active", on);
b.setAttribute("aria-pressed", on ? "true" : "false");
});
layerCards.forEach(function (c) { c.classList.toggle("is-active", c.getAttribute("data-layer") === key); });
renderLegend(key);
noteEl.textContent = def.note;
updateBordersBtn();
if (state.globeReady) {
if (key === "weather") {
window.GeoGlobe.setLayer("night");
window.GeoGlobe.setBorders(false);
loadWeatherOverlay(false);
} else {
if (window.GeoGlobe.setWeatherVisible) window.GeoGlobe.setWeatherVisible(false);
window.GeoGlobe.setLayer(key);
window.GeoGlobe.setBorders(state.bordersOn);
}
}
}
function updateBordersBtn() {
btnBorders.classList.toggle("is-on", state.bordersOn);
btnBorders.setAttribute("aria-pressed", state.bordersOn ? "true" : "false");
}
layerCards.forEach(function (c) {
c.addEventListener("click", function (e) {
setLayer(c.getAttribute("data-layer"));
scrollToStage();
e.preventDefault();
});
});
var wikiCache = {};
function wikiQuery(lang, title) {
var api = "https://" + lang + ".wikipedia.org/w/api.php?action=query&format=json&origin=*&redirects=1" +
"&prop=extracts|pageimages&exintro=1&explaintext=1&piprop=thumbnail&pithumbsize=1280&titles=" + encodeURIComponent(title);
var ctrl = window.AbortController ? new AbortController() : null;
var timer = setTimeout(function () { if (ctrl) { try { ctrl.abort(); } catch (e) {} } }, 7000);
return fetch(api, ctrl ? { signal: ctrl.signal } : {}).then(function (r) {
if (!r.ok) return null;
return r.json();
}).then(function (j) {
clearTimeout(timer);
if (!j || !j.query || !j.query.pages) return null;
var pages = j.query.pages, res = null;
for (var id in pages) {
var p = pages[id];
if (p && p.missing === undefined && p.extract) {
res = {
text: String(p.extract).replace(/\s+/g, " ").trim(),
image: p.thumbnail && p.thumbnail.source ? p.thumbnail.source : "",
original: p.original && p.original.source ? p.original.source : "",
title: p.title || title
};
}
}
return res;
}).catch(function () { clearTimeout(timer); return null; });
}
function wikiSearchTitle(lang, q) {
var api = "https://" + lang + ".wikipedia.org/w/api.php?action=query&format=json&origin=*&list=search&srlimit=1&srnamespace=0&srsearch=" + encodeURIComponent(q);
return fetch(api).then(function (r) { return r.ok ? r.json() : null; }).then(function (j) {
var hit = j && j.query && j.query.search && j.query.search[0];
return hit ? hit.title : "";
}).catch(function () { return ""; });
}
function fetchWiki(lang, title) {
var key = lang + "|" + title;
if (!wikiCache[key]) {
wikiCache[key] = wikiQuery(lang, title).then(function (res) {
if (res) return res;
return wikiSearchTitle(lang, title).then(function (t2) {
if (!t2 || t2 === title) return null;
return wikiQuery(lang, t2);
});
}).catch(function () { return null; });
}
return wikiCache[key];
}
function shortText(s, max) {
s = String(s || "").trim();
if (s.length <= max) return s;
var cut = s.slice(0, max);
var sp = cut.lastIndexOf(" ");
if (sp > max * 0.6) cut = cut.slice(0, sp);
return cut.replace(/[،,.;؛:]+$/, "") + "…";
}
var sheet = $("#sheet"), sheetFlag = $("#sheetFlag"), sheetKind = $("#sheetKind"), sheetTitle = $("#sheetTitle"),
sheetEn = $("#sheetEn"), sheetBadges = $("#sheetBadges"), sheetFacts = $("#sheetFacts"),
sheetDesc = $("#sheetDesc"), sheetGallery = $("#sheetGallery"), sheetActions = $("#sheetActions");
var stage = $("#stage");
function openSheet() {
sheet.hidden = false;
stage.classList.add("has-sheet");
}