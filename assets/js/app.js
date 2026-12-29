/* GeoAtlas — بارگذار برنامه: قطعات را می‌خواند، استایل‌ها و داده‌ها را می‌افزاید و اجرا می‌کند */
(function () {
  "use strict";
  function read(src) {
    var x = new XMLHttpRequest();
    x.open("GET", src, false);
    x.send(null);
    if (x.status >= 200 && x.status < 300) return x.responseText;
    return null;
  }
  try {
    var css = read("assets/css/country-page.css?v=2");
    if (css) {
      var st = document.createElement("style");
      st.id = "geoCountryCss";
      st.textContent = css;
      document.head.appendChild(st);
    }
    var data = "";
    ["assets/js/extra-data.js?v=1", "assets/js/econ-data.js?v=1",
     "assets/js/history-a.js?v=1", "assets/js/history-b.js?v=1",
     "assets/js/history-c.js?v=1"].forEach(function (u) { var t = read(u); if (t) data += t + "\n"; });
    var code = "";
    for (var i = 1; i <= 6; i++) {
      var part = read("assets/js/app.part" + i + ".js?v=10");
      if (part == null) break;
      code += part + "\n";
    }
    (0, eval)(data + code);
  } catch (e) {
    if (window.console && console.error) console.error(e);
  }
})();
