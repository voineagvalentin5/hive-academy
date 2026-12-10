// Small spatial helpers shared by layers and node tests (no three.js).
import { distanceToArcKm, pointInRing, distanceKm } from './coords.js';
/** nearest polyline segment to (lat, lon). lines: array of { flat:[lat,lon,...], ref } -> { km, ref, i } */
export function nearestOnLines(lat, lon, lines, maxKm = Infinity) {
  let best = { km: Infinity, ref: null, i: -1 };
  const cosl = Math.max(0.05, Math.cos(lat * Math.PI / 180));
  for (const L of lines) {
    const f = L.flat;
    if (L.bbox) { const [s, w, n, e] = L.bbox, pad = maxKm / 111; if (lat < s - pad || lat > n + pad) continue; if (!L.wraps && (lon < w - pad / cosl || lon > e + pad / cosl)) continue; }
    for (let i = 0; i + 3 < f.length; i += 2) {
      const km = distanceToArcKm(lat, lon, f[i], f[i + 1], f[i + 2], f[i + 3]);
      if (km < best.km) best = { km, ref: L.ref, i: i / 2 };
    }
  }
  return best.km <= maxKm ? best : { km: best.km, ref: null, i: -1, nearestRef: best.ref };
}
/** precompute lat/lon bounding boxes (lines crossing the antimeridian are flagged as wrapping) */
export function withBBox(lines) {
  for (const L of lines) {
    let s = 90, n = -90, w = 180, e = -180, wraps = false; const f = L.flat;
    for (let i = 0; i < f.length; i += 2) { s = Math.min(s, f[i]); n = Math.max(n, f[i]); w = Math.min(w, f[i + 1]); e = Math.max(e, f[i + 1]); if (i && Math.abs(f[i + 1] - f[i - 1]) > 180) wraps = true; }
    L.bbox = [s, w, n, e]; L.wraps = wraps || e - w > 300;
  }
  return lines;
}
/** which polygon contains the point. polys: [{ rings:[flat], ref }] */
export function polygonAt(lat, lon, polys) {
  for (const P of polys) { let inside = false; for (const r of P.rings) if (pointInRing(lat, lon, r)) inside = !inside; if (inside) return P.ref; }
  return null;
}
/** nearest point within maxKm. pts: [{ lat, lon, ref }] */
export function nearestPoint(lat, lon, pts, maxKm) {
  let best = null, bk = maxKm;
  for (const p of pts) { if (Math.abs(p.lat - lat) * 111 > bk) continue; const k = distanceKm(lat, lon, p.lat, p.lon); if (k < bk) { bk = k; best = p; } }
  return best ? { ...best, km: bk } : null;
}
