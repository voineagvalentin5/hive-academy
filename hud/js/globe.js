/* Holographic dotted globe — plain Canvas 2D, no libraries, works offline.
   Land dots are sampled from a local land-mask image. */
(function () {
  var canvas, ctx, size = 0, dpr = 1, pts = [], ready = false;
  var rotLon = -22 * Math.PI / 180;       // start facing Africa
  var tilt = 20 * Math.PI / 180;
  var dragging = false, lastX = 0, vel = 0.12, paused = false;
  var reduced = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  var GOLD = '255,208,120';

  function init() {
    canvas = document.getElementById('globeCanvas');
    if (!canvas || !canvas.getContext) return;
    ctx = canvas.getContext('2d');
    resize();
    var img = new Image();
    img.onload = function () { buildPoints(img); ready = true; draw(); };
    img.onerror = function () { ready = true; draw(); }; // CSS globe fallback still shows
    img.src = 'assets/img/earth-land-mask.png';
    canvas.addEventListener('pointerdown', function (e) { dragging = true; lastX = e.clientX; canvas.setPointerCapture(e.pointerId); });
    canvas.addEventListener('pointermove', function (e) { if (!dragging) return; var s = (e.clientX - lastX) / (size / 2); rotLon += s * 1.3; vel = 0; lastX = e.clientX; if (reduced) draw(); });
    var up = function () { if (dragging) { dragging = false; vel = reduced ? 0 : 0.12; } };
    canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up);
    canvas.addEventListener('keydown', function (e) { if (e.key === 'ArrowLeft') { rotLon -= .2; draw(); } if (e.key === 'ArrowRight') { rotLon += .2; draw(); } });
    window.addEventListener('resize', function () { resize(); draw(); });
    if (reduced) vel = 0;
    requestAnimationFrame(loop);
  }

  function resize() {
    if (!canvas) return;
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    var sc = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--s')) || 1;
    size = canvas.offsetWidth || 200;
    var px = Math.round(size * dpr * Math.max(1, sc));
    canvas.width = px; canvas.height = px;
  }

  function buildPoints(img) {
    var c = document.createElement('canvas'); c.width = img.width; c.height = img.height;
    var g = c.getContext('2d'); g.drawImage(img, 0, 0);
    var data = g.getImageData(0, 0, c.width, c.height).data, W = c.width, H = c.height;
    function land(lat, lon) {
      var x = Math.floor((lon + 180) / 360 * W) % W, y = Math.min(H - 1, Math.max(0, Math.floor((90 - lat) / 180 * H)));
      return data[(y * W + x) * 4] > 128;
    }
    var step = 2.1;
    for (var lat = -78; lat <= 84; lat += step) {
      var ls = step / Math.max(0.2, Math.cos(lat * Math.PI / 180));
      for (var lon = -180; lon < 180; lon += ls) if (land(lat, lon)) pts.push([lat * Math.PI / 180, lon * Math.PI / 180]);
    }
  }

  function project(lat, lon, R, cx, cy) {
    var l = lon + rotLon;
    var x = Math.cos(lat) * Math.sin(l), y = Math.sin(lat), z = Math.cos(lat) * Math.cos(l);
    var ct = Math.cos(tilt), st = Math.sin(tilt);
    var y2 = y * ct - z * st, z2 = y * st + z * ct;
    return [cx + x * R, cy - y2 * R, z2];
  }

  function draw() {
    if (!ctx) return;
    var W = canvas.width, R = W * 0.44, cx = W / 2, cy = W / 2, k = W / 200;
    ctx.clearRect(0, 0, W, W);
    // sphere body
    var gr = ctx.createRadialGradient(cx - R * .3, cy - R * .35, R * .1, cx, cy, R);
    gr.addColorStop(0, 'rgba(255,224,160,.38)'); gr.addColorStop(.6, 'rgba(150,120,76,.26)'); gr.addColorStop(1, 'rgba(50,50,70,.45)');
    ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(cx, cy, R, 0, 7); ctx.fill();
    // graticule
    ctx.lineWidth = Math.max(1, k * .6); ctx.strokeStyle = 'rgba(' + GOLD + ',.38)';
    var d, la, lo, i, p, pen;
    for (lo = -180; lo < 180; lo += 30) {
      ctx.beginPath(); pen = false;
      for (la = -90; la <= 90; la += 5) { p = project(la * Math.PI / 180, lo * Math.PI / 180, R, cx, cy); if (p[2] > 0) { pen ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]); pen = true; } else pen = false; }
      ctx.stroke();
    }
    for (la = -60; la <= 60; la += 30) {
      ctx.beginPath(); pen = false;
      for (lo = -180; lo <= 180; lo += 5) { p = project(la * Math.PI / 180, lo * Math.PI / 180, R, cx, cy); if (p[2] > 0) { pen ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]); pen = true; } else pen = false; }
      ctx.stroke();
    }
    // land dots (back faint, front bright)
    for (i = 0; i < pts.length; i++) {
      p = project(pts[i][0], pts[i][1], R, cx, cy);
      if (p[2] > 0) { ctx.fillStyle = 'rgba(' + GOLD + ',' + (0.55 + p[2] * 0.45).toFixed(2) + ')'; ctx.fillRect(p[0] - k * .75, p[1] - k * .75, k * 1.5, k * 1.5); }
      else { ctx.fillStyle = 'rgba(' + GOLD + ',.10)'; ctx.fillRect(p[0] - k * .4, p[1] - k * .4, k * .8, k * .8); }
    }
    // rim light
    ctx.lineWidth = k * 1.4; ctx.strokeStyle = 'rgba(255,225,160,.75)'; ctx.beginPath(); ctx.arc(cx, cy, R, 0, 7); ctx.stroke();
    ctx.lineWidth = k * 4; ctx.strokeStyle = 'rgba(255,190,90,.12)'; ctx.beginPath(); ctx.arc(cx, cy, R + k * 2, 0, 7); ctx.stroke();
  }

  var last = 0;
  function loop(t) {
    if (!last) last = t;
    var dt = Math.min(0.05, (t - last) / 1000); last = t;
    if (!dragging && !paused && vel && ready) { rotLon += vel * dt; draw(); }
    requestAnimationFrame(loop);
  }

  window.HAGlobe = { redraw: function () { if (!canvas) return; resize(); draw(); }, pause: function (v) { paused = v; } };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
