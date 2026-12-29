/* بخش 6 */
function openHistory(iso, idx) {
var list = HIST[iso];
if (!list || !list.length) return;
var c = C[iso] || { fa: iso, en: iso };
closeHistory();
if (cmpEl) closeCompare();
if (countryPageEl) closeCountryPage();
var el = document.createElement("div");
el.className = "hist";
el.id = "histPanel";
el.setAttribute("role", "dialog");
el.setAttribute("aria-label", "قلمروهای تاریخی " + c.fa);
el.innerHTML =
'<div class="hist-inner">' +
'<button type="button" class="hist-close" aria-label="بستن پنل قلمروهای تاریخی">×</button>' +
'<div class="hist-head"><span class="mono">HISTORY / قلمروهای تاریخی</span><h3>' + esc(c.fa) + '</h3></div>' +
'<div class="hist-eras" id="histEras">' + list.map(function (e, i) {
return '<button type="button" class="hist-era" data-i="' + i + '">' +
(e.fl ? '<img src="' + esc(e.fl) + '" alt="" loading="lazy">' : '<span class="era-tile" style="background:' + esc(e.c) + '">' + esc(e.f.slice(0, 1)) + '</span>') +
'<span><b>' + esc(e.f) + '</b><small>' + esc(e.p) + '</small></span></button>';
}).join("") + '</div>' +
'<div class="hist-body" id="histBody"></div>' +
'</div>';
document.body.appendChild(el);
histEl = el; histIso = iso;
$(".hist-close", el).addEventListener("click", closeHistory);
$$(".hist-era", el).forEach(function (b) {
b.addEventListener("click", function () { selectHistoryEra(iso, +b.getAttribute("data-i")); });
});
scrollToStage();
selectHistoryEra(iso, idx || 0);
}
function selectHistoryEra(iso, idx) {
var list = HIST[iso];
if (!list || !histEl || histIso !== iso) return;
idx = clamp(idx || 0, 0, list.length - 1);
histIdx = idx;
var e = list[idx];
$$(".hist-era", histEl).forEach(function (b) { b.classList.toggle("is-active", +b.getAttribute("data-i") === idx); });
var body = $("#histBody", histEl);
body.innerHTML =
'<div class="hist-main">' +
'<div class="hist-flag">' + (e.fl ? '<img src="' + esc(e.fl) + '" alt="پرچم ' + esc(e.f) + '">' : '<span class="era-tile" style="background:' + esc(e.c) + '">' + esc(e.f.slice(0, 1)) + '</span>') + '</div>' +
'<div class="hist-txt">' +
'<h4>' + esc(e.f) + ' <small dir="ltr">' + esc(e.e) + '</small></h4>' +
'<p class="hist-period">' + esc(e.p) + '</p>' +
'<p class="hist-color"><i style="background:' + esc(e.c) + '"></i>رنگ قلمرو: <span dir="ltr">' + esc(e.c) + '</span></p>' +
'<p class="hist-note">قلمرو این دوره روی کره با همین رنگ نشان داده شد. مرزها تقریبی و آموزشی است.</p>' +
'</div>' +
'</div>' +
'<div class="hist-imgs" id="histImgs"><p class="cpage-loading">در حال بارگذاری تصاویر این دوره از ویکی‌پدیا…</p></div>';
if (state.globeReady && window.GeoGlobe.showTerritory) {
window.GeoGlobe.showTerritory(e.poly, e.c);
var cz = eraCenterZoom(e);
window.GeoGlobe.flyTo(cz.lat, cz.lon, { zoom: cz.zoom });
}
var token = ++histToken;
var imgs = $("#histImgs", body);
var title = e.w || e.e;
if (!title) { imgs.innerHTML = ""; return; }
Promise.all([fetchWiki("en", title), fetchMediaList(title)]).then(function (res) {
if (token !== histToken || !imgs.isConnected) return;
var wiki = res[0], items = res[1] || [];
var picks = [];
function add(url, full, cap) {
if (!url || picks.length >= 2) return;
for (var i = 0; i < picks.length; i++) if (picks[i].src === url) return;
picks.push({ src: url, full: full || url, cap: cap || e.f });
}
if (wiki && wiki.image && !/flag|coat|emblem|seal|logo|map|locator|orthographic/i.test(wiki.image)) add(wiki.image, wiki.original || wiki.image, "تصویری از دورهٔ " + e.f);
var good = items.filter(function (it) {
if (it.type !== "image") return false;
var t = (it.title || "").toLowerCase();
if (/flag|emblem|coat|map|location|orthographic|logo|seal|insignia|signature|icon|symbol|wikimedia|commons|edit|arrow|question/i.test(t)) return false;
return true;
});
for (var g = 0; g < good.length && picks.length < 2; g++) {
var it = good[g];
var cap = (it.caption && it.caption.text) ? it.caption.text : cleanTitle(it.title);
add(mediaSrc(it), mediaFull(it), cap);
}
if (!picks.length) { imgs.innerHTML = ""; return; }
imgs.innerHTML = '<h5>تصاویر دورهٔ ' + esc(e.f) + ' <small>از ویکی‌پدیای انگلیسی</small></h5><div class="hist-gal">' + picks.map(function (p, i) {
return '<button type="button" class="cpage-shot" data-i="' + i + '"><img src="' + esc(p.src) + '" alt="' + esc(p.cap) + '" loading="lazy" decoding="async"><span>' + esc(p.cap) + '</span></button>';
}).join("") + '</div>';
$$(".cpage-shot", imgs).forEach(function (b) {
b.addEventListener("click", function () { var p = picks[+b.getAttribute("data-i")]; openLightbox(p.full, p.cap); });
});
}).catch(function () { if (token === histToken && imgs.isConnected) imgs.innerHTML = ""; });
}
var CONT_FILL_COLORS = { as: "#ffb703", eu: "#4cc9f0", af: "#ff6b35", na: "#b388ff", sa: "#2dd4bf", oc: "#ff5d8f", an: "#9aa7b2" };
function buildContBar() {
if (!stage || $("#contBar", stage)) return;
var bar = document.createElement("div");
bar.className = "cont-bar";
bar.id = "contBar";
bar.setAttribute("role", "group");
bar.setAttribute("aria-label", "رنگ‌آمیزی قاره‌ها روی کره");
bar.innerHTML = '<span class="cont-title">قاره:</span>' + CONT.filter(function (c) { return c.key !== "all"; }).map(function (c) {
return '<button type="button" class="cont-chip" data-cont="' + c.key + '" aria-pressed="false"><i style="background:' + (CONT_FILL_COLORS[c.key] || "#ccc") + '"></i>' + esc(c.fa) + '</button>';
}).join("");
stage.appendChild(bar);
$$(".cont-chip", bar).forEach(function (b) {
b.addEventListener("click", function () {
var key = b.getAttribute("data-cont");
if (!state.globeReady || !window.GeoGlobe.setContinentFill) return;
if (state.contFill === key) { state.contFill = null; window.GeoGlobe.clearSelection(); }
else { state.contFill = key; window.GeoGlobe.setContinentFill(key); }
syncContChips();
});
});
}
function syncContChips() {
$$(".cont-chip", stage).forEach(function (b) {
var on = b.getAttribute("data-cont") === state.contFill;
b.classList.toggle("is-active", on);
b.setAttribute("aria-pressed", on ? "true" : "false");
});
}
function addWeatherCard() {
var wrap = $("#layerCards");
if (!wrap || $('.layer-card[data-layer="weather"]', wrap)) return;
var card = document.createElement("article");
card.className = "layer-card";
card.setAttribute("data-layer", "weather");
card.innerHTML = '<div class="lc-top"><span class="lc-icon" aria-hidden="true">☁</span><span class="mono lc-no">07</span></div>' +
'<h3>نقشهٔ آب و هوا</h3><span class="mono lc-en" dir="ltr">WEATHER</span>' +
'<p>دمای سطح خشکی‌ها و بارش امروز از تصاویر ماهواره‌ای ناسا روی کره؛ با کلیک روی کشورها و نقطه‌ها، آب‌وهوای زندهٔ همان‌جا را هم در کارتشان می‌بینی.</p>' +
'<button type="button" class="text-link" data-layer="weather">نمایش روی کره <span>←</span></button>';
wrap.appendChild(card);
layerCards.push(card);
card.addEventListener("click", function (e) { setLayer("weather"); scrollToStage(); e.preventDefault(); });
}
function addCompareBtn() {
var ctl = $(".stage-controls");
if (!ctl || $("#btnCompare", ctl)) return;
var b = document.createElement("button");
b.type = "button";
b.id = "btnCompare";
b.className = "ctl";
b.title = "مقایسه و فاصلهٔ دو کشور";
b.setAttribute("aria-label", "مقایسه و فاصلهٔ دو کشور");
b.textContent = "⇄";
ctl.insertBefore(b, ctl.firstChild);
b.addEventListener("click", function () { openCompare(); });
}
document.addEventListener("keydown", function (e) {
if (e.key !== "Escape") return;
if (!lightbox.hidden) closeLightbox();
else if (!flagModal.hidden) closeFlagModal();
else if (cmpEl) closeCompare();
else if (histEl) closeHistory();
else if (countryPageEl) closeCountryPage();
else if (!sheet.hidden) closeSheet(true);
else if (menu.classList.contains("open")) { menu.classList.remove("open"); menuBtn.setAttribute("aria-expanded", "false"); }
});
var menuBtn = $("#menuBtn"), menu = $("#menu");
menuBtn.addEventListener("click", function () {
var open = menu.classList.toggle("open");
menuBtn.setAttribute("aria-expanded", open ? "true" : "false");
});
$$("a", menu).forEach(function (a) {
a.addEventListener("click", function () { menu.classList.remove("open"); menuBtn.setAttribute("aria-expanded", "false"); });
});
var bar = $(".progress i");
function onScroll() {
var h = document.documentElement;
var max = h.scrollHeight - h.clientHeight;
var p = max > 0 ? h.scrollTop / max : 0;
if (bar) bar.style.transform = "scaleX(" + p + ")";
}
window.addEventListener("scroll", onScroll, { passive: true });
onScroll();
function boot() {
buildLayerBar();
addWeatherCard();
buildContBar();
addCompareBtn();
buildSearchIndex();
buildFlagList();
renderFlagFamilies();
renderFlagFilters();
renderFlagGrid();
renderRecordTabs();
renderRecordList();
setLayer("natural");
var loading = $("#stageLoading"), fallback = $("#stageFallback");
var stageHint = $("#stageHint");
if (!window.GeoGlobe || !window.THREE || !window.topojson) {
loading.classList.add("is-hidden");
fallback.hidden = false;
return;
}
window.GeoGlobe.init({
canvas: $("#globeCanvas"),
stage: stage,
onSelect: function (info) { handleSelect(info); },
onHover: function (info, x, y) { showTooltip(info, x, y); },
onReady: function () {
state.globeReady = true;
loading.classList.add("is-hidden");
window.GeoGlobe.setLayer(state.layer);
window.GeoGlobe.setBorders(state.bordersOn);
window.GeoGlobe.setAutoRotate(state.autoRotate);
}
}).catch(function () {
loading.classList.add("is-hidden");
fallback.hidden = false;
});
if (stageHint) {
var hideHint = function () { stageHint.classList.add("is-hidden"); };
stage.addEventListener("pointerdown", hideHint, { once: true });
stage.addEventListener("wheel", hideHint, { once: true, passive: true });
}
}
if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
else boot();
if ("serviceWorker" in navigator && location.protocol === "https:") {
window.addEventListener("load", function () {
navigator.serviceWorker.register("sw.js").catch(function () {});
});
}
window.GeoApp = { focusCountry: focusCountry, flagUrl: flagUrl, normalize: normalize, toFaDigits: toFaDigits, openCompare: openCompare, openHistory: openHistory, setLayer: setLayer };
})();