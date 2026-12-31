/* GeoAtlas — بارگذار برنامه: بستهٔ فشرده (CSS، داده‌ها، کره، برنامه) را موازی می‌خواند، باز می‌کند و اجرا می‌کند */
(function () {
  "use strict";
  var N = 38, V = "19";
  function txt(u) { return fetch(u).then(function (r) { return r.ok ? r.text() : null; }).catch(function () { return null; }); }
  function fail(e) { if (window.console && console.error) console.error("geo loader", e); }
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
    style("geoCountryCss", sec("CSS1"));
    style("geoExtraCss", sec("CSS2"));
    (0, eval)(sec("GLOBE"));
    (0, eval)(sec("DATA") + "\n" + sec("APP"));
  })["catch"](fail);
})();
