/* GeoAtlas — بازی جغرافیا: «X در کدام کشور است؟» در سه سطح با اکس‌پی، رتبه و رکورد */
(function () {
  "use strict";

  var C = window.GEO_COUNTRIES || {};
  var $ = function (sel, root) { return (root || document).querySelector(sel); };
  var $$ = function (sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); };
  var FA_DIGITS = "۰۱۲۳۴۵۶۷۸۹";
  function fa(s) { return String(s).replace(/[0-9]/g, function (c) { return FA_DIGITS[+c]; }); }
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>\"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function shuffle(a) { for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
  function sample(arr, n) { return shuffle(arr.slice()).slice(0, n); }

  var ALL = Object.keys(C).filter(function (iso) { return C[iso] && C[iso].fa; });

  /* ---------- دادهٔ ویژگی‌های جغرافیایی ---------- */
  // cat: river | peak | landmark | lake | desert | city
  // famous: برای سطح ساده
  var ITEMS = [
    // رودها
    { id: "r-nile", cat: "river", fa: "نیل", en: "Nile", iso: "EG", famous: true },
    { id: "r-amazon", cat: "river", fa: "آمازون", en: "Amazon", iso: "BR", famous: true },
    { id: "r-yangtze", cat: "river", fa: "یانگ‌تسه", en: "Yangtze", iso: "CN", famous: true },
    { id: "r-mississippi", cat: "river", fa: "میسیسیپی", en: "Mississippi", iso: "US", famous: true },
    { id: "r-yenisei", cat: "river", fa: "ینیسه‌ای", en: "Yenisei", iso: "RU", famous: false },
    { id: "r-yellow", cat: "river", fa: "رود زرد", en: "Yellow River", iso: "CN", famous: true },
    { id: "r-ob", cat: "river", fa: "اُب", en: "Ob", iso: "RU", famous: false },
    { id: "r-parana", cat: "river", fa: "پارانا", en: "Paraná", iso: "AR", famous: false },
    { id: "r-congo", cat: "river", fa: "کنگو", en: "Congo", iso: "CD", famous: true },
    { id: "r-amur", cat: "river", fa: "آمور", en: "Amur", iso: "RU", famous: false },
    { id: "r-lena", cat: "river", fa: "لنا", en: "Lena", iso: "RU", famous: false },
    { id: "r-mekong", cat: "river", fa: "مکونگ", en: "Mekong", iso: "VN", famous: false },
    { id: "r-volga", cat: "river", fa: "ولگا", en: "Volga", iso: "RU", famous: true },
    { id: "r-karun", cat: "river", fa: "کارون", en: "Karun", iso: "IR", famous: false },
    { id: "r-danube", cat: "river", fa: "دانوب", en: "Danube", iso: "DE", famous: true },
    { id: "r-rhine", cat: "river", fa: "راین", en: "Rhine", iso: "DE", famous: true },
    { id: "r-seine", cat: "river", fa: "سن", en: "Seine", iso: "FR", famous: true },
    { id: "r-thames", cat: "river", fa: "تمز", en: "Thames", iso: "GB", famous: true },
    { id: "r-ganges", cat: "river", fa: "گنگ", en: "Ganges", iso: "IN", famous: true },
    { id: "r-indus", cat: "river", fa: "سند", en: "Indus", iso: "PK", famous: false },
    { id: "r-brahmaputra", cat: "river", fa: "برهم‌پوترا", en: "Brahmaputra", iso: "IN", famous: false },
    { id: "r-zambezi", cat: "river", fa: "زامبزی", en: "Zambezi", iso: "ZM", famous: false },
    { id: "r-euphrates", cat: "river", fa: "فرات", en: "Euphrates", iso: "IQ", famous: false },
    { id: "r-tigris", cat: "river", fa: "دجله", en: "Tigris", iso: "IQ", famous: false },
    { id: "r-murray", cat: "river", fa: "موری", en: "Murray", iso: "AU", famous: false },
    // قله‌ها
    { id: "p-everest", cat: "peak", fa: "اورست", en: "Everest", iso: "NP", famous: true },
    { id: "p-k2", cat: "peak", fa: "کی‌۲", en: "K2", iso: "PK", famous: true },
    { id: "p-kangchen", cat: "peak", fa: "کانچن‌جونگا", en: "Kangchenjunga", iso: "NP", famous: false },
    { id: "p-lhotse", cat: "peak", fa: "له‌تسه", en: "Lhotse", iso: "NP", famous: false },
    { id: "p-makalu", cat: "peak", fa: "ماکالو", en: "Makalu", iso: "NP", famous: false },
    { id: "p-chooyu", cat: "peak", fa: "چو ایو", en: "Cho Oyu", iso: "NP", famous: false },
    { id: "p-dhaulagiri", cat: "peak", fa: "دائولاگیری", en: "Dhaulagiri", iso: "NP", famous: false },
    { id: "p-manaslu", cat: "peak", fa: "ماناسلو", en: "Manaslu", iso: "NP", famous: false },
    { id: "p-nangaparbat", cat: "peak", fa: "نانگا پاربات", en: "Nanga Parbat", iso: "PK", famous: false },
    { id: "p-annapurna", cat: "peak", fa: "آناپورنا", en: "Annapurna", iso: "NP", famous: false },
    { id: "p-damavand", cat: "peak", fa: "دماوند", en: "Damavand", iso: "IR", famous: true },
    { id: "p-montblanc", cat: "peak", fa: "مون بلان", en: "Mont Blanc", iso: "FR", famous: true },
    { id: "p-kilimanjaro", cat: "peak", fa: "کلیمانجارو", en: "Kilimanjaro", iso: "TZ", famous: true },
    { id: "p-fuji", cat: "peak", fa: "فوجی", en: "Fuji", iso: "JP", famous: true },
    { id: "p-denali", cat: "peak", fa: "دنالی", en: "Denali", iso: "US", famous: false },
    { id: "p-aconcagua", cat: "peak", fa: "آکونکاگوا", en: "Aconcagua", iso: "AR", famous: false },
    { id: "p-elbrus", cat: "peak", fa: "البروس", en: "Elbrus", iso: "RU", famous: false },
    { id: "p-matterhorn", cat: "peak", fa: "ماترهورن", en: "Matterhorn", iso: "CH", famous: true },
    { id: "p-ararat", cat: "peak", fa: "آرارات", en: "Ararat", iso: "TR", famous: true },
    { id: "p-taftan", cat: "peak", fa: "تفتان", en: "Taftan", iso: "IR", famous: false },
    // بناها و مکان‌ها
    { id: "l-pyramids", cat: "landmark", fa: "اهرام جیزه", en: "Pyramids of Giza", iso: "EG", famous: true },
    { id: "l-tajmahal", cat: "landmark", fa: "تاج محل", en: "Taj Mahal", iso: "IN", famous: true },
    { id: "l-greatwall", cat: "landmark", fa: "دیوار چین", en: "Great Wall", iso: "CN", famous: true },
    { id: "l-eiffel", cat: "landmark", fa: "برج ایفل", en: "Eiffel Tower", iso: "FR", famous: true },
    { id: "l-colosseum", cat: "landmark", fa: "کلوسئوم", en: "Colosseum", iso: "IT", famous: true },
    { id: "l-machupicchu", cat: "landmark", fa: "ماچو پیچو", en: "Machu Picchu", iso: "PE", famous: true },
    { id: "l-petra", cat: "landmark", fa: "پترا", en: "Petra", iso: "JO", famous: true },
    { id: "l-angkor", cat: "landmark", fa: "آنگکور وات", en: "Angkor Wat", iso: "KH", famous: true },
    { id: "l-kremlin", cat: "landmark", fa: "کرملین", en: "Kremlin", iso: "RU", famous: true },
    { id: "l-bigben", cat: "landmark", fa: "بیگ بن", en: "Big Ben", iso: "GB", famous: true },
    { id: "l-stonehenge", cat: "landmark", fa: "استون هنج", en: "Stonehenge", iso: "GB", famous: true },
    { id: "l-sydneyopera", cat: "landmark", fa: "اپرا خانهٔ سیدنی", en: "Sydney Opera House", iso: "AU", famous: true },
    { id: "l-burjkhalifa", cat: "landmark", fa: "برج خلیفه", en: "Burj Khalifa", iso: "AE", famous: true },
    { id: "l-pisa", cat: "landmark", fa: "برج پیزا", en: "Leaning Tower of Pisa", iso: "IT", famous: true },
    { id: "l-acropolis", cat: "landmark", fa: "آکروپولیس", en: "Acropolis", iso: "GR", famous: true },
    { id: "l-chichen", cat: "landmark", fa: "چیچن ایتزا", en: "Chichen Itza", iso: "MX", famous: true },
    { id: "l-versailles", cat: "landmark", fa: "کاخ ورسای", en: "Palace of Versailles", iso: "FR", famous: true },
    { id: "l-tokyotower", cat: "landmark", fa: "برج توکیو", en: "Tokyo Tower", iso: "JP", famous: false },
    { id: "l-stbasil", cat: "landmark", fa: "کلیسای سنت باسیل", en: "St. Basil's Cathedral", iso: "RU", famous: false },
    { id: "l-bluemosque", cat: "landmark", fa: "مسجد سلطان احمد", en: "Blue Mosque", iso: "TR", famous: false },
    { id: "l-domeofrock", cat: "landmark", fa: "قبه‌الصخره", en: "Dome of the Rock", iso: "IL", famous: true },
    { id: "l-kaaba", cat: "landmark", fa: "کعبه", en: "Kaaba", iso: "SA", famous: true },
    // دریاچه‌ها
    { id: "k-caspian", cat: "lake", fa: "دریای کاسپین", en: "Caspian Sea", iso: "IR", famous: true },
    { id: "k-superior", cat: "lake", fa: "دریاچهٔ سوپریور", en: "Lake Superior", iso: "US", famous: true },
    { id: "k-victoria", cat: "lake", fa: "دریاچهٔ ویکتوریا", en: "Lake Victoria", iso: "TZ", famous: true },
    { id: "k-baikal", cat: "lake", fa: "دریاچهٔ بایکال", en: "Lake Baikal", iso: "RU", famous: true },
    { id: "k-tanganyika", cat: "lake", fa: "تانگانیکا", en: "Lake Tanganyika", iso: "TZ", famous: false },
    { id: "k-huron", cat: "lake", fa: "دریاچهٔ هیورن", en: "Lake Huron", iso: "US", famous: false },
    { id: "k-michigan", cat: "lake", fa: "دریاچهٔ میشیگان", en: "Lake Michigan", iso: "US", famous: false },
    { id: "k-urmia", cat: "lake", fa: "دریاچهٔ ارومیه", en: "Lake Urmia", iso: "IR", famous: true },
    // بیابان‌ها
    { id: "d-sahara", cat: "desert", fa: "صحرای بزرگ آفریقا", en: "Sahara", iso: "DZ", famous: true },
    { id: "d-arabian", cat: "desert", fa: "بیابان عربستان", en: "Arabian Desert", iso: "SA", famous: true },
    { id: "d-gobi", cat: "desert", fa: "بیابان گبی", en: "Gobi", iso: "MN", famous: true },
    { id: "d-kalahari", cat: "desert", fa: "کالاهاری", en: "Kalahari", iso: "BW", famous: true },
    { id: "d-lut", cat: "desert", fa: "کویر لوت", en: "Lut Desert", iso: "IR", famous: true },
    { id: "d-mojave", cat: "desert", fa: "بیابان موهاوی", en: "Mojave", iso: "US", famous: false },
    { id: "d-atacama", cat: "desert", fa: "بیابان آتاکاما", en: "Atacama", iso: "CL", famous: false },
    { id: "d-thar", cat: "desert", fa: "بیابان تار", en: "Thar", iso: "IN", famous: false },
    // شهرها
    { id: "c-tokyo", cat: "city", fa: "توکیو", en: "Tokyo", iso: "JP", famous: true },
    { id: "c-paris", cat: "city", fa: "پاریس", en: "Paris", iso: "FR", famous: true },
    { id: "c-newyork", cat: "city", fa: "نیویورک", en: "New York", iso: "US", famous: true },
    { id: "c-london", cat: "city", fa: "لندن", en: "London", iso: "GB", famous: true },
    { id: "c-dubai", cat: "city", fa: "دبی", en: "Dubai", iso: "AE", famous: true },
    { id: "c-rio", cat: "city", fa: "ریو دو ژانیرو", en: "Rio de Janeiro", iso: "BR", famous: true },
    { id: "c-venice", cat: "city", fa: "ونیز", en: "Venice", iso: "IT", famous: true },
    { id: "c-barcelona", cat: "city", fa: "بارسلونا", en: "Barcelona", iso: "ES", famous: true },
    { id: "c-istanbul", cat: "city", fa: "استانبول", en: "Istanbul", iso: "TR", famous: true },
    { id: "c-delhi", cat: "city", fa: "دهلی", en: "Delhi", iso: "IN", famous: true },
    { id: "c-shanghai", cat: "city", fa: "شانگهای", en: "Shanghai", iso: "CN", famous: true },
    { id: "c-sydney", cat: "city", fa: "سیدنی", en: "Sydney", iso: "AU", famous: true },
    { id: "c-cairo", cat: "city", fa: "قاهره", en: "Cairo", iso: "EG", famous: true },
    { id: "c-tehran", cat: "city", fa: "تهران", en: "Tehran", iso: "IR", famous: true },
    { id: "c-moscow", cat: "city", fa: "مسکو", en: "Moscow", iso: "RU", famous: true },
    { id: "c-berlin", cat: "city", fa: "برلین", en: "Berlin", iso: "DE", famous: true },
    { id: "n-reef", cat: "natural", fa: "دیوارهٔ بزرگ مرجانی", en: "Great Barrier Reef", iso: "AU", famous: true },
    { id: "n-amazonforest", cat: "natural", fa: "جنگل آمازون", en: "Amazon Rainforest", iso: "BR", famous: true }
  ];

  var CAT_LABEL = { river: "رود", peak: "قله", landmark: "بنا/مکان", lake: "دریاچه", desert: "بیابان", city: "شهر", capital: "پایتخت", natural: "مکان طبیعی" };
  var CAT_EN = { river: "RIVER", peak: "PEAK", landmark: "LANDMARK", lake: "LAKE", desert: "DESERT", city: "CITY", capital: "CAPITAL", natural: "NATURE" };

  // پایتخت‌ها را از دادهٔ کشورها می‌سازیم (بسیاری سؤال بیشتر)
  try {
    var CREF = window.GEO_COUNTRIES || {};
    Object.keys(CREF).forEach(function (iso) {
      var c = CREF[iso];
      if (c && c.cap && c.fa) {
        ITEMS.push({ id: "cap-" + iso, cat: "capital", fa: c.cap, en: c.capEn || c.cap, iso: iso, famous: true });
      }
    });
  } catch (e) {}

  /* ---------- پیش‌محاسبهٔ مجموعه‌ها ---------- */
  var ITEMS_BY_CAT = {};
  var FAMOUS_ITEMS = [];
  var RARE_ITEMS = [];
  ITEMS.forEach(function (it) {
    if (!ITEMS_BY_CAT[it.cat]) ITEMS_BY_CAT[it.cat] = [];
    ITEMS_BY_CAT[it.cat].push(it);
    if (it.famous) FAMOUS_ITEMS.push(it); else RARE_ITEMS.push(it);
  });

  /* ---------- رتبه‌ها ---------- */
  var RANKS = [
    { xp: 0, fa: "تازه‌کار", en: "ROOKIE", icon: "🧭" },
    { xp: 150, fa: "جهانگرد", en: "WANDERER", icon: "✦" },
    { xp: 400, fa: "کاوشگر", en: "EXPLORER", icon: "◎" },
    { xp: 800, fa: "جغرافیدان", en: "GEOGRAPHER", icon: "◈" },
    { xp: 1400, fa: "استاد جغرافیا", en: "GEO MASTER", icon: "★" },
    { xp: 2200, fa: "افسانهٔ جغرافیا", en: "GEO LEGEND", icon: "♛" }
  ];

  /* ---------- سطح‌ها ---------- */
  var LEVELS = [
    {
      key: "easy", fa: "ساده", en: "EASY", icon: "●", count: 10, time: 0, baseXP: 10, streakXP: 2, timeBonus: 0,
      desc: "۱۰ ویژگی معروف جغرافیایی (اورست، نیل، تاج محل و…)، چهار گزینه و بدون زمان.",
      pool: "famous", reverse: false, reverseEvery: 0
    },
    {
      key: "hard", fa: "سخت", en: "HARD", icon: "◆", count: 12, time: 15, baseXP: 20, streakXP: 3, timeBonus: 10,
      desc: "همهٔ ویژگی‌ها با گزینه‌های هم‌قاره و سؤال‌های دوطرفه؛ برای هر سؤال ۱۵ ثانیه وقت داری.",
      pool: "all", reverse: false, reverseEvery: 2
    },
    {
      key: "adv", fa: "پیشرفته", en: "EXPERT", icon: "★", count: 15, time: 10, baseXP: 30, streakXP: 4, timeBonus: 15,
      desc: "ویژگی‌های کمتر شناخته‌شده، پایتخت‌ها و سؤال‌های ترکیبی «X در کدام کشور است؟» و «کدام ویژگی در کشور X است؟»؛ فقط ۱۰ ثانیه.",
      pool: "mixed", reverse: false, reverseEvery: 1
    }
  ];

  var STORE_KEY = "geoatlas.geoquiz.v1";
  function loadStore() {
    var def = { xp: 0, best: {}, games: 0, totalCorrect: 0, totalQuestions: 0 };
    try {
      var raw = JSON.parse(localStorage.getItem(STORE_KEY) || "null");
      if (raw && typeof raw === "object") {
        def.xp = Math.max(0, +raw.xp || 0);
        def.games = Math.max(0, +raw.games || 0);
        def.totalCorrect = Math.max(0, +raw.totalCorrect || 0);
        def.totalQuestions = Math.max(0, +raw.totalQuestions || 0);
        if (raw.best && typeof raw.best === "object") def.best = raw.best;
      }
    } catch (e) {}
    return def;
  }
  var store = loadStore();
  function saveStore() { try { localStorage.setItem(STORE_KEY, JSON.stringify(store)); } catch (e) {} }

  function rankOf(xp) {
    var idx = 0;
    for (var i = 0; i < RANKS.length; i++) if (xp >= RANKS[i].xp) idx = i;
    return { index: idx, rank: RANKS[idx], next: RANKS[idx + 1] || null };
  }

  var G = {
    level: LEVELS[0].key,
    phase: "start",
    qs: [], qi: 0, correct: 0, streak: 0, bestStreak: 0, earned: 0,
    answered: false, deadline: 0, timerId: 0, perfect: false
  };
  function levelDef(key) {
    for (var i = 0; i < LEVELS.length; i++) if (LEVELS[i].key === key) return LEVELS[i];
    return LEVELS[0];
  }

  /* ---------- کارت اکس‌پی ---------- */
  function renderXP() {
    var info = rankOf(store.xp);
    $("#gqXpRank").innerHTML = esc(info.rank.fa) + '<small dir="ltr">' + info.rank.en + "</small>";
    $("#gqXpRankIcon").textContent = info.rank.icon;
    $("#gqXpNum").textContent = fa(store.xp.toLocaleString("en-US").replace(/,/g, "٬")) + " XP";
    var bar = $("#gqXpBar"), fill = $("i", bar);
    var pct = 100;
    if (info.next) {
      pct = Math.max(0, Math.min(100, Math.round((store.xp - info.rank.xp) / (info.next.xp - info.rank.xp) * 100)));
      $("#gqXpNext").textContent = fa(info.next.xp - store.xp) + " اکس‌پی تا رتبهٔ «" + info.next.fa + "»";
    } else {
      pct = 100;
      $("#gqXpNext").textContent = "به بالاترین رتبه رسیدی؛ حالا رکوردت را بشکن!";
    }
    fill.style.width = pct + "%";
    bar.setAttribute("aria-valuenow", String(pct));

    var rows = LEVELS.map(function (lv) {
      var b = store.best[lv.key];
      return "<div><span>بهترین رکورد " + lv.fa + "</span><b>" + (b ? fa(b.correct) + " از " + fa(lv.count) : "—") + "</b></div>";
    });
    rows.push("<div><span>بازی‌های انجام‌شده</span><b>" + fa(store.games) + "</b></div>");
    rows.push("<div><span>پاسخ‌های درست (کل)</span><b>" + fa(store.totalCorrect) + " از " + fa(store.totalQuestions) + "</b></div>");
    $("#gqXpStats").innerHTML = rows.join("");
  }

  /* ---------- سطح‌ها ---------- */
  var levelTabs = $("#gqLevelTabs"), gameArea = $("#gqGameArea");
  function renderLevelTabs() {
    levelTabs.innerHTML = "";
    LEVELS.forEach(function (lv) {
      var b = document.createElement("button");
      b.type = "button";
      b.className = "level-tab" + (G.level === lv.key ? " is-active" : "");
      b.setAttribute("role", "tab");
      b.setAttribute("aria-selected", G.level === lv.key ? "true" : "false");
      b.innerHTML = '<span aria-hidden="true">' + lv.icon + "</span>" + lv.fa + ' <span dir="ltr">' + lv.en + "</span>";
      b.addEventListener("click", function () { selectLevel(lv.key); });
      levelTabs.appendChild(b);
    });
  }

  function stopTimer() { if (G.timerId) { clearInterval(G.timerId); G.timerId = 0; } }

  function selectLevel(key) {
    stopTimer();
    G.level = key;
    G.phase = "start";
    G.qs = []; G.qi = 0; G.correct = 0; G.streak = 0; G.bestStreak = 0; G.earned = 0; G.answered = false;
    renderLevelTabs();
    renderStart();
  }

  /* ---------- صفحهٔ شروع ---------- */
  function renderStart() {
    var lv = levelDef(G.level);
    var b = store.best[lv.key];
    gameArea.innerHTML =
      '<div class="g-start">' +
        '<span class="g-ico" aria-hidden="true">' + lv.icon + "</span>" +
        "<h3>بازی جغرافیا · سطح " + lv.fa + '</h3>' +
        "<p>" + esc(lv.desc) + "</p>" +
        '<div class="g-levelinfo">' +
          "<span><b>" + fa(lv.count) + "</b> سؤال</span>" +
          "<span><b>۴</b> گزینه</span>" +
          "<span>" + (lv.time ? "زمان: <b>" + fa(lv.time) + "</b> ثانیه" : "بدون زمان") + "</span>" +
          "<span>اکس‌پی هر پاسخ درست: <b>" + fa(lv.baseXP) + "+</b></span>" +
          (lv.key !== "easy" ? "<span>سؤال‌های ترکیبی</span>" : "") +
        "</div>" +
        (b ? '<p style="font-size:.8rem;color:var(--muted)">بهترین رکورد تو در این سطح: ' + fa(b.correct) + " از " + fa(lv.count) + " · " + fa(b.xp) + " اکس‌پی</p>" : "") +
        '<button type="button" class="btn btn-primary" id="gqStartBtn">شروع بازی</button>' +
      "</div>";
    $("#gqStartBtn").addEventListener("click", startRound);
  }

  /* ---------- ساخت سؤال‌ها ---------- */
  var distractorCache = {};
  function countryDistractors(targetIso) {
    var key = "c:" + targetIso;
    if (distractorCache[key]) return distractorCache[key].slice();
    var t = C[targetIso];
    var others = ALL.filter(function (iso) { return iso !== targetIso; });
    var sameCont = (t && t.cont) ? others.filter(function (iso) { return C[iso] && C[iso].cont === t.cont; }) : [];
    var pool = sameCont.length >= 3 ? sameCont : others;
    var res = sample(pool, 3);
    distractorCache[key] = res.slice();
    return res;
  }

  function itemDistractors(target) {
    var key = "i:" + target.id;
    if (distractorCache[key]) return distractorCache[key].slice();
    var sameCat = ITEMS.filter(function (x) { return x.cat === target.cat && x.id !== target.id && x.iso !== target.iso; });
    var pool = sameCat.length >= 3 ? sameCat : ITEMS.filter(function (x) { return x.id !== target.id && x.iso !== target.iso; });
    var res = sample(pool, 3);
    distractorCache[key] = res.slice();
    return res;
  }

  function itemLabel(it) { return CAT_LABEL[it.cat] + " «" + it.fa + "»"; }

  function poolFor(lv) {
    if (lv.pool === "famous") return FAMOUS_ITEMS.slice();
    if (lv.pool === "mixed") {
      var mix = RARE_ITEMS.slice();
      var caps = ITEMS_BY_CAT.capital || [];
      mix = mix.concat(sample(caps, Math.min(8, caps.length)));
      if (mix.length < lv.count * 2) mix = mix.concat(sample(FAMOUS_ITEMS, lv.count));
      return mix;
    }
    return ITEMS.slice();
  }
  function buildQuestions(lv) {
    var pool = poolFor(lv);
    var seen = {};
    pool = pool.filter(function (it) { if (seen[it.id]) return false; seen[it.id] = true; return true; });
    var picks = sample(pool, Math.min(lv.count, pool.length));
    return picks.map(function (item, idx) {
      var reverse = false;
      if (lv.key === "easy") reverse = false;
      else if (lv.key === "hard") reverse = (idx % 2 === 1);
      else if (lv.key === "adv") reverse = (idx % 2 === 1) || (idx % 3 === 0);
      if (reverse) {
        var dists = itemDistractors(item);
        var opts = shuffle([item].concat(dists)).map(function (it) {
          return { key: it.id, label: itemLabel(it) };
        });
        return { item: item, reverse: true, options: opts, correctKey: item.id };
      }
      var isoOpts = shuffle([item.iso].concat(countryDistractors(item.iso))).map(function (iso) {
        return { key: iso, label: C[iso].fa };
      });
      return { item: item, reverse: false, options: isoOpts, correctKey: item.iso };
    });
  }

  /* ---------- شروع دور ---------- */
  function startRound() {
    var lv = levelDef(G.level);
    G.qs = buildQuestions(lv);
    G.qi = 0; G.correct = 0; G.streak = 0; G.bestStreak = 0; G.earned = 0; G.answered = false; G.perfect = true;
    G.phase = "playing";
    renderQuestion();
  }

  /* ---------- نمایش سؤال ---------- */
  function renderQuestion() {
    stopTimer();
    var lv = levelDef(G.level);
    var q = G.qs[G.qi];
    var item = q.item;
    var c = C[item.iso];
    G.answered = false;
    var total = G.qs.length;

    var optsHtml = q.options.map(function (opt, i) {
      return '<button type="button" class="g-opt" data-i="' + i + '" data-key="' + esc(opt.key) + '">' +
        '<span class="g-key">' + fa(i + 1) + '</span><span class="g-label">' + esc(opt.label) + "</span></button>";
    }).join("");

    var visual, prompt;
    if (q.reverse) {
      visual = '<div class="g-visual is-text"><div class="g-name-big">' + esc(c.fa) + '<small dir="ltr">' + esc(c.en) + " · " + esc(c.iso3) + "</small></div></div>";
      prompt = "کدام ویژگی جغرافیایی در کشور «" + esc(c.fa) + "» قرار دارد؟";
    } else {
      visual = '<div class="g-visual is-text"><div class="g-name-big">' + CAT_LABEL[item.cat] + " «" + esc(item.fa) + "»" + '<small dir="ltr">' + CAT_EN[item.cat] + " · " + esc(item.en) + "</small></div></div>";
      prompt = CAT_LABEL[item.cat] + " «" + esc(item.fa) + "» در کدام کشور است؟";
    }

    gameArea.innerHTML =
      '<div class="g-top">' +
        "<span>سؤال <b>" + fa(G.qi + 1) + "</b> از " + fa(total) + "</span>" +
        "<span>سطح: <b>" + lv.fa + "</b></span>" +
        '<span class="g-streak' + (G.streak >= 2 ? " is-hot" : "") + '" id="gqStreak">🔥 ' + fa(G.streak) + "</span>" +
      "</div>" +
      '<div class="g-prog"><i style="width:' + Math.round(G.qi / total * 100) + '%"></i></div>' +
      '<div class="g-timer"' + (lv.time ? "" : " hidden") + '><i></i></div>' +
      '<div class="g-prompt">' + prompt + "</div>" +
      visual +
      '<div class="g-options" id="gqOptions">' + optsHtml + "</div>" +
      '<div class="g-feedback" id="gqFeedback" aria-live="polite"></div>';

    $$(".g-opt", gameArea).forEach(function (b) {
      b.addEventListener("click", function () { answer(parseInt(b.getAttribute("data-i"), 10)); });
    });

    if (lv.time) startTimer(lv.time);
  }

  function startTimer(sec) {
    var barEl = $(".g-timer", gameArea), fill = barEl ? $("i", barEl) : null;
    G.deadline = performance.now() + sec * 1000;
    if (fill) fill.style.width = "100%";
    G.timerId = setInterval(function () {
      var left = G.deadline - performance.now();
      if (left <= 0) {
        if (fill) { fill.style.width = "0%"; }
        stopTimer();
        if (!G.answered) answer(-1);
        return;
      }
      var pct = left / (sec * 1000) * 100;
      if (fill) fill.style.width = pct.toFixed(1) + "%";
      if (barEl) barEl.classList.toggle("is-low", left < 3500);
    }, 80);
  }

  function timeLeftFraction() {
    var lv = levelDef(G.level);
    if (!lv.time || !G.deadline) return 0;
    return Math.max(0, Math.min(1, (G.deadline - performance.now()) / (lv.time * 1000)));
  }

  /* ---------- پاسخ ---------- */
  function answer(pick) {
    if (G.answered) return;
    G.answered = true;
    var lv = levelDef(G.level);
    var q = G.qs[G.qi];
    var item = q.item;
    var c = C[item.iso];
    stopTimer();

    var correctKey = q.correctKey;
    var selectedKey = pick >= 0 ? q.options[pick].key : null;
    var right = pick >= 0 && selectedKey === correctKey;

    $$(".g-opt", gameArea).forEach(function (b) {
      var key = b.getAttribute("data-key");
      b.disabled = true;
      if (key === correctKey) b.classList.add("is-correct");
      else if (parseInt(b.getAttribute("data-i"), 10) === pick) b.classList.add("is-wrong");
      else b.classList.add("is-dim");
    });

    var gained = 0, breakdown = "";
    if (right) {
      G.correct++;
      G.streak++;
      if (G.streak > G.bestStreak) G.bestStreak = G.streak;
      if (window.GeoSFX) window.GeoSFX.correct();
      var streakBonus = Math.min(G.streak - 1, 5) * lv.streakXP;
      var timeBonus = lv.time ? Math.round(lv.timeBonus * timeLeftFraction()) : 0;
      gained = lv.baseXP + streakBonus + timeBonus;
      G.earned += gained;
      store.xp += gained;
      store.totalCorrect += 1;
      store.totalQuestions += 1;
      saveStore();
      breakdown = "پایه " + fa(lv.baseXP) + (streakBonus ? " · زنجیره " + fa(streakBonus) : "") + (timeBonus ? " · سرعت " + fa(timeBonus) : "");
    } else {
      G.streak = 0;
      G.perfect = false;
      if (window.GeoSFX) window.GeoSFX.wrong();
      store.totalQuestions += 1;
      saveStore();
    }
    renderXP();
    var streakEl = $("#gqStreak");
    if (streakEl) {
      streakEl.textContent = "🔥 " + fa(G.streak);
      streakEl.classList.toggle("is-hot", G.streak >= 2);
    }

    var isLast = G.qi >= G.qs.length - 1;
    var fb = $("#gqFeedback");
    if (fb) {
      var correctLabel = q.reverse ? itemLabel(item) : (C[item.iso] ? C[item.iso].fa : item.iso);
      var msg;
      if (right) {
        msg = '<p class="ok">آفرین! درست بود <span class="xp-pill">+' + fa(gained) + " XP</span>" +
          "<small>" + esc(item.fa) + " · " + esc(item.en) + (breakdown ? " · " + breakdown : "") + "</small></p>";
      } else if (pick < 0) {
        msg = '<p class="no">وقت تمام شد! <small>پاسخ درست: ' + esc(correctLabel) + "</small></p>";
      } else {
        msg = '<p class="no">اشتباه بود؛ پاسخ درست: ' + esc(correctLabel) + "</p>";
      }
      fb.innerHTML = msg + '<button type="button" class="btn btn-primary btn-sm" id="gqNext">' + (isLast ? "دیدن نتیجه ←" : "سؤال بعدی ←") + "</button>";
      var nb = $("#gqNext");
      if (nb) nb.addEventListener("click", nextQuestion);
    }
  }

  function nextQuestion() {
    if (!G.answered) return;
    if (G.qi >= G.qs.length - 1) { finishRound(); return; }
    G.qi++;
    renderQuestion();
  }

  /* ---------- پایان دور ---------- */
  function finishRound() {
    stopTimer();
    G.phase = "end";
    var lv = levelDef(G.level);
    var total = G.qs.length;
    var acc = total ? Math.round(G.correct / total * 100) : 0;
    var perfectBonus = (G.perfect && total > 0) ? 50 : 0;
    if (perfectBonus) { G.earned += perfectBonus; store.xp += perfectBonus; }
    store.games += 1;
    var prev = store.best[lv.key];
    var newRecord = !prev || G.correct > prev.correct || (G.correct === prev.correct && G.earned > prev.xp);
    if (newRecord) store.best[lv.key] = { correct: G.correct, xp: G.earned, acc: acc };
    saveStore();
    renderXP();
    renderLevelTabs();

    if (window.GeoSFX) {
      if (acc === 100) { window.GeoSFX.victory(); window.GeoSFX.confetti(); }
      else if (acc >= 75) window.GeoSFX.levelUp();
    }
    var title = acc === 100 ? "بی‌نقص! همه را درست زدی." : (acc >= 75 ? "عالی بود!" : (acc >= 50 ? "خوب بود، نزدیک بودی." : "بد نبود؛ دوباره امتحان کن."));
    var next = LEVELS[LEVELS.indexOf(lv) + 1];
    var actions = '<button type="button" class="btn btn-primary btn-sm" id="gqAgain">بازی دوباره</button>';
    if (next) actions += '<button type="button" class="btn btn-ghost btn-sm" id="gqNextLevel">سطح ' + next.fa + " ←</button>";

    gameArea.innerHTML =
      '<div class="g-end">' +
        '<span class="g-ico" aria-hidden="true">' + (acc === 100 ? "♛" : lv.icon) + "</span>" +
        "<h3>" + title + "</h3>" +
        '<div class="g-xp-earn">+' + fa(G.earned) + " XP" + (perfectBonus ? ' <small style="font-size:.7rem">(شامل پاداش بی‌نقص ۵۰+)</small>' : "") + "</div>" +
        (newRecord ? '<p style="color:var(--green-ink);font-weight:700;font-size:.84rem">رکورد جدید در سطح ' + lv.fa + "!</p>" : "") +
        '<div class="g-end-stats">' +
          "<div><b>" + fa(G.correct) + "/" + fa(total) + "</b><span>پاسخ درست</span></div>" +
          "<div><b>" + fa(acc) + "٪</b><span>دقت</span></div>" +
          "<div><b>×" + fa(G.bestStreak) + "</b><span>بهترین زنجیره</span></div>" +
        "</div>" +
        '<div class="g-actions">' + actions + "</div>" +
      "</div>";
    var again = $("#gqAgain");
    if (again) again.addEventListener("click", startRound);
    var nl = $("#gqNextLevel");
    if (nl) nl.addEventListener("click", function () { selectLevel(next.key); });
    var endEl = $(".g-end", gameArea);
    if (endEl && endEl.scrollIntoView) {
      try { endEl.scrollIntoView({ behavior: "smooth", block: "nearest" }); } catch (e) {}
    }
  }

  /* ---------- صفحه‌کلید ---------- */
  document.addEventListener("keydown", function (e) {
    var section = $("#geoquiz");
    if (G.phase !== "playing" || !section) return;
    var r = section.getBoundingClientRect();
    if (r.bottom < 0 || r.top > window.innerHeight) return;
    var tag = (e.target && e.target.tagName) || "";
    if (tag === "INPUT" || tag === "TEXTAREA") return;
    if (e.key >= "1" && e.key <= "4") {
      if (!G.answered) { e.preventDefault(); answer(parseInt(e.key, 10) - 1); }
    } else if (e.key === "Enter" || e.key === " ") {
      if (G.answered && G.phase === "playing") { e.preventDefault(); nextQuestion(); }
    }
  });

  /* ---------- راه‌اندازی ---------- */
  var tabs = $("#gqLevelTabs");
  if (tabs) {
    renderXP();
    renderLevelTabs();
    renderStart();
  }
})();