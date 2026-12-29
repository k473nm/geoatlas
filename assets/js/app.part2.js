/* بخش 2 */
function closeSheet(clear) {
if (sheet.hidden) return;
sheet.hidden = true;
stage.classList.remove("has-sheet");
state.sheetKind = null;
state.sheetToken++;
if (clear && window.GeoGlobe && state.globeReady) window.GeoGlobe.clearSelection();
}
$("#sheetClose").addEventListener("click", function () { closeSheet(true); });
function factHtml(label, value, wide) {
if (value == null || value === "" || value === "—") return "";
return '<div class="fact' + (wide ? " is-wide" : "") + '"><b>' + label + "</b><span>" + esc(value) + "</span></div>";
}
function satUrl(center, latHalf, lonHalf) {
var latMin = clamp(center.lat - latHalf, -85, 85), latMax = clamp(center.lat + latHalf, -85, 85);
var lonMin = center.lon - lonHalf, lonMax = center.lon + lonHalf;
if (lonMin < -180) { lonMin = -180; lonMax = Math.min(180, lonMin + lonHalf * 2); }
if (lonMax > 180) { lonMax = 180; lonMin = Math.max(-180, lonMax - lonHalf * 2); }
return "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/export" +
"?bbox=" + [lonMin, latMin, lonMax, latMax].map(function (v) { return v.toFixed(4); }).join(",") +
"&bboxSR=4326&imageSR=4326&size=640,420&format=jpg&f=image&dpi=96";
}
function countryGeoBox(info, c) {
var geo = null;
if (info && info.bbox) geo = { bbox: info.bbox };
else if (c && c.ne && state.globeReady && window.GeoGlobe.getCountryGeo) geo = window.GeoGlobe.getCountryGeo(c.ne);
if (geo && geo.bbox) {
var b = geo.bbox;
var latMax = clamp(b.maxLat, -84, 84), latMin = clamp(b.minLat, -84, 84);
return {
center: { lat: (latMax + latMin) / 2, lon: (b.minLon + b.maxLon) / 2 },
latHalf: Math.max((latMax - latMin) / 2, 0.55),
lonHalf: Math.max((b.maxLon - b.minLon) / 2, 0.55)
};
}
var ctr = { lat: (c && c.lat != null ? c.lat : (info ? info.lat : 0)), lon: (c && c.lon != null ? c.lon : (info ? info.lon : 0)) };
var side = Math.sqrt(Math.max((c && c.area) || 20000, 2000)) / 111; // درجه
var latHalf = Math.max(side * 0.6, 0.7);
var lonHalf = Math.max(latHalf * 1.4 / Math.max(0.25, Math.cos(ctr.lat * Math.PI / 180)), 0.7);
return { center: ctr, latHalf: latHalf, lonHalf: lonHalf };
}
function addShot(src, caption, opts) {
opts = opts || {};
var btn = document.createElement("button");
btn.type = "button";
btn.className = "shot" + (opts.flag ? " is-flag" : "");
btn.setAttribute("aria-label", "بزرگ کردن تصویر: " + caption);
var img = document.createElement("img");
img.alt = caption;
img.loading = "lazy";
img.decoding = "async";
if (opts.crossOrigin) img.crossOrigin = "anonymous";
img.src = src;
img.addEventListener("error", function () { btn.classList.add("is-fail"); });
var cap = document.createElement("figcaption");
cap.textContent = caption;
btn.appendChild(img);
btn.appendChild(cap);
btn.addEventListener("click", function () { openLightbox(opts.full || src, caption); });
sheetGallery.appendChild(btn);
return btn;
}
function openCountry(info) {
var iso = info.iso || null;
var c = iso ? C[iso] : null;
var name = (c && c.fa) || info.fa || info.name || "";
var en = (c && c.en) || info.name || "";
state.sheetKind = "country";
state.sheetToken++;
state.contFill = null;
syncContChips();
var token = state.sheetToken;
sheetKind.textContent = c ? "کشور · COUNTRY" : "منطقه · TERRITORY";
sheetTitle.textContent = name;
sheetEn.textContent = en;
if (iso) {
sheetFlag.innerHTML = "";
var fimg = document.createElement("img");
fimg.className = "sheet-flag";
fimg.src = flagUrl(iso);
fimg.alt = "پرچم " + name;
fimg.addEventListener("click", function () { openFlagModal(iso); });
sheetFlag.appendChild(fimg);
} else {
sheetFlag.innerHTML = '<div class="sheet-flag is-mono">◍</div>';
}
var badges = [];
if (c) {
if (c.cont) badges.push(contFa(c.cont));
if (c.sub) badges.push(c.sub);
if (c.cont !== "an") badges.push(toFaDigits(c.iso3));
}
if (c && c.borders && c.borders.length) badges.push("همسایه‌ها: " + toFaDigits(c.borders.length));
sheetBadges.innerHTML = badges.map(function (b) { return "<span>" + esc(b) + "</span>"; }).join("");
var facts = "";
if (c) {
facts += factHtml("پایتخت", c.cap);
facts += factHtml("جمعیت", fmtNum(c.pop));
facts += factHtml("مساحت", c.area ? fmtNum(c.area) + " کیلومتر مربع" : "");
facts += factHtml("قاره", c.cont && c.cont !== "an" ? contFa(c.cont) : (c.cont === "an" ? "جنوبگان" : ""));
facts += factHtml("زبان", c.lang);
facts += factHtml("واحد پول", c.cur);
var nb = (c.borders || []).map(function (i3) { var n = countryName(i3); return n || i3; }).filter(Boolean);
if (nb.length) facts += factHtml("کشورهای همسایه", nb.join("، "), true);
}
facts += factHtml("مختصات مرکز", fmtCoords((c && c.lat != null) ? c.lat : info.lat, (c && c.lon != null) ? c.lon : info.lon), true);
if (c) facts += econFacts(c);
sheetFacts.innerHTML = facts;
sheetFacts.hidden = !facts;
addWeatherFact((c && c.lat != null) ? c.lat : info.lat, (c && c.lon != null) ? c.lon : info.lon, token);
var subTxt = c && c.sub ? c.sub : "";
var defDesc = c
? (name + " کشوری در " + (subTxt || contFa(c.cont) || "این منطقه") + " است" + (c.cap ? " و پایتخت آن " + c.cap + " است." : ".") + (c.pop ? " جمعیت آن حدود " + fmtNum(c.pop) + " نفر است." : ""))
: (name + " منطقه‌ای بر روی کرهٔ زمین است.");
sheetDesc.textContent = defDesc;
sheetDesc.classList.remove("is-loading");
sheetGallery.innerHTML = "";
sheetGallery.hidden = false;
var geoBox = countryGeoBox(info, c);
var tightLat = Math.max(geoBox.latHalf * 1.3, 0.8);
var tightLon = Math.max(geoBox.lonHalf * 1.3, 0.8);
var tight = satUrl(geoBox.center, tightLat, tightLon);
addShot(tight, "نمای ماهواره‌ای " + name, { crossOrigin: true });
if (iso) addShot(flagUrl(iso), "پرچم " + name, { flag: true, full: flagUrl(iso) });
var regLat = Math.max(geoBox.latHalf * 3.4, 5.5);
var regLon = Math.max(geoBox.lonHalf * 3.4, 5.5);
addShot(satUrl(geoBox.center, regLat, regLon), "نمای منطقه از فضا", { crossOrigin: true });
var acts = "";
if (iso) {
acts += '<button type="button" class="sbtn is-primary" data-act="fly">پرواز روی کره</button>';
acts += '<button type="button" class="sbtn" data-act="flag">دانشنامهٔ پرچم</button>';
acts += '<button type="button" class="sbtn" data-act="page">صفحهٔ کشور</button>';
acts += '<button type="button" class="sbtn" data-act="compare">مقایسه و فاصله</button>';
if (HIST[iso] && HIST[iso].length) acts += '<button type="button" class="sbtn" data-act="hist">قلمروهای تاریخی</button>';
acts += '<a class="sbtn" href="' + "https://fa.wikipedia.org/wiki/" + encodeURIComponent(c ? c.fa : name) + '" target="_blank" rel="noopener">ویکی‌پدیا ↗</a>';
acts += '<a class="sbtn" href="' + tight + '" target="_blank" rel="noopener">تصویر ماهواره‌ای ↗</a>';
}
sheetActions.innerHTML = acts;
$$("[data-act]", sheetActions).forEach(function (b) {
b.addEventListener("click", function () {
var act = b.getAttribute("data-act");
if (act === "flag") { openFlagModal(iso); }
else if (act === "page") { openCountryPage(iso); }
else if (act === "fly") { focusCountry(iso); }
else if (act === "compare") { openCompare(iso); }
else if (act === "hist") { openHistory(iso); }
});
});
sheetActions.hidden = !acts;
openSheet();
if (c) {
fetchWiki("fa", c.fa).then(function (res) {
if (token !== state.sheetToken) return;
if (!res) { if (sheetDesc.textContent === defDesc) sheetDesc.textContent = defDesc; return; }
sheetDesc.textContent = shortText(res.text, 640);
if (res.image && !/flag|پرچم|coat_of_arms|نشان|map|نقشه/i.test(res.image) && iso) {
addShot(res.image, "تصویری از " + name, { full: res.original || res.image });
}
});
}
}
var mediaCache = {};
function fetchMediaList(title) {
var key = "en|" + title;
if (!mediaCache[key]) {
mediaCache[key] = fetch("https://en.wikipedia.org/api/rest_v1/page/media-list/" + encodeURIComponent(title))
.then(function (r) { return r.ok ? r.json() : null; })
.then(function (j) { return (j && Array.isArray(j.items)) ? j.items : []; })
.catch(function () { return []; });
}
return mediaCache[key];
}
function mediaSrc(item, prefer) {
var ss = item && item.srcset;
if (!Array.isArray(ss) || !ss.length) return "";
var pick = ss[0];
if (prefer) {
for (var i = 0; i < ss.length; i++) {
if (ss[i].scale === prefer) { pick = ss[i]; break; }
}
}
var best = ss[0];
for (var j = 0; j < ss.length; j++) {
var w = 0;
var m = String(ss[j].src || "").match(/\/(\d+)px-/);
if (m) w = +m[1];
var bw = 0;
var bm = String(best.src || "").match(/\/(\d+)px-/);
if (bm) bw = +bm[1];
if (w >= 400 && w <= 800 && (bw < 400 || bw > 800)) best = ss[j];
}
var src = best.src || pick.src || ss[0].src;
if (src && src.indexOf("//") === 0) src = "https:" + src;
return src;
}
function mediaFull(item) {
var ss = item && item.srcset;
if (!Array.isArray(ss) || !ss.length) return "";
var last = ss[ss.length - 1];
var src = last.src || ss[0].src;
if (src && src.indexOf("//") === 0) src = "https:" + src;
return src;
}
function cleanTitle(t) { return String(t || "").replace(/^File:/i, "").replace(/\.[a-z0-9]{2,5}$/i, "").replace(/_/g, " ").trim(); }
var CUL_DEFS = [
{ key: "food", title: "غذاها", icon: "🍲", re: /غذا|خوراک|آشپزی/, q: ["آشپزی ", "غذاهای "] },
{ key: "fest", title: "جشن‌ها و مناسبت‌ها", icon: "🎉", re: /جشن|مناسبت|تعطیلات|عید/, q: ["جشن‌های ", "جشنواره‌های "] },
{ key: "rel", title: "دین و مذهب", icon: "🕌", re: /دین|مذهب|ادیان|اعتقاد/, q: ["دین در ", "مذهب در "] },
{ key: "eth", title: "قومیت و نژاد", icon: "🧑‍🤝‍🧑", re: /قوم|اقوام|نژاد|اقلیت/, q: ["اقوام ", "قومیت‌های "] },
{ key: "cul", title: "فرهنگ و هنر", icon: "🎭", re: /^فرهنگ|فرهنگ و/, q: ["فرهنگ "] }
];
function stripHtml(html) {
var d = document.createElement("div");
d.innerHTML = html || "";
$$("sup, .mw-editsection, table, style, .reflist, .navbox, figure, .gallery, .error", d).forEach(function (n) { n.parentNode.removeChild(n); });
return (d.textContent || "").replace(/\[[^\]]*\]/g, "").replace(/\s+/g, " ").trim();
}
function fetchSectionText(page, index) {
var url = "https://fa.wikipedia.org/w/api.php?action=parse&format=json&origin=*&prop=text&disablelimitreport=1&page=" + encodeURIComponent(page) + "&section=" + index;
var ctrl = window.AbortController ? new AbortController() : null;
var timer = setTimeout(function () { if (ctrl) { try { ctrl.abort(); } catch (e) {} } }, 8000);
return fetch(url, ctrl ? { signal: ctrl.signal } : {}).then(function (r) { return r.ok ? r.json() : null; }).then(function (j) {
clearTimeout(timer);
var h = j && j.parse && j.parse.text && j.parse.text["*"];
return h ? stripHtml(h) : "";
}).catch(function () { clearTimeout(timer); return ""; });
}
function fetchSections(page) {
var url = "https://fa.wikipedia.org/w/api.php?action=parse&format=json&origin=*&prop=sections&redirects=1&page=" + encodeURIComponent(page);
var ctrl = window.AbortController ? new AbortController() : null;
var timer = setTimeout(function () { if (ctrl) { try { ctrl.abort(); } catch (e) {} } }, 8000);
return fetch(url, ctrl ? { signal: ctrl.signal } : {}).then(function (r) { return r.ok ? r.json() : null; }).then(function (j) {
clearTimeout(timer);
return (j && j.parse && j.parse.sections) || [];
}).catch(function () { clearTimeout(timer); return []; });
}
function loadCulture(el, c) {
var box = el.querySelector("#cpageCulture");
if (!box) return;
var name = c.fa;
fetchSections(name).then(function (secs) {
var jobs = CUL_DEFS.map(function (d) {
var sec = null;
for (var i = 0; i < secs.length; i++) {
if (d.re.test(String(secs[i].line || "").trim())) { sec = secs[i]; break; }
}
if (sec) return fetchSectionText(name, sec.index).then(function (t) { return { d: d, text: t }; });
return wikiSearchTitle("fa", d.q[0] + name).then(function (t1) {
if (t1 && t1.indexOf(name) >= 0) return fetchWiki("fa", t1).then(function (r) { return { d: d, text: r && r.text ? r.text : "" }; });
return { d: d, text: "" };
});
});
return Promise.all(jobs);
}).then(function (list) {
if (countryPageEl !== el) return;
var cards = list.filter(function (x) { return x.text && x.text.length > 60; });
if (!cards.length) { box.innerHTML = '<p class="cpage-empty">اطلاعات فرهنگی از ویکی‌پدیا پیدا نشد. می‌توانی در صفحهٔ ویکی‌پدیا بیشتر بخوانی.</p>'; return; }
box.innerHTML = cards.map(function (x) {
var t = String(x.text).replace(/مقاله(?:های|ٔ|هاى)?\s*اصلی\s*:?\s*/g, "").replace(/[\u06F0-\u06F9]+[.٫][\u06F0-\u06F9]+\s*/g, "").replace(/\s+/g, " ").trim();
return '<article class="cul-card"><h3><span aria-hidden="true">' + x.d.icon + "</span> " + esc(x.d.title) + "</h3><p>" + esc(shortText(t, 430)) + "</p></article>";
}).join("");
}).catch(function () {
if (countryPageEl === el) box.innerHTML = '<p class="cpage-empty">اطلاعات فرهنگی در دسترس نیست.</p>';
});
}
var countryPageEl = null;
function closeCountryPage() {
if (!countryPageEl) return;
countryPageEl.remove();
countryPageEl = null;
if (lightbox.hidden && flagModal.hidden) document.body.style.overflow = "";
}
function openCountryPage(iso) {
var c = C[iso];
if (!c) return;
closeCountryPage();
var name = c.fa;
var badges = [];
if (c.cont) badges.push(contFa(c.cont));
if (c.sub) badges.push(c.sub);
if (c.cont !== "an") badges.push(toFaDigits(c.iso3));
if (c.borders && c.borders.length) badges.push("همسایه‌ها: " + toFaDigits(c.borders.length));
var facts = "";
facts += factHtml("پایتخت", c.cap);
facts += factHtml("جمعیت", fmtNum(c.pop));
facts += factHtml("مساحت", c.area ? fmtNum(c.area) + " کیلومتر مربع" : "");
facts += factHtml("قاره", c.cont && c.cont !== "an" ? contFa(c.cont) : (c.cont === "an" ? "جنوبگان" : ""));
facts += factHtml("زبان", c.lang);
facts += factHtml("واحد پول", c.cur);
var nb = (c.borders || []).map(function (i3) { var n = countryName(i3); return n || i3; }).filter(Boolean);
if (nb.length) facts += factHtml("کشورهای همسایه", nb.join("، "), true);
facts += econFacts(c);
facts += factHtml("مختصات مرکز", fmtCoords(c.lat, c.lon), true);