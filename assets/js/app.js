/* GeoAtlas — بارگذار برنامه: قطعات را به ترتیب می‌خواند، استایل صفحهٔ کشور را می‌افزاید و اجرا می‌کند */
(function () {
  "use strict";
  function read(src) {
    var x = new XMLHttpRequest();
    x.open("GET", src, false);
    x.send(null);
    if ((x.status >= 200 && x.status < 300) || x.status === 0) return x.responseText;
    throw new Error("GeoAtlas: " + src + " (" + x.status + ")");
  }
  try {
    var css = read("assets/css/country-page.css?v=1");
    var st = document.createElement("style");
    st.id = "geoCountryCss";
    st.textContent = css;
    document.head.appendChild(st);
    var code = read("assets/js/app.part1.js?v=8") + read("assets/js/app.part2.js?v=8") + read("assets/js/app.part3.js?v=8");
    (0, eval)(code);
  } catch (e) {
    if (window.console && console.error) console.error(e);
  }
})();
