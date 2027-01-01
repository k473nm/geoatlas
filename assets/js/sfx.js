/* GeoAtlas — افکت‌های صوتی سبک (Web Audio) */
(function (global) {
  "use strict";
  var ctx = null;
  function ensure() {
    if (ctx) return ctx;
    try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { ctx = null; }
    return ctx;
  }
  function tone(freq, dur, type, gain, delay) {
    var c = ensure(); if (!c) return;
    if (c.state === "suspended") { try { c.resume(); } catch (e) {} }
    var t0 = c.currentTime + (delay || 0);
    var osc = c.createOscillator();
    var g = c.createGain();
    osc.type = type || "sine";
    osc.frequency.setValueAtTime(freq, t0);
    g.gain.setValueAtTime(0, t0);
    g.gain.linearRampToValueAtTime(gain || 0.12, t0 + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g); g.connect(c.destination);
    osc.start(t0); osc.stop(t0 + dur + 0.05);
  }
  function confetti() {
    if (window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    var wrap = document.createElement("div"); wrap.className = "confetti";
    var colors = ["#0ea5a4", "#06b6d4", "#d946ef", "#f59e0b", "#ef4444"];
    for (var i = 0; i < 60; i++) {
      var p = document.createElement("i");
      p.style.left = (Math.random() * 100) + "vw";
      p.style.background = colors[Math.floor(Math.random() * colors.length)];
      p.style.animationDelay = (Math.random() * 0.4) + "s";
      p.style.transform = "rotate(" + (Math.random() * 360) + "deg)";
      wrap.appendChild(p);
    }
    document.body.appendChild(wrap);
    setTimeout(function () { if (wrap.parentNode) wrap.parentNode.removeChild(wrap); }, 1800);
  }
  global.GeoSFX = {
    correct: function () { tone(660, 0.12, "sine", 0.14); tone(880, 0.16, "sine", 0.12, 0.1); },
    wrong: function () { tone(220, 0.18, "sawtooth", 0.12); tone(160, 0.22, "sawtooth", 0.10, 0.12); },
    tick: function () { tone(440, 0.05, "square", 0.06); },
    levelUp: function () { tone(523, 0.12, "sine", 0.14); tone(659, 0.12, "sine", 0.14, 0.12); tone(784, 0.18, "sine", 0.14, 0.24); },
    victory: function () { [523, 659, 784, 1047].forEach(function (f, i) { tone(f, 0.22, "sine", 0.16, i * 0.14); }); },
    click: function () { tone(330, 0.05, "triangle", 0.08); },
    confetti: confetti
  };
})(window);
