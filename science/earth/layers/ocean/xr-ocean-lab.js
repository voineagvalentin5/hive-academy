// VR ocean laboratory for the Earth Atlas WebXR mode (loaded lazily when a VR session starts; never on the 2D page).
// A console floats beside the tabletop globe. With a controller (point + trigger), a hand (point + pinch) or by poking a
// button with an index fingertip, learners can:
//  • switch the ocean layers on the globe (V11 conveyor, FFT waves + glint, OSCAR observed currents, ETOPO seafloor),
//  • drive the V11 thermohaline box model (today-like / meltwater / reversed start, freshwater − / +),
//  • change the wind for the wave model (the Cox–Munk glint width follows it),
//  • leave the globe and stand at the sea surface, then dive through the Ocean Atlas V12 observation stations
//    (40 m, 500 m, 2,000 m, 4,500 m abyssal plain, 8,000 m trench) with V12's reference depth physics.
// Station scenery (seabed shape, particles, light shafts, fog) is conceptual, as in V12; the instruments are not.
import * as THREE from 'three';
import { stations, stationPhysics, seabedHeight } from './immersion-model.mjs';
import { waveSpectrum } from './wave-spectrum.mjs';
const W = 1024, H = 720, PW = 0.64, PH = PW * H / W, BOXN = ['Low-lat surface', 'High-lat surface', 'High-lat deep', 'Low-lat deep'];
const tColor = (T) => { const a = Math.max(0, Math.min(1, (T + 2) / 30)); return `rgb(${Math.round(255 * (0.25 + 0.75 * a))},${Math.round(255 * (0.45 + 0.2 * a))},${Math.round(255 * (1 - 0.75 * a))})`; };
export class OceanLab {
  constructor(core, lm, xr) {
    this.core = core; this.lm = lm; this.xr = xr; this.mode = 'globe'; this.station = 0; this.presses = 0; this.lastPress = ''; this.t = 0; this.uiT = 0; this.waveT = 0; this.hidden = [];
    const cv = document.createElement('canvas'); cv.width = W; cv.height = H; this.cv = cv; this.tex = new THREE.CanvasTexture(cv); this.tex.colorSpace = THREE.SRGBColorSpace;
    this.panel = new THREE.Mesh(new THREE.PlaneGeometry(PW, PH), new THREE.MeshBasicMaterial({ map: this.tex, transparent: true, toneMapped: false, side: THREE.DoubleSide }));
    this.panel.name = 'ocean-lab-console'; this.panel.renderOrder = 19000; this.panel.visible = false; core.scene.add(this.panel);
    this.room = new THREE.Group(); this.room.name = 'ocean-lab-station'; this.room.visible = false; core.scene.add(this.room);
    // fingertip markers + poke state for hand tracking
    this.hands = [0, 1].map((i) => { const h = core.renderer.xr.getHand(i); core.scene.add(h); const tip = new THREE.Mesh(new THREE.SphereGeometry(0.008, 12, 8), new THREE.MeshBasicMaterial({ color: 0xffd36b, toneMapped: false })); tip.visible = false; core.scene.add(tip); return { h, tip, latched: false }; });
    this.buttons = this.layout(); this.draw();
  }
  layer(id) { const e = this.lm.get(id); return e?.enabled ? e.module : null; }
  async ensure(id) { const e = this.lm.get(id); if (!(e.enabled || e.wanted)) await this.lm.setEnabled(id, true); return this.lm.get(id).module; }
  layout() {
    const B = [], row = (y, items) => { let x = 24; const w = (W - 48 - 12 * (items.length - 1)) / items.length; for (const [id, label, act, on] of items) { B.push({ id, label, act, on, x, y, w, h: 64 }); x += w + 12; } };
    row(78, [['view-globe', 'Globe', () => this.setMode('globe'), () => this.mode === 'globe'], ['view-sea', 'Sea surface', () => this.setStation(0), () => this.mode === 'station' && this.station === 0],
      ['dive', 'Dive deeper ▼', () => this.setStation(Math.min(stations.length - 1, this.mode === 'station' ? this.station + 1 : 1))], ['rise', 'Rise ▲', () => this.mode === 'station' && this.station > 0 ? this.setStation(this.station - 1) : this.setMode('globe')]]);
    row(156, [['L:ocean-overturning', 'Conveyor (V11)', () => this.toggle('ocean-overturning'), () => this.isOn('ocean-overturning')], ['L:ocean-waves', 'Waves + glint', () => this.toggle('ocean-waves'), () => this.isOn('ocean-waves')],
      ['L:ocean-observed-currents', 'Real currents', () => this.toggle('ocean-observed-currents'), () => this.isOn('ocean-observed-currents')], ['L:ocean-seafloor', 'Seafloor depth', () => this.toggle('ocean-seafloor'), () => this.isOn('ocean-seafloor')]]);
    const ot = (k) => async () => { const m = await this.ensure('ocean-overturning'); m.setPreset(k); };
    row(234, [['P:today', 'Today', ot('today'), () => this.otPreset() === 'today'], ['P:melt', 'Meltwater', ot('melt'), () => this.otPreset() === 'melt'], ['P:reversed', 'Reversed', ot('reversed'), () => this.otPreset() === 'reversed'],
      ['fresh-', 'Fresh −', async () => { const m = await this.ensure('ocean-overturning'); m.setFreshwater(m.stats().fresh - 0.15); }], ['fresh+', 'Fresh +', async () => { const m = await this.ensure('ocean-overturning'); m.setFreshwater(m.stats().fresh + 0.15); }]]);
    row(312, [['wind-', 'Wind −', async () => { const m = await this.ensure('ocean-waves'); m.setWind(m.stats().wind - 2); this.rebuildWaves(); }], ['wind+', 'Wind +', async () => { const m = await this.ensure('ocean-waves'); m.setWind(m.stats().wind + 2); this.rebuildWaves(); }],
      ['profile', 'Profile: tropical', () => { this.profile = { tropical: 'temperate', temperate: 'polar', polar: 'tropical' }[this.profile || 'tropical']; }]]);
    return B;
  }
  isOn(id) { const e = this.lm.get(id); return !!(e?.enabled || e?.wanted); }
  async toggle(id) { await this.lm.setEnabled(id, !this.isOn(id)); }
  otPreset() { return this.layer('ocean-overturning')?.stats().preset; }
  wind() { return this.layer('ocean-waves')?.stats().wind ?? 9; }
  // ------------------------------------------------------------------ console drawing
  draw() {
    const g = this.cv.getContext('2d'), P = this.profile || 'tropical'; g.clearRect(0, 0, W, H);
    g.fillStyle = 'rgba(8,14,24,0.92)'; g.beginPath(); g.roundRect(4, 4, W - 8, H - 8, 30); g.fill(); g.strokeStyle = '#ffd36b'; g.lineWidth = 4; g.stroke();
    g.fillStyle = '#ffd36b'; g.font = '600 34px system-ui, sans-serif'; g.fillText('OCEAN LAB', 28, 54); g.fillStyle = '#9fb0c8'; g.font = '24px system-ui, sans-serif';
    g.fillText(this.mode === 'globe' ? 'Tabletop globe · point + trigger, pinch, or poke a button' : `Station ${this.station + 1} of ${stations.length} · ${stations[this.station].name}`, 220, 52);
    for (const b of this.buttons) { const on = b.on?.(), hot = this.lastPress === b.id && this.t - this.pressT < 0.35;
      g.fillStyle = hot ? '#ffe7a6' : on ? '#ffd36b' : 'rgba(255,255,255,0.08)'; g.beginPath(); g.roundRect(b.x, b.y, b.w, b.h, 14); g.fill(); g.strokeStyle = on ? '#ffd36b' : '#4a5873'; g.lineWidth = 2; g.stroke();
      g.fillStyle = on || hot ? '#151a24' : '#e8eefb'; g.font = '600 25px system-ui, sans-serif'; const label = b.id === 'profile' ? `Profile: ${P}` : b.label; g.textAlign = 'center'; g.fillText(label, b.x + b.w / 2, b.y + 41); g.textAlign = 'left'; }
    // readouts: four-box model (left), station / waves instruments (right)
    const ot = this.layer('ocean-overturning'), y0 = 404; g.strokeStyle = '#2c3a52'; g.beginPath(); g.moveTo(24, y0 - 8); g.lineTo(W - 24, y0 - 8); g.stroke();
    if (ot) { const s = ot.stats(), q = s.q, bx = [[40, y0 + 40], [250, y0 + 40], [250, y0 + 160], [40, y0 + 160]];
      g.fillStyle = '#9fb0c8'; g.font = '22px system-ui, sans-serif'; g.fillText('V11 four-box overturning · numerical', 40, y0 + 22);
      [0, 1, 2, 3].forEach((i) => { const [x, y] = bx[i]; g.fillStyle = tColor(s.T[i]); g.globalAlpha = 0.85; g.fillRect(x, y, 190, 100); g.globalAlpha = 1; g.fillStyle = '#0b1220'; g.font = '600 20px system-ui, sans-serif'; g.fillText(BOXN[i], x + 10, y + 28); g.font = '20px system-ui, sans-serif'; g.fillText(`${s.T[i].toFixed(1)} °C · ${s.S[i].toFixed(2)}`, x + 10, y + 58); });
      // loop arrows: positive q sinks at high latitude (right column goes down)
      const dir = q >= 0 ? 1 : -1, a = Math.min(1, Math.abs(q) / 20); g.strokeStyle = `rgba(255,211,107,${0.35 + 0.65 * a})`; g.lineWidth = 3 + 7 * a;
      const arrow = (x1, y1, x2, y2) => { g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke(); const an = Math.atan2(y2 - y1, x2 - x1); g.beginPath(); g.moveTo(x2, y2); g.lineTo(x2 - 16 * Math.cos(an - 0.5), y2 - 16 * Math.sin(an - 0.5)); g.moveTo(x2, y2); g.lineTo(x2 - 16 * Math.cos(an + 0.5), y2 - 16 * Math.sin(an + 0.5)); g.stroke(); };
      if (Math.abs(q) > 0.05) { if (dir > 0) { arrow(232, y0 + 70, 250, y0 + 70); arrow(450, y0 + 120, 450, y0 + 180); arrow(250, y0 + 250, 232, y0 + 250); arrow(28, y0 + 180, 28, y0 + 120); } else { arrow(250, y0 + 70, 232, y0 + 70); arrow(450, y0 + 180, 450, y0 + 120); arrow(232, y0 + 250, 250, y0 + 250); arrow(28, y0 + 120, 28, y0 + 180); } }
      g.fillStyle = '#fff'; g.font = '600 26px system-ui, sans-serif'; g.fillText(`${q.toFixed(1)} Sv ${Math.abs(q) < 0.05 ? 'stalled' : q > 0 ? 'sinking near the pole' : 'REVERSED'}`, 40, y0 + 296);
      g.fillStyle = '#9fb0c8'; g.font = '21px system-ui, sans-serif'; g.fillText(`freshwater ${s.fresh.toFixed(2)} Sv · model year ${s.time.toFixed(0)}`, 40, y0 + 322); }
    else { g.fillStyle = '#9fb0c8'; g.font = '22px system-ui, sans-serif'; g.fillText('Conveyor model off — press “Conveyor (V11)”', 40, y0 + 40); }
    const x2 = 520; g.fillStyle = '#9fb0c8'; g.font = '22px system-ui, sans-serif';
    const wv = this.layer('ocean-waves'), w = this.wind(), sig2 = 0.003 + 0.00512 * w;
    g.fillText(`Waves · ${wv ? 'FFT model on' : 'off on the globe'} · wind ${w} m/s`, x2, y0 + 22); g.fillText(`Cox–Munk slope spread ${Math.sqrt(sig2).toFixed(3)} (glint width)`, x2, y0 + 50);
    if (this.mode === 'station') { const p = stationPhysics(this.station, P); g.fillStyle = '#ffd36b'; g.font = '600 26px system-ui, sans-serif'; g.fillText(`${p.name} · ${p.depth.toLocaleString()} m`, x2, y0 + 96);
      g.fillStyle = '#fff'; g.font = '24px system-ui, sans-serif'; g.fillText(`${p.temperature.toFixed(1)} °C (${P} reference)`, x2, y0 + 132); g.fillText(`${p.pressure.toFixed(2)} MPa absolute`, x2, y0 + 166); g.fillText(`Sunlight left: ${(p.irradiance * 100).toExponential(2)} %`, x2, y0 + 200); g.fillText(p.zone, x2, y0 + 234);
      g.fillStyle = '#7d8aa3'; g.font = '19px system-ui, sans-serif'; g.fillText('Instruments: V12 reference physics. Scenery: conceptual.', x2, y0 + 270); }
    else { const oc = this.layer('ocean-observed-currents'), sf = this.layer('ocean-seafloor'); g.fillStyle = '#c9d2e3'; g.font = '22px system-ui, sans-serif';
      g.fillText(`Observed currents: ${oc ? 'OSCAR 2008–2017 mean' : 'off'}`, x2, y0 + 96); g.fillText(`Seafloor: ${sf ? 'ETOPO 2022 depths' : 'off'}`, x2, y0 + 128);
      g.fillStyle = '#7d8aa3'; g.font = '19px system-ui, sans-serif'; g.fillText('Thumbstick: turn / resize globe · trigger on globe: inspect', x2, y0 + 170); g.fillText('“Sea surface” and “Dive deeper” take you into the ocean.', x2, y0 + 198); }
    this.tex.needsUpdate = true;
  }
  // ------------------------------------------------------------------ interaction
  hitButton(u, v) { const x = u * W, y = (1 - v) * H; return this.buttons.find((b) => x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) || null; }
  press(b, how) { this.presses++; this.lastPress = b.id; this.lastHow = how; this.pressT = this.t; Promise.resolve(b.act()).then(() => this.draw()).catch((e) => console.warn('ocean lab', e)); this.draw(); }
  /** controller or pinch ray; returns true when it hit the console (so the globe is not inspected) */
  ray(origin, dir) { if (!this.panel.visible) return false; const rc = new THREE.Raycaster(origin, dir, 0, 5); const hit = rc.intersectObject(this.panel)[0]; if (!hit) return false; const b = this.hitButton(hit.uv.x, hit.uv.y); if (b) this.press(b, 'ray'); return true; }
  poke() { // index fingertip pressing through the console plane
    const p = new THREE.Vector3(); for (const s of this.hands) { const j = s.h.joints?.['index-finger-tip']; if (!j || !j.visible) { s.tip.visible = false; continue; }
      j.getWorldPosition(p); s.tip.position.copy(p); s.tip.visible = true; const l = this.panel.worldToLocal(p.clone()); const u = l.x / PW + 0.5, v = l.y / PH + 0.5, inside = u >= 0 && u <= 1 && v >= 0 && v <= 1;
      if (s.latched) { if (!inside || Math.abs(l.z) > 0.04) s.latched = false; continue; }
      if (inside && Math.abs(l.z) < 0.015) { const b = this.hitButton(u, v); if (b) { s.latched = true; this.press(b, 'poke'); } } }
  }
  // ------------------------------------------------------------------ modes
  show() { this.place(); this.panel.visible = true; this.draw(); }
  hide() { this.panel.visible = false; this.setMode('globe'); for (const s of this.hands) s.tip.visible = false; }
  place() { this.panel.position.set(0.4, 1.16, -0.7); this.panel.lookAt(0, 1.6, 0.1); }
  setMode(m) {
    if (m === 'globe') { this.mode = 'globe'; this.room.visible = false; this.core.earth.visible = true; for (const [o, v] of this.hidden) o.visible = v; this.hidden = []; if (this.saved) { this.core.scene.background = this.saved.bg; this.core.scene.fog = this.saved.fog; this.saved = null; } }
    this.draw(); this.core.requestRender();
  }
  setStation(i) {
    if (this.mode !== 'station') { this.saved = { bg: this.core.scene.background, fog: this.core.scene.fog }; const keep = new Set([this.room, this.panel, this.xr.panel, ...this.xr.controllers, ...this.hands.flatMap((s) => [s.h, s.tip])]);
      this.hidden = this.core.scene.children.filter((o) => !keep.has(o) && o.visible && !o.isLight && !o.isCamera).map((o) => [o, o.visible]); for (const [o] of this.hidden) o.visible = false; this.xr.panel.visible = false; }
    this.mode = 'station'; this.station = i; this.buildStation(); this.room.visible = true; this.draw(); this.core.requestRender();
  }
  rebuildWaves() { if (this.mode === 'station' && this.station === 0) this.buildStation(); }
  buildStation() { // after V12 immersion.mjs buildStation(), in the learner's floor frame (eye about 1.6 m up)
    const R = this.room; for (const c of [...R.children]) { c.traverse((o) => { o.geometry?.dispose(); if (o.material) [].concat(o.material).forEach((m) => { m.map?.dispose(); m.dispose(); }); }); R.remove(c); }
    this.waveMesh = this.particles = null; const i = this.station, surface = i === 0, shallow = i === 1, bed = i >= 4, sc = this.core.scene;
    sc.background = new THREE.Color(surface ? 0x8fb6d2 : shallow ? 0x135779 : i === 2 ? 0x071c35 : 0x020910); sc.fog = new THREE.FogExp2(sc.background, surface ? 0.006 : shallow ? 0.035 : 0.055);
    R.add(new THREE.HemisphereLight(0xcde6ff, surface ? 0x1d4f6a : 0x32404c, surface ? 2.2 : 0.9));
    if (surface) { // sky dome: horizon haze to zenith blue (conceptual backdrop)
      const sg = new THREE.SphereGeometry(95, 32, 16), col = [], pa = sg.attributes.position, c = new THREE.Color(), hz = new THREE.Color(0xcfe2ee), zn = new THREE.Color(0x3f7fb8);
      for (let k = 0; k < pa.count; k++) { const h = Math.max(0, pa.getY(k) / 95); c.copy(hz).lerp(zn, Math.pow(h, 0.55)); col.push(c.r, c.g, c.b); } sg.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
      R.add(new THREE.Mesh(sg, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, fog: false, depthWrite: false }))); }
    if (surface) {
      const w = this.wind(), sig2 = 0.003 + 0.00512 * w; this.spec = waveSpectrum(32, 40, w, 0.4, 42); this.waveT = 0;
      const sun = new THREE.DirectionalLight(0xfff2d9, 3.2); sun.position.set(-12, 9, -60); R.add(sun, sun.target);
      const g = new THREE.PlaneGeometry(40, 40, 32, 32); g.rotateX(-Math.PI / 2);
      // Blinn-Phong exponent matched to the Cox-Munk slope variance for this wind (n ≈ 2/σ² − 2): calm seas give a tight glint, wind spreads it
      const mat = new THREE.MeshPhongMaterial({ color: 0x1c6a8f, specular: 0xfff1d0, shininess: Math.max(8, 2 / sig2 - 2), side: THREE.DoubleSide });
      this.waveMesh = new THREE.Group(); for (let a = -1; a <= 1; a++) for (let b = -2; b <= 1; b++) { const m = new THREE.Mesh(g, mat); m.position.set(a * 40, -0.35, b * 40); this.waveMesh.add(m); }
      this.waveGeo = g; R.add(this.waveMesh); const disc = new THREE.Mesh(new THREE.CircleGeometry(2.4, 32), new THREE.MeshBasicMaterial({ color: 0xfff4d6, fog: false, toneMapped: false })); disc.position.set(-18, 14, -90); disc.lookAt(0, 1.6, 0); R.add(disc);
      const deck = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.8, 0.12, 40), new THREE.MeshStandardMaterial({ color: 0xd9c9a3, roughness: 0.8 })); deck.position.y = -0.06; R.add(deck);
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.78, 0.035, 8, 48), new THREE.MeshStandardMaterial({ color: 0xe0553d, roughness: 0.6 })); ring.rotation.x = Math.PI / 2; ring.position.y = 0.0; R.add(ring);
      this.updateWaves(0, true);
    } else {
      const n = 650, arr = new Float32Array(n * 3); let r = 42; const rnd = () => ((r = (Math.imul(r, 1664525) + 1013904223) >>> 0) / 4294967296);
      for (let k = 0; k < n; k++) { arr[3 * k] = (rnd() - 0.5) * 34; arr[3 * k + 1] = 1.6 + (rnd() - 0.5) * 16; arr[3 * k + 2] = (rnd() - 0.5) * 34; }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(arr, 3)); this.particles = new THREE.Points(g, new THREE.PointsMaterial({ color: 0x9cd4e5, size: 0.045, transparent: true, opacity: 0.52, depthWrite: false })); R.add(this.particles);
      if (shallow) { const ceil = new THREE.Mesh(new THREE.PlaneGeometry(55, 55), new THREE.MeshBasicMaterial({ color: 0x5aaecb, transparent: true, opacity: 0.25, side: THREE.DoubleSide })); ceil.rotation.x = Math.PI / 2; ceil.position.y = 9.6; R.add(ceil);
        for (let k = 0; k < 5; k++) { const beam = new THREE.Mesh(new THREE.ConeGeometry(2.2, 15, 16, 1, true), new THREE.MeshBasicMaterial({ color: 0x80daef, transparent: true, opacity: 0.035, depthWrite: false, side: THREE.DoubleSide })); beam.position.set(-10 + 5 * k, 3.6, -9 - k * 2); beam.rotation.z = 0.2; R.add(beam); } }
      if (bed) { const g2 = new THREE.PlaneGeometry(46, 46, 48, 48); g2.rotateX(-Math.PI / 2); const a = g2.attributes.position; for (let k = 0; k < a.count; k++) a.setY(k, seabedHeight(a.getX(k), a.getZ(k), i === 5)); g2.computeVertexNormals();
        const m = new THREE.Mesh(g2, new THREE.MeshStandardMaterial({ color: i === 5 ? 0x6e6660 : 0x8c826f, roughness: 0.96 })); m.position.y = -2.9; R.add(m); }
      const lamp = new THREE.PointLight(0xbce3ff, shallow ? 10 : 40, 28, 1.6); lamp.position.set(0, 2.6, -1); R.add(lamp);
      if (bed) { const spot = new THREE.SpotLight(0xdff1ff, 120, 30, 0.6, 0.5, 1.4); spot.position.set(0, 1.2, 0); spot.target.position.set(0, -3, -6); R.add(spot, spot.target); } // inspection lamp, as in V12 (not sunlight)
    }
  }
  updateWaves(dt, force = false) {
    if (!this.waveMesh) return; this.waveT += dt; if (!force && (this.acc = (this.acc || 0) + dt) < 0.09) return; this.acc = 0;
    const f = this.spec.frame(this.waveT, 0.4), a = this.waveGeo.attributes.position, n = 32, step = 40 / n;
    for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) { const q = (j % n) * n + (i % n), k = j * (n + 1) + i; a.setXYZ(k, -20 + i * step + f.dx[q], f.height[q], -20 + j * step + f.dy[q]); }
    a.needsUpdate = true; this.waveGeo.computeVertexNormals();
  }
  frame(dt) {
    this.t += dt; if (!this.panel.visible) return; this.poke();
    if (this.mode === 'station') { if (!this.core.reduceMotion) { this.updateWaves(dt); if (this.particles) this.particles.rotation.y += dt * 0.008; } }
    this.uiT += dt; if (this.uiT > 0.25) { this.uiT = 0; this.draw(); }
  }
  stats() { return { mode: this.mode, station: this.station, depth: stations[this.station].depth, presses: this.presses, lastPress: this.lastPress, lastHow: this.lastHow, panel: this.panel.visible, room: this.room.visible, earthVisible: this.core.earth.visible, buttons: this.buttons.map((b) => b.id) }; }
  buttonWorld(id, out = new THREE.Vector3()) { const b = this.buttons.find((x) => x.id === id); out.set(((b.x + b.w / 2) / W - 0.5) * PW, (0.5 - (b.y + b.h / 2) / H) * PH, 0); return this.panel.localToWorld(out); }
}
