/* بخش 3 */
var hist = HIST[iso] || [];
var histHtml = "";
if (hist.length) {
histHtml = '<section class="cpage-block"><h2>قلمروهای تاریخی</h2>' +
'<p class="cpage-hint">روی هر دوره بزن تا قلمروش روی کرهٔ زمین با رنگ همان دوره نشان داده شود؛ نام دوره، پرچم و تصاویرش را هم پایین کره می‌بینی.</p>' +
'<div class="cpage-eras">' + hist.map(function (e, i) {
return '<button type="button" class="era-card" data-era="' + i + '">' +
(e.fl ? '<img src="' + esc(e.fl) + '" alt="پرچم ' + esc(e.f) + '" loading="lazy">' : '<span class="era-tile" style="background:' + esc(e.c) + '">' + esc(e.f.slice(0, 1)) + '</span>') +
'<span class="era-txt"><strong>' + esc(e.f) + '</strong><small>' + esc(e.p) + '</small><small class="era-col"><i style="background:' + esc(e.c) + '"></i>رنگ قلمرو</small></span></button>';
}).join("") + '</div></section>';
}
var el = document.createElement("div");
el.className = "cpage";
el.innerHTML =
'<button type="button" class="cpage-close" aria-label="بستن">×</button>' +
'<div class="cpage-inner">' +
'<header class="cpage-head">' +
'<img class="cpage-flag" src="' + flagUrl(iso) + '" alt="پرچم ' + esc(name) + '">' +
'<div class="cpage-head-text">' +
'<span class="cpage-kind mono">COUNTRY / کشور</span>' +
'<h1>' + esc(name) + '</h1>' +
'<p class="cpage-en mono" dir="ltr">' + esc(c.en) + ' · ' + esc(c.iso3) + '</p>' +
'<div class="cpage-badges">' + badges.map(function (b) { return "<span>" + esc(b) + "</span>"; }).join("") + '</div>' +
'</div>' +
'</header>' +
'<section class="cpage-block"><h2>مشخصات</h2><div class="cpage-facts">' + facts + '</div></section>' +
'<section class="cpage-block"><h2>دربارهٔ ' + esc(name) + '</h2><p class="cpage-desc is-loading" id="cpageDesc">در حال خواندن از ویکی‌پدیای فارسی…</p></section>' +
'<section class="cpage-block"><h2>تصاویر</h2><div class="cpage-gallery" id="cpageGallery"></div></section>' +
'<section class="cpage-block"><h2>فرهنگ و مردم</h2><div class="cul-grid" id="cpageCulture"><p class="cpage-loading">در حال خواندن فرهنگ، غذاها، جشن‌ها و دین از ویکی‌پدیای فارسی…</p></div></section>' +
histHtml +
'<section class="cpage-block"><h2>پرچم‌های تاریخی</h2><div class="cpage-flags" id="cpageFlags"></div></section>' +
'<div class="cpage-links">' +
'<a class="btn btn-ghost btn-sm" href="https://fa.wikipedia.org/wiki/' + encodeURIComponent(name) + '" target="_blank" rel="noopener">صفحهٔ ویکی‌پدیا ↗</a>' +
'<button type="button" class="btn btn-ghost btn-sm" data-act="fly2">پرواز روی کره</button>' +
'</div>' +
'</div>';
document.body.appendChild(el);
countryPageEl = el;
document.body.style.overflow = "hidden";
var gal = el.querySelector("#cpageGallery");
for (var s = 0; s < 4; s++) { var sk = document.createElement("div"); sk.className = "cpage-skel"; gal.appendChild(sk); }
var fl = el.querySelector("#cpageFlags");
var sk2 = document.createElement("p"); sk2.className = "cpage-loading"; sk2.textContent = "در حال بارگذاری پرچم‌های تاریخی…"; fl.appendChild(sk2);
el.querySelector(".cpage-close").addEventListener("click", closeCountryPage);
var flyBtn = el.querySelector('[data-act="fly2"]');
if (flyBtn) flyBtn.addEventListener("click", function () { closeCountryPage(); focusCountry(iso); });
$$(".era-card", el).forEach(function (b) {
b.addEventListener("click", function () {
var idx = +b.getAttribute("data-era");
closeCountryPage();
openHistory(iso, idx);
});
});
var token = ++state.sheetToken;
loadCulture(el, c);
fetchWiki("fa", name).then(function (res) {
if (token !== state.sheetToken && countryPageEl !== el) return;
var p = el.querySelector("#cpageDesc");
if (!p) return;
if (res && res.text) { p.textContent = shortText(res.text, 1500); p.classList.remove("is-loading"); }
else { p.textContent = "متن ویکی‌پدیا در دسترس نیست."; p.classList.remove("is-loading"); }
});
fetchMediaList(c.en).then(function (items) {
if (countryPageEl !== el) return;
var good = items.filter(function (it) {
if (it.type !== "image") return false;
var t = (it.title || "").toLowerCase();
if (/flag|emblem|coat|map|location|orthographic|logo|seal|insignia|signature/i.test(t)) return false;
return true;
}).slice(0, 6);
gal.innerHTML = "";
if (!good.length) { gal.innerHTML = '<p class="cpage-empty">تصویری یافت نشد.</p>'; return; }
good.forEach(function (it) {
var src = mediaSrc(it);
var full = mediaFull(it);
var cap = (it.caption && it.caption.text) ? it.caption.text : cleanTitle(it.title);
var btn = document.createElement("button");
btn.type = "button";
btn.className = "cpage-shot";
btn.setAttribute("aria-label", "بزرگ کردن تصویر: " + cap);
btn.innerHTML = '<img src="' + esc(src) + '" alt="' + esc(cap) + '" loading="lazy" decoding="async"><span>' + esc(cap) + '</span>';
btn.addEventListener("click", function () { openLightbox(full || src, cap); });
gal.appendChild(btn);
});
});
fetchMediaList("Flag of " + c.en).then(function (items) {
if (countryPageEl !== el) return;
var flags = items.filter(function (it) {
if (it.type !== "image") return false;
var t = (it.title || "").toLowerCase();
var cap = (it.caption && it.caption.text) ? it.caption.text : "";
if (!/flag/i.test(t) && !/flag/i.test(cap)) return false;
return true;
});
if (flags.length > 1) flags = flags.slice(1);
fl.innerHTML = "";
if (!flags.length) { fl.innerHTML = '<p class="cpage-empty">پرچم تاریخی یافت نشد.</p>'; return; }
flags.slice(0, 30).forEach(function (it) {
var src = mediaSrc(it);
var full = mediaFull(it);
var cap = (it.caption && it.caption.text) ? it.caption.text : cleanTitle(it.title);
var btn = document.createElement("button");
btn.type = "button";
btn.className = "cpage-flagshot";
btn.setAttribute("aria-label", "بزرگ کردن پرچم: " + cap);
btn.innerHTML = '<img src="' + esc(src) + '" alt="' + esc(cap) + '" loading="lazy" decoding="async"><span>' + esc(cap) + '</span>';
btn.addEventListener("click", function () { openLightbox(full || src, cap); });
fl.appendChild(btn);
});
});
}
function openPin(pin) {
state.sheetKind = "pin";
state.sheetToken++;
var token = state.sheetToken;
sheetKind.textContent = pin.kind === "city" ? "شهر · CITY" : (pin.kind === "capital" ? "پایتخت · CAPITAL" : "نشانهٔ شاخص · LANDMARK");
sheetTitle.textContent = pin.fa;
sheetEn.textContent = pin.en || "";
sheetFlag.innerHTML = '<div class="sheet-flag is-mono">' + (pin.kind === "city" ? "◉" : "◆") + '</div>';
sheetBadges.innerHTML = pin.kind === "capital" && pin.country ? "<span>پایتخت " + esc(pin.country) + "</span>" : "";
sheetFacts.innerHTML = factHtml("مختصات", fmtCoords(pin.lat, pin.lon), true);
sheetDesc.textContent = pin.desc || "";
sheetDesc.classList.remove("is-loading");
sheetGallery.hidden = true;
sheetGallery.innerHTML = "";
sheetActions.hidden = true;
sheetActions.innerHTML = "";
addWeatherFact(pin.lat, pin.lon, token);
openSheet();
}
function openPoint(lat, lon) {
state.sheetKind = "point";
state.sheetToken++;
var token = state.sheetToken;
sheetKind.textContent = "نقطهٔ انتخابی · POINT";
sheetTitle.textContent = lat > 66 ? "ناحیهٔ قطبی شمال" : (lat < -60 ? "ناحیهٔ قطبی جنوب" : "نقطه‌ای روی کرهٔ زمین");
sheetEn.textContent = "SELECTED POINT";
sheetFlag.innerHTML = '<div class="sheet-flag is-mono">◎</div>';
sheetBadges.innerHTML = "";
sheetFacts.innerHTML = factHtml("مختصات", fmtCoords(lat, lon), true);
sheetDesc.textContent = "این نقطه روی کره انتخاب شد. برای دیدن پرچم و اطلاعات کشورها روی خشکی‌ها کلیک کن یا از جست‌وجو و دانشنامهٔ پرچم استفاده کن.";
sheetDesc.classList.remove("is-loading");
sheetGallery.hidden = true;
sheetGallery.innerHTML = "";
sheetActions.hidden = true;
sheetActions.innerHTML = "";
addWeatherFact(lat, lon, token);
openSheet();
}
function handleSelect(info) {
if (!info) { closeSheet(false); return; }
if (info.type === "country") openCountry(info);
else if (info.type === "pin") openPin(info.pin);
else openPoint(info.lat, info.lon);
}
var tooltip = $("#tooltip");
function showTooltip(info, x, y) {
if (!info || info.type === "point" || !x) { tooltip.hidden = true; return; }
var rect = stage.getBoundingClientRect();
var px = x - rect.left, py = y - rect.top;
px = Math.max(70, Math.min(rect.width - 70, px));
tooltip.innerHTML = esc(info.fa) + (info.en ? "<small>" + esc(info.en) + "</small>" : "");
tooltip.style.left = px + "px";
tooltip.style.top = py + "px";
tooltip.hidden = false;
}
var searchInput = $("#geoSearch"), searchResults = $("#searchResults"), searchClear = $("#searchClear");
var searchIndex = [];
var searchFocus = -1, searchHits = [];
function buildSearchIndex() {
Object.keys(C).forEach(function (iso) {
var c = C[iso];
searchIndex.push({
type: "country", iso: iso, fa: c.fa, en: c.en,
norm: normalize(c.fa + " " + c.en + " " + c.iso3 + " " + iso + " پرچم flag"),
label: "کشور"
});
if (c.cap) {
searchIndex.push({
type: "capital", iso: iso, fa: c.cap, en: c.capEn || "",
norm: normalize(c.cap + " " + (c.capEn || "") + " پایتخت " + c.fa + " " + c.en),
label: "پایتخت"
});
}
});
(D.CITIES || []).forEach(function (ci) {
searchIndex.push({
type: "city", fa: ci.fa, en: ci.en, lat: ci.lat, lon: ci.lon,
norm: normalize(ci.fa + " " + ci.en + " شهر city"),
label: "شهر"
});
});
D.PINS.forEach(function (pin) {
searchIndex.push({ type: "pin", fa: pin.fa, en: pin.en, norm: normalize(pin.fa + " " + pin.en), label: "نشانه", pin: pin });
});
D.RECORD_TABS.forEach(function (tab) {
tab.items.forEach(function (it) {
var pin = { fa: it.fa, en: it.en, desc: tab.fa + " · " + it.value + " " + tab.unit, lat: it.lat, lon: it.lon };
searchIndex.push({ type: "pin", fa: it.fa, en: it.en, norm: normalize(it.fa + " " + it.en + " " + tab.fa), label: "رکورد", pin: pin });
});
});
}
function runSearch(q) {
var nq = normalize(q);
if (!nq) return [];
var starts = [], contains = [];
searchIndex.forEach(function (item) {
var idx = item.norm.indexOf(nq);
if (idx === 0) starts.push(item);
else if (idx > 0) contains.push(item);
});
return starts.concat(contains).slice(0, 10);
}
function renderSearch(q) {
searchHits = runSearch(q);
searchFocus = -1;
if (!searchHits.length) {
searchResults.innerHTML = q.trim() ? '<li class="sr-none">چیزی پیدا نشد</li>' : "";
searchResults.hidden = !q.trim();
return;
}
searchResults.innerHTML = "";
searchHits.forEach(function (item, i) {
var li = document.createElement("li");
li.setAttribute("role", "option");
var lead = (item.type === "country" || item.type === "capital")
? '<img class="sr-flag" src="' + flagUrl(item.iso) + '" alt="" loading="lazy">'
: '<span class="sr-ico" aria-hidden="true">' + (item.label === "رکورد" ? "★" : (item.type === "city" ? "◉" : "◆")) + "</span>";
li.innerHTML = lead + '<span class="sr-name">' + esc(item.fa) + '</span><span class="sr-type">' + item.label + "</span>";
li.addEventListener("mousedown", function (e) { e.preventDefault(); chooseSearch(i); });
searchResults.appendChild(li);
});
searchResults.hidden = false;
}
function chooseSearch(i) {
var item = searchHits[i];
if (!item) return;
searchResults.hidden = true;
searchInput.value = item.fa;
searchClear.hidden = false;
searchInput.blur();
if (item.type === "country") {
focusCountry(item.iso);
} else if (item.type === "capital") {
focusCapital(item.iso);
} else if (item.type === "city") {
if (!state.globeReady) return;
scrollToStage();
window.GeoGlobe.flyTo(item.lat, item.lon, { zoom: 0.5 });
window.GeoGlobe.selectPin({ fa: item.fa, en: item.en, desc: "شهر " + item.fa + " روی کرهٔ زمین", lat: item.lat, lon: item.lon, kind: "city" });
} else if (item.pin) {
if (!state.globeReady) return;
scrollToStage();
window.GeoGlobe.selectPin(item.pin);
}
}
function focusCapital(iso) {
var c = C[iso];
if (!c) return;
var p = CAPS[iso] || [c.lat, c.lon];
scrollToStage();
if (state.globeReady && c.ne) {
window.GeoGlobe.selectCountryByName(c.ne, { fly: false });
window.GeoGlobe.flyTo(p[0], p[1], { zoom: 0.52 });
} else if (state.globeReady) {
window.GeoGlobe.flyTo(p[0], p[1], { zoom: 0.52 });
openCountry({ type: "country", iso: iso, name: c.en, fa: c.fa, lat: c.lat, lon: c.lon });
} else {
openCountry({ type: "country", iso: iso, name: c.en, fa: c.fa, lat: c.lat, lon: c.lon });
}
}
searchInput.addEventListener("input", function () {
var q = searchInput.value;
searchClear.hidden = !q;
renderSearch(q);
});
searchInput.addEventListener("keydown", function (e) {
if (e.key === "ArrowDown" || e.key === "ArrowUp") {
if (!searchHits.length) return;
e.preventDefault();
searchFocus = (searchFocus + (e.key === "ArrowDown" ? 1 : -1) + searchHits.length) % searchHits.length;
$$("li", searchResults).forEach(function (li, i) { li.classList.toggle("is-focus", i === searchFocus); });
} else if (e.key === "Enter") {
e.preventDefault();
if (searchFocus >= 0) chooseSearch(searchFocus);
else if (searchHits.length) chooseSearch(0);
} else if (e.key === "Escape") {
searchResults.hidden = true;
searchInput.blur();
}
});
searchInput.addEventListener("focus", function () {
if (searchInput.value.trim()) renderSearch(searchInput.value);
});
searchClear.addEventListener("click", function () {
searchInput.value = "";
searchClear.hidden = true;
searchResults.hidden = true;
searchHits = [];
searchInput.focus();
});
document.addEventListener("click", function (e) {
if (!$("#searchBox").contains(e.target)) searchResults.hidden = true;
});
function focusCountry(iso, opts) {
opts = opts || {};
var c = C[iso];
if (!c) return;
if (iso === state.flagModalIso) closeFlagModal();
scrollToStage();
if (c.ne && state.globeReady) {
window.GeoGlobe.selectCountryByName(c.ne, { fly: true });
} else if (state.globeReady) {
window.GeoGlobe.flyTo(c.lat, c.lon, { zoom: 0.72 });
window.GeoGlobe.clearSelection();
openCountry({ type: "country", iso: iso, name: c.en, fa: c.fa, lat: c.lat, lon: c.lon });
} else {
openCountry({ type: "country", iso: iso, name: c.en, fa: c.fa, lat: c.lat, lon: c.lon });
}
}
var btnRotate = $("#btnRotate"), btnReset = $("#btnReset"), btnZoomIn = $("#btnZoomIn"), btnZoomOut = $("#btnZoomOut"), btnLabels = $("#btnLabels");
btnRotate.addEventListener("click", function () {
state.autoRotate = !state.autoRotate;
btnRotate.classList.toggle("is-on", state.autoRotate);
btnRotate.setAttribute("aria-pressed", state.autoRotate ? "true" : "false");
if (state.globeReady) window.GeoGlobe.setAutoRotate(state.autoRotate);
});