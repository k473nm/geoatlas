/* GeoAtlas — کرهٔ سه‌بعدی زمین (Three.js + شیدرهای سفارشی)
   وابسته به: three.min.js، topojson-client.min.js، assets/data/countries-110m.json */
(function (global) {
  "use strict";

  var DEG = Math.PI / 180;
  var MODE = { natural: 0, political: 1, elevation: 2, climate: 3, biomes: 4, night: 5 };

  function latLonToVec3(lat, lon, r) {
    var phi = (90 - lat) * DEG;
    var theta = (lon + 180) * DEG;
    return new THREE.Vector3(
      -r * Math.sin(phi) * Math.cos(theta),
      r * Math.cos(phi),
      r * Math.sin(phi) * Math.sin(theta)
    );
  }

  function vec3ToLatLon(v) {
    var r = v.length();
    var lat = Math.asin(Math.max(-1, Math.min(1, v.y / r))) / DEG;
    var lon = Math.atan2(v.z, -v.x) / DEG - 180;
    if (lon < -180) lon += 360;
    return { lat: lat, lon: lon };
  }

  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function shortestDelta(from, to) {
    var d = (to - from) % (Math.PI * 2);
    if (d > Math.PI) d -= Math.PI * 2;
    if (d < -Math.PI) d += Math.PI * 2;
    return d;
  }
  function easeInOut(t) { return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; }

  /* ---------- نقطه در چندضلعی (روی طول/عرض جغرافیایی) ---------- */
  function inRing(lon, lat, ring) {
    var inside = false;
    for (var i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      var xi = ring[i][0], yi = ring[i][1], xj = ring[j][0], yj = ring[j][1];
      if (((yi > lat) !== (yj > lat)) && (lon < (xj - xi) * (lat - yi) / (yj - yi) + xi)) inside = !inside;
    }
    return inside;
  }
  function inPolygon(lon, lat, polygon) {
    if (!inRing(lon, lat, polygon[0])) return false;
    for (var i = 1; i < polygon.length; i++) {
      if (inRing(lon, lat, polygon[i])) return false;
    }
    return true;
  }
  function ringCentroid(ring) {
    var a = 0, cx = 0, cy = 0;
    for (var i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      var f = ring[j][0] * ring[i][1] - ring[i][0] * ring[j][1];
      a += f;
      cx += (ring[j][0] + ring[i][0]) * f;
      cy += (ring[j][1] + ring[i][1]) * f;
    }
    if (Math.abs(a) < 1e-9) return { lon: ring[0][0], lat: ring[0][1] };
    a *= 0.5;
    return { lon: cx / (6 * a), lat: cy / (6 * a) };
  }

  /* ---------- شیدر کره ---------- */
  var GLOBE_VERT = [
    "varying vec2 vUv;",
    "varying vec3 vNormalW;",
    "varying vec3 vPosW;",
    "void main(){",
    "  vUv = uv;",
    "  vNormalW = normalize(mat3(modelMatrix) * normal);",
    "  vec4 wp = modelMatrix * vec4(position, 1.0);",
    "  vPosW = wp.xyz;",
    "  gl_Position = projectionMatrix * viewMatrix * wp;",
    "}"
  ].join("\n");

  var GLOBE_FRAG = [
    "precision highp float;",
    "uniform sampler2D dayMap;",
    "uniform sampler2D nightMap;",
    "uniform sampler2D darkMap;",
    "uniform sampler2D topoMap;",
    "uniform sampler2D waterMap;",
    "uniform sampler2D detailMap;",
    "uniform vec4 detailRect;",
    "uniform float detailMix;",
    "uniform int mode;",
    "uniform vec3 lightDir;",
    "varying vec2 vUv;",
    "varying vec3 vNormalW;",
    "varying vec3 vPosW;",
    "float inBox(float lat, float lon, float la, float lb, float lo, float lc){",
    "  return step(la, lat) * step(lat, lb) * step(lo, lon) * step(lon, lc);",
    "}",
    "float hash2(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }",
    "float vnoise(vec2 p){",
    "  vec2 i = floor(p); vec2 f = fract(p); f = f * f * (3.0 - 2.0 * f);",
    "  float a = hash2(i), b = hash2(i + vec2(1.0, 0.0)), c = hash2(i + vec2(0.0, 1.0)), d = hash2(i + vec2(1.0, 1.0));",
    "  return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);",
    "}",
    "void main(){",
    "  float water = texture2D(waterMap, vUv).r;",
    "  float topo = texture2D(topoMap, vUv).r;",
    "  float latDeg = (vUv.y - 0.5) * 180.0;",
    "  float lonDeg = vUv.x * 360.0 - 180.0;",
    "  float a = abs(latDeg);",
    "  float diff = clamp(dot(normalize(vNormalW), normalize(lightDir)), 0.0, 1.0);",
    "  float shade = 0.58 + 0.52 * diff;",
    "  vec3 col = vec3(0.0);",
    "  if(mode == 0){",
    "    col = texture2D(dayMap, vUv).rgb * shade;",
    "    if(detailMix > 0.002){",
    "      float dnX = (lonDeg - detailRect.x) / max(detailRect.y - detailRect.x, 0.0001);",
    "      float dnY = (latDeg - detailRect.z) / max(detailRect.w - detailRect.z, 0.0001);",
    "      float inside = step(0.0, dnX) * step(dnX, 1.0) * step(0.0, dnY) * step(dnY, 1.0);",
    "      float edge = smoothstep(0.0, 0.08, dnX) * smoothstep(1.0, 0.92, dnX) * smoothstep(0.0, 0.08, dnY) * smoothstep(1.0, 0.92, dnY);",
    "      vec3 dcol = texture2D(detailMap, vec2(dnX, dnY)).rgb * (0.9 + 0.16 * diff);",
    "      col = mix(col, dcol, inside * edge * detailMix);",
    "    }",
    "  } else if(mode == 5){",
    "    vec3 n = texture2D(nightMap, vUv).rgb;",
    "    col = n * 1.2 + vec3(0.006, 0.010, 0.020);",
    "  } else if(mode == 1){",
    "    vec3 d = texture2D(darkMap, vUv).rgb;",
    "    col = d * (1.15 + 0.75 * shade);",
    "    col += vec3(0.0, 0.010, 0.018);",
    "  } else if(mode == 2){",
    "    if(water > 0.5){",
    "      col = vec3(0.05, 0.16, 0.28) * (0.72 + 0.45 * diff);",
    "    } else {",
    "      float h = clamp(topo, 0.012, 1.0);",
    "      col = vec3(0.18, 0.49, 0.20);",
    "      col = mix(col, vec3(0.42, 0.62, 0.26), smoothstep(0.03, 0.10, h));",
    "      col = mix(col, vec3(0.79, 0.71, 0.35), smoothstep(0.10, 0.22, h));",
    "      col = mix(col, vec3(0.65, 0.38, 0.23), smoothstep(0.22, 0.42, h));",
    "      col = mix(col, vec3(0.55, 0.36, 0.28), smoothstep(0.42, 0.62, h));",
    "      col = mix(col, vec3(0.62, 0.58, 0.55), smoothstep(0.62, 0.80, h));",
    "      col = mix(col, vec3(0.95, 0.96, 0.97), smoothstep(0.80, 0.95, h));",
    "      col *= shade;",
    "    }",
    "  } else {",
    "    if(water > 0.5){",
    "      col = vec3(0.045, 0.15, 0.26) * (0.72 + 0.45 * diff);",
    "    } else {",
    "      float wob = vnoise(vec2(lonDeg * 0.32, latDeg * 0.42)) - 0.5;",
    "      float wob2 = vnoise(vec2(lonDeg * 0.75 + 11.0, latDeg * 0.7 + 5.0)) - 0.5;",
    "      float mLat = latDeg + wob * 7.0 + wob2 * 2.5;",
    "      float mLon = lonDeg + wob2 * 10.0 - wob * 4.0;",
    "      float desert = clamp(",
    "        inBox(mLat, mLon, 15.0, 31.0, -17.0, 35.0) +",
    "        inBox(mLat, mLon, 13.0, 32.0, 35.0, 60.0) +",
    "        inBox(mLat, mLon, 30.0, 36.0, 51.0, 62.0) +",
    "        inBox(mLat, mLon, 36.0, 47.0, 80.0, 110.0) +",
    "        inBox(mLat, mLon, 24.0, 30.0, 66.0, 75.0) +",
    "        inBox(mLat, mLon, -30.0, -18.0, -73.0, -68.0) +",
    "        inBox(mLat, mLon, -29.0, -19.0, 12.0, 25.0) +",
    "        inBox(mLat, mLon, -30.0, -20.0, 118.0, 143.0) +",
    "        inBox(mLat, mLon, 25.0, 37.0, -117.0, -103.0) +",
    "        inBox(mLat, mLon, 36.0, 46.0, 52.0, 70.0), 0.0, 1.0);",
    "      float rain = clamp(",
    "        inBox(mLat, mLon, -12.0, 4.0, -77.0, -48.0) +",
    "        inBox(mLat, mLon, -6.0, 5.0, 8.0, 31.0) +",
    "        inBox(mLat, mLon, -10.0, 12.0, 95.0, 150.0) +",
    "        inBox(mLat, mLon, 7.0, 22.0, -95.0, -77.0) +",
    "        inBox(mLat, mLon, -25.0, -12.0, 46.0, 51.0), 0.0, 1.0);",
    "      float med = clamp(",
    "        inBox(mLat, mLon, 32.0, 42.0, -10.0, 36.0) +",
    "        inBox(mLat, mLon, 32.0, 42.0, -124.0, -117.0) +",
    "        inBox(mLat, mLon, -38.0, -30.0, -73.0, -70.0) +",
    "        inBox(mLat, mLon, -35.0, -32.0, 17.0, 21.0) +",
    "        inBox(mLat, mLon, -35.0, -30.0, 114.0, 122.0), 0.0, 1.0);",
    "      float steppe = clamp(",
    "        inBox(mLat, mLon, 40.0, 52.0, 45.0, 95.0) +",
    "        inBox(mLat, mLon, 30.0, 50.0, -105.0, -97.0) +",
    "        inBox(mLat, mLon, -50.0, -40.0, -72.0, -66.0), 0.0, 1.0);",
    "      float highland = smoothstep(0.30, 0.46, topo);",
    "      if(mode == 3){",
    "        col = vec3(0.35, 0.66, 0.31);",
    "        if(a < 20.0) col = vec3(0.91, 0.77, 0.42);",
    "        if(rain > 0.5) col = vec3(0.055, 0.54, 0.31);",
    "        if(med > 0.5) col = vec3(0.70, 0.31, 0.63);",
    "        if(desert > 0.5) col = vec3(0.89, 0.50, 0.23);",
    "        if(a > 50.0) col = vec3(0.18, 0.56, 0.56);",
    "        if(a > 66.0) col = vec3(0.55, 0.72, 0.80);",
    "        col = mix(col, vec3(0.62, 0.55, 0.47), highland * (1.0 - step(72.0, latDeg) * (1.0 - step(-63.0, latDeg))));",
    "        if(latDeg > 72.0 || latDeg < -63.0) col = vec3(0.90, 0.94, 0.98);",
    "      } else {",
    "        float mtn = smoothstep(0.42, 0.60, topo);",
    "        float snow = smoothstep(0.74, 0.88, topo);",
    "        col = vec3(0.31, 0.65, 0.31);",
    "        if(a < 18.0) col = vec3(0.85, 0.70, 0.30);",
    "        if(rain > 0.5) col = vec3(0.043, 0.48, 0.27);",
    "        if(steppe > 0.5) col = vec3(0.73, 0.77, 0.42);",
    "        if(desert > 0.5) col = vec3(0.89, 0.50, 0.23);",
    "        if(a > 50.0) col = vec3(0.18, 0.50, 0.50);",
    "        if(a > 66.0) col = vec3(0.56, 0.72, 0.79);",
    "        col = mix(col, vec3(0.48, 0.42, 0.35), mtn * (1.0 - step(74.0, latDeg) * (1.0 - step(-62.0, latDeg))));",
    "        col = mix(col, vec3(0.90, 0.90, 0.88), snow * (1.0 - step(74.0, latDeg) * (1.0 - step(-62.0, latDeg))));",
    "        if(latDeg > 74.0 || latDeg < -62.0) col = vec3(0.93, 0.96, 0.98);",
    "      }",
    "      col *= shade;",
    "    }",
    "  }",
    "  gl_FragColor = vec4(col, 1.0);",
    "}"
  ].join("\n");

  var GLOW_VERT = [
    "varying vec3 vNormal;",
    "void main(){",
    "  vNormal = normalize(normalMatrix * normal);",
    "  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);",
    "}"
  ].join("\n");

  var GLOW_FRAG = [
    "precision mediump float;",
    "varying vec3 vNormal;",
    "uniform vec3 glowColor;",
    "void main(){",
    "  float intensity = pow(0.62 - dot(vNormal, vec3(0.0, 0.0, 1.0)), 3.0);",
    "  gl_FragColor = vec4(glowColor, 1.0) * intensity;",
    "}"
  ].join("\n");

  /* ---------- وضعیت ---------- */
  var state = {
    renderer: null, scene: null, camera: null, canvas: null, stage: null,
    globeGroup: null, globeMesh: null, borders: null, highlightGroup: null, marker: null,
    uniforms: null,
    mode: 0, bordersOn: true, bordersAllowed: false,
    rotX: 26 * DEG, rotY: -(12 + 90) * DEG,
    velX: 0, velY: 0,
    camDist: 3.3, zoom: 1, baseDist: 3.3, minZoom: 0.16, maxZoom: 1.32,
    detailMap: null, detailMix: 0, detailTarget: 0, detailReq: null, detailPending: false,
    detailToken: 0, detailCache: [], detailTex: null, detailFailUntil: 0, texAniso: 8,
    autoRotate: true, lastInteract: 0,
    anim: null, dragging: false, pointers: {}, pinchStart: 0, pinchZoom0: 1,
    moved: 0, downTime: 0, lastDX: 0, lastDY: 0, lastPX: null, lastPY: null, lastMoveTime: 0,
    features: [], pins: [], labels: [], labelsOn: true, labelContainer: null, worldW: 1, worldH: 1,
    raycaster: null, ndc: null,
    selected: null, hovered: null,
    hoverTick: 0, dirty: true, ready: false, destroyed: false, raf: 0,
    callbacks: { onSelect: null, onHover: null, onReady: null, onError: null }
  };

  var DAY = "assets/img/earth-blue-marble.jpg";
  var NIGHT = "assets/img/earth-night.jpg";
  var DARK = "assets/img/earth-dark.jpg";
  var TOPO = "assets/img/earth-topology.png";
  var WATER = "assets/img/earth-water.png";
  var COUNTRIES = "assets/data/countries-110m.json";

  function loadTexture(loader, url, renderer) {
    return new Promise(function (resolve, reject) {
      loader.load(url, function (tex) {
        tex.wrapS = THREE.RepeatWrapping;
        tex.wrapT = THREE.ClampToEdgeWrapping;
        tex.minFilter = THREE.LinearMipmapLinearFilter;
        tex.magFilter = THREE.LinearFilter;
        tex.anisotropy = Math.min(16, renderer.capabilities.getMaxAnisotropy());
        resolve(tex);
      }, undefined, function () { reject(new Error("texture " + url)); });
    });
  }

  function loadJSON(url) {
    return fetch(url).then(function (r) {
      if (!r.ok) throw new Error("json " + url);
      return r.json();
    });
  }

  /* ---------- کشورها ---------- */
  function prepareCountries(topo) {
    var geo = topojson.feature(topo, topo.objects.countries);
    var feats = geo.features;
    var list = [];
    var positions = [];
    var R = 1.0016;

    feats.forEach(function (f) {
      if (!f.geometry) return;
      var polys = f.geometry.type === "Polygon" ? [f.geometry.coordinates] : f.geometry.coordinates;
      var best = null, bestArea = -1, bestBBox = null;
      polys.forEach(function (poly) {
        var outer = poly[0];
        var lonMin = 999, lonMax = -999, latMin = 999, latMax = -999;
        outer.forEach(function (p) {
          lonMin = Math.min(lonMin, p[0]); lonMax = Math.max(lonMax, p[0]);
          latMin = Math.min(latMin, p[1]); latMax = Math.max(latMax, p[1]);
        });
        var area = (lonMax - lonMin) * (latMax - latMin);
        if (area > bestArea) {
          bestArea = area; best = poly;
          bestBBox = { minLon: lonMin, maxLon: lonMax, minLat: latMin, maxLat: latMax };
        }
        poly.forEach(function (ring) {
          for (var i = 0; i < ring.length - 1; i++) {
            var p1 = ring[i], p2 = ring[i + 1];
            if (Math.abs(p2[0] - p1[0]) > 180) continue; // پرش روی خط تاریخ
            var a = latLonToVec3(p1[1], p1[0], R);
            var b = latLonToVec3(p2[1], p2[0], R);
            positions.push(a.x, a.y, a.z, b.x, b.y, b.z);
          }
        });
      });
      var c = ringCentroid(best[0]);
      list.push({
        name: f.properties.name,
        polygons: polys,
        center: c,
        bbox: bestBBox
      });
    });

    return { list: list, positions: positions };
  }

  function findCountry(lat, lon) {
    var feats = state.features;
    for (var i = 0; i < feats.length; i++) {
      var polys = feats[i].polygons;
      for (var j = 0; j < polys.length; j++) {
        if (inPolygon(lon, lat, polys[j])) return feats[i];
      }
    }
    return null;
  }

  function findPin(lat, lon, maxDeg) {
    var best = null, bestD = maxDeg || 3.2;
    state.pins.forEach(function (pin) {
      var d = Math.hypot(pin.lat - lat, (pin.lon - lon) * Math.cos(lat * DEG));
      if (d < bestD) { bestD = d; best = pin; }
    });
    return best;
  }

  /* ---------- ساخت صحنه ---------- */
  function buildScene(textures, topo) {
    var renderer = state.renderer;
    renderer.setClearColor(0x000000, 0);

    var scene = new THREE.Scene();
    state.scene = scene;

    var camera = new THREE.PerspectiveCamera(38, 1, 0.05, 160);
    camera.position.set(0, 0, 3.3);
    state.camera = camera;

    var group = new THREE.Group();
    group.rotation.order = "XYZ";
    scene.add(group);
    state.globeGroup = group;

    state.uniforms = {
      dayMap: { value: textures.day },
      nightMap: { value: textures.night },
      darkMap: { value: textures.dark },
      topoMap: { value: textures.topo },
      waterMap: { value: textures.water },
      detailMap: { value: null },
      detailRect: { value: new THREE.Vector4(0, 1, 0, 1) },
      detailMix: { value: 0 },
      mode: { value: 0 },
      lightDir: { value: new THREE.Vector3(0.62, 0.4, 0.68).normalize() }
    };
    var globeMat = new THREE.ShaderMaterial({
      uniforms: state.uniforms,
      vertexShader: GLOBE_VERT,
      fragmentShader: GLOBE_FRAG
    });
    var globeMesh = new THREE.Mesh(new THREE.SphereGeometry(1, 256, 160), globeMat);
    group.add(globeMesh);
    state.globeMesh = globeMesh;

    // هالهٔ جو
    var glow = new THREE.Mesh(
      new THREE.SphereGeometry(1.085, 64, 48),
      new THREE.ShaderMaterial({
        uniforms: { glowColor: { value: new THREE.Color(0x35d07f) } },
        vertexShader: GLOW_VERT,
        fragmentShader: GLOW_FRAG,
        side: THREE.BackSide,
        blending: THREE.AdditiveBlending,
        transparent: true,
        depthWrite: false
      })
    );
    group.add(glow);

    // مرز کشورها
    var prepared = prepareCountries(topo);
    state.features = prepared.list;
    var borderGeo = new THREE.BufferGeometry();
    borderGeo.setAttribute("position", new THREE.Float32BufferAttribute(prepared.positions, 3));
    var borderMat = new THREE.LineBasicMaterial({ color: 0x00e676, transparent: true, opacity: 0.85 });
    var borders = new THREE.LineSegments(borderGeo, borderMat);
    borders.visible = false;
    group.add(borders);
    state.borders = borders;

    state.highlightGroup = new THREE.Group();
    group.add(state.highlightGroup);

    var marker = new THREE.Mesh(
      new THREE.SphereGeometry(0.016, 18, 14),
      new THREE.MeshBasicMaterial({ color: 0x2bf8f8 })
    );
    marker.visible = false;
    group.add(marker);
    state.marker = marker;

    // ستاره‌ها
    var starCount = 1300;
    var sp = new Float32Array(starCount * 3);
    for (var i = 0; i < starCount; i++) {
      var u = Math.random() * 2 - 1, t = Math.random() * Math.PI * 2;
      var rad = 26 + Math.random() * 24;
      var s = Math.sqrt(1 - u * u);
      sp[i * 3] = rad * s * Math.cos(t);
      sp[i * 3 + 1] = rad * u;
      sp[i * 3 + 2] = rad * s * Math.sin(t);
    }
    var starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute("position", new THREE.BufferAttribute(sp, 3));
    var stars = new THREE.Points(starGeo, new THREE.PointsMaterial({
      color: 0xdfe9ff, size: 0.11, sizeAttenuation: true, transparent: true, opacity: 0.75, depthWrite: false
    }));
    scene.add(stars);

    state.raycaster = new THREE.Raycaster();
    state.ndc = new THREE.Vector2();

    // pins
    state.pins = (global.GEO_DATA && global.GEO_DATA.PINS) ? global.GEO_DATA.PINS.slice() : [];

    // ظرف برچسب‌ها
    if (!state.labelContainer && state.stage) {
      var lc = document.createElement("div");
      lc.className = "globe-labels";
      lc.setAttribute("aria-hidden", "true");
      state.stage.appendChild(lc);
      state.labelContainer = lc;
    }
    // ساخت برچسب‌ها
    state.labels = [];
    if (state.labelContainer) {
      state.labelContainer.innerHTML = "";
      function addLabel(fa, en, lat, lon, type) {
        if (!fa || lat == null || lon == null) return;
        var el = document.createElement("div");
        el.className = "globe-label globe-label--" + type;
        el.textContent = fa;
        state.labelContainer.appendChild(el);
        state.labels.push({ fa: fa, en: en || "", lat: lat, lon: lon, type: type, el: el });
      }
      var pins = (global.GEO_DATA && global.GEO_DATA.PINS) ? global.GEO_DATA.PINS : [];
      pins.forEach(function (p) { addLabel(p.fa, p.en, p.lat, p.lon, "natural"); });
      var cfa = (global.GEO_DATA && global.GEO_DATA.COUNTRY_FA) ? global.GEO_DATA.COUNTRY_FA : {};
      state.features.forEach(function (f) {
        addLabel(cfa[f.name] || f.name, f.name, f.center.lat, f.center.lon, "country");
      });
      var CREF = global.GEO_COUNTRIES || {};
      Object.keys(CREF).forEach(function (iso) {
        var c = CREF[iso];
        if (c && c.cap && c.lat != null && c.lon != null) {
          addLabel(c.cap, c.capEn || c.cap, c.lat, c.lon, "capital");
        }
      });
      var cities = (global.GEO_DATA && global.GEO_DATA.CITIES) ? global.GEO_DATA.CITIES : [];
      cities.forEach(function (ci) { addLabel(ci.fa, ci.en, ci.lat, ci.lon, "city"); });
    }

    state.dirty = true;
  }

  /* ---------- اندازه ---------- */
  function resize() {
    if (!state.renderer || !state.stage) return;
    var w = state.stage.clientWidth, h = state.stage.clientHeight;
    if (!w || !h) return;
    state.worldW = w; state.worldH = h;
    state.renderer.setPixelRatio(Math.min(2, Math.max(1.5, window.devicePixelRatio || 1)));
    state.renderer.setSize(w, h, false);
    state.camera.aspect = w / h;
    state.camera.updateProjectionMatrix();
    var aspect = w / h;
    var halfTan = Math.tan(38 * DEG / 2);
    var base = Math.max(2.62, 1.04 / (halfTan * aspect));
    if (aspect < 1) base = Math.max(base, 1.04 / (halfTan * Math.max(aspect, 0.62)) * 0.98);
    state.baseDist = clamp(base, 2.5, 5.6);
    // جلوگیری از ورود دوربین به داخل کره (پرش صفحهٔ سبز)
    state.minZoom = clamp(1.18 / state.baseDist, 0.22, 0.46);
    state.zoom = clamp(state.zoom, state.minZoom, state.maxZoom);
    state.dirty = true;
  }

  function applyZoom() {
    state.camDist = clamp(state.baseDist * state.zoom, 1.12, state.baseDist * state.maxZoom);
    state.camera.position.z = state.camDist;
  }

  /* ---------- نما ---------- */
  function setLayer(key) {
    if (!(key in MODE)) return;
    state.mode = MODE[key];
    if (state.uniforms) state.uniforms.mode.value = state.mode;
    var layerDef = global.GEO_DATA && global.GEO_DATA.LAYERS[key];
    state.bordersAllowed = !!(layerDef && layerDef.borders);
    updateBorders();
    if (state.mode !== 0 && state.uniforms) state.uniforms.detailMix.value = 0;
    state.dirty = true;
  }

  /* ---------- تصویر ماهواره‌ای دقیق هنگام بزرگ‌نمایی (حالت طبیعی) ---------- */
  function viewCenterLL() {
    var q = new THREE.Quaternion().setFromEuler(new THREE.Euler(state.rotX, state.rotY, 0, "XYZ"));
    var v = new THREE.Vector3(0, 0, 1).applyQuaternion(q.invert());
    return vec3ToLatLon(v);
  }

  function applyDetailTex(tex, rect) {
    if (!state.uniforms) return;
    state.detailTex = tex;
    state.uniforms.detailMap.value = tex;
    state.uniforms.detailRect.value.set(rect[0], rect[2], rect[1], rect[3]);
    state.dirty = true;
  }

  function fetchDetail(latMin, latMax, lonMin, lonMax) {
    var latSpan = latMax - latMin, lonSpan = lonMax - lonMin;
    // هرچه نزدیک‌تر شوی، تصویر بزرگ‌تر و واضح‌تر درخواست می‌شود (حداکثر ۴۰۹۶ پیکسل)
    var closeness = clamp(1 - state.zoom, 0, 1);
    var imgW = closeness > 0.55 ? 4096 : (closeness > 0.3 ? 2048 : 1024);
    var imgH = clamp(Math.round(imgW * latSpan / lonSpan), 256, 4096);
    lonSpan = latSpan * imgW / imgH;
    var clon = (lonMin + lonMax) / 2;
    lonMin = clon - lonSpan / 2; lonMax = clon + lonSpan / 2;
    if (lonMin < -180) { lonMin = -180; lonMax = lonMin + lonSpan; }
    if (lonMax > 180) { lonMax = 180; lonMin = lonMax - lonSpan; }
    var key = [lonMin, latMin, lonMax, latMax].map(function (v) { return v.toFixed(3); }).join(",");
    state.detailReq = { latMin: latMin, latMax: latMax, lonMin: lonMin, lonMax: lonMax, latSpan: latSpan, lonSpan: lonSpan, key: key };
    for (var i = 0; i < state.detailCache.length; i++) {
      if (state.detailCache[i].key === key) { applyDetailTex(state.detailCache[i].tex, state.detailCache[i].rect); return; }
    }
    var token = ++state.detailToken;
    state.detailPending = true;
    var img = new Image();
    img.crossOrigin = "anonymous";
    img.decoding = "async";
    img.onload = function () {
      if (token !== state.detailToken || state.destroyed) return;
      state.detailPending = false;
      var tex = new THREE.Texture(img);
      tex.wrapS = THREE.ClampToEdgeWrapping;
      tex.wrapT = THREE.ClampToEdgeWrapping;
      tex.minFilter = THREE.LinearMipmapLinearFilter;
      tex.magFilter = THREE.LinearFilter;
      tex.generateMipmaps = true;
      tex.anisotropy = state.texAniso;
      tex.needsUpdate = true;
      var rect = [lonMin, latMin, lonMax, latMax];
      state.detailCache.unshift({ key: key, tex: tex, rect: rect });
      while (state.detailCache.length > 5) {
        var old = state.detailCache.pop();
        if (old.tex !== state.detailTex) old.tex.dispose();
      }
      applyDetailTex(tex, rect);
    };
    img.onerror = function () {
      if (token !== state.detailToken) return;
      state.detailPending = false;
      state.detailReq = null;
      state.detailFailUntil = performance.now() + 20000;
    };
    img.src = "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/export" +
      "?bbox=" + [lonMin, latMin, lonMax, latMax].map(function (v) { return v.toFixed(5); }).join(",") +
      "&bboxSR=4326&imageSR=4326&size=" + imgW + "," + imgH + "&format=jpg&f=image&dpi=96";
  }

  function updateDetail(now) {
    if (!state.uniforms || !state.ready) return;
    var target = (state.mode === 0 && state.zoom < 0.98) ? 1 : 0;
    state.detailTarget = target;
    if (Math.abs(state.detailMix - target) > 0.002) {
      var diff = target - state.detailMix;
      state.detailMix += diff * 0.14;
      if (Math.abs(target - state.detailMix) < 0.012) state.detailMix = target;
      state.uniforms.detailMix.value = state.detailMix;
      state.dirty = true;
    }
    if (target === 0) return;
    if (state.zoom > 0.92) return;
    if (state.detailPending || now < state.detailFailUntil) return;
    if (now - state.lastInteract < 140) return;
    if (navigator.onLine === false) return;
    var c = viewCenterLL();
    var D = state.camDist;
    var tanY = Math.tan(38 * DEG / 2);
    var aspect = state.worldW / Math.max(1, state.worldH);
    var latHalf = Math.atan(Math.max(0.004, (D - 1) * tanY)) / DEG * 1.14;
    var lonHalf = Math.atan(Math.max(0.004, (D - 1) * tanY * aspect)) / DEG * 1.14;
    var cosLat = Math.max(0.2, Math.cos(c.lat * DEG));
    lonHalf = Math.min(170, lonHalf / cosLat);
    latHalf = Math.min(80, latHalf);
    var latMin = clamp(c.lat - latHalf, -84, 84);
    var latMax = clamp(c.lat + latHalf, -84, 84);
    var lonMin = c.lon - lonHalf, lonMax = c.lon + lonHalf;
    if (lonMin < -180) { lonMin = -180; lonMax = Math.min(180, lonMin + lonHalf * 2); }
    if (lonMax > 180) { lonMax = 180; lonMin = Math.max(-180, lonMax - lonHalf * 2); }
    var latSpan = Math.max(0.35, latMax - latMin);
    var last = state.detailReq;
    if (last) {
      var mLat = Math.abs((latMin + latMax) / 2 - (last.latMin + last.latMax) / 2) / last.latSpan;
      var mLon = Math.abs((lonMin + lonMax) / 2 - (last.lonMin + last.lonMax) / 2) / last.lonSpan;
      var ratio = last.latSpan / latSpan;
      if (mLat < 0.14 && mLon < 0.14 && ratio > 0.84 && ratio < 1.2) return;
    }
    fetchDetail(latMin, latMax, lonMin, lonMax);
  }

  function updateBorders() {
    if (!state.borders) return;
    var show = state.bordersOn;
    if (state.bordersAllowed) {
      state.borders.material.color.setHex(0x00e676);
      state.borders.material.opacity = 0.88;
    } else {
      state.borders.material.color.setHex(0xdfe9ff);
      state.borders.material.opacity = 0.4;
    }
    state.borders.visible = show;
    state.dirty = true;
  }

  function setBorders(on) {
    state.bordersOn = !!on;
    updateBorders();
  }

  function setAutoRotate(on) {
    state.autoRotate = !!on;
    state.lastInteract = 0;
  }

  function flyTo(lat, lon, opts) {
    opts = opts || {};
    var target = {
      rx: clamp(lat * DEG, -1.35, 1.35),
      ry: state.rotY + shortestDelta(state.rotY, -(lon + 90) * DEG),
      zoom: opts.zoom != null ? clamp(opts.zoom, state.minZoom, state.maxZoom) : Math.min(state.zoom, 1.0)
    };
    state.anim = {
      t0: performance.now(),
      dur: opts.duration || 950,
      from: { rx: state.rotX, ry: state.rotY, zoom: state.zoom },
      to: target
    };
    state.velX = state.velY = 0;
    state.dirty = true;
  }

  function resetView() {
    state.zoom = 1;
    applyZoom();
    var targetRy = -(15 + 90) * DEG;
    state.anim = {
      t0: performance.now(),
      dur: 800,
      from: { rx: state.rotX, ry: state.rotY, zoom: state.zoom },
      to: { rx: 26 * DEG, ry: state.rotY + shortestDelta(state.rotY, targetRy), zoom: 1 }
    };
    state.velX = state.velY = 0;
    state.dirty = true;
  }

  function zoomBy(factor) {
    state.zoom = clamp(state.zoom * factor, state.minZoom, state.maxZoom);
    state.anim = null;
    applyZoom();
    state.dirty = true;
  }

  /* ---------- انتخاب ---------- */
  function clearHighlight() {
    var g = state.highlightGroup;
    while (g.children.length) {
      var c = g.children.pop();
      c.geometry.dispose();
      c.material.dispose();
    }
    state.marker.visible = false;
    state.selected = null;
  }

  function highlightCountry(feature) {
    var g = state.highlightGroup;
    var mat = new THREE.LineBasicMaterial({ color: 0xff2eff });
    var R = 1.004;
    feature.polygons.forEach(function (poly) {
      poly.forEach(function (ring) {
        var pts = [];
        for (var i = 0; i < ring.length; i++) {
          var p = ring[i];
          if (i > 0 && Math.abs(p[0] - ring[i - 1][0]) > 180) {
            if (pts.length > 1) g.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), mat));
            pts = [];
          }
          pts.push(latLonToVec3(p[1], p[0], R));
        }
        if (pts.length > 1) g.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), mat));
      });
    });
    state.marker.position.copy(latLonToVec3(feature.center.lat, feature.center.lon, 1.02));
    state.marker.material.color.setHex(0xff2eff);
    state.marker.visible = true;
  }

  function findCountryFeature(name) {
    for (var i = 0; i < state.features.length; i++) {
      if (state.features[i].name === name) return state.features[i];
    }
    return null;
  }

  function getCountryGeo(name) {
    var f = findCountryFeature(name);
    if (!f) return null;
    return { name: f.name, center: f.center, bbox: f.bbox, polygons: f.polygons };
  }

  function countryPayload(feature) {
    var fa = global.GEO_DATA.COUNTRY_FA;
    var iso = global.GEO_NE_TO_ISO ? global.GEO_NE_TO_ISO[feature.name] : null;
    return {
      type: "country",
      name: feature.name,
      iso: iso || null,
      fa: fa[feature.name] || feature.name,
      lat: feature.center.lat,
      lon: feature.center.lon,
      bbox: feature.bbox
    };
  }

  function selectCountryByName(name, opts) {
    opts = opts || {};
    var feature = findCountryFeature(name);
    if (!feature) return false;
    clearHighlight();
    highlightCountry(feature);
    state.selected = { type: "country", feature: feature };
    if (opts.fly !== false) flyTo(feature.center.lat, feature.center.lon, { zoom: Math.min(state.zoom, 0.92) });
    emitSelect(countryPayload(feature));
    state.dirty = true;
    return true;
  }

  function selectPin(pin, opts) {
    opts = opts || {};
    clearHighlight();
    state.marker.position.copy(latLonToVec3(pin.lat, pin.lon, 1.02));
    state.marker.material.color.setHex(0x2bf8f8);
    state.marker.visible = true;
    state.selected = { type: "pin", pin: pin };
    if (opts.fly !== false) flyTo(pin.lat, pin.lon, { zoom: Math.min(state.zoom, 0.9) });
    emitSelect({ type: "pin", pin: pin });
    state.dirty = true;
  }

  function selectPoint(lat, lon) {
    clearHighlight();
    state.marker.position.copy(latLonToVec3(lat, lon, 1.02));
    state.marker.material.color.setHex(0xdfe9ff);
    state.marker.visible = true;
    state.selected = { type: "point", lat: lat, lon: lon };
    emitSelect({ type: "point", lat: lat, lon: lon });
    state.dirty = true;
  }

  function emitSelect(info) { if (state.callbacks.onSelect) state.callbacks.onSelect(info); }
  function emitHover(info, x, y) { if (state.callbacks.onHover) state.callbacks.onHover(info, x, y); }

  /* ---------- برخورد پرتو با کره ---------- */
  function pick(clientX, clientY) {
    var rect = state.canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return null;
    state.ndc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    state.ndc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    state.raycaster.setFromCamera(state.ndc, state.camera);
    var hits = state.raycaster.intersectObject(state.globeMesh, false);
    if (!hits.length) return null;
    var local = state.globeGroup.worldToLocal(hits[0].point.clone());
    return vec3ToLatLon(local);
  }

  function hitAt(clientX, clientY) {
    var p = pick(clientX, clientY);
    if (!p) return null;
    var pin = findPin(p.lat, p.lon, 3.0);
    if (pin) return { type: "pin", pin: pin };
    var f = findCountry(p.lat, p.lon);
    if (f) return { type: "country", feature: f };
    return { type: "point", lat: p.lat, lon: p.lon };
  }

  /* ---------- رویدادها ---------- */
  function bindEvents() {
    var el = state.canvas;

    el.addEventListener("pointerdown", function (e) {
      if (e.button !== undefined && e.button !== 0 && e.pointerType === "mouse") return;
      el.setPointerCapture(e.pointerId);
      state.pointers[e.pointerId] = { x: e.clientX, y: e.clientY };
      var ids = Object.keys(state.pointers);
      if (ids.length === 1) {
        state.dragging = true;
        state.moved = 0;
        state.downTime = performance.now();
        state.lastDX = 0; state.lastDY = 0;
        state.lastPX = null; state.lastPY = null;
        state.lastMoveTime = performance.now();
        state.velX = state.velY = 0;
        state.anim = null;
      } else if (ids.length === 2) {
        state.dragging = false;
        var a = state.pointers[ids[0]], b = state.pointers[ids[1]];
        state.pinchStart = Math.hypot(a.x - b.x, a.y - b.y);
        state.pinchZoom0 = state.zoom;
      }
    });

    el.addEventListener("pointermove", function (e) {
      if (state.pointers[e.pointerId]) {
        state.pointers[e.pointerId].x = e.clientX;
        state.pointers[e.pointerId].y = e.clientY;
      }
      var ids = Object.keys(state.pointers);
      if (ids.length === 2) {
        var a = state.pointers[ids[0]], b = state.pointers[ids[1]];
        var d = Math.hypot(a.x - b.x, a.y - b.y);
        if (state.pinchStart > 0) {
          state.zoom = clamp(state.pinchZoom0 * (state.pinchStart / Math.max(d, 1)), state.minZoom, state.maxZoom);
          applyZoom();
        }
        state.dirty = true;
        return;
      }
      if (state.dragging) {
        var dx = e.clientX - (state.lastPX != null ? state.lastPX : e.clientX);
        var dy = e.clientY - (state.lastPY != null ? state.lastPY : e.clientY);
        state.lastPX = e.clientX; state.lastPY = e.clientY;
        var sens = 0.0052;
        state.rotY += dx * sens;
        state.rotX = clamp(state.rotX + dy * sens, -1.35, 1.35);
        state.moved += Math.abs(dx) + Math.abs(dy);
        state.lastDX = dx; state.lastDY = dy;
        state.lastMoveTime = performance.now();
        state.lastInteract = performance.now();
        emitHover(null);
        state.dirty = true;
        return;
      }
      // هاور
      var now = performance.now();
      if (now - state.hoverTick < 70) return;
      state.hoverTick = now;
      var hit = hitAt(e.clientX, e.clientY);
      var hover = null;
      if (hit) {
        if (hit.type === "pin") hover = { type: "pin", fa: hit.pin.fa, en: hit.pin.en, pin: hit.pin };
        else if (hit.type === "country") {
          var fa = global.GEO_DATA.COUNTRY_FA;
          hover = { type: "country", fa: fa[hit.feature.name] || hit.feature.name, en: hit.feature.name, feature: hit.feature };
        } else hover = { type: "point", lat: hit.lat, lon: hit.lon };
      }
      el.style.cursor = hover && hover.type !== "point" ? "pointer" : "grab";
      emitHover(hover, e.clientX, e.clientY);
    });

    function endPointer(e) {
      if (!state.pointers[e.pointerId]) return;
      delete state.pointers[e.pointerId];
      var ids = Object.keys(state.pointers);
      if (ids.length === 0) {
        var wasDragging = state.dragging;
        state.dragging = false;
        state.lastPX = null; state.lastPY = null;
        state.lastInteract = performance.now();
        if (wasDragging) {
          var dt = performance.now() - state.lastMoveTime;
          if (dt < 90 && state.moved > 4) {
            state.velX = state.lastDX * 0.0052;
            state.velY = state.lastDY * 0.0052;
          }
          var dur = performance.now() - state.downTime;
          if (state.moved < 6 && dur < 600) handleClick(e.clientX, e.clientY);
        }
      } else {
        state.pinchStart = 0;
      }
    }
    el.addEventListener("pointerup", endPointer);
    el.addEventListener("pointercancel", endPointer);
    el.addEventListener("pointerleave", function () { emitHover(null); });

    el.addEventListener("wheel", function (e) {
      e.preventDefault();
      var factor = Math.exp(clamp(e.deltaY, -120, 120) * 0.0016);
      zoomBy(factor);
      state.lastInteract = performance.now();
    }, { passive: false });

    // جلوگیری از زوم مرورگر روی لمسی
    el.addEventListener("touchstart", function (e) { if (e.touches.length > 1) e.preventDefault(); }, { passive: false });
  }

  function handleClick(clientX, clientY) {
    var hit = hitAt(clientX, clientY);
    if (!hit) { clearHighlight(); emitSelect(null); state.dirty = true; return; }
    if (hit.type === "pin") selectPin(hit.pin, { fly: false });
    else if (hit.type === "country") {
      clearHighlight();
      highlightCountry(hit.feature);
      state.selected = { type: "country", feature: hit.feature };
      emitSelect(countryPayload(hit.feature));
      state.dirty = true;
    } else selectPoint(hit.lat, hit.lon);
  }

  /* ---------- حلقهٔ رندر ---------- */
  var lastFrame = 0;
  function tick(now) {
    if (state.destroyed) return;
    state.raf = requestAnimationFrame(tick);
    var dt = Math.min(50, now - (lastFrame || now));
    lastFrame = now;
    var needs = state.dirty;

    if (state.anim) {
      var a = state.anim;
      var t = clamp((now - a.t0) / a.dur, 0, 1);
      var e = easeInOut(t);
      state.rotX = a.from.rx + (a.to.rx - a.from.rx) * e;
      state.rotY = a.from.ry + (a.to.ry - a.from.ry) * e;
      state.zoom = a.from.zoom + (a.to.zoom - a.from.zoom) * e;
      applyZoom();
      needs = true;
      if (t >= 1) { state.anim = null; state.lastInteract = now; }
    } else if (!state.dragging) {
      if (Math.abs(state.velX) > 0.00012 || Math.abs(state.velY) > 0.00012) {
        state.rotY += state.velX;
        state.rotX = clamp(state.rotX + state.velY, -1.35, 1.35);
        var decay = Math.pow(0.92, dt / 16.67);
        state.velX *= decay; state.velY *= decay;
        needs = true;
      } else if (state.autoRotate && state.zoom > 0.82 && now - state.lastInteract > 1800 && Object.keys(state.pointers).length === 0) {
        state.rotY += 0.00022 * dt;
        needs = true;
      }
    }

    updateDetail(now);

    state.globeGroup.rotation.x = state.rotX;
    state.globeGroup.rotation.y = state.rotY;
    if (state.labelContainer) state.globeGroup.updateMatrixWorld();
    if (state.labelsOn && state.labelContainer && state.labels.length) {
      var _w = state.worldW, _h = state.worldH;
      var _cam = state.camera;
      function _labVisible(type, zoom) {
        if (type === "natural") return zoom < 1.15;
        if (type === "country") return zoom < 0.82;
        if (type === "capital") return zoom < 0.62;
        if (type === "city") return zoom < 0.48;
        return true;
      }
      for (var li = 0; li < state.labels.length; li++) {
        var L = state.labels[li];
        var show = _labVisible(L.type, state.zoom);
        if (show) {
          var pw = latLonToVec3(L.lat, L.lon, 1.012).clone();
          pw.applyMatrix4(state.globeGroup.matrixWorld);
          if (pw.dot(_cam.position) <= 0) { L.el.style.display = "none"; continue; }
          var vv = pw.clone();
          vv.project(_cam);
          if (vv.z <= 1 && vv.z >= -1) {
            var sx = (vv.x * 0.5 + 0.5) * _w;
            var sy = (-vv.y * 0.5 + 0.5) * _h;
            if (sx >= -30 && sx <= _w + 30 && sy >= -15 && sy <= _h + 15) {
              L.el.style.transform = "translate(" + sx.toFixed(1) + "px," + sy.toFixed(1) + "px) translate(-50%,-50%)";
              L.el.style.display = "";
              continue;
            }
          }
        }
        L.el.style.display = "none";
      }
    }
    if (needs || state.dirty) {
      if (state.marker && state.marker.visible) state.marker.scale.setScalar(clamp(state.camDist * 0.5, 0.4, 1));
      state.renderer.render(state.scene, state.camera);
      state.dirty = false;
    }
  }

  /* ---------- راه‌اندازی ---------- */
  function init(opts) {
    state.canvas = opts.canvas;
    state.stage = opts.stage;
    state.callbacks = {
      onSelect: opts.onSelect || null,
      onHover: opts.onHover || null,
      onReady: opts.onReady || null,
      onError: opts.onError || null
    };

    try {
      state.renderer = new THREE.WebGLRenderer({ canvas: state.canvas, antialias: true, alpha: true, powerPreference: "high-performance" });
    } catch (err) {
      return Promise.reject(new Error("webgl"));
    }

    state.texAniso = Math.min(16, state.renderer.capabilities.getMaxAnisotropy());
    var loader = new THREE.TextureLoader();
    return Promise.all([
      loadTexture(loader, DAY, state.renderer),
      loadTexture(loader, NIGHT, state.renderer),
      loadTexture(loader, DARK, state.renderer),
      loadTexture(loader, TOPO, state.renderer),
      loadTexture(loader, WATER, state.renderer),
      loadJSON(COUNTRIES)
    ]).then(function (res) {
      try {
        buildScene({ day: res[0], night: res[1], dark: res[2], topo: res[3], water: res[4] }, res[5]);
      } catch (err) {
        throw new Error("scene");
      }
      resize();
      applyZoom();
      bindEvents();
      state.ready = true;
      state.lastInteract = performance.now() - 5000;

      if (window.ResizeObserver) {
        state._ro = new ResizeObserver(function () { resize(); });
        state._ro.observe(state.stage);
      } else {
        state._onResize = function () { resize(); };
        window.addEventListener("resize", state._onResize);
      }

      state.globeGroup.rotation.x = state.rotX;
      state.globeGroup.rotation.y = state.rotY;
      state.renderer.render(state.scene, state.camera);
      state.raf = requestAnimationFrame(tick);
      if (opts.onReady) opts.onReady();
    });
  }

  function destroy() {
    state.destroyed = true;
    cancelAnimationFrame(state.raf);
    if (state._ro) state._ro.disconnect();
    if (state._onResize) window.removeEventListener("resize", state._onResize);
    if (state.labelContainer && state.labelContainer.parentNode) state.labelContainer.parentNode.removeChild(state.labelContainer);
    state.labelContainer = null;
  }

  global.GeoGlobe = {
    init: init,
    destroy: destroy,
    setLayer: setLayer,
    setBorders: setBorders,
    setAutoRotate: setAutoRotate,
    flyTo: flyTo,
    resetView: resetView,
    zoomBy: zoomBy,
    selectCountryByName: selectCountryByName,
    getCountryGeo: getCountryGeo,
    selectPin: selectPin,
    clearSelection: function () { clearHighlight(); state.dirty = true; },
    getLayerMode: function () { return state.mode; },
    setLabels: function (on) { state.labelsOn = !!on; state.dirty = true; if (state.labelContainer) state.labelContainer.style.display = state.labelsOn ? "" : "none"; },
    isLabelsOn: function () { return state.labelsOn; }
  };
})(window);
