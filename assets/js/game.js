/* GeoAtlas — بازی پرچم‌یاب: مسابقهٔ چهارگزینه‌ای پرچم‌ها در سه سطح با اکس‌پی، رتبه و رکورد */
(function () {
  "use strict";

  var C = window.GEO_COUNTRIES || {};
  var $ = function (sel, root) { return (root || document).querySelector(sel); };
  var $$ = function (sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); };
  var FA_DIGITS = "۰۱۲۳۴۵۶۷۸۹";
  function fa(s) { return String(s).replace(/[0-9]/g, function (c) { return FA_DIGITS[+c]; }); }
  function flagUrl(iso) { return "assets/flags/" + String(iso || "").toLowerCase() + ".png"; }
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function shuffle(a) { for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
  function sample(arr, n) { return shuffle(arr.slice()).slice(0, n); }

  /* ---------- پرچم‌های معروف برای سطح ساده ---------- */
  var EASY = ["IR", "US", "GB", "FR", "DE", "IT", "ES", "PT", "NL", "JP", "CN", "IN", "BR", "CA", "AU", "RU", "TR", "SA", "EG", "SE", "NO", "CH", "GR", "KR", "MX", "AR", "ZA", "ID", "TH", "IQ", "AF", "PL", "UA", "PK"];
  var ALL = Object.keys(C).filter(function (iso) { return C[iso] && C[iso].fa; });
  EASY = EASY.filter(function (iso) { return ALL.indexOf(iso) >= 0; });

  /* ---------- رتبه‌ها ---------- */
  var RANKS = [
    { xp: 0, fa: "تازه‌کار", en: "ROOKIE", icon: "⚑" },
    { xp: 150, fa: "جهانگرد", en: "WANDERER", icon: "✦" },
    { xp: 400, fa: "کاوشگر", en: "EXPLORER", icon: "◎" },
    { xp: 800, fa: "جغرافیدان", en: "GEOGRAPHER", icon: "◈" },
    { xp: 1400, fa: "استاد پرچم", en: "FLAG MASTER", icon: "★" },
    { xp: 2200, fa: "افسانهٔ پرچم", en: "FLAG LEGEND", icon: "♛" }
  ];

  /* ---------- سطح‌ها ---------- */
  var LEVELS = [
    {
      key: "easy", fa: "ساده", en: "EASY", icon: "●", count: 10, time: 0, baseXP: 10, streakXP: 2, timeBonus: 0,
      desc: "۱۰ پرچم معروف جهان، چهار گزینه و بدون زمان. مناسب برای گرم‌کردن.",
      pool: "easy", reverse: false
    },
    {
      key: "hard", fa: "سخت", en: "HARD", icon: "◆", count: 12, time: 15, baseXP: 20, streakXP: 3, timeBonus: 10,
      desc: "پرچم همهٔ کشورها با گزینه‌های هم‌قاره؛ برای هر سؤال ۱۵ ثانیه وقت داری.",
      pool: "all", reverse: false
    },
    {
      key: "adv", fa: "پیشرفته", en: "EXPERT", icon: "★", count: 15, time: 10, baseXP: 30, streakXP: 4, timeBonus: 15,
      desc: "کشورهای کمتر شناخته‌شده، گزینه‌های هم‌منطقه، سؤال‌های ترکیبی پرچم و نام و فقط ۱۰ ثانیه برای هر سؤال.",
      pool: "rare", reverse: true
    }
  ];

  var STORE_KEY = "geoatlas.flagfinder.v1";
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

  /* ---------- وضعیت بازی ---------- */
  var G = {
    level: LEVELS[0].key,
    phase: "start", // start | playing | end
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
    $("#xpRank").innerHTML = esc(info.rank.fa) + '<small dir="ltr">' + info.rank.en + "</small>";
    $("#xpRankIcon").textContent = info.rank.icon;
    $("#xpNum").textContent = fa(store.xp.toLocaleString("en-US").replace(/,/g, "٬")) + " XP";
    var bar = $("#xpBar"), fill = $("i", bar);
    var pct = 100;
    if (info.next) {
      pct = Math.max(0, Math.min(100, Math.round((store.xp - info.rank.xp) / (info.next.xp - info.rank.xp) * 100)));
      $("#xpNext").textContent = fa(info.next.xp - store.xp) + " اکس‌پی تا رتبهٔ «" + info.next.fa + "»";
    } else {
      pct = 100;
      $("#xpNext").textContent = "به بالاترین رتبه رسیدی؛ حالا رکوردت را بشکن!";
    }
    fill.style.width = pct + "%";
    bar.setAttribute("aria-valuenow", String(pct));

    var rows = LEVELS.map(function (lv) {
      var b = store.best[lv.key];
      return "<div><span>بهترین رکورد " + lv.fa + "</span><b>" + (b ? fa(b.correct) + " از " + fa(lv.count) : "—") + "</b></div>";
    });
    rows.push("<div><span>بازی‌های انجام‌شده</span><b>" + fa(store.games) + "</b></div>");
    rows.push("<div><span>پاسخ‌های درست (کل)</span><b>" + fa(store.totalCorrect) + " از " + fa(store.totalQuestions) + "</b></div>");
    $("#xpStats").innerHTML = rows.join("");
  }

  /* ---------- سطح‌ها ---------- */
  var levelTabs = $("#levelTabs"), gameArea = $("#gameArea");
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
        "<h3>پرچم‌یاب · سطح " + lv.fa + '</h3>' +
        "<p>" + esc(lv.desc) + "</p>" +
        '<div class="g-levelinfo">' +
          "<span><b>" + fa(lv.count) + "</b> سؤال</span>" +
          "<span><b>۴</b> گزینه</span>" +
          "<span>" + (lv.time ? "زمان: <b>" + fa(lv.time) + "</b> ثانیه" : "بدون زمان") + "</span>" +
          "<span>اکس‌پی هر پاسخ درست: <b>" + fa(lv.baseXP) + "+</b></span>" +
          (lv.reverse ? "<span>سؤال‌های ترکیبی پرچم و نام</span>" : "") +
        "</div>" +
        (b ? '<p style="font-size:.8rem;color:var(--muted)">بهترین رکورد تو در این سطح: ' + fa(b.correct) + " از " + fa(lv.count) + " · " + fa(b.xp) + " اکس‌پی</p>" : "") +
        '<button type="button" class="btn btn-primary" id="gStartBtn">شروع بازی</button>' +
      "</div>";
    $("#gStartBtn").addEventListener("click", startRound);
  }

  /* ---------- ساخت سؤال‌ها ---------- */
  function distractors(target, lv) {
    var T = C[target];
    var others = ALL.filter(function (iso) { return iso !== target && C[iso].fa !== T.fa; });
    var sameSub = others.filter(function (iso) { return T.sub && C[iso].sub === T.sub; });
    var sameCont = others.filter(function (iso) { return C[iso].cont === T.cont; });
    var tiers;
    if (lv.key === "easy") tiers = [EASY.filter(function (iso) { return iso !== target && C[iso].fa !== T.fa; }), others];
    else if (lv.key === "hard") tiers = [sameSub, sameCont, others];
    else tiers = [sameSub, sameCont, others];
    for (var i = 0; i < tiers.length; i++) {
      var cand = tiers[i].filter(function (iso) { return iso !== target && C[iso].fa !== T.fa; });
      if (cand.length >= 3) return sample(cand, 3);
    }
    return sample(others, 3);
  }

  function buildQuestions(lv) {
    var pool;
    if (lv.pool === "easy") pool = EASY.slice();
    else if (lv.pool === "rare") pool = ALL.filter(function (iso) { return EASY.indexOf(iso) < 0; });
    else pool = ALL.slice();
    var picks = sample(pool, Math.min(lv.count, pool.length));
    return picks.map(function (iso, idx) {
      var reverse = !!lv.reverse && idx % 2 === 1;
      var options = shuffle([iso].concat(distractors(iso, lv)));
      return { iso: iso, reverse: reverse, options: options };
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
    var c = C[q.iso];
    G.answered = false;
    var total = G.qs.length;

    var optsHtml = q.options.map(function (iso, i) {
      var o = C[iso];
      if (q.reverse) {
        return '<button type="button" class="g-opt is-flag" data-i="' + i + '" data-iso="' + iso + '">' +
          '<span class="g-key">' + fa(i + 1) + "</span>" +
          '<span class="opt-flag"><img src="' + flagUrl(iso) + '" alt="پرچم گزینه ' + fa(i + 1) + '" loading="lazy"></span>' +
          '<span class="g-label">گزینه ' + fa(i + 1) + "</span></button>";
      }
      return '<button type="button" class="g-opt" data-i="' + i + '" data-iso="' + iso + '">' +
        '<span class="g-key">' + fa(i + 1) + '</span><span class="g-label">' + esc(o.fa) + "</span></button>";
    }).join("");

    var visual = q.reverse
      ? '<div class="g-visual is-text"><div class="g-name-big">' + esc(c.fa) + '<small dir="ltr">' + esc(c.en) + "</small></div></div>"
      : '<div class="g-visual"><img src="' + flagUrl(q.iso) + '" alt="پرچم سؤال ' + fa(G.qi + 1) + '"></div>';

    gameArea.innerHTML =
      '<div class="g-top">' +
        "<span>سؤال <b>" + fa(G.qi + 1) + "</b> از " + fa(total) + "</span>" +
        "<span>سطح: <b>" + lv.fa + "</b></span>" +
        '<span class="g-streak' + (G.streak >= 2 ? " is-hot" : "") + '" id="gStreak">🔥 ' + fa(G.streak) + "</span>" +
      "</div>" +
      '<div class="g-prog"><i style="width:' + Math.round(G.qi / total * 100) + '%"></i></div>' +
      '<div class="g-timer"' + (lv.time ? "" : " hidden") + '><i></i></div>' +
      '<div class="g-prompt">' + (q.reverse ? "کدام پرچم مربوط به این کشور است؟" : "این پرچم مربوط به کدام کشور است؟") + "</div>" +
      visual +
      '<div class="g-options' + (q.reverse ? " is-flags" : "") + '" id="gOptions">' + optsHtml + "</div>" +
      '<div class="g-feedback" id="gFeedback" aria-live="polite"></div>';

    $$(".g-opt", gameArea).forEach(function (b) {
      b.addEventListener("click", function () { answer(parseInt(b.getAttribute("data-i"), 10)); });
    });

    if (lv.time) startTimer(lv.time);
  }

  function startTimer(sec) {
    var lv = levelDef(G.level);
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
    var c = C[q.iso];
    var correctIso = q.iso;
    var right = pick >= 0 && q.options[pick] === correctIso;
    stopTimer();

    $$(".g-opt", gameArea).forEach(function (b) {
      var iso = b.getAttribute("data-iso");
      b.disabled = true;
      if (iso === correctIso) b.classList.add("is-correct");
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
    var streakEl = $("#gStreak");
    if (streakEl) {
      streakEl.textContent = "🔥 " + fa(G.streak);
      streakEl.classList.toggle("is-hot", G.streak >= 2);
    }

    var isLast = G.qi >= G.qs.length - 1;
    var fb = $("#gFeedback");
    if (fb) {
      var msg;
      if (right) {
        msg = '<p class="ok">آفرین! درست بود <span class="xp-pill">+' + fa(gained) + " XP</span>" +
          "<small>" + esc(c.fa) + " · " + esc(c.en) + (breakdown ? " · " + breakdown : "") + "</small></p>";
      } else if (pick < 0) {
        msg = '<p class="no">وقت تمام شد! <small>پاسخ درست: ' + esc(c.fa) + " · " + esc(c.en) + "</small></p>";
      } else {
        msg = '<p class="no">اشتباه بود؛ پاسخ درست: ' + esc(c.fa) + ' <small dir="ltr">' + esc(c.en) + "</small></p>";
      }
      fb.innerHTML = msg + '<button type="button" class="btn btn-primary btn-sm" id="gNext">' + (isLast ? "دیدن نتیجه ←" : "سؤال بعدی ←") + "</button>";
      var nb = $("#gNext");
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
    var actions = '<button type="button" class="btn btn-primary btn-sm" id="gAgain">بازی دوباره</button>';
    if (next) actions += '<button type="button" class="btn btn-ghost btn-sm" id="gNextLevel">سطح ' + next.fa + " ←</button>";

    gameArea.innerHTML =
      '<div class="g-end">' +
        '<span class="g-ico" aria-hidden="true">' + (acc === 100 ? "♛" : lv.icon) + "</span>" +
        "<h3>" + title + "</h3>" +
        '<div class="g-xp-earn">+' + fa(G.earned) + " XP" + (perfectBonus ? " <small style=\"font-size:.7rem\">(شامل پاداش بی‌نقص ۵۰+)</small>" : "") + "</div>" +
        (newRecord ? '<p style="color:var(--green-ink);font-weight:700;font-size:.84rem">رکورد جدید در سطح ' + lv.fa + "!</p>" : "") +
        '<div class="g-end-stats">' +
          "<div><b>" + fa(G.correct) + "/" + fa(total) + "</b><span>پاسخ درست</span></div>" +
          "<div><b>" + fa(acc) + "٪</b><span>دقت</span></div>" +
          "<div><b>×" + fa(G.bestStreak) + "</b><span>بهترین زنجیره</span></div>" +
        "</div>" +
        '<div class="g-actions">' + actions + "</div>" +
      "</div>";
    var again = $("#gAgain");
    if (again) again.addEventListener("click", startRound);
    var nl = $("#gNextLevel");
    if (nl) nl.addEventListener("click", function () { selectLevel(next.key); });
    var endEl = $(".g-end", gameArea);
    if (endEl && endEl.scrollIntoView) {
      try { endEl.scrollIntoView({ behavior: "smooth", block: "nearest" }); } catch (e) {}
    }
  }

  /* ---------- صفحه‌کلید ---------- */
  document.addEventListener("keydown", function (e) {
    var gameSection = $("#game");
    if (G.phase !== "playing" || !gameSection) return;
    var r = gameSection.getBoundingClientRect();
    if (r.bottom < 0 || r.top > window.innerHeight) return; // فقط وقتی بخش بازی در دید است
    var tag = (e.target && e.target.tagName) || "";
    if (tag === "INPUT" || tag === "TEXTAREA") return;
    if (e.key >= "1" && e.key <= "4") {
      if (!G.answered) { e.preventDefault(); answer(parseInt(e.key, 10) - 1); }
    } else if (e.key === "Enter" || e.key === " ") {
      if (G.answered && G.phase === "playing") { e.preventDefault(); nextQuestion(); }
    }
  });

  /* ---------- راه‌اندازی ---------- */
  var tabs = $("#levelTabs");
  if (tabs) {
    renderXP();
    renderLevelTabs();
    renderStart();
  }
})();
