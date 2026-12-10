// Physically based single scattering (Rayleigh + Mie, Chapman-function sun transmittance, soft planet shadow).
// Ported from the Skyborne web preview (src/atmosphere.js, Codex Hive Labs) to planet-centred kilometres, so an
// orbital camera keeps float precision; ray/sphere tests use |o x d| (no b*b - c cancellation).
export const ATMO = { PR: 6371.0, PA: 6471.0, HR: 8.0, HM: 1.2, BR: [5.8e-3, 13.5e-3, 33.1e-3], BM: 21e-3, BMX: 23.3e-3, SUN_I: 20.0 };
const f = (v) => v.toFixed(6);
export const SCATTER_GLSL = `
#define PR ${ATMO.PR.toFixed(1)}
#define PA ${ATMO.PA.toFixed(1)}
const vec3 BR = vec3(${ATMO.BR.map(f).join(',')});
const float BM = ${f(ATMO.BM)}; const float BMX = ${f(ATMO.BMX)};
const float HR = ${ATMO.HR.toFixed(2)}; const float HM = ${ATMO.HM.toFixed(2)};
float chap(float X, float h, float mu){ float c = sqrt(X + h);
  if (mu >= 0.0) return c / (c * mu + 1.0) * exp(-h);
  float x0 = sqrt(max(1.0 - mu * mu, 0.0)) * (X + h); float c0 = sqrt(x0);
  return max(2.0 * c0 * exp(min(X - x0, 60.0)) - c / (1.0 - c * mu) * exp(-h), 0.0); }
vec3 sunT(float r, float h, float mu){
  vec3 t = exp(-(BR * HR * chap(PR / HR, h / HR, mu) + BMX * HM * chap(PR / HM, h / HM, mu)));
  if (mu < 0.0) { float th = r * sqrt(max(1.0 - mu * mu, 0.0)) - PR; t *= smoothstep(-0.6, 0.4, th); }
  return t; }
float phR(float mu){ return 0.0596831 * (1.0 + mu * mu); }
float phM(float mu, float g){ float g2 = g * g; return 0.1193662 * (1.0 - g2) * (1.0 + mu * mu) / ((2.0 + g2) * pow(max(1.0 + g2 - 2.0 * g * mu, 1e-4), 1.5)); }
// o: camera (km, planet centred); d: unit view ray; s: unit sun dir; tMax: stop distance (km). L: in-scattered radiance, T: transmittance.
void scatter(vec3 o, vec3 d, vec3 s, float tMax, float sunI, out vec3 L, out vec3 T){
  L = vec3(0.0); T = vec3(1.0);
  float b = dot(o, d); vec3 cx = cross(o, d); float perp2 = dot(cx, cx);
  float dA = PA * PA - perp2; float oo = dot(o, o);
  if (dA <= 0.0 || (oo > PA * PA && b > 0.0)) return;
  float sq = sqrt(dA); float t0 = oo > PA * PA ? max(0.0, -b - sq) : 0.0; float t1 = -b + sq;
  float dP = PR * PR - perp2; if (b < 0.0 && dP > 0.0) t1 = min(t1, -b - sqrt(dP));
  t1 = min(t1, tMax);
  float len = max(t1 - t0, 0.0); if (len <= 0.0) return;
  float mu = dot(d, s);
  vec3 aR = vec3(0.0), aM = vec3(0.0); float oR = 0.0, oM = 0.0;
  for (int i = 0; i < ASTEPS; i++) {
    float fi = (float(i) + 0.5) / float(ASTEPS); float t = t0 + len * fi * fi; float dt = len * 2.0 * fi / float(ASTEPS);
    vec3 p = o + d * t; float r = length(p); float h = max(r - PR, 0.0);
    float dR = exp(-h / HR) * dt, dM = exp(-h / HM) * dt;
    vec3 tv = exp(-(BR * (oR + 0.5 * dR) + BMX * (oM + 0.5 * dM)));
    vec3 ts = sunT(r, h, dot(p, s) / r);
    aR += tv * ts * dR; aM += tv * ts * dM; oR += dR; oM += dM;
  }
  L = sunI * (aR * BR * phR(mu) + aM * BM * phM(mu, 0.76)) + sunI * aR * BR * 0.025;
  T = exp(-(BR * oR + BMX * oM));
}
`;
/** CPU mirror: sun transmittance (rgb) for a point at height hKm with local sun cosine mu */
export function sunTransmittanceJS(hKm, mu) {
  const { PR, HR, HM, BR, BMX } = ATMO;
  const chap = (X, h, m) => { const c = Math.sqrt(X + h); if (m >= 0) return c / (c * m + 1) * Math.exp(-h); const x0 = Math.sqrt(Math.max(1 - m * m, 0)) * (X + h); return Math.max(2 * Math.sqrt(x0) * Math.exp(Math.min(X - x0, 60)) - c / (1 - c * m) * Math.exp(-h), 0); };
  const cr = chap(PR / HR, hKm / HR, mu) * HR, cm = chap(PR / HM, hKm / HM, mu) * HM;
  return BR.map((b) => Math.exp(-(b * cr + BMX * cm)));
}
