/* GeoAtlas — اتصال رابط کاربری به کرهٔ سه‌بعدی، کارت کشورها، دانشنامهٔ پرچم و حالت تاریک */
(function () {
  "use strict";

  var D = window.GEO_DATA;
  var C = window.GEO_COUNTRIES || {};
  var N2I = window.GEO_NE_TO_ISO || {};
  var CONT = window.GEO_CONTINENTS || [{ key: "all", fa: "همه" }];
  var FLAG_NOTES = window.GEO_FLAG_NOTES || {};
  var FLAG_FAMILIES = window.GEO_FLAG_FAMILIES || [];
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
    flagModalIso: null
  };

  /* ---------- ابزارها ---------- */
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
  function countryName(iso3) {
    for (var k in C) if (C[k].iso3 === iso3) return C[k].fa;
    return "";
  }
  function scrollToStage() {
    var stage = $("#stage");
    if (stage && stage.scrollIntoView) stage.scrollIntoView({ behavior: "smooth", block: "center" });
  }

  /* ---------- حالت روشن / تاریک ---------- */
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

  /* ---------- نوار لایه‌ها ---------- */
  var layerBar = $("#layerBar");
  var layerCards = $$(".layer-card");
  var legendEl = $("#legend");
  var noteEl = $("#layerNote");
  var btnBorders = $("#btnBorders");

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
  }

  function renderLegend(key) {
    var def = D.LAYERS[key];
    if (!def.legend || !def.legend.length) { legendEl.hidden = true; legendEl.innerHTML = ""; return; }
    legendEl.innerHTML = def.legend.map(function (l) {
      return '<span><b style="background:' + l.color + '"></b>' + l.label + "</span>";
    }).join("");
    legendEl.hidden = false;
  }

  function setLayer(key) {
    if (!(key in D.LAYERS)) return;
    var def = D.LAYERS[key];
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
      window.GeoGlobe.setLayer(key);
      window.GeoGlobe.setBorders(state.bordersOn);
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

  /* ---------- ویکی‌پدیا (متن و تصویر) ---------- */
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

  /* ---------- کارت پایین‌کشی (Sheet) ---------- */
  var sheet = $("#sheet"), sheetFlag = $("#sheetFlag"), sheetKind = $("#sheetKind"), sheetTitle = $("#sheetTitle"),
      sheetEn = $("#sheetEn"), sheetBadges = $("#sheetBadges"), sheetFacts = $("#sheetFacts"),
      sheetDesc = $("#sheetDesc"), sheetGallery = $("#sheetGallery"), sheetActions = $("#sheetActions");
  var stage = $("#stage");

  function openSheet() {
    sheet.hidden = false;
    stage.classList.add("has-sheet");
  }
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

  /* ---------- تصاویر ماهواره‌ای کشور ---------- */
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
    var token = state.sheetToken;

    /* نشان و تیتر */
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

    /* مشخصات */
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
    sheetFacts.innerHTML = facts;
    sheetFacts.hidden = !facts;

    /* توضیح */
    var subTxt = c && c.sub ? c.sub : "";
    var defDesc = c
      ? (name + " کشوری در " + (subTxt || contFa(c.cont) || "این منطقه") + " است" + (c.cap ? " و پایتخت آن " + c.cap + " است." : ".") + (c.pop ? " جمعیت آن حدود " + fmtNum(c.pop) + " نفر است." : ""))
      : (name + " منطقه‌ای بر روی کرهٔ زمین است.");
    sheetDesc.textContent = defDesc;
    sheetDesc.classList.remove("is-loading");

    /* نگارخانه */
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

    /* دکمه‌ها */
    var acts = "";
    if (iso) {
      acts += '<button type="button" class="sbtn is-primary" data-act="fly">پرواز روی کره</button>';
      acts += '<button type="button" class="sbtn" data-act="flag">دانشنامهٔ پرچم</button>';
      acts += '<button type="button" class="sbtn" data-act="page">صفحهٔ کشور</button>';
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
      });
    });
    sheetActions.hidden = !acts;
    openSheet();

    /* متن و تصویر ویکی‌پدیا */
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
