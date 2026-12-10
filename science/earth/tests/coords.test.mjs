// node science/earth/tests/coords.test.mjs
import assert from 'node:assert/strict';
import { latLonToXYZ, xyzToLatLon, latLonToUV, distanceKm, distanceToArcKm, pointInRing, subsolarPoint, gmstDeg, wrapLon } from '../core/coords.js';
let n = 0; const ok = (c, m) => { assert.ok(c, m); n++; };
const near = (a, b, tol, m) => ok(Math.abs(a - b) <= tol, `${m}: ${a} vs ${b} (tol ${tol})`);
// axes (shared with Ocean Atlas ll())
const v = (lat, lon) => latLonToXYZ(lat, lon);
near(v(0, 0)[0], 1, 1e-12, 'lat0 lon0 -> +X'); near(v(90, 33)[1], 1, 1e-12, 'north pole -> +Y'); near(v(0, 90)[2], -1, 1e-12, '90E -> -Z'); near(v(0, -90)[2], 1, 1e-12, '90W -> +Z');
near(v(0, 180)[0], -1, 1e-12, 'antimeridian -> -X'); near(v(-90, 0)[1], -1, 1e-12, 'south pole -> -Y');
// known cities round trip and texture UV
const CITIES = { Detroit: [42.3314, -83.0458], Constanta: [44.1598, 28.6348], Tokyo: [35.6762, 139.6503], Sydney: [-33.8688, 151.2093], Quito: [-0.1807, -78.4678], Reykjavik: [64.1466, -21.9426], Suva: [-18.1248, 178.4501], Honolulu: [21.3069, -157.8583] };
for (const [name, [la, lo]] of Object.entries(CITIES)) {
  const p = latLonToXYZ(la, lo, 1.37); const q = xyzToLatLon(...p);
  near(q.lat, la, 1e-9, name + ' lat round trip'); near(q.lon, lo, 1e-9, name + ' lon round trip'); near(q.r, 1.37, 1e-12, name + ' radius');
  // the same point via three.js SphereGeometry's UV convention: x=-cos(phi)sin(theta), y=cos(theta), z=sin(phi)sin(theta), phi=u*2pi, theta=(1-v)*pi
  const [u, vv] = latLonToUV(la, lo), phi = u * 2 * Math.PI, th = (1 - vv) * Math.PI;
  const s = [-Math.cos(phi) * Math.sin(th), Math.cos(th), Math.sin(phi) * Math.sin(th)], w = latLonToXYZ(la, lo);
  for (let k = 0; k < 3; k++) near(s[k], w[k], 1e-9, name + ' sphere-UV texel matches world axis ' + k);
}
near(distanceKm(...CITIES.Detroit, ...CITIES.Tokyo), 10300, 120, 'Detroit-Tokyo great circle');
near(distanceKm(51.5007, -0.1246, 40.6892, -74.0445), 5575, 20, 'London-New York great circle');
near(distanceToArcKm(0, 10, -10, 0, 10, 0), 1111.9, 2, 'distance to meridian arc');
near(distanceToArcKm(20, 0, -10, 0, 10, 0), 1111.9, 2, 'distance to arc endpoint');
near(wrapLon(190), -170, 1e-12, 'wrapLon');
// polygon test across the antimeridian (Fiji-ish box)
const box = [-15, 175, -15, -175, -20, -175, -20, 175];
ok(pointInRing(-18, 179, box) && pointInRing(-18, -179, box) && !pointInRing(-18, 170, box), 'antimeridian polygon');
// astronomy: equinox / solstice subsolar points, sidereal time
const eq = subsolarPoint(Date.UTC(2026, 2, 20, 14, 46)); near(eq.lat, 0, 0.05, 'March 2026 equinox declination');
const js = subsolarPoint(Date.UTC(2026, 5, 21, 12, 0)); near(js.lat, 23.44, 0.05, 'June solstice declination'); near(js.lon, 0.43, 0.1, 'June solstice 12:00 UTC subsolar lon (EoT ~-1.7 min, Sun still east of Greenwich)');
const ds = subsolarPoint(Date.UTC(2026, 11, 21, 12, 0)); near(ds.lat, -23.44, 0.05, 'December solstice declination'); near(ds.lon, -0.5, 0.1, 'Dec solstice 12:00 UTC subsolar lon (EoT ~+2 min, Sun already west)');
const nov = subsolarPoint(Date.UTC(2026, 10, 3, 12, 0)); near(nov.eotMinutes, 16.4, 0.3, 'early-November equation of time');
near(gmstDeg(Date.UTC(2000, 0, 1, 12, 0)), 280.46, 0.01, 'GMST at J2000.0');
console.log(`coords: ${n} assertions passed`);
