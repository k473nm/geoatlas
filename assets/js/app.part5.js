/* بخش 5 */
var fmGal = $("#fmGallery", flagModal);
for (var gi = 0; gi < 4; gi++) { var gsk = document.createElement("div"); gsk.className = "cpage-skel"; fmGal.appendChild(gsk); }
fetchMediaList(c.en).then(function (items) {
if (state.flagModalIso !== iso) return;
var good = items.filter(function (it) {
if (it.type !== "image") return false;
var t = (it.title || "").toLowerCase();
if (/flag|emblem|coat|map|location|orthographic|logo|seal|insignia|signature/i.test(t)) return false;
return true;
}).slice(0, 6);
fmGal.innerHTML = "";
if (!good.length) { fmGal.innerHTML = '<p class="cpage-empty">تصویری یافت نشد.</p>'; return; }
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
fmGal.appendChild(btn);
});
});
renderFlagTimeline(iso, c, $("#fmFlags", flagModal));
if (box) box.scrollTop = 0;
}
var fhtTimer = null;
function stopFlagTimeline() {
if (fhtTimer) { clearInterval(fhtTimer); fhtTimer = null; }
}
function parseFlagEra(it) {
var src = mediaSrc(it), full = mediaFull(it);
var cap = (it.caption && it.caption.text) ? it.caption.text : "";
var title = cleanTitle(it.title);
var raw = cap || title;
var yrs = (raw + " " + title).match(/\b(1[0-9]{3}|20[0-1][0-9])\b/g) || [];
var y0 = yrs.length ? Math.min.apply(null, yrs.map(Number)) : 9999;
var y1 = yrs.length ? Math.max.apply(null, yrs.map(Number)) : 0;
var name = raw.replace(/\s*[\(\[،,]?\s*(c\.\s*)?\d{3,4}\s*([–\-—−/]\s*(c\.\s*)?\d{3,4})?\s*[\)\]]?/g, " ").replace(/\s{2,}/g, " ").replace(/[\s،,;:–\-—(\[\]]+$/, "").trim() || title;
var date = y0 !== 9999 ? (y1 && y1 !== y0 ? toFaDigits(y0) + " تا " + toFaDigits(y1) : "سال " + toFaDigits(y0)) : "";
return { src: src, full: full || src, cap: cap || title, name: name, date: date, y0: y0, y1: y1 };
}
function renderFlagTimeline(iso, c, box) {
stopFlagTimeline();
if (!box) return;
box.innerHTML = '<p class="cpage-loading">در حال بارگذاری تایم‌لاین پرچم‌های تاریخی…</p>';
fetchMediaList("Flag of " + c.en).then(function (items) {
if (state.flagModalIso !== iso || !box.isConnected) return;
var flags = items.filter(function (it) {
if (it.type !== "image") return false;
var t = (it.title || "").toLowerCase();
var cap = (it.caption && it.caption.text) ? it.caption.text : "";
if (!/flag/i.test(t) && !/flag/i.test(cap)) return false;
return true;
});
if (flags.length > 1) flags = flags.slice(1);
if (!flags.length) { box.innerHTML = '<p class="cpage-empty">پرچم تاریخی برای این کشور پیدا نشد.</p>'; return; }
var eras = flags.slice(0, 30).map(parseFlagEra).sort(function (a, b) { return a.y0 - b.y0; });
eras.push({ src: flagUrl(iso), full: flagUrl(iso), cap: "پرچم کنونی " + c.fa, name: "پرچم کنونی", date: "امروز", y0: 9999, y1: 9999, cur: true });
var idx = 0, playing = false;
box.innerHTML =
'<div class="fht-stage">' +
'<button type="button" class="fht-imgwrap" id="fhtImgWrap" aria-label="بزرگ کردن پرچم"><img id="fhtImg" alt=""></button>' +
'<div class="fht-info"><strong id="fhtName"></strong><span class="fht-date" id="fhtDate"></span>' +
'<span class="fht-count mono" id="fhtCount" dir="ltr"></span>' +
'<div class="fht-ctrl">' +
'<button type="button" class="fht-btn" data-fht="prev" aria-label="دورهٔ قبلی">‹</button>' +
'<button type="button" class="fht-btn is-play" data-fht="play" aria-label="پخش خودکار تایم‌لاین" aria-pressed="false">▶ پخش</button>' +
'<button type="button" class="fht-btn" data-fht="next" aria-label="دورهٔ بعدی">›</button>' +
'</div>' +
'</div>' +
'</div>' +
'<div class="fht-strip" role="tablist" aria-label="دوره‌های تاریخی">' +
eras.map(function (e, i) {
return '<button type="button" class="fht-thumb" role="tab" data-i="' + i + '" aria-label="' + esc(e.name + " " + e.date) + '">' +
'<img src="' + esc(e.src) + '" alt="" loading="lazy" decoding="async"><span>' + esc(e.date || "—") + '</span></button>';
}).join("") +
'</div>' +
'<div class="fht-progress"><i id="fhtProg"></i></div>';
var img = $("#fhtImg", box), nameEl = $("#fhtName", box), dateEl = $("#fhtDate", box), countEl = $("#fhtCount", box), prog = $("#fhtProg", box);
var thumbs = $$(".fht-thumb", box);
function show(i, dir) {
idx = (i + eras.length) % eras.length;
var e = eras[idx];
img.classList.remove("is-in", "from-left", "from-right");
void img.offsetWidth;
img.src = e.src; img.alt = e.name;
img.classList.add("is-in", dir < 0 ? "from-left" : "from-right");
nameEl.textContent = e.name;
dateEl.textContent = e.date || "تاریخ نامشخص";
countEl.textContent = (idx + 1) + " / " + eras.length;
thumbs.forEach(function (t, ti) { t.classList.toggle("is-active", ti === idx); t.setAttribute("aria-selected", ti === idx ? "true" : "false"); });
if (prog) prog.style.width = ((idx + 1) / eras.length * 100) + "%";
if (thumbs[idx] && thumbs[idx].scrollIntoView) { try { thumbs[idx].scrollIntoView({ block: "nearest", inline: "center", behavior: "smooth" }); } catch (er) {} }
}
thumbs.forEach(function (t) { t.addEventListener("click", function () { show(+t.getAttribute("data-i"), +t.getAttribute("data-i") >= idx ? 1 : -1); }); });
$('[data-fht="prev"]', box).addEventListener("click", function () { show(idx - 1, -1); });
$('[data-fht="next"]', box).addEventListener("click", function () { show(idx + 1, 1); });
var playBtn = $('[data-fht="play"]', box);
function setPlay(on) {
playing = on;
playBtn.textContent = on ? "⏸ توقف" : "▶ پخش";
playBtn.setAttribute("aria-pressed", on ? "true" : "false");
playBtn.classList.toggle("is-on", on);
stopFlagTimeline();
if (on) fhtTimer = setInterval(function () {
if (state.flagModalIso !== iso || !box.isConnected) { stopFlagTimeline(); return; }
show(idx + 1, 1);
}, 1700);
}
playBtn.addEventListener("click", function () { setPlay(!playing); });
$("#fhtImgWrap", box).addEventListener("click", function () { var e = eras[idx]; openLightbox(e.full, e.cap); });
show(0, 1);
});
}
function closeFlagModal() {
if (flagModal.hidden) return;
stopFlagTimeline();
flagModal.hidden = true;
flagModal.innerHTML = "";
state.flagModalIso = null;
if (lightbox.hidden) document.body.style.overflow = "";
}
var cmpEl = null;
var cmpSorted = null;
function sortedCountries() {
if (!cmpSorted) {
cmpSorted = Object.keys(C).sort(function (a, b) { return C[a].fa.localeCompare(C[b].fa, "fa"); });
}
return cmpSorted;
}
function haversineKm(lat1, lon1, lat2, lon2) {
var R = 6371, D = Math.PI / 180;
var dLat = (lat2 - lat1) * D, dLon = (lon2 - lon1) * D;
var a = Math.sin(dLat / 2) * Math.sin(dLat / 2) + Math.cos(lat1 * D) * Math.cos(lat2 * D) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
return 2 * R * Math.asin(Math.min(1, Math.sqrt(a)));
}
function capCoord(iso) {
var c = C[iso];
if (CAPS[iso]) return CAPS[iso];
return c ? [c.lat, c.lon] : [0, 0];
}
function closeCompare() {
if (!cmpEl) return;
cmpEl.remove();
cmpEl = null;
if (lightbox.hidden && flagModal.hidden && !countryPageEl) document.body.style.overflow = "";
}
function closeHistory() {
if (!histEl) return;
histEl.remove();
histEl = null;
histIso = null;
if (window.GeoGlobe && state.globeReady && window.GeoGlobe.clearFill) window.GeoGlobe.clearFill();
}
function openCompare(isoA, isoB) {
closeCompare();
var list = sortedCountries();
if (!C[isoA]) isoA = C["IR"] ? "IR" : list[0];
if (!isoB || isoB === isoA) isoB = (isoA === "IR" && C["JP"]) ? "JP" : (list.indexOf("IR") >= 0 && isoA !== "IR" ? "IR" : (list[0] === isoA ? list[1] : list[0]));
var opts = list.map(function (k) { return '<option value="' + k + '">' + esc(C[k].fa) + " (" + esc(C[k].en) + ")</option>"; }).join("");
var el = document.createElement("div");
el.className = "modal";
el.id = "compareModal";
el.setAttribute("role", "dialog");
el.setAttribute("aria-modal", "true");
el.setAttribute("aria-label", "مقایسه و فاصلهٔ دو کشور");
el.innerHTML =
'<div class="modal-box cmp-box">' +
'<button type="button" class="modal-close" aria-label="بستن">×</button>' +
'<div class="cmp-body">' +
'<h3 class="cmp-title">مقایسه و فاصلهٔ دو کشور</h3>' +
'<div class="cmp-pick">' +
'<label>کشور اول<select id="cmpA">' + opts + '</select></label>' +
'<button type="button" class="cmp-swap" id="cmpSwap" title="جابه‌جایی" aria-label="جابه‌جایی دو کشور">⇄</button>' +
'<label>کشور دوم<select id="cmpB">' + opts + '</select></label>' +
'</div>' +
'<div id="cmpHead"></div>' +
'<div id="cmpRows"></div>' +
'<div class="cmp-dist" id="cmpDist"></div>' +
'<div class="cmp-actions">' +
'<button type="button" class="btn btn-primary btn-sm" id="cmpRoute">نمایش مسیر روی کره</button>' +
'<button type="button" class="btn btn-ghost btn-sm" id="cmpClear">پاک کردن مسیر</button>' +
'</div>' +
'</div>' +
'</div>';
document.body.appendChild(el);
cmpEl = el;
document.body.style.overflow = "hidden";
var selA = $("#cmpA", el), selB = $("#cmpB", el);
selA.value = isoA; selB.value = isoB;
$(".modal-close", el).addEventListener("click", closeCompare);
el.addEventListener("click", function (e) { if (e.target === el) closeCompare(); });
$("#cmpSwap", el).addEventListener("click", function () { var t = selA.value; selA.value = selB.value; selB.value = t; render(); });
$("#cmpRoute", el).addEventListener("click", function () {
var a = capCoord(selA.value), b = capCoord(selB.value);
closeCompare();
scrollToStage();
if (state.globeReady && window.GeoGlobe.showRoute) {
window.GeoGlobe.showRoute(a[0], a[1], b[0], b[1]);
var mlat = (a[0] + b[0]) / 2, mlon = (a[1] + b[1]) / 2;
window.GeoGlobe.flyTo(mlat, mlon, { zoom: 1 });
}
});
$("#cmpClear", el).addEventListener("click", function () {
if (window.GeoGlobe && window.GeoGlobe.clearRoute) window.GeoGlobe.clearRoute();
});
function cell(txt, frac, side) {
return '<div class="cmp-cell">' + esc(txt != null && txt !== "" ? txt : "—") +
(frac != null && isFinite(frac) ? '<span class="cmp-bar"><i class="' + side + '" style="width:' + Math.max(4, Math.round(Math.min(1, frac) * 100)) + '%"></i></span>' : "") + '</div>';
}
function row(label, a, b, numA, numB, bars) {
var fA = null, fB = null, hiA = 0, hiB = 0;
if (bars) {
var mx = Math.max(numA || 0, numB || 0) || 1;
hiA = Math.max(numA || 0, numB || 0); hiB = hiA;
fA = (numA || 0) / mx; fB = (numB || 0) / mx;
}
return '<div class="cmp-row' + (bars ? " has-bar" : "") + '"><span class="cmp-label">' + esc(label) + '</span>' + cell(a, fA, "a") + cell(b, fB, "b") + '</div>';
}
function render() {
var A = C[selA.value], B = C[selB.value];
var head = '<div class="cmp-head"><div class="cmp-side a"><img src="' + flagUrl(selA.value) + '" alt=""><strong>' + esc(A.fa) + '</strong><small dir="ltr">' + esc(A.en) + '</small></div>' +
'<div class="cmp-vs">در برابر</div>' +
'<div class="cmp-side b"><img src="' + flagUrl(selB.value) + '" alt=""><strong>' + esc(B.fa) + '</strong><small dir="ltr">' + esc(B.en) + '</small></div></div>';
$("#cmpHead", el).innerHTML = head;
var eA = ECON[A.iso3] || {}, eB = ECON[B.iso3] || {};
var denseA = A.area ? A.pop / A.area : 0, denseB = B.area ? B.pop / B.area : 0;
var html = "";
html += row("پایتخت", A.cap, B.cap);
html += row("جمعیت", fmtNum(A.pop) + " نفر", fmtNum(B.pop) + " نفر", A.pop, B.pop, true);
html += row("مساحت", fmtNum(A.area) + " کیلومتر مربع", fmtNum(B.area) + " کیلومتر مربع", A.area, B.area, true);
html += row("تراکم جمعیت", denseA ? toFaDigits(Math.round(denseA)) + " نفر در کیلومتر مربع" : "—", denseB ? toFaDigits(Math.round(denseB)) + " نفر در کیلومتر مربع" : "—", denseA, denseB, true);
html += row("قاره", contFa(A.cont), contFa(B.cont));
html += row("زبان", A.lang, B.lang);
html += row("واحد پول", A.cur, B.cur);
html += row("تولید ناخالص داخلی", fmtUsd(eA.g != null ? eA.g * 1e6 : null), fmtUsd(eB.g != null ? eB.g * 1e6 : null), eA.g, eB.g, true);
html += row("سرانهٔ تولید ناخالص", fmtUsd(eA.p), fmtUsd(eB.p), eA.p, eB.p, true);
html += row("رشد اقتصادی", fmtPct(eA.r), fmtPct(eB.r));
html += row("نرخ تورم", fmtPct(eA.i), fmtPct(eB.i));
html += row("نرخ بیکاری", fmtPct(eA.u), fmtPct(eB.u));
html += row("تعداد همسایه‌ها", toFaDigits((A.borders || []).length) + " کشور", toFaDigits((B.borders || []).length) + " کشور");
$("#cmpRows", el).innerHTML = html;
var a = capCoord(selA.value), b = capCoord(selB.value);
var km = haversineKm(a[0], a[1], b[0], b[1]);
$("#cmpDist", el).innerHTML = '<strong>فاصلهٔ هوایی پایتخت‌ها:</strong> ' + toFaDigits(Math.round(km).toLocaleString("en-US").replace(/,/g, "٬")) + " کیلومتر" +
'<small>خط راست روی کره (فاصلهٔ دایرهٔ عظیمه) بین ' + esc(A.cap || A.fa) + " و " + esc(B.cap || B.fa) + "</small>";
}
selA.addEventListener("change", render);
selB.addEventListener("change", render);
render();
}
var histEl = null, histIso = null, histIdx = 0, histToken = 0;
function eraCenterZoom(e) {
var mnx = 200, mxx = -200, mny = 100, mxy = -100;
(e.poly || []).forEach(function (r) { r.forEach(function (p) { if (p[0] < mnx) mnx = p[0]; if (p[0] > mxx) mxx = p[0]; if (p[1] < mny) mny = p[1]; if (p[1] > mxy) mxy = p[1]; }); });
if (mnx > mxx) return { lat: 20, lon: 0, zoom: 1 };
var lat = (mny + mxy) / 2, lon = (mnx + mxx) / 2;
var span = Math.max(mxy - mny, (mxx - mnx) * Math.cos(lat * Math.PI / 180));
var zoom = clamp(0.34 + span / 85, 0.4, 1.0);
return { lat: lat, lon: lon, zoom: zoom };
}