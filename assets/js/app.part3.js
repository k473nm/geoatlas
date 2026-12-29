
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
            '<div class="fm-block"><h4>WIKIPEDIA / بیشتر دربارهٔ این کشور</h4><p id="fmWiki" class="is-loading">در حال خواندن از ویکی‌پدیای فارسی…</p></div>' +
            '<div class="fm-block"><h4>GALLERY / تصاویر ' + esc(c.fa) + '</h4><div class="fm-gallery" id="fmGallery"></div></div>' +
            '<div class="fm-block"><h4>HISTORY / پرچم‌های تاریخی</h4><div class="fm-gallery is-flags" id="fmFlags"></div></div>' +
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
        wikiEl.textContent = shortText(res.text, 1400);
        wikiEl.classList.remove("is-loading");
      } else {
        return fetchWiki("fa", c.fa).then(function (r2) {
          if (state.flagModalIso !== iso) return;
          if (r2 && r2.text) {
            wikiEl.textContent = shortText(r2.text, 1400);
          } else {
            wikiEl.textContent = "متن ویکی‌پدیا در دسترس نیست. با اینترنت دوباره امتحان کن یا معنی رنگ‌ها را از بخش بالا بخوان.";
          }
          wikiEl.classList.remove("is-loading");
        });
      }
    });

    // تصاویر کشور (طبیعت، تاریخ، هنر، مردم) از ویکی‌پدیای انگلیسی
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

    // پرچم‌های تاریخی
    var fmFlags = $("#fmFlags", flagModal);
    var flSk = document.createElement("p"); flSk.className = "cpage-loading"; flSk.textContent = "در حال بارگذاری پرچم‌های تاریخی…"; fmFlags.appendChild(flSk);
    fetchMediaList("Flag of " + c.en).then(function (items) {
      if (state.flagModalIso !== iso) return;
      var flags = items.filter(function (it) {
        if (it.type !== "image") return false;
        var t = (it.title || "").toLowerCase();
        var cap = (it.caption && it.caption.text) ? it.caption.text : "";
        if (!/flag/i.test(t) && !/flag/i.test(cap)) return false;
        return true;
      });
      if (flags.length > 1) flags = flags.slice(1);
      fmFlags.innerHTML = "";
      if (!flags.length) { fmFlags.innerHTML = '<p class="cpage-empty">پرچم تاریخی یافت نشد.</p>'; return; }
      flags.slice(0, 24).forEach(function (it) {
        var src = mediaSrc(it);
        var full = mediaFull(it);
        var cap = (it.caption && it.caption.text) ? it.caption.text : cleanTitle(it.title);
        var btn = document.createElement("button");
        btn.type = "button";
        btn.className = "cpage-flagshot";
        btn.setAttribute("aria-label", "بزرگ کردن پرچم: " + cap);
        btn.innerHTML = '<img src="' + esc(src) + '" alt="' + esc(cap) + '" loading="lazy" decoding="async"><span>' + esc(cap) + '</span>';
        btn.addEventListener("click", function () { openLightbox(full || src, cap); });
        fmFlags.appendChild(btn);
      });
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
    else if (countryPageEl) closeCountryPage();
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
