// Geometry helpers for layers: great-circle polylines on the globe, data loading relative to a module.
import * as THREE from 'three';
import { latLonToXYZ } from './coords.js';
/** fetch JSON next to a module (same origin, bundled; no runtime third-party requests) */
export async function loadJSON(rel, base) { const r = await fetch(new URL(rel, base)); if (!r.ok) throw new Error(`${rel}: HTTP ${r.status}`); return r.json(); }
/** flat [lat,lon,...] polylines -> LineSegments positions (+ optional per-line colours), great-circle subdivided */
export function polylineGeometry(lines, { r = 1.003, maxDeg = 1.5, colorOf = null } = {}) {
  const pos = [], col = []; const c = new THREE.Color();
  for (const L of lines) {
    const f = L.flat || L; if (colorOf) c.set(colorOf(L));
    let prev = null;
    for (let i = 0; i < f.length; i += 2) {
      const p = latLonToXYZ(f[i], f[i + 1], 1);
      if (prev) {
        const ang = Math.acos(Math.max(-1, Math.min(1, prev[0] * p[0] + prev[1] * p[1] + prev[2] * p[2]))) * 180 / Math.PI;
        const n = Math.max(1, Math.ceil(ang / maxDeg)); let a = prev;
        for (let k = 1; k <= n; k++) {
          const t = k / n, s = slerp(prev, p, t, ang * Math.PI / 180);
          pos.push(a[0] * r, a[1] * r, a[2] * r, s[0] * r, s[1] * r, s[2] * r); if (colorOf) col.push(c.r, c.g, c.b, c.r, c.g, c.b); a = s;
        }
      }
      prev = p;
    }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); if (colorOf) g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  return g;
}
function slerp(a, b, t, om) { if (om < 1e-6) return b; const s = Math.sin(om), wa = Math.sin((1 - t) * om) / s, wb = Math.sin(t * om) / s; return [a[0] * wa + b[0] * wb, a[1] * wa + b[1] * wb, a[2] * wa + b[2] * wb]; }
/** round soft dot sprite texture for THREE.Points */
export function dotTexture(size = 64) {
  const cv = document.createElement('canvas'); cv.width = cv.height = size; const g = cv.getContext('2d');
  const grd = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2); grd.addColorStop(0, 'rgba(255,255,255,1)'); grd.addColorStop(0.55, 'rgba(255,255,255,0.95)'); grd.addColorStop(0.75, 'rgba(255,255,255,0.35)'); grd.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grd; g.fillRect(0, 0, size, size); const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; return t;
}
/** pixel distance between a globe hit and an Earth-local point, using the core projector */
export function screenDistance(core, hitPoint, local) { const a = core.project(hitPoint), b = core.project(local); return b.visible ? Math.hypot(a.x - b.x, a.y - b.y) : Infinity; }
export const esc = (s) => String(s).replace(/[&<>"]/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[ch]));

/** screen-constant-width ribbons on the globe (WebGL lines are 1 px). Width is set per frame with setRibbonWidth. */
export function ribbonGeometry(lines, { r = 1.003, maxDeg = 1.5, colorOf = null } = {}) {
  const pos = [], off = [], col = [], idx = []; const c = new THREE.Color(1, 1, 1); let n = 0;
  const push = (a, t, side) => { pos.push(a[0] * r, a[1] * r, a[2] * r); off.push(t[0] * side, t[1] * side, t[2] * side); col.push(c.r, c.g, c.b); };
  for (const L of lines) {
    const f = L.flat || L; if (colorOf) c.set(colorOf(L));
    const pts = []; let prev = null;
    for (let i = 0; i < f.length; i += 2) { const p = latLonToXYZ(f[i], f[i + 1], 1);
      if (prev) { const ang = Math.acos(Math.max(-1, Math.min(1, prev[0] * p[0] + prev[1] * p[1] + prev[2] * p[2]))); const k = Math.max(1, Math.ceil(ang * 180 / Math.PI / maxDeg)); for (let j = 1; j <= k; j++) pts.push(slerp(prev, p, j / k, ang)); } else pts.push(p); prev = p; }
    for (let i = 0; i + 1 < pts.length; i++) {
      const a = pts[i], b = pts[i + 1]; const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]]; const m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2];
      let t = [m[1] * d[2] - m[2] * d[1], m[2] * d[0] - m[0] * d[2], m[0] * d[1] - m[1] * d[0]]; const tl = Math.hypot(...t); if (tl < 1e-12) continue; t = t.map((v) => v / tl);
      push(a, t, 1); push(a, t, -1); push(b, t, 1); push(b, t, -1); idx.push(n, n + 1, n + 2, n + 1, n + 3, n + 2); n += 4;
    }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('aOff', new THREE.Float32BufferAttribute(off, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx);
  return g;
}
export function ribbonMaterial({ opacity = 1, color = 0xffffff, px = 2 } = {}) {
  return new THREE.ShaderMaterial({
    uniforms: { uW: { value: 0.002 }, uOpacity: { value: opacity }, uColor: { value: new THREE.Color(color) } }, userData: { px },
    vertexShader: `attribute vec3 aOff; attribute vec3 color; uniform float uW; varying vec3 vC; varying float vF;
      void main(){ vC = color; vec3 p = position + aOff * uW; vec4 w = modelMatrix * vec4(p, 1.0);
        vec3 n = normalize((modelMatrix * vec4(position, 0.0)).xyz); vF = smoothstep(-0.02, 0.08, dot(n, normalize(cameraPosition - w.xyz)));
        gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `uniform float uOpacity; uniform vec3 uColor; varying vec3 vC; varying float vF; void main(){ if (vF <= 0.0) discard; gl_FragColor = vec4(vC * uColor, uOpacity * vF); }`,
    transparent: true, depthWrite: false, toneMapped: false, side: THREE.DoubleSide,
  });
}
/** Earth-local units per CSS pixel at the sub-camera point (XR: a fixed fraction of the globe) */
export function unitsPerPx(core) {
  if (core.xrActive) return 0.0016;
  const d = core.camera.position.length(), h = core.canvas.clientHeight || 600;
  return Math.max(d - 1, 0.02) * 2 * Math.tan(core.camera.fov * Math.PI / 360) / h;
}
export function setRibbonWidth(core, mat) { mat.uniforms.uW.value = unitsPerPx(core) * mat.userData.px * 0.5; }
