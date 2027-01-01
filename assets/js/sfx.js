/* GeoAtlas — جلوه‌های صوتی سبک (Web Audio) */
(function () {
  "use strict";
  var Ctx = window.AudioContext || window.webkitAudioContext;
  var ctx = null;
  function ac() { if (!ctx) { try { ctx = new Ctx(); } catch (e) { ctx = null; } } return ctx; }
  function tone(freq, dur, type, gain, when) {
    var c = ac(); if (!c) return;
    var o = c.createOscillator(); var g = c.createGain();
    o.type = type || "sine"; o.frequency.value = freq;
    g.gain.value = 0; g.gain.linearRampToValueAtTime(gain || .12, (when || c.currentTime) + .01);
    g.gain.exponentialRampToValueAtTime(.0001, (when || c.currentTime) + dur);
    o.connect(g); g.connect(c.destination); o.start(when || c.currentTime); o.stop((when || c.currentTime) + dur + .05);
  }
  function noise(dur, gain) {
    var c = ac(); if (!c) return;
    var buf = c.createBuffer(1, c.sampleRate * dur, c.sampleRate);
    var d = buf.getChannelData(0); for (var i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * .6;
    var s = c.createBufferSource(); s.buffer = buf;
    var f = c.createBiquadFilter(); f.type = "highpass"; f.frequency.value = 1200;
    var g = c.createGain(); g.gain.value = gain || .08;
    s.connect(f); f.connect(g); g.connect(c.destination); s.start(); s.stop(c.currentTime + dur);
  }
  window.GeoSfx = {
    click: function () { tone(660, .06, "square", .06); },
    correct: function () { tone(523, .08, "sine", .1); setTimeout(function () { tone(659, .08, "sine", .1); }, 70); setTimeout(function () { tone(784, .12, "sine", .1); }, 140); },
    wrong: function () { tone(220, .12, "sawtooth", .08); tone(180, .18, "sawtooth", .06, (ac() || {}).currentTime + .05); },
    levelUp: function () { [523, 659, 784, 1047].forEach(function (f, i) { setTimeout(function () { tone(f, .12, "sine", .1); }, i * 90); }); },
    pop: function () { noise(.05, .05); },
    confetti: function () {
      var colors = ["#0ea5e9", "#38bdf8", "#facc15", "#f59e0b", "#ef4444"];
      var wrap = document.createElement("div"); wrap.className = "confetti";
      for (var i = 0; i < 60; i++) {
        var p = document.createElement("i");
        p.style.left = (Math.random() * 100) + "vw";
        p.style.background = colors[i % colors.length];
        p.style.animationDelay = (Math.random() * .4) + "s";
        p.style.transform = "rotate(" + (Math.random() * 360) + "deg)";
        wrap.appendChild(p);
      }
      document.body.appendChild(wrap);
      setTimeout(function () { wrap.remove(); }, 1800);
      tone(880, .1, "sine", .08); setTimeout(function () { tone(1175, .15, "sine", .08); }, 80);
    }
  };
})();
