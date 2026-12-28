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
      acts += '<a class="sbtn" href="' + "https://fa.wikipedia.org/wiki/" + encodeURIComponent(c ? c.fa : name) + '" target="_blank" rel="noopener">ویکی‌پدیا ↗</a>';
      acts += '<a class="sbtn" href="' + tight + '" target="_blank" rel="noopener">تصویر ماهواره‌ای ↗</a>';
    }
    sheetActions.innerHTML = acts;
    $$("[data-act]", sheetActions).forEach(function (b) {
      b.addEventListener("click", function () {
        var act = b.getAttribute("data-act");
        if (act === "flag") { openFlagModal(iso); }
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

  function openPin(pin) {
    state.sheetKind = "pin";
    state.sheetToken++;
    sheetKind.textContent = "نشانهٔ شاخص · LANDMARK";
    sheetTitle.textContent = pin.fa;
    sheetEn.textContent = pin.en || "";
    sheetFlag.innerHTML = '<div class="sheet-flag is-mono">◆</div>';
    sheetBadges.innerHTML = "";
    sheetFacts.innerHTML = factHtml("مختصات", fmtCoords(pin.lat, pin.lon), true);
    sheetDesc.textContent = pin.desc || "";
    sheetDesc.classList.remove("is-loading");
    sheetGallery.hidden = true;
    sheetGallery.innerHTML = "";
    sheetActions.hidden = true;
    sheetActions.innerHTML = "";
    openSheet();
  }

  function openPoint(lat, lon) {
    state.sheetKind = "point";
    state.sheetToken++;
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
    openSheet();
  }

  function handleSelect(info) {
    if (!info) { closeSheet(false); return; }
    if (info.type === "country") openCountry(info);
    else if (info.type === "pin") openPin(info.pin);
    else openPoint(info.lat, info.lon);
  }

  /* ---------- حباب راهنما (هاور) ---------- */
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

  /* ---------- جست‌وجو ---------- */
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
    return starts.concat(contains).slice(0, 9);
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
      var lead = item.type === "country"
        ? '<img class="sr-flag" src="' + flagUrl(item.iso) + '" alt="" loading="lazy">'
        : '<span class="sr-ico" aria-hidden="true">' + (item.label === "رکورد" ? "★" : "◆") + "</span>";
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
    } else if (item.pin) {
      if (!state.globeReady) return;
      scrollToStage();
      window.GeoGlobe.selectPin(item.pin);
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

  /* ---------- پرواز روی کشور (از جست‌وجو، دانشنامه، کارت) ---------- */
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

  /* ---------- کنترل‌های کره ---------- */
  var btnRotate = $("#btnRotate"), btnReset = $("#btnReset"), btnZoomIn = $("#btnZoomIn"), btnZoomOut = $("#btnZoomOut"), btnLabels = $("#btnLabels");

  btnRotate.addEventListener("click", function () {
    state.autoRotate = !state.autoRotate;
    btnRotate.classList.toggle("is-on", state.autoRotate);
    btnRotate.setAttribute("aria-pressed", state.autoRotate ? "true" : "false");
    if (state.globeReady) window.GeoGlobe.setAutoRotate(state.autoRotate);
  });
  btnReset.addEventListener("click", function () {
    if (!state.globeReady) return;
    closeSheet(true);
    window.GeoGlobe.clearSelection();
    window.GeoGlobe.resetView();
  });
  btnBorders.addEventListener("click", function () {
    state.bordersOn = !state.bordersOn;
    updateBordersBtn();
    if (state.globeReady) window.GeoGlobe.setBorders(state.bordersOn);
  });
  btnZoomIn.addEventListener("click", function () { if (state.globeReady) window.GeoGlobe.zoomBy(0.78); });
  btnZoomOut.addEventListener("click", function () { if (state.globeReady) window.GeoGlobe.zoomBy(1.22); });
  if (btnLabels) btnLabels.addEventListener("click", function () {
    if (!state.globeReady) return;
    var on = !(window.GeoGlobe.isLabelsOn && window.GeoGlobe.isLabelsOn());
    if (window.GeoGlobe.setLabels) window.GeoGlobe.setLabels(on);
    btnLabels.classList.toggle("is-on", on);
    btnLabels.setAttribute("aria-pressed", on ? "true" : "false");
  });
  if (btnLabels) btnLabels.addEventListener("click", function () {
    if (!state.globeReady) return;
    var on = !(window.GeoGlobe.isLabelsOn && window.GeoGlobe.isLabelsOn());
    if (window.GeoGlobe.setLabels) window.GeoGlobe.setLabels(on);
    btnLabels.classList.toggle("is-on", on);
    btnLabels.setAttribute("aria-pressed", on ? "true" : "false");
  });

  /* ---------- رکوردها ---------- */
  var recordTabs = $("#recordTabs"), recordList = $("#recordList");

  function renderRecordTabs() {
    recordTabs.innerHTML = "";
    D.RECORD_TABS.forEach(function (tab) {
      var b = document.createElement("button");
      b.type = "button";
      b.className = "record-tab" + (tab.key === state.recordTab ? " is-active" : "");
      b.setAttribute("role", "tab");
      b.setAttribute("aria-selected", tab.key === state.recordTab ? "true" : "false");
      b.textContent = tab.fa;
      b.addEventListener("click", function () { state.recordTab = tab.key; renderRecordTabs(); renderRecordList(); });
      recordTabs.appendChild(b);
    });
  }

  function renderRecordList() {
    var tab = D.RECORD_TABS.filter(function (t) { return t.key === state.recordTab; })[0] || D.RECORD_TABS[0];
    recordList.innerHTML = "";
    recordList.setAttribute("aria-label", tab.fa + " (unit: " + tab.unit + ")");
    tab.items.forEach(function (it) {
      var li = document.createElement("li");
      li.setAttribute("tabindex", "0");
      li.setAttribute("role", "button");
      li.innerHTML =
        '<span class="rk-name">' + esc(it.fa) + ' <small dir="ltr">' + esc(it.en) + "</small></span>" +
        '<span class="rk-val">' + esc(it.value) + ' <small class="mono">' + tab.unit + "</small></span>" +
        '<span class="rk-go">پرواز به نقطه ←</span>';
      function go() {
        if (!state.globeReady) return;
        scrollToStage();
        window.GeoGlobe.selectPin({ fa: it.fa, en: it.en, desc: tab.fa + " · " + it.value + " " + tab.unit, lat: it.lat, lon: it.lon });
      }
      li.addEventListener("click", go);
      li.addEventListener("keydown", function (e) { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); go(); } });
      recordList.appendChild(li);
    });
  }

  /* ---------- پنجرهٔ بزرگ تصویر (Lightbox) ---------- */
  var lightbox = $("#lightbox");
  function openLightbox(src, caption) {
    lightbox.innerHTML = '<button type="button" class="lb-close" aria-label="بستن تصویر">×</button>' +
      '<img alt="" src="' + esc(src) + '"><figcaption>' + esc(caption || "") + "</figcaption>";
    lightbox.hidden = false;
    document.body.style.overflow = "hidden";
    $(".lb-close", lightbox).addEventListener("click", closeLightbox);
    lightbox.onclick = function (e) { if (e.target === lightbox) closeLightbox(); };
  }
  function closeLightbox() {
    lightbox.hidden = true;
    lightbox.innerHTML = "";
    if (!flagModal.hidden) document.body.style.overflow = "hidden"; else document.body.style.overflow = "";
  }

  /* ---------- رنگ‌های پرچم (نمونه‌گیری از تصویر محلی) ---------- */
  var PALETTE = [
    { name: "سبز", hex: "#1f8a3b", rgb: [31, 138, 59] }, { name: "سبز تیره", hex: "#0c5a2a", rgb: [12, 90, 42] },
    { name: "سفید", hex: "#ffffff", rgb: [255, 255, 255] }, { name: "سرخ", hex: "#d2232a", rgb: [210, 35, 42] },
    { name: "شرابی", hex: "#7b1e3a", rgb: [123, 30, 58] }, { name: "آبی", hex: "#1f5fb4", rgb: [31, 95, 180] },
    { name: "آبی روشن", hex: "#7fc4ef", rgb: [127, 196, 239] }, { name: "فیروزه‌ای", hex: "#2aa6a6", rgb: [42, 166, 166] },
    { name: "زرد", hex: "#f4c430", rgb: [244, 196, 48] }, { name: "نارنجی", hex: "#ef7d22", rgb: [239, 125, 34] },
    { name: "سیاه", hex: "#111111", rgb: [17, 17, 17] }, { name: "خاکستری", hex: "#8b8b8b", rgb: [139, 139, 139] },
    { name: "قهوه‌ای", hex: "#7a4a24", rgb: [122, 74, 36] }, { name: "بنفش", hex: "#7a3fa0", rgb: [122, 63, 160] },
    { name: "صورتی", hex: "#e75480", rgb: [231, 84, 128] }, { name: "کرم", hex: "#e8d8a8", rgb: [232, 216, 168] }
  ];
  var colorCache = {};
  var colorCanvas = null;
  function sampleFlagColors(iso) {
    if (colorCache[iso]) return colorCache[iso];
    colorCache[iso] = new Promise(function (resolve) {
      var img = new Image();
      img.onload = function () {
        try {
          if (!colorCanvas) colorCanvas = document.createElement("canvas");
          var w = 48, h = Math.max(24, Math.round(48 * img.height / Math.max(1, img.width)));
          colorCanvas.width = w; colorCanvas.height = h;
          var ctx = colorCanvas.getContext("2d", { willReadFrequently: true });
          ctx.drawImage(img, 0, 0, w, h);
          var data = ctx.getImageData(0, 0, w, h).data;
          var counts = {};
          for (var i = 0; i < data.length; i += 4) {
            if (data[i + 3] < 128) continue;
            var best = -1, bestD = 1e9;
            for (var k = 0; k < PALETTE.length; k++) {
              var p = PALETTE[k].rgb;
              var d = (data[i] - p[0]) * (data[i] - p[0]) + (data[i + 1] - p[1]) * (data[i + 1] - p[1]) + (data[i + 2] - p[2]) * (data[i + 2] - p[2]);
              if (d < bestD) { bestD = d; best = k; }
            }
            if (best >= 0) counts[best] = (counts[best] || 0) + 1;
          }
          var total = (w * h) || 1;
          var list = Object.keys(counts).map(function (k) {
            return { name: PALETTE[k].name, hex: PALETTE[k].hex, share: counts[k] / total };
          }).sort(function (a, b) { return b.share - a.share; });
          var top = [];
          var used = {};
          for (var j = 0; j < list.length && top.length < 3; j++) {
            if (list[j].share < 0.055) break;
            if (used[list[j].name]) continue;
            used[list[j].name] = 1;
            top.push({ name: list[j].name, hex: list[j].hex, share: list[j].share });
          }
          resolve(top);
        } catch (e) { resolve([]); }
      };
      img.onerror = function () { resolve([]); };
      img.src = flagUrl(iso);
    });
    return colorCache[iso];
  }

  /* ---------- دانشنامهٔ پرچم ---------- */
  var flagList = [];
  function buildFlagList() {
    flagList = Object.keys(C).map(function (iso) {
      var c = C[iso];
      return { iso: iso, fa: c.fa, en: c.en, cont: c.cont, sub: c.sub, norm: normalize(c.fa + " " + c.en + " " + c.iso3 + " " + c.sub + " " + contFa(c.cont)) };
    }).sort(function (a, b) { return a.fa.localeCompare(b.fa, "fa"); });
  }

  function renderFlagFamilies() {
    var wrap = $("#flagFams");
    wrap.innerHTML = FLAG_FAMILIES.map(function (f) {
      return '<article class="fam"><div class="fam-top"><h3>' + esc(f.fa) + '</h3><span class="fam-en">' + esc(f.en) + "</span></div>" +
        '<div class="fam-dots" aria-hidden="true">' + f.colors.map(function (c) { return '<i style="background:' + c + '"></i>'; }).join("") + "</div>" +
        "<p>" + esc(f.desc) + "</p></article>";
    }).join("");
  }

  var flagState = { q: "", cont: "all", shown: 48 };
  var flagGrid = $("#flagGrid"), flagCount = $("#flagCount"), flagEmpty = $("#flagEmpty"), flagMoreWrap = $("#flagMoreWrap");
  var flagSearch = $("#flagSearch"), flagSearchClear = $("#flagSearchClear");

  function renderFlagFilters() {
    var wrap = $("#flagFilters");
    wrap.innerHTML = "";
    CONT.forEach(function (ct) {
      var b = document.createElement("button");
      b.type = "button";
      b.className = "fchip" + (flagState.cont === ct.key ? " is-active" : "");
      b.textContent = ct.fa;
      b.setAttribute("aria-pressed", flagState.cont === ct.key ? "true" : "false");
      b.addEventListener("click", function () {
        flagState.cont = ct.key; flagState.shown = 48;
        renderFlagFilters(); renderFlagGrid();
      });
      wrap.appendChild(b);
    });
  }

  function filteredFlags() {
    var nq = normalize(flagState.q);
    return flagList.filter(function (f) {
      if (flagState.cont !== "all" && f.cont !== flagState.cont) return false;
      if (!nq) return true;
      return f.norm.indexOf(nq) >= 0;
    });
  }

  function renderFlagGrid() {
    var list = filteredFlags();
    var slice = list.slice(0, flagState.shown);
    flagGrid.innerHTML = "";
    slice.forEach(function (f) {
      var b = document.createElement("button");
      b.type = "button";
      b.className = "flag-card";
      b.setAttribute("data-iso", f.iso);
      b.setAttribute("aria-label", "پرچم " + f.fa);
      b.innerHTML =
        '<span class="flag-frame"><img src="' + flagUrl(f.iso) + '" alt="پرچم ' + esc(f.fa) + '" loading="lazy" decoding="async" width="160" height="107"></span>' +
        "<strong>" + esc(f.fa) + "</strong>" +
        '<span class="fc-meta"><small dir="ltr">' + esc(f.en) + '</small><span class="fc-cont">' + esc(contFa(f.cont)) + "</span></span>";
      b.addEventListener("click", function () { openFlagModal(f.iso); });
      flagGrid.appendChild(b);
    });
    flagEmpty.hidden = list.length > 0;
    flagMoreWrap.hidden = list.length <= slice.length;
    flagCount.textContent = "نمایش " + toFaDigits(slice.length) + " از " + toFaDigits(list.length) + " پرچم";
  }

  flagSearch.addEventListener("input", function () {
    flagState.q = flagSearch.value;
    flagState.shown = 48;
    flagSearchClear.hidden = !flagState.q;
    renderFlagGrid();
  });
  flagSearchClear.addEventListener("click", function () {
    flagSearch.value = ""; flagState.q = ""; flagState.shown = 48;
    flagSearchClear.hidden = true; renderFlagGrid(); flagSearch.focus();
  });
  $("#flagMore").addEventListener("click", function () { flagState.shown += 72; renderFlagGrid(); });

  /* ---------- پنجرهٔ جزئیات پرچم ---------- */
  var flagModal = $("#flagModal");
  function openFlagModal(iso) {
    var c = C[iso];
    if (!c) return;
    state.flagModalIso = iso;
    var wikiTitle = "پرچم " + c.fa;
    flagModal.innerHTML =
      '<div class="modal" role="dialog" aria-modal="true" aria-label="دانشنامهٔ پرچم ' + esc(c.fa) + '">' +
        '<div class="modal-box">' +
          '<button type="button" class="modal-close" aria-label="بستن">×</button>' +
          '<div class="fm-body">' +
            '<div class="fm-flag"><img src="' + flagUrl(iso) + '" alt="پرچم ' + esc(c.fa) + '"></div>' +
            '<div class="fm-head"><div><h3>' + esc(c.fa) + '</h3><span class="fm-en">' + esc(c.en) + " · " + esc(c.iso3) + "</span></div>" +
              '<div class="fm-tags"><span>' + esc(contFa(c.cont)) + "</span>" + (c.sub ? "<span>" + esc(c.sub) + "</span>" : "") + "</div></div>" +
            '<div class="fm-facts">' +
              factHtml("پایتخت", c.cap) + factHtml("جمعیت", fmtNum(c.pop)) + factHtml("مساحت", c.area ? fmtNum(c.area) + " کیلومتر مربع" : "") +
            "</div>" +
            '<div class="fm-block"><h4>MEANING / معنی رنگ‌ها و نشانه‌ها</h4><p id="fmNote"></p><div class="fm-colors" id="fmColors"></div></div>' +
            '<div class="fm-block"><h4>WIKIPEDIA / بیشتر دربارهٔ این پرچم</h4><p id="fmWiki" class="is-loading">در حال خواندن از ویکی‌پدیای فارسی…</p></div>' +
            '<div class="fm-actions">' +
              '<button type="button" class="btn btn-primary btn-sm" data-act="fly">نمایش روی کره</button>' +
              '<a class="btn btn-ghost btn-sm" href="https://fa.wikipedia.org/wiki/' + encodeURIComponent(wikiTitle) + '" target="_blank" rel="noopener">صفحهٔ ویکی‌پدیا ↗</a>' +
            "</div>" +
          "</div>" +
        "</div>" +
      "</div>";
    flagModal.hidden = false;
    document.body.style.overflow = "hidden";
    var box = $(".modal-box", flagModal);
    $(".modal-close", flagModal).addEventListener("click", closeFlagModal);
    $(".modal", flagModal).addEventListener("click", function (e) { if (e.target === e.currentTarget) closeFlagModal(); });
    $('[data-act="fly"]', flagModal).addEventListener("click", function () {
      var target = iso;
      closeFlagModal();
      focusCountry(target);
    });

    var noteEl2 = $("#fmNote", flagModal), colorsEl = $("#fmColors", flagModal);
    var curated = FLAG_NOTES[iso];
    noteEl2.textContent = curated || "رنگ‌ها و نشانه‌های این پرچم را می‌توانی در بخش «بیشتر دربارهٔ این پرچم» بخوانی.";
    sampleFlagColors(iso).then(function (cols) {
      if (state.flagModalIso !== iso) return;
      if (cols.length) {
        colorsEl.innerHTML = cols.map(function (col) {
          return '<span><i style="background:' + col.hex + '"></i>' + esc(col.name) + " · " + toFaDigits(Math.round(col.share * 100)) + "٪</span>";
        }).join("");
        if (!curated) {
          var names = cols.map(function (x) { return x.name; });
          var join = names.length > 1 ? names.slice(0, -1).join("، ") + " و " + names[names.length - 1] : names[0];
          noteEl2.textContent = "بیشترین رنگ‌های پرچم " + c.fa + ": " + join + ". برای خواندن معنی دقیق رنگ‌ها و نشانه‌ها بخش «بیشتر دربارهٔ این پرچم» را ببین.";
        }
      }
    });

    var wikiEl = $("#fmWiki", flagModal);
    fetchWiki("fa", wikiTitle).then(function (res) {
      if (state.flagModalIso !== iso) return;
      if (res && res.text) {
        wikiEl.textContent = shortText(res.text, 700);
        wikiEl.classList.remove("is-loading");
      } else {
        wikiEl.textContent = "متن ویکی‌پدیا در دسترس نیست. با اینترنت دوباره امتحان کن یا معنی رنگ‌ها را از بخش بالا بخوان.";
        wikiEl.classList.remove("is-loading");
      }
    });
    if (box) box.scrollTop = 0;
  }
  function closeFlagModal() {
    if (flagModal.hidden) return;
    flagModal.hidden = true;
    flagModal.innerHTML = "";
    state.flagModalIso = null;
    if (lightbox.hidden) document.body.style.overflow = "";
  }

  /* ---------- کلید Escape ---------- */
  document.addEventListener("keydown", function (e) {
    if (e.key !== "Escape") return;
    if (!lightbox.hidden) closeLightbox();
    else if (!flagModal.hidden) closeFlagModal();
    else if (!sheet.hidden) closeSheet(true);
    else if (menu.classList.contains("open")) { menu.classList.remove("open"); menuBtn.setAttribute("aria-expanded", "false"); }
  });

  /* ---------- منو، نوار پیشرفت ---------- */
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

  /* ---------- راه‌اندازی ---------- */
  function boot() {
    buildLayerBar();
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

  /* ---------- Service Worker (PWA) ---------- */
  if ("serviceWorker" in navigator && location.protocol === "https:") {
    window.addEventListener("load", function () {
      navigator.serviceWorker.register("sw.js").catch(function () {});
    });
  }

  /* برای بازی و بخش‌های دیگر */
  window.GeoApp = { focusCountry: focusCountry, flagUrl: flagUrl, normalize: normalize, toFaDigits: toFaDigits };
})();
