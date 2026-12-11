// Dense great-circle sampling of [lat, lon] waypoint paths, with arc length and side vectors, so tracer dots can
// move along a current at an even speed (u in 0..1) and sit across its width (lane in -1..1).
import { latLonToXYZ } from '../../core/coords.js';
function slerp(a, b, t, om) { if (om < 1e-9) return b.slice(); const s = Math.sin(om), wa = Math.sin((1 - t) * om) / s, wb = Math.sin(t * om) / s; return [a[0] * wa + b[0] * wb, a[1] * wa + b[1] * wb, a[2] * wa + b[2] * wb]; }
export function samplePath(pts, { closed = false, stepDeg = 0.75 } = {}) {
  const way = pts.map(([la, lo]) => latLonToXYZ(la, lo, 1)); if (closed) way.push(way[0]);
  const P = [way[0]];
  for (let i = 1; i < way.length; i++) { const a = way[i - 1], b = way[i]; const om = Math.acos(Math.max(-1, Math.min(1, a[0] * b[0] + a[1] * b[1] + a[2] * b[2]))); const k = Math.max(1, Math.ceil(om * 180 / Math.PI / stepDeg)); for (let j = 1; j <= k; j++) P.push(slerp(a, b, j / k, om)); }
  const n = P.length, xyz = new Float32Array(n * 3), side = new Float32Array(n * 3), cum = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const p = P[i], q = P[Math.min(n - 1, i + 1)], o = P[Math.max(0, i - 1)]; xyz.set(p, i * 3);
    const d = [q[0] - o[0], q[1] - o[1], q[2] - o[2]]; let s = [p[1] * d[2] - p[2] * d[1], p[2] * d[0] - p[0] * d[2], p[0] * d[1] - p[1] * d[0]]; const L = Math.hypot(...s) || 1; s = s.map((v) => v / L);
    side.set(s, i * 3); if (i) cum[i] = cum[i - 1] + Math.hypot(p[0] - P[i - 1][0], p[1] - P[i - 1][1], p[2] - P[i - 1][2]);
  }
  const total = cum[n - 1] || 1; for (let i = 0; i < n; i++) cum[i] /= total;
  return { n, xyz, side, cum, length: total, closed };
}
/** position at fraction u (0..1) and lane offset (in Earth radii) -> writes into out at offset o */
export function pointAt(path, u, offset, r, out, o) {
  const { n, xyz, side, cum } = path; let lo = 0, hi = n - 1; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (cum[m] <= u) lo = m; else hi = m; }
  const t = cum[hi] > cum[lo] ? (u - cum[lo]) / (cum[hi] - cum[lo]) : 0, a = lo * 3, b = hi * 3;
  let x = xyz[a] + (xyz[b] - xyz[a]) * t + side[a] * offset, y = xyz[a + 1] + (xyz[b + 1] - xyz[a + 1]) * t + side[a + 1] * offset, z = xyz[a + 2] + (xyz[b + 2] - xyz[a + 2]) * t + side[a + 2] * offset;
  const k = r / Math.hypot(x, y, z); out[o] = x * k; out[o + 1] = y * k; out[o + 2] = z * k;
}
/** flat [lat, lon, ...] with longitudes wrapped to [-180, 180) for picking */
export function flatLatLon(pts, closed) { const f = []; for (const [la, lo] of closed ? [...pts, pts[0]] : pts) f.push(la, ((((lo + 180) % 360) + 360) % 360) - 180); return f; }
