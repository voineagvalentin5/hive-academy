// What the HUD's shaders share: colour helpers that work like the design's
// script (sRGB in, linear out), the way a design point becomes a point in
// the room, and the end of every fragment shader.

// --- colour, as the design's script does it ---------------------------------------
export const toLinear = (c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
export const srgb = (hex) => [0, 2, 4].map((i) => parseInt(hex.replace('#', '').slice(i, i + 2), 16) / 255);
export const mixSrgb = (a, b, t) => {
  const A = typeof a === 'string' ? srgb(a) : a, B = typeof b === 'string' ? srgb(b) : b;
  const k = Math.min(1, Math.max(0, t));
  return A.map((v, i) => v + (B[i] - v) * k);
};
export const lin = (c, a = 1) => {
  const [r, g, b] = typeof c === 'string' ? srgb(c) : c;
  return [toLinear(r), toLinear(g), toLinear(b), Math.min(1, Math.max(0, a))];
};

// --- the design in the room ---------------------------------------------------------
// A design point (x, y in design units, 100 mockup pixels each; z the layer it
// is drawn on) goes where your eyes see it in the flat design, but at its own
// piece's distance. Every point keeps its direction from your head (that is
// what keeps the composition as designed), so a piece floating nearer is
// smaller, and its layers (glass, rim, lettering) sit one in front of the
// other along that direction: real depth, which is what lets you see parallax
// when you lean and a different image in each eye.
//
//   uDist    metres from your eyes to the piece's glass
//   uPop     metres the piece has come toward you (under the pointer)
//   uK       radians per design unit: how big the HUD looks
//   uRef     the reference distance the design's own scale is given at
//   uCurved  1 wrapped round you (a headset), 0 flat (a screen)
export const MAP_GLSL = /* glsl */`
uniform float uK;
uniform float uRef;
uniform float uDist;
uniform float uPop;
uniform float uCurved;
uniform float uCenterY;
uniform float uDrop;
vec3 hudMap3(vec2 xy, float depthM) {
  float s0 = uRef * uK;
  float r = uDist - uPop - depthM;
  float f = r / uRef;
  float y = ((xy.y - uCenterY) * s0 - uDrop) * f;
  float th = xy.x * uK;
  return mix(vec3(xy.x * s0 * f, y, -r), vec3(sin(th) * r, y, -cos(th) * r), uCurved);
}
// How far toward you each layer of the design stands, in design units: a
// little behind for shadows and veils, glass at the surface, details and rims
// just above it, icons and lettering floating clear of it.
float depthOf(float z) {
  float d = mix(-0.07, 0.0, clamp(z / 0.19, 0.0, 1.0));
  d += mix(0.0, 0.05, clamp((z - 0.19) / 0.08, 0.0, 1.0));
  d += mix(0.0, 0.03, clamp((z - 0.27) / 0.20, 0.0, 1.0));
  d += mix(0.0, 0.04, clamp((z - 0.47) / 0.13, 0.0, 1.0));
  d += mix(0.0, 0.18, clamp((z - 0.60) / 0.10, 0.0, 1.0));
  return d;
}
vec3 hudMap(vec3 p, float popDu) {
  return hudMap3(p.xy, (depthOf(p.z) + popDu) * uDist * uK);
}`;

// The same in JavaScript, for placing things the shaders don't draw (the
// stage, the globe's centre) and for the pointer.
export const DEPTH_KNOTS = [
  [0.19, -0.07, 0.0], // z up to here: from -0.07 to 0
  [0.27, 0.0, 0.05],
  [0.47, 0.05, 0.08],
  [0.60, 0.08, 0.12],
  [0.70, 0.12, 0.30],
];
export function depthOf(z) {
  if (z <= 0) return -0.07;
  let lo = 0;
  for (const [hi, a, b] of DEPTH_KNOTS) {
    if (z <= hi) return a + (b - a) * ((z - lo) / (hi - lo));
    lo = hi;
  }
  return DEPTH_KNOTS.at(-1)[2];
}

// The design blends its glass and glows in linear light; a browser blends
// what it has already turned to sRGB. Raising the alpha by a gamma brings
// the glows back to the design's strength over a dark background.
export const FRAG_END = /* glsl */`
  float a = pow(clamp(alpha, 0.0, 1.0), uAlphaGamma) * uFade; // uFade: how much of its piece is shown (1), down to none (0): the clear view
  if (a < 0.003) discard;
  gl_FragColor = vec4(min(rgb, vec3(1.0)), a);
  #include <colorspace_fragment>
}`;
