// Earth Atlas shared coordinate system. Pure functions (no three.js) so they run in node tests too.
// Earth-fixed world frame, the same convention as the Ocean Atlas `ll()` helper (science/oceans/app.js):
//   +Y = north pole, +X = (lat 0, lon 0), -Z = (lat 0, lon 90°E).  Radius 1 world unit = 1 Earth radius.
// An equirectangular texture on THREE.SphereGeometry lines up with this frame with no extra rotation.
export const EARTH_RADIUS_KM = 6371.0088;
export const D2R = Math.PI / 180, R2D = 180 / Math.PI;

/** lat/lon in degrees (+ optional radius in Earth radii) -> [x, y, z] */
export function latLonToXYZ(lat, lon, r = 1) {
  const la = lat * D2R, lo = lon * D2R, c = Math.cos(la);
  return [r * c * Math.cos(lo), r * Math.sin(la), -r * c * Math.sin(lo)];
}
/** [x, y, z] (any length) -> { lat, lon, r } with lon in [-180, 180) */
export function xyzToLatLon(x, y, z) {
  const r = Math.hypot(x, y, z) || 1;
  const lat = Math.asin(Math.max(-1, Math.min(1, y / r))) * R2D;
  let lon = Math.atan2(-z, x) * R2D; if (lon >= 180) lon -= 360;
  return { lat, lon, r };
}
/** normalise any longitude to [-180, 180) */
export const wrapLon = (lon) => ((((lon + 180) % 360) + 360) % 360) - 180;
/** equirectangular texture UV (u from lon -180 at 0, v from south pole at 0) */
export const latLonToUV = (lat, lon) => [(wrapLon(lon) + 180) / 360, (lat + 90) / 180];
/** great-circle distance in km (haversine) */
export function distanceKm(lat1, lon1, lat2, lon2) {
  const a = Math.sin((lat2 - lat1) * D2R / 2) ** 2 + Math.cos(lat1 * D2R) * Math.cos(lat2 * D2R) * Math.sin((lon2 - lon1) * D2R / 2) ** 2;
  return 2 * EARTH_RADIUS_KM * Math.asin(Math.min(1, Math.sqrt(a)));
}
/** distance (km) from point P to the great-circle arc A-B (all degrees) */
export function distanceToArcKm(lat, lon, lat1, lon1, lat2, lon2) {
  const p = latLonToXYZ(lat, lon), a = latLonToXYZ(lat1, lon1), b = latLonToXYZ(lat2, lon2);
  const n = cross(a, b), nl = Math.hypot(...n);
  if (nl < 1e-12) return distanceKm(lat, lon, lat1, lon1);
  const nn = n.map((v) => v / nl), s = dot(p, nn);
  const q = [p[0] - nn[0] * s, p[1] - nn[1] * s, p[2] - nn[2] * s];          // projection on the arc's plane
  const inArc = dot(cross(a, q), nn) >= 0 && dot(cross(q, b), nn) >= 0;
  if (inArc) return Math.asin(Math.min(1, Math.abs(s))) * EARTH_RADIUS_KM;
  return Math.min(distanceKm(lat, lon, lat1, lon1), distanceKm(lat, lon, lat2, lon2));
}
/** point-in-polygon on lat/lon. Rings already split at the antimeridian (PB2002, Natural Earth) use a plain planar test;
 *  (explicit ±180 vertices, polar caps closed along ±180) use a plain planar test;
 *  rings that jump across it (consecutive |dlon| > 180 without ±180 vertices) are unwrapped around the test longitude first. */
export function pointInRing(lat, lon, flat) {
  let inside = false; const n = flat.length / 2; let crosses = false;
  for (let i = 1; i < n; i++) { const a = flat[i * 2 - 1], b = flat[i * 2 + 1]; if (Math.abs(b - a) > 180 && !(Math.abs(a) >= 179.99 && Math.abs(b) >= 179.99)) { crosses = true; break; } }
  for (let i = 0, j = n - 1; i < n; j = i++) {
    const yi = flat[i * 2], yj = flat[j * 2];
    let xi = flat[i * 2 + 1], xj = flat[j * 2 + 1], x = lon;
    if (crosses) { xi = wrapLon(xi - lon); xj = wrapLon(xj - lon); x = 0; if (Math.abs(xi - xj) > 180) continue; }
    if ((yi > lat) !== (yj > lat) && x < xi + (lat - yi) * (xj - xi) / (yj - yi)) inside = !inside;
  }
  return inside;
}
export const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

// ---------------------------------------------------------------- astronomy (NOAA solar calculator equations)
const julian = (ms) => ms / 86400000 + 2440587.5;
/** Greenwich mean sidereal time in degrees for a UTC timestamp (ms) */
export function gmstDeg(ms) {
  const d = julian(ms) - 2451545.0, T = d / 36525;
  return ((280.46061837 + 360.98564736629 * d + 0.000387933 * T * T - T * T * T / 38710000) % 360 + 360) % 360;
}
/** subsolar point { lat, lon, declination, eotMinutes } for a UTC timestamp (ms) */
export function subsolarPoint(ms) {
  const T = (julian(ms) - 2451545.0) / 36525;
  const L0 = (280.46646 + T * (36000.76983 + T * 0.0003032)) % 360;
  const M = 357.52911 + T * (35999.05029 - 0.0001537 * T);
  const e = 0.016708634 - T * (0.000042037 + 0.0000001267 * T);
  const C = Math.sin(M * D2R) * (1.914602 - T * (0.004817 + 0.000014 * T)) + Math.sin(2 * M * D2R) * (0.019993 - 0.000101 * T) + Math.sin(3 * M * D2R) * 0.000289;
  const lambda = L0 + C - 0.00569 - 0.00478 * Math.sin((125.04 - 1934.136 * T) * D2R);
  const eps0 = 23 + (26 + (21.448 - T * (46.815 + T * (0.00059 - T * 0.001813))) / 60) / 60;
  const eps = eps0 + 0.00256 * Math.cos((125.04 - 1934.136 * T) * D2R);
  const decl = Math.asin(Math.sin(eps * D2R) * Math.sin(lambda * D2R)) * R2D;
  const y = Math.tan(eps * D2R / 2) ** 2;
  const eot = 4 * R2D * (y * Math.sin(2 * L0 * D2R) - 2 * e * Math.sin(M * D2R) + 4 * e * y * Math.sin(M * D2R) * Math.cos(2 * L0 * D2R) - 0.5 * y * y * Math.sin(4 * L0 * D2R) - 1.25 * e * e * Math.sin(2 * M * D2R));
  const utcMin = ((ms % 86400000) + 86400000) % 86400000 / 60000;
  const lon = wrapLon(-(utcMin + eot - 720) / 4);
  return { lat: decl, lon, declination: decl, eotMinutes: eot };
}
/** unit vector toward the Sun in the Earth-fixed world frame */
export function sunDirection(ms) { const s = subsolarPoint(ms); return latLonToXYZ(s.lat, s.lon); }
/** local mean solar time (hours) at a longitude */
export const localSolarHours = (ms, lon) => ((((ms % 86400000) / 3600000 + lon / 15) % 24) + 24) % 24;
