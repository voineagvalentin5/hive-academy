// Orbit camera around the Earth: always looks at the centre with north up. State is (lat, lon, distance in Earth radii)
// so fly-to targets are geographic. Pointer drag, pinch, wheel and keyboard, with damping; reuses the input pattern of
// the Academy Geology/Atmosphere globes (pointer capture, 4 px tap threshold, pinch ratio zoom).
import { latLonToXYZ, wrapLon } from './coords.js';
const ease = (t) => t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
export class Orbit {
  constructor(camera, canvas, { minD = 1.12, maxD = 9, onTap = null, onChange = null } = {}) {
    Object.assign(this, { camera, canvas, minD, maxD, onTap, onChange });
    this.lat = 20; this.lon = -30; this.d = 3.2; this.t = { lat: 20, lon: -30, d: 3.2 }; this.fly = null; this.enabled = true;
    this.pointers = new Map(); this.drag = null; this.pinch = null;
    const c = canvas;
    c.addEventListener('pointerdown', (e) => { if (!this.enabled) return; this.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY }); try { c.setPointerCapture(e.pointerId); } catch (_) {}
      if (this.pointers.size === 1) this.drag = { x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, moved: false }; this.pinch = null; this.fly = null; });
    c.addEventListener('pointermove', (e) => {
      if (!this.pointers.has(e.pointerId)) return; this.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (this.pointers.size >= 2) { const [a, b] = [...this.pointers.values()]; const dd = Math.hypot(a.x - b.x, a.y - b.y); if (this.pinch && dd > 0) this.zoom(this.pinch / dd); this.pinch = dd; if (this.drag) this.drag.moved = true; return; }
      if (!this.drag) return; const dx = e.clientX - this.drag.x, dy = e.clientY - this.drag.y;
      if (Math.hypot(e.clientX - this.drag.sx, e.clientY - this.drag.sy) > 4) this.drag.moved = true;
      this.rotate(dx, dy); this.drag.x = e.clientX; this.drag.y = e.clientY;
    });
    const end = (e) => { const wasTap = e.type === 'pointerup' && this.pointers.size === 1 && this.drag && !this.drag.moved; this.pointers.delete(e.pointerId); if (this.pointers.size < 2) this.pinch = null;
      if (wasTap && this.onTap) this.onTap(e); if (this.pointers.size === 0) this.drag = null; };
    c.addEventListener('pointerup', end); c.addEventListener('pointercancel', end);
    c.addEventListener('wheel', (e) => { if (!this.enabled) return; e.preventDefault(); this.zoom(Math.exp(e.deltaY * 0.0012)); }, { passive: false });
    c.addEventListener('keydown', (e) => { if (!this.enabled) return; const k = e.key, s = 30;
      if (k === 'ArrowLeft') this.rotate(s, 0); else if (k === 'ArrowRight') this.rotate(-s, 0); else if (k === 'ArrowUp') this.rotate(0, s); else if (k === 'ArrowDown') this.rotate(0, -s);
      else if (k === '+' || k === '=') this.zoom(0.85); else if (k === '-' || k === '_') this.zoom(1.18); else return; e.preventDefault(); });
  }
  rotate(dx, dy) { const h = this.canvas.clientHeight || 600, k = 110 * (this.t.d - 0.98) / h; this.t.lon = this.t.lon - dx * k; this.t.lat = Math.max(-85, Math.min(85, this.t.lat + dy * k)); this.fly = null; this.onChange?.(); }
  zoom(f) { this.t.d = Math.max(this.minD, Math.min(this.maxD, this.t.d * f)); this.fly = null; this.onChange?.(); }
  /** fly to a geographic view; ms = 0 jumps */
  flyTo(lat, lon, d = this.t.d, ms = 1400) {
    d = Math.max(this.minD, Math.min(this.maxD, d)); lat = Math.max(-85, Math.min(85, lat));
    const dl = wrapLon(lon - this.lon);
    if (!ms) { this.lat = this.t.lat = lat; this.lon = this.t.lon = this.lon + dl; this.d = this.t.d = d; this.fly = null; this.apply(); return; }
    this.fly = { t: 0, ms, from: { lat: this.lat, lon: this.lon, d: this.d }, to: { lat, lon: this.lon + dl, d }, peak: Math.min(this.maxD, Math.max(d, this.d) * (1 + Math.min(1, Math.abs(dl) / 180 + Math.abs(lat - this.lat) / 180) * 0.35)) };
    this.onChange?.();
  }
  /** returns true while still moving */
  update(dt) {
    let moving = false;
    if (this.fly) { const f = this.fly; f.t += dt * 1000; const u = Math.min(1, f.t / f.ms), e = ease(u);
      this.lat = f.from.lat + (f.to.lat - f.from.lat) * e; this.lon = f.from.lon + (f.to.lon - f.from.lon) * e;
      const base = f.from.d + (f.to.d - f.from.d) * e; this.d = base + (f.peak - Math.max(f.from.d, f.to.d)) * Math.sin(Math.PI * u) * 0.6;
      this.t = { ...f.to }; if (u >= 1) { this.fly = null; this.d = f.to.d; } moving = true; }
    else { const k = 1 - Math.exp(-dt * 10);
      for (const key of ['lat', 'lon', 'd']) { const delta = this.t[key] - this[key]; if (Math.abs(delta) > 1e-5 * (key === 'd' ? 1 : 10)) { this[key] += delta * k; moving = true; } else this[key] = this.t[key]; } }
    this.apply(); return moving;
  }
  apply() { const p = latLonToXYZ(this.lat, this.lon, this.d); this.camera.position.set(p[0], p[1], p[2]); this.camera.up.set(0, 1, 0); this.camera.lookAt(0, 0, 0); this.camera.updateMatrixWorld(); }
}
