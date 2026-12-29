/* GeoAtlas — بارگذار کرهٔ سه‌بعدی: قطعات globe.partN.js را می‌خواند و اجرا می‌کند */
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
    var code = "";
    for (var i = 1; i <= 4; i++) {
      var part = read("assets/js/globe.part" + i + ".js?v=1");
      if (part == null) break;
      code += part + "\n";
    }
    (0, eval)(code);
  } catch (e) {
    if (window.console && console.error) console.error(e);
  }
})();
