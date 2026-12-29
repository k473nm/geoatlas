
  /* ---------- کش و بارگذاری رسانهٔ ویکی‌پدیا ---------- */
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
    // prefer a thumbnail around 500-640px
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

  /* ---------- صفحهٔ کشور (Wikipedia-like) ---------- */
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
    facts += factHtml("مختصات مرکز", fmtCoords(c.lat, c.lon), true);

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
        '<section class="cpage-block"><h2>پرچم‌های تاریخی</h2><div class="cpage-flags" id="cpageFlags"></div></section>' +
        '<div class="cpage-links">' +
          '<a class="btn btn-ghost btn-sm" href="https://fa.wikipedia.org/wiki/' + encodeURIComponent(name) + '" target="_blank" rel="noopener">صفحهٔ ویکی‌پدیا ↗</a>' +
          '<button type="button" class="btn btn-ghost btn-sm" data-act="fly2">پرواز روی کره</button>' +
        '</div>' +
      '</div>';
    document.body.appendChild(el);
    countryPageEl = el;
    document.body.style.overflow = "hidden";

    // skeletons
    var gal = el.querySelector("#cpageGallery");
    for (var s = 0; s < 4; s++) { var sk = document.createElement("div"); sk.className = "cpage-skel"; gal.appendChild(sk); }
    var fl = el.querySelector("#cpageFlags");
    var sk2 = document.createElement("p"); sk2.className = "cpage-loading"; sk2.textContent = "در حال بارگذاری پرچم‌های تاریخی…"; fl.appendChild(sk2);

    el.querySelector(".cpage-close").addEventListener("click", closeCountryPage);
    var flyBtn = el.querySelector('[data-act="fly2"]');
    if (flyBtn) flyBtn.addEventListener("click", function () { closeCountryPage(); focusCountry(iso); });

    var token = ++state.sheetToken;

    // text
    fetchWiki("fa", name).then(function (res) {
      if (token !== state.sheetToken && countryPageEl !== el) return;
      var p = el.querySelector("#cpageDesc");
      if (!p) return;
      if (res && res.text) { p.textContent = shortText(res.text, 1500); p.classList.remove("is-loading"); }
      else { p.textContent = "متن ویکی‌پدیا در دسترس نیست."; p.classList.remove("is-loading"); }
    });

    // images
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

    // historical flags
    fetchMediaList("Flag of " + c.en).then(function (items) {
      if (countryPageEl !== el) return;
      var flags = items.filter(function (it) {
        if (it.type !== "image") return false;
        var t = (it.title || "").toLowerCase();
        var cap = (it.caption && it.caption.text) ? it.caption.text : "";
        if (!/flag/i.test(t) && !/flag/i.test(cap)) return false;
        return true;
      });
      // skip the first (current flag) to focus on historical variants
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
