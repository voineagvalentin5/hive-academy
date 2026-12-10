// Earth Atlas shared core: one renderer, one Earth-fixed frame and globe surface, one camera + orbit controls,
// one coordinate system, one clock, picking, screen labels and the hooks every layer plugs into (LAYER_CONTRACT.md).
import * as THREE from 'three';
import { latLonToXYZ, xyzToLatLon, sunDirection, gmstDeg, EARTH_RADIUS_KM, distanceKm, localSolarHours, subsolarPoint } from './coords.js';
import { Orbit } from './orbit.js';
import { Clock } from './clock.js';
import { createGlobeSurface } from './globe-surface.js';

export function detectQuality(search = location.search) {
  const q = new URLSearchParams(search).get('quality'); if (q === 'low' || q === 'medium' || q === 'high') return q;
  const coarse = matchMedia('(pointer: coarse)').matches, w = Math.min(screen.width, screen.height);
  if (/OculusBrowser|Quest/i.test(navigator.userAgent)) return 'low';
  if (coarse && w < 600) return 'low';
  if (coarse) return 'medium';
  return 'high';
}

export class EarthCore extends EventTarget {
  constructor({ canvas, labelHost, quality = detectQuality(), time = Date.now() }) {
    super();
    this.THREE = THREE; this.canvas = canvas; this.quality = quality; this.labelHost = labelHost;
    const renderer = new THREE.WebGLRenderer({ canvas, antialias: quality !== 'low', alpha: false, powerPreference: 'high-performance', preserveDrawingBuffer: new URLSearchParams(location.search).has('test') });
    renderer.setPixelRatio(Math.min(devicePixelRatio || 1, quality === 'high' ? 2 : 1.5));
    renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = Number(new URLSearchParams(location.search).get('exp')) || 0.36; renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.setClearColor(0x02030a, 1);
    this.renderer = renderer;
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(40, 1, 0.01, 4000);
    /** Earth-fixed frame (see coords.js). Layers add objects here, never to the scene root. */
    this.earth = new THREE.Group(); this.earth.name = 'earth'; this.scene.add(this.earth);
    this.globe = createGlobeSurface(quality); this.earth.add(this.globe.mesh);
    this.clock = new Clock(time);
    this.sunDir = new THREE.Vector3(1, 0, 0);
    this.layers = new Map(); this.frameHooks = new Set(); this.labels = new Set();
    this.dirty = true; this.last = 0; this.frames = 0; this.frameMs = []; this.xrActive = false;
    this.orbit = new Orbit(this.camera, canvas, { onTap: (e) => this.tap(e), onChange: () => this.requestRender() });
    this.orbit.flyTo(20, -30, 3.2, 0);
    this.clock.addEventListener('change', () => { this.updateSun(); this.requestRender(); });
    this.updateSun();
    this._v = new THREE.Vector3(); this._inv = new THREE.Matrix4(); this._ray = new THREE.Raycaster();
    new ResizeObserver(() => this.resize()).observe(canvas.parentElement);
    canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); this.dispatchEvent(new CustomEvent('contextlost')); });
    this.resize();
    renderer.setAnimationLoop((t, frame) => this.loop(t, frame));
  }
  // ------------------------------------------------------------ coordinates
  /** lat/lon (deg) + radius (Earth radii, default surface) -> THREE.Vector3 in the Earth-local frame */
  latLonToVector3(lat, lon, r = 1, out = new THREE.Vector3()) { const p = latLonToXYZ(lat, lon, r); return out.set(p[0], p[1], p[2]); }
  vector3ToLatLon(v) { return xyzToLatLon(v.x, v.y, v.z); }
  kmToUnits(km) { return km / EARTH_RADIUS_KM; }
  /** camera position in the Earth-local frame (handles the WebXR-moved Earth group) */
  cameraLocal(out = new THREE.Vector3()) { const cam = this.xrActive ? this.renderer.xr.getCamera() : this.camera; cam.getWorldPosition(out); this.earth.updateMatrixWorld(); return this.earth.worldToLocal(out); }
  /** project an Earth-local point to CSS pixels inside the canvas; visible=false if behind the globe or off screen */
  project(local) {
    const w = this.earth.localToWorld(this._v.copy(local)); const camLocal = this.cameraLocal(new THREE.Vector3());
    const facing = !this.occluded(camLocal, local);
    w.project(this.camera); const r = this.canvas.getBoundingClientRect();
    return { x: (w.x * 0.5 + 0.5) * r.width, y: (-w.y * 0.5 + 0.5) * r.height, visible: facing && w.z < 1 && Math.abs(w.x) <= 1.05 && Math.abs(w.y) <= 1.05 };
  }
  occluded(cam, p) { const d = p.clone().sub(cam); const len = d.length(); d.divideScalar(len); const b = cam.dot(d); const c = cam.lengthSq() - 1; const disc = b * b - c; if (disc < 0) return false; const t = -b - Math.sqrt(disc); return t > 0 && t < len - 1e-4; }
  /** analytic ray/globe pick from CSS client coordinates -> { lat, lon, point, kmPerPx, distanceKm } | null */
  pickAt(clientX, clientY) {
    const r = this.canvas.getBoundingClientRect();
    const ndc = new THREE.Vector2(((clientX - r.left) / r.width) * 2 - 1, -((clientY - r.top) / r.height) * 2 + 1);
    this._ray.setFromCamera(ndc, this.camera); return this.pickRay(this._ray.ray.origin, this._ray.ray.direction, r.height);
  }
  /** world-space ray -> globe hit in Earth-local frame */
  pickRay(originW, dirW, heightPx = 800) {
    this.earth.updateMatrixWorld(); this._inv.copy(this.earth.matrixWorld).invert();
    const o = originW.clone().applyMatrix4(this._inv), d = dirW.clone().transformDirection(this._inv);
    const scale = this.earth.matrixWorld.getMaxScaleOnAxis();
    const b = o.dot(d), c = o.lengthSq() - 1, disc = b * b - c; if (disc < 0) return null;
    const t = -b - Math.sqrt(disc); if (t < 0) return null;
    const point = o.clone().addScaledVector(d, t); const ll = xyzToLatLon(point.x, point.y, point.z);
    const fov = this.camera.fov * Math.PI / 180, kmPerPx = t * EARTH_RADIUS_KM * 2 * Math.tan(fov / 2) / heightPx;
    return { lat: ll.lat, lon: ll.lon, point, ray: { o, d }, kmPerPx, distanceKm: t * EARTH_RADIUS_KM, scale };
  }
  /** fly the camera (2D/orbit mode) to a geographic view. d = camera distance in Earth radii from the centre. */
  flyTo(lat, lon, d, ms) { this.orbit.flyTo(lat, lon, d, ms); this.requestRender(); }
  // ------------------------------------------------------------ time + sun
  updateSun() { const s = sunDirection(this.clock.ms); this.sunDir.set(s[0], s[1], s[2]); this.globe.setSun(this.sunDir); this.gmst = gmstDeg(this.clock.ms); this.subsolar = subsolarPoint(this.clock.ms); }
  // ------------------------------------------------------------ labels (DOM, projected each frame)
  addLabel(lat, lon, text, { cls = '', r = 1.004, minD = 0, maxD = 99 } = {}) {
    const el = document.createElement('span'); el.className = 'ea-label ' + cls; el.textContent = text; el.hidden = true; this.labelHost.append(el);
    const L = { el, pos: this.latLonToVector3(lat, lon, r), minD, maxD, on: true }; this.labels.add(L); this.requestRender();
    return { set visible(v) { L.on = v; if (!v) el.hidden = true; }, remove: () => { el.remove(); this.labels.delete(L); } };
  }
  updateLabels() {
    if (!this.labels.size) return; const cam = this.cameraLocal(new THREE.Vector3()), d = cam.length();
    for (const L of this.labels) {
      if (!L.on || this.xrActive || d < L.minD || d > L.maxD) { L.el.hidden = true; continue; }
      const n = L.pos.clone().normalize(), facing = n.dot(cam.clone().sub(L.pos).normalize());
      if (facing < 0.12) { L.el.hidden = true; continue; }
      const p = this.project(L.pos); if (!p.visible) { L.el.hidden = true; continue; }
      L.el.hidden = false; L.el.style.transform = `translate(${p.x.toFixed(1)}px, ${p.y.toFixed(1)}px) translate(-50%, -50%)`; L.el.style.opacity = Math.min(1, (facing - 0.12) * 5).toFixed(2);
    }
  }
  // ------------------------------------------------------------ picking across layers
  tap(e) { const hit = this.pickAt(e.clientX, e.clientY); this.inspect(hit, e.pointerType === 'touch' ? 26 : 16); }
  /** ask every enabled layer about a globe hit; best pick (smallest pixel score) wins, others add context rows */
  inspect(hit, tolPx = 16) {
    if (!hit) { this.dispatchEvent(new CustomEvent('inspect', { detail: null })); return null; }
    const results = [];
    for (const L of this.layers.values()) { if (!L.enabled || !L.module?.onPick) continue; try { const r = L.module.onPick(hit); if (r) results.push({ ...r, layer: L.module }); } catch (err) { console.warn('pick', L.id, err); } }
    const best = results.filter((r) => Number.isFinite(r.score) && r.score <= tolPx).sort((a, b) => a.score - b.score)[0] || null;
    const context = results.filter((r) => r !== best && r.context).flatMap((r) => r.context);
    const t = this.clock.ms, lst = localSolarHours(t, hit.lon), sunAlt = Math.asin(Math.max(-1, Math.min(1, this.sunDir.dot(hit.point.clone().normalize())))) * 180 / Math.PI;
    const base = [['Latitude', fmtLat(hit.lat)], ['Longitude', fmtLon(hit.lon)], ['Local mean solar time', `${String(Math.floor(lst)).padStart(2, '0')}:${String(Math.floor((lst % 1) * 60)).padStart(2, '0')}`], ['Sun', sunAlt > 0 ? `${sunAlt.toFixed(0)}° above the horizon` : sunAlt > -6 ? 'twilight' : 'night side']];
    const detail = { hit, best, context, base }; this.lastInspect = detail;
    this.dispatchEvent(new CustomEvent('inspect', { detail })); this.requestRender(); return detail;
  }
  // ------------------------------------------------------------ loop
  requestRender() { this.dirty = true; }
  onFrame(fn) { this.frameHooks.add(fn); return () => this.frameHooks.delete(fn); }
  resize() { const p = this.canvas.parentElement, w = p.clientWidth || 1, h = p.clientHeight || 1; if (this.xrActive) return; this.renderer.setSize(w, h, false); this.camera.aspect = w / h;
    // portrait screens: keep ~40° across the narrow side so the globe fits phones held upright
    this.camera.fov = w >= h ? 40 : Math.min(75, 2 * Math.atan(Math.tan(20 * Math.PI / 180) / this.camera.aspect) * 180 / Math.PI); this.camera.updateProjectionMatrix(); this.requestRender(); }
  loop(t, frame) {
    const dt = this.last ? Math.min(0.1, (t - this.last) / 1000) : 0.016; this.last = t;
    let anim = this.clock.tick(dt);
    if (!this.xrActive) anim = this.orbit.update(dt) || anim;
    for (const fn of this.frameHooks) anim = fn(dt, frame) || anim;
    const camLocal = this.cameraLocal(new THREE.Vector3()); this.globe.setCamera(camLocal);
    for (const L of this.layers.values()) if (L.enabled && L.module?.update) { try { anim = L.module.update(this.clock.ms, dt) || anim; } catch (err) { console.warn('update', L.id, err); } }
    if (!(anim || this.dirty || this.xrActive)) return;
    this.dirty = false; const t0 = performance.now();
    this.renderer.render(this.scene, this.camera); this.updateLabels();
    this.frames++; this.frameMs.push(performance.now() - t0); if (this.frameMs.length > 120) this.frameMs.shift();
  }
  stats() { const i = this.renderer.info; const ms = [...this.frameMs].sort((a, b) => a - b); return { calls: i.render.calls, triangles: i.render.triangles, points: i.render.points, lines: i.render.lines, geometries: i.memory.geometries, textures: i.memory.textures, frames: this.frames, cpuMsMedian: ms[ms.length >> 1] || 0, cpuMsP95: ms[Math.floor(ms.length * 0.95)] || 0, quality: this.quality }; }
}
export const fmtLat = (v) => `${Math.abs(v).toFixed(2)}° ${v >= 0 ? 'N' : 'S'}`;
export const fmtLon = (v) => `${Math.abs(v).toFixed(2)}° ${v >= 0 ? 'E' : 'W'}`;
export { distanceKm };
