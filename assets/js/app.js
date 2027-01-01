/* GeoAtlas — بارگذار برنامه: بستهٔ فشرده (CSS، داده‌ها، کره، برنامه) را می‌خواند، پالت مشکی/بنفش/سفید را اعمال می‌کند و اجرا می‌کند */
(function () {
  "use strict";
  var N = 38, V = "22";
  function addPurpleCss() {
    if (document.getElementById("geoPurpleCss")) return;
    var l = document.createElement("link");
    l.id = "geoPurpleCss";
    l.rel = "stylesheet";
    l.href = "assets/css/purple.css?v=1";
    document.head.appendChild(l);
  }
  addPurpleCss();
  function addMotionCss() {
    if (document.getElementById("geoMotionCss")) return;
    var l = document.createElement("link");
    l.id = "geoMotionCss";
    l.rel = "stylesheet";
    l.href = "assets/css/motion.css?v=1";
    document.head.appendChild(l);
  }
  addMotionCss();

  function txt(u) { return fetch(u).then(function (r) { return r.ok ? r.text() : null; }).catch(function () { return null; }); }
  function fail(e) { if (window.console && console.error) console.error("geo loader", e); }

  /* ---------- تبدیل رنگ به خانوادهٔ مشکی / بنفش / سفید ---------- */
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function rgb2hsl(r, g, b) {
    r /= 255; g /= 255; b /= 255;
    var mx = Math.max(r, g, b), mn = Math.min(r, g, b), h = 0, s = 0, l = (mx + mn) / 2;
    if (mx !== mn) {
      var d = mx - mn;
      s = l > 0.5 ? d / (2 - mx - mn) : d / (mx + mn);
      if (mx === r) h = ((g - b) / d + (g < b ? 6 : 0)) / 6;
      else if (mx === g) h = ((b - r) / d + 2) / 6;
      else h = ((r - g) / d + 4) / 6;
    }
    return [h, s, l];
  }
  function hsl2rgb(h, s, l) {
    function hue(p, q, t) {
      if (t < 0) t += 1;
      if (t > 1) t -= 1;
      if (t < 1 / 6) return p + (q - p) * 6 * t;
      if (t < 1 / 2) return q;
      if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6;
      return p;
    }
    if (s === 0) return [l, l, l];
    var q = l < 0.5 ? l * (1 + s) : l + s - l * s, p = 2 * l - q;
    return [hue(p, q, h + 1 / 3), hue(p, q, h), hue(p, q, h - 1 / 3)];
  }
  function purpleize(r, g, b) {
    var hsl = rgb2hsl(r, g, b), s = hsl[1], l = hsl[2];
    if (s < 0.14) return null;
    if ((r === 255 && g === 255 && b === 255) || (r === 0 && g === 0 && b === 0)) return null;
    var sp = clamp(0.35 + s * 0.55, 0.42, 0.86);
    if (l > 0.9) sp *= 0.55; else if (l < 0.12) sp *= 0.6;
    var c = hsl2rgb(268 / 360, sp, l);
    return [Math.round(c[0] * 255), Math.round(c[1] * 255), Math.round(c[2] * 255)];
  }
  function hexToRgb(h) {
    h = h.slice(1);
    if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
    return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
  }
  function toHex(r, g, b) { return "#" + [r, g, b].map(function (v) { return v.toString(16).padStart(2, "0"); }).join(""); }
  function transCss(text) {
    return text
      .replace(/#[0-9a-fA-F]{6}\b|#[0-9a-fA-F]{3}\b/g, function (m) {
        var c = hexToRgb(m), p = purpleize(c[0], c[1], c[2]);
        return p ? toHex(p[0], p[1], p[2]) : m.toLowerCase();
      })
      .replace(/rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*(?:,\s*([^)]+))?\)/g, function (m, r, g, b, a) {
        var p = purpleize(+r, +g, +b);
        if (!p) return m;
        return a == null ? "rgb(" + p[0] + "," + p[1] + "," + p[2] + ")" : "rgba(" + p[0] + "," + p[1] + "," + p[2] + "," + a + ")";
      });
  }
  var RAMP = ["#1a1029", "#2e1065", "#3b1d6e", "#4c1d95", "#5b21b6", "#6d28d9", "#7c3aed", "#8b5cf6", "#a855f7", "#c084fc", "#d8b4fe", "#ffffff"];
  function rampFor(hex) {
    var sum = 0;
    for (var i = 0; i < hex.length; i++) sum = (sum * 31 + hex.charCodeAt(i)) >>> 0;
    return RAMP[sum % RAMP.length];
  }
  function transData(text) {
    return text.replace(/c:"(#[0-9a-fA-F]{6})"/g, function (m, hex) { return 'c:"' + rampFor(hex) + '"'; });
  }
  function transGlobe(text) {
    return text
      .replace('var CONT_COLORS = { as: "#ffb703", eu: "#4cc9f0", af: "#ff6b35", na: "#b388ff", sa: "#2dd4bf", oc: "#ff5d8f", an: "#9aa7b2" };',
        'var CONT_COLORS = { as: "#d8b4fe", eu: "#a855f7", af: "#7c3aed", na: "#6d28d9", sa: "#4c1d95", oc: "#2e1065", an: "#ffffff" };')
      .replace(/"#ff2eff"/g, '"#a855f7"')
      .replace(/0xff2eff/gi, "0xa855f7")
      .replace(/"#ff3ea5"/g, '"#c084fc"')
      .replace(/"#ffb703"/g, '"#a855f7"');
  }
  function transApp(text) {
    return text
      .replace(/"#020617" : "#f8fafc"/g, '"#06030c" : "#ffffff"')
      .replace(/#a7f3d0/g, "#6d28d9")
      .replace(/#22c55e/g, "#a855f7")
      .replace(/#1d4ed8/g, "#f3e8ff")
      .replace(/#3b82f6/g, "#3b1d6e")
      .replace(/#facc15/g, "#a855f7")
      .replace(/#dc2626/g, "#f3e8ff")
      .replace('var CONT_FILL_COLORS = { as: "#ffb703", eu: "#4cc9f0", af: "#ff6b35", na: "#b388ff", sa: "#2dd4bf", oc: "#ff5d8f", an: "#9aa7b2" };',
        'var CONT_FILL_COLORS = { as: "#d8b4fe", eu: "#a855f7", af: "#7c3aed", na: "#6d28d9", sa: "#4c1d95", oc: "#2e1065", an: "#ffffff" };')
      .replace('(CONT_FILL_COLORS[c.key] || "#ccc")', '(CONT_FILL_COLORS[c.key] || "#cbb8e8")');
  }
  function patchLegends() {
    var L = window.GEO_DATA && window.GEO_DATA.LAYERS;
    if (!L) return;
    var maps = {
      political: ["#c084fc", "#7c3aed", "#8b5cf6"],
      elevation: ["#7c3aed", "#7c3aed", "#c084fc", "#a855f7", "#ffffff"],
      climate: ["#0b0713", "#3b1d6e", "#c084fc", "#3b1d6e", "#a855f7", "#c084fc", "#3b1d6e"],
      biomes: ["#6d28d9", "#0b0713", "#7c3aed", "#c084fc", "#c084fc", "#3b1d6e", "#c084fc", "#ffffff", "#d8b4fe"]
    };
    Object.keys(maps).forEach(function (k) {
      var arr = maps[k];
      if (L[k] && L[k].legend) L[k].legend.forEach(function (it, i) { if (arr[i]) it.color = arr[i]; });
    });
  }

  var jobs = [];
  for (var i = 0; i < N; i++) jobs.push(txt("assets/js/geo-bundle." + i + ".txt?v=" + V));
  Promise.all(jobs).then(function (parts) {
    var b64 = "";
    for (var i = 0; i < parts.length; i++) { if (parts[i] == null) throw new Error("bundle part " + i); var t = parts[i].replace("ifcEbu8", "ifcObu8").replace("Vfx/Mecpoy", "Vfx/MeRcpoy").replace("YbH/WgBP", "YbH2/WgBP"); b64 += t.replace(/[^A-Za-z0-9+/=]/g, ""); }
    var bin = atob(b64), len = bin.length, bytes = new Uint8Array(len);
    for (var k = 0; k < len; k++) bytes[k] = bin.charCodeAt(k);
    var stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream("gzip"));
    return new Response(stream).text();
  }).then(function (text) {
    function sec(name) {
      var a = text.indexOf("/*@@GEO:" + name + "@@*/");
      if (a < 0) return "";
      a = text.indexOf("*/", a + 4) + 2;
      var b = text.indexOf("/*@@GEO:", a);
      return text.slice(a, b < 0 ? undefined : b);
    }
    function style(id, css) { var s = document.createElement("style"); s.id = id; s.textContent = css; document.head.appendChild(s); }
    style("geoCountryCss", transCss(sec("CSS1")));
    style("geoExtraCss", transCss(sec("CSS2")));
    (0, eval)(transGlobe(sec("GLOBE")));
    (0, eval)(transData(sec("DATA")) + "\n" + transApp(sec("APP")));
    patchLegends();
  })["catch"](fail);
})();
