/* Hive Academy · DNA Double Helix · live procedural backdrop.
   Deep navy-to-blue depth (CSS gradients on #bokeh, drawn once by the compositor), a slowly pulsing cyan haze behind the helix, drifting bokeh discs in three depth layers
   and fine dust specks. Everything is drawn in code (no images, no network). The layers shift with parallax as the
   helix is turned (reads the view from window.__dnaView). Reduced motion → one still frame. Phones and Quest get
   fewer particles and a 1× backdrop resolution (0.8× on larger screens); the loop is capped at ~24 fps and pauses when hidden or off-screen. */
(function () {
  'use strict';
  const stage = document.querySelector('[data-dna-preview]') || document.getElementById('stage');
  const canvas = (stage && stage.querySelector('#bokeh')) || document.getElementById('bokeh');
  if (!canvas || !stage) return;
  const ctx = canvas.getContext('2d');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const ua = navigator.userAgent || '';
  const quest = /OculusBrowser|Quest/i.test(ua);
  const coarse = matchMedia('(pointer: coarse)').matches;
  let W = 0, H = 0, dpr = 1, small = false, bokeh = [], dust = [], sprites = null, haze = null;
  let raf = 0, lastFrame = 0, visible = true, onScreen = true, frames = 0, fpsT = 0, fps = 0, t0 = performance.now();
  let seed = 9173;
  const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);

  function sprite(size, rgb, ring) {
    const c = document.createElement('canvas'); c.width = c.height = size;
    const x = c.getContext('2d'), r = size / 2, g = x.createRadialGradient(r, r, 0, r, r, r);
    if (ring) { // lens-style disc: soft body, brighter rim, fast fall-off
      g.addColorStop(0, `rgba(${rgb},.55)`); g.addColorStop(.72, `rgba(${rgb},.62)`);
      g.addColorStop(.86, `rgba(${rgb},.95)`); g.addColorStop(.93, `rgba(${rgb},.35)`); g.addColorStop(1, `rgba(${rgb},0)`);
    } else {
      g.addColorStop(0, `rgba(${rgb},1)`); g.addColorStop(.35, `rgba(${rgb},.55)`); g.addColorStop(1, `rgba(${rgb},0)`);
    }
    x.fillStyle = g; x.fillRect(0, 0, size, size); return c;
  }
  function makeSprites() {
    return { soft: sprite(128, '74,190,240', false), disc: sprite(128, '96,200,245', true),
      warm: sprite(128, '214,176,112', true), dust: sprite(16, '200,236,255', false) };
  }
  function makeHaze() { // cyan haze positioned behind the helix (the helix fills the right two-thirds of the stage)
    const c = document.createElement('canvas'), s = 0.5; c.width = Math.max(2, Math.round(W * s)); c.height = Math.max(2, Math.round(H * s));
    const x = c.getContext('2d'), w = c.width, h = c.height, M = Math.max(w, h);
    const spots = small ? [[.62, .52, .55, .40], [.30, .78, .40, .30], [.80, .30, .36, .30]]
                        : [[.64, .42, .30, .62], [.70, .38, .46, .34], [.48, .66, .26, .26], [.88, .16, .24, .24], [.18, .86, .26, .18]];
    for (const [cx, cy, r, a] of spots) {
      const g = x.createRadialGradient(cx * w, cy * h, 0, cx * w, cy * h, r * M);
      g.addColorStop(0, `rgba(40,190,235,${a})`); g.addColorStop(.4, `rgba(16,120,186,${a * .45})`); g.addColorStop(1, 'rgba(6,40,80,0)');
      x.fillStyle = g; x.fillRect(0, 0, w, h);
    }
    return c;
  }
  function populate() {
    seed = 9173; bokeh = []; dust = [];
    const nB = small ? 34 : 72, nD = small ? 120 : 280, scale = Math.max(.65, Math.min(1.4, W / 1440));
    for (let i = 0; i < nB; i++) {
      const z = .25 + rnd() * .75;                       // depth: 0.25 far … 1 near
      const big = rnd() < .12;
      bokeh.push({ x: rnd(), y: rnd(), z, r: (big ? 26 + rnd() * 46 : 5 + Math.pow(rnd(), 1.6) * 26) * scale * (.6 + z * .6),
        a: big ? .05 + rnd() * .09 : .07 + rnd() * .22, kind: i % 11 === 0 ? 'warm' : (rnd() < .55 ? 'disc' : 'soft'),
        vx: (rnd() - .5) * .0045, vy: -(.002 + rnd() * .006), ph: rnd() * 6.283, tw: .4 + rnd() * .9 });
    }
    for (let i = 0; i < nD; i++) {
      dust.push({ x: rnd(), y: rnd(), z: .4 + rnd() * .6, r: .45 + Math.pow(rnd(), 2) * 1.5, a: .25 + rnd() * .65,
        vx: (rnd() - .5) * .01, vy: -(.004 + rnd() * .01), ph: rnd() * 6.283, tw: 1 + rnd() * 2.5 });
    }
  }
  function resize() {
    W = stage.clientWidth; H = stage.clientHeight; if (!W || !H) return;
    small = W < 701 || coarse || quest;
    dpr = small ? 1 : 0.8; // soft content: a sub-1× backing store is invisible here and saves fill rate on big screens
    canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
    if (!sprites) sprites = makeSprites();
    haze = makeHaze(); populate(); draw(performance.now(), true);
    schedule();
  }
  function view() {
    const v = window.__dnaView ? window.__dnaView() : null;
    return v ? { yaw: v.yaw || 0, pitch: v.pitch || 0 } : { yaw: Math.PI / 5, pitch: 0 };
  }
  function wrap(v) { return v - Math.floor(v); }
  function draw(now, still) {
    const t = still && reduced.matches ? 0 : (now - t0) / 1000;
    const { yaw, pitch } = view();
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, W, H);
    // pulsing haze (slow ~9 s breath) with a small parallax
    const pulse = reduced.matches ? 1 : .86 + .14 * Math.sin(t * .7);
    ctx.save(); ctx.globalAlpha = pulse; ctx.globalCompositeOperation = 'lighter';
    const hx = -Math.sin(yaw) * W * .012, hy = pitch * H * .02, hs = 1 + (pulse - .86) * .12;
    ctx.translate(W / 2 + hx, H / 2 + hy); ctx.scale(hs, hs); ctx.drawImage(haze, -W / 2, -H / 2, W, H); ctx.restore();
    // bokeh and dust drift; parallax grows with depth (near layers move most as the helix turns)
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    const px = yaw * W * .05, py = pitch * H * .08;
    for (const b of bokeh) {
      const x = wrap(b.x + b.vx * t - px * b.z / W) * (W + 2 * b.r) - b.r;
      const y = wrap(b.y + b.vy * t + py * b.z / H) * (H + 2 * b.r) - b.r;
      ctx.globalAlpha = b.a * (reduced.matches ? 1 : .75 + .25 * Math.sin(t * b.tw + b.ph));
      ctx.drawImage(sprites[b.kind], x - b.r, y - b.r, b.r * 2, b.r * 2);
    }
    for (const d of dust) {
      const x = wrap(d.x + d.vx * t - px * d.z * 1.4 / W) * W, y = wrap(d.y + d.vy * t + py * d.z * 1.4 / H) * H;
      ctx.globalAlpha = d.a * (reduced.matches ? 1 : .45 + .55 * Math.abs(Math.sin(t * d.tw + d.ph)));
      const r = d.r * 2.2; ctx.drawImage(sprites.dust, x - r, y - r, r * 2, r * 2);
    }
    ctx.restore();
  }
  function loop(now) {
    raf = 0;
    if (!visible || !onScreen || reduced.matches) return;
    if (now - lastFrame >= 40) { // ~24 fps cap: the drift is slow, so this looks smooth and leaves the GPU to the helix
      lastFrame = now; draw(now, false); frames++;
      if (now - fpsT > 1000) { fps = Math.round(frames * 1000 / (now - fpsT)); frames = 0; fpsT = now; }
    }
    raf = requestAnimationFrame(loop);
  }
  function schedule() { if (!raf && visible && onScreen && !reduced.matches) raf = requestAnimationFrame(loop); }
  document.addEventListener('visibilitychange', () => { visible = !document.hidden; schedule(); });
  if ('IntersectionObserver' in window) new IntersectionObserver((e) => { onScreen = e[0].isIntersecting; schedule(); }).observe(stage);
  reduced.addEventListener?.('change', () => { draw(performance.now(), true); schedule(); });
  // under reduced motion the frame stays still but follows the helix when the learner turns it
  document.addEventListener('pointerup', () => { if (reduced.matches) draw(performance.now(), true); });
  window.DNA_BACKDROP = { resize, redraw: () => draw(performance.now(), true),
    stats: () => ({ bokeh: bokeh.length, dust: dust.length, dpr, fps, animating: !!raf, reduced: reduced.matches, small }) };
  resize();
})();
