/* GeoAtlas — اتصال رابط کاربری به کرهٔ سه‌بعدی */
(function () {
  "use strict";

  var D = window.GEO_DATA;
  var $ = function (sel, root) { return (root || document).querySelector(sel); };
  var $$ = function (sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); };

  var state = {
    layer: "natural",
    bordersOn: false,
    autoRotate: true,
    recordTab: D.RECORD_TABS[0].key,
    globeReady: false
  };

  /* ---------- ابزارها ---------- */
  function toEnDigits(s) {
    return String(s).replace(/[۰-۹]/g, function (c) { return String("۰۱۲۳۴۵۶۷۸۹".indexOf(c)); })
      .replace(/[٠-٩]/g, function (c) { return String("٠١٢٣٤٥٦٧٨٩".indexOf(c)); });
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
  function fmtCoords(lat, lon) {
    var ns = lat >= 0 ? "N" : "S";
    var ew = lon >= 0 ? "E" : "W";
    return Math.abs(lat).toFixed(2) + "° " + ns + " · " + Math.abs(lon).toFixed(2) + "° " + ew;
  }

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
      var key = c.getAttribute("data-layer");
      setLayer(key);
      var stage = $("#stage");
      if (stage && stage.scrollIntoView) stage.scrollIntoView({ behavior: "smooth", block: "center" });
      e.preventDefault();
    });
  });

  /* ---------- کارت اطلاعات ---------- */
  var infoCard = $("#infoCard"), infoKind = $("#infoKind"), infoTitle = $("#infoTitle"),
      infoEn = $("#infoEn"), infoDesc = $("#infoDesc"), infoCoords = $("#infoCoords");

  function showInfo(info) {
    if (!info) { infoCard.hidden = true; return; }
    if (info.type === "country") {
      infoKind.textContent = "کشور · COUNTRY";
      infoTitle.textContent = info.fa;
      infoEn.textContent = info.name;
      infoDesc.textContent = "یک کشور روی نقشهٔ سیاسی زمین. نام فارسی و انگلیسی آن از داده‌های Natural Earth خوانده شده است.";
      infoCoords.textContent = fmtCoords(info.lat, info.lon);
    } else if (info.type === "pin") {
      var p = info.pin;
      infoKind.textContent = "نشانهٔ شاخص · LANDMARK";
      infoTitle.textContent = p.fa;
      infoEn.textContent = p.en || "";
      infoDesc.textContent = p.desc || "";
      infoCoords.textContent = fmtCoords(p.lat, p.lon);
    } else {
      infoKind.textContent = "نقطهٔ انتخابی · POINT";
      infoTitle.textContent = info.lat > 66 ? "ناحیهٔ قطبی شمال" : (info.lat < -60 ? "ناحیهٔ قطبی جنوب" : "نقطهٔ روی کره");
      infoEn.textContent = "SELECTED POINT";
      infoDesc.textContent = "این نقطه روی کره انتخاب شد. برای دیدن نام کشورها، نشانه‌ها و رکوردها از جست‌وجو یا فهرست رکوردها استفاده کن.";
      infoCoords.textContent = fmtCoords(info.lat, info.lon);
    }
    infoCard.hidden = false;
  }

  $("#infoClose").addEventListener("click", function () {
    infoCard.hidden = true;
    if (window.GeoGlobe && state.globeReady) window.GeoGlobe.clearSelection();
  });

  /* ---------- حباب راهنما (هاور) ---------- */
  var tooltip = $("#tooltip"), stage = $("#stage");
  function showTooltip(info, x, y) {
    if (!info || info.type === "point" || !x) { tooltip.hidden = true; return; }
    var rect = stage.getBoundingClientRect();
    var px = x - rect.left, py = y - rect.top;
    px = Math.max(70, Math.min(rect.width - 70, px));
    tooltip.innerHTML = info.fa + (info.en ? "<small>" + info.en + "</small>" : "");
    tooltip.style.left = px + "px";
    tooltip.style.top = py + "px";
    tooltip.hidden = false;
  }

  /* ---------- جست‌وجو ---------- */
  var searchInput = $("#geoSearch"), searchResults = $("#searchResults"), searchClear = $("#searchClear");
  var searchIndex = [];
  var searchFocus = -1, searchHits = [];

  function buildSearchIndex() {
    Object.keys(D.COUNTRY_FA).forEach(function (en) {
      var fa = D.COUNTRY_FA[en];
      searchIndex.push({ type: "country", fa: fa, en: en, norm: normalize(fa + " " + en + " " + en.replace(/\./g, "")), label: "کشور" });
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
    return starts.concat(contains).slice(0, 8);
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
      li.innerHTML = "<span>" + item.fa + "</span><span class=\"sr-type\">" + item.label + "</span>";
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
    if (!state.globeReady) return;
    scrollToStage();
    if (item.type === "country") {
      window.GeoGlobe.selectCountryByName(item.en);
    } else if (item.pin) {
      window.GeoGlobe.selectPin(item.pin);
    }
  }

  function scrollToStage() {
    if (stage && stage.scrollIntoView) stage.scrollIntoView({ behavior: "smooth", block: "center" });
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

  /* ---------- کنترل‌های کره ---------- */
  var btnRotate = $("#btnRotate"), btnReset = $("#btnReset"), btnZoomIn = $("#btnZoomIn"), btnZoomOut = $("#btnZoomOut");

  btnRotate.addEventListener("click", function () {
    state.autoRotate = !state.autoRotate;
    btnRotate.classList.toggle("is-on", state.autoRotate);
    btnRotate.setAttribute("aria-pressed", state.autoRotate ? "true" : "false");
    if (state.globeReady) window.GeoGlobe.setAutoRotate(state.autoRotate);
  });
  btnReset.addEventListener("click", function () {
    if (!state.globeReady) return;
    $(".info-card") && (infoCard.hidden = true);
    window.GeoGlobe.clearSelection();
    window.GeoGlobe.resetView();
  });
  btnBorders.addEventListener("click", function () {
    state.bordersOn = !state.bordersOn;
    updateBordersBtn();
    if (state.globeReady) window.GeoGlobe.setBorders(state.bordersOn);
  });
  btnZoomIn.addEventListener("click", function () { if (state.globeReady) window.GeoGlobe.zoomBy(0.85); });
  btnZoomOut.addEventListener("click", function () { if (state.globeReady) window.GeoGlobe.zoomBy(1.18); });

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
        '<span class="rk-name">' + it.fa + ' <small dir="ltr">' + it.en + "</small></span>" +
        '<span class="rk-val">' + it.value + ' <small class="mono">' + tab.unit + "</small></span>" +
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
      onSelect: function (info) { showInfo(info); },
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

    // پس از اولین تعامل، راهنمای پایین کره محو می‌شود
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
})();
