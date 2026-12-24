// The HUD's globe, in real 3D. The design draws a glass ball with a dotted
// map, a glowing pad under it, an orbit round it and a spark: flat, as a
// picture. Here every part of it is where it would be in the room: the
// continents are small discs on a true sphere (so each eye sees them from its
// own side), the pad lies flat under the ball, the orbit ring is tilted round
// it and a spark travels it, passing behind the glass and in front of it.
//
// Sizes, places and colours come from the design (export_hud.py reads the
// pad, rings, orbit and lights off the design's own objects), so editing
// hud_build.py moves them.
//
// The globe's own frame: x to its right, y up, z toward you. `place()` puts
// that frame in the room; everything below is in units of the ball's radius.

import * as THREE from 'three';
import { FRAG_END, lin, mixSrgb } from './hud-common.js';

const GOLD_DIM = '#9C7A45';
const GOLD_HOT = '#FFDC8C';
const GOLD_WHITE = '#FFF4D2';
const rad = THREE.MathUtils.degToRad;

const FRAME = /* glsl */`
uniform vec3 uC;
uniform mat3 uB;
uniform float uRw;
uniform float uPx;
uniform vec3 uEye;
vec3 gworld(vec3 local) { return uC + uB * (local * uRw); }`;

// The gold the design paints its rims with, by how bright a spot is: [sRGB colour, alpha].
function rimPaint(base, spots, a, alphaMul = 1) {
  let b = base;
  for (const [at, width, extra] of spots) {
    const d = Math.atan2(Math.sin(a - at), Math.cos(a - at));
    b += extra * Math.exp(-((d / width) ** 2));
  }
  if (b <= 1) return [mixSrgb(GOLD_DIM, GOLD_HOT, Math.max(0, (b - 0.2) / 0.8)), alphaMul * Math.min(1, 0.38 + 0.62 * b)];
  return [mixSrgb(GOLD_HOT, GOLD_WHITE, b - 1), alphaMul];
}

export function createGlobe3d({ layout, land, uniforms, order, fade = { value: 1 }, lite = false }) {
  const G = layout;
  const R = G.r; // the ball's radius in mockup pixels: 1 in the globe's own units
  const px = (v) => v / R; // mockup pixels to the ball's units
  const group = new THREE.Group();
  group.name = 'academy-globe';

  // --- what every part shares ---------------------------------------------------------
  const F = {
    uC: { value: new THREE.Vector3() },
    uB: { value: new THREE.Matrix3() },
    uRw: { value: 0.12 },
    uPx: { value: 0.0012 }, // metres per mockup pixel
    uEye: { value: new THREE.Vector3() },
    uAlphaGamma: uniforms.uAlphaGamma,
    uFade: fade, // the HUD's clear view fades the globe with the rest of its piece
  };
  const uSpin = { value: new THREE.Matrix3() };
  const base = { transparent: true, depthWrite: false, forceSinglePass: true };
  const add = (mesh, seq) => {
    mesh.frustumCulled = false;
    mesh.renderOrder = order(seq);
    group.add(mesh);
    return mesh;
  };
  const tail = (name) => /* glsl */`
    uniform float uAlphaGamma;
    uniform float uFade;
    varying vec4 vColor;
    void main() {
      vec3 rgb = vColor.rgb;
      float alpha = vColor.a;
    ${FRAG_END}`.replace('void main() {', `void main() { // ${name}`);

  // --- flat-coloured ribbons, discs and glows lying in the globe's frame ------------------
  // One geometry builder and one shader: points in the ball's units, a
  // sideways offset in pixels, expanded across the line as seen from your
  // eye so a stroke keeps its width wherever you look from.
  const staticMaterial = new THREE.ShaderMaterial({
    ...base,
    vertexColors: true,
    side: THREE.DoubleSide,
    uniforms: F,
    vertexShader: /* glsl */`${FRAME}
      attribute vec3 along;
      attribute float off;
      varying vec4 vColor;
      void main() {
        vec3 W = gworld(position);
        vec3 V = normalize(uEye - W);
        vec3 n = cross(normalize(uB * along), V);
        float l = length(n);
        W += (l > 1e-5 ? n / l : vec3(0.0, 1.0, 0.0)) * off * uPx;
        vColor = color;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(W, 1.0);
      }`,
    fragmentShader: tail('static'),
  });
  class Buffer {
    constructor() { this.pos = []; this.along = []; this.off = []; this.col = []; this.idx = []; }
    vertex(p, t, o, c) {
      this.pos.push(p.x, p.y, p.z);
      this.along.push(t.x, t.y, t.z);
      this.off.push(o);
      this.col.push(...c);
      return this.pos.length / 3 - 1;
    }
    mesh(seq, material = staticMaterial) {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
      g.setAttribute('along', new THREE.Float32BufferAttribute(this.along, 3));
      g.setAttribute('off', new THREE.Float32BufferAttribute(this.off, 1));
      g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 4));
      g.setIndex(this.idx);
      return add(new THREE.Mesh(g, material), seq);
    }
  }
  const X = new THREE.Vector3(1, 0, 0);
  // A stroke along a path (points in the ball's units): a core line and a glow
  // under it, the way the design's stroke() draws them. paint(i, t) -> [rgb, alpha].
  function stroke(buffer, points, closed, { width, glow = null, taper = 0, paint }) {
    const n = points.length;
    const len = [0];
    for (let i = 1; i < n; i++) len.push(len[i - 1] + points[i].distanceTo(points[i - 1]));
    const total = len[n - 1] * R; // in mockup pixels
    const fade = (i) => {
      if (closed || taper <= 0) return 1;
      const t = Math.min(1, Math.max(0, Math.min(len[i] * R / taper, (total - len[i] * R) / taper)));
      return t * t * (3 - 2 * t);
    };
    const tangent = (i) => {
      const a = points[closed ? (i - 1 + n) % n : Math.max(0, i - 1)];
      const b = points[closed ? (i + 1) % n : Math.min(n - 1, i + 1)];
      return b.clone().sub(a).normalize();
    };
    const ribbon = (rows) => {
      const first = buffer.pos.length / 3;
      const tans = points.map((_, i) => tangent(i));
      for (const [offset, colour] of rows) {
        for (let i = 0; i < n; i++) buffer.vertex(points[i], tans[i], offset(i), colour(i));
      }
      for (let r = 0; r < rows.length - 1; r++) {
        for (let i = 0; i < (closed ? n : n - 1); i++) {
          const j = (i + 1) % n;
          const a = first + r * n + i, b = first + r * n + j, c = first + (r + 1) * n + j, d = first + (r + 1) * n + i;
          buffer.idx.push(a, b, c, a, c, d);
        }
      }
    };
    if (glow) {
      const g = glow[0] * 0.8, ga = glow[1] * 0.78;
      const c = (k) => (i) => {
        const [rgb, a] = paint(i);
        const gc = mixSrgb(rgb, '#F0A530', 0.45);
        return lin(gc, ga * k * fade(i) * Math.min(1, a * 1.15));
      };
      ribbon([[() => -g, c(0)], [() => -g * 0.5, c(0.22)], [() => -g * 0.18, c(0.75)], [() => 0, c(1)],
        [() => g * 0.18, c(0.75)], [() => g * 0.5, c(0.22)], [() => g, c(0)]]);
    }
    const half = (i) => width * 0.5 * (0.35 + 0.65 * fade(i));
    const c = (k) => (i) => { const [rgb, a] = paint(i); return lin(rgb, a * fade(i) * k); };
    ribbon([[(i) => -half(i) - 0.55, c(0)], [(i) => -half(i) + 0.2, c(1)], [(i) => half(i) - 0.2, c(1)], [(i) => half(i) + 0.55, c(0)]]);
  }
  // A soft round glow: a billboard at a point, the design's glow_dot.
  const glowMaterial = new THREE.ShaderMaterial({
    ...base,
    vertexColors: true,
    side: THREE.DoubleSide,
    uniforms: { ...F, uAt: { value: new THREE.Vector3() }, uOcclude: { value: 0 } },
    vertexShader: /* glsl */`${FRAME}
      attribute vec2 corner;
      attribute float size;
      uniform vec3 uAt;
      uniform float uOcclude;
      varying vec4 vColor;
      void main() {
        vec3 W0 = gworld(position + uAt);
        vec3 V = normalize(uEye - W0);
        vec3 R = normalize(cross(vec3(0.0, 1.0, 0.0), V));
        vec3 W = W0 + (R * corner.x + cross(V, R) * corner.y) * size * uPx;
        float seen = 1.0;
        if (uOcclude > 0.5) {
          vec3 to = W0 - uEye;
          float dl = length(to);
          vec3 dir = to / dl;
          vec3 L = uC - uEye;
          float tca = dot(L, dir);
          if (tca > 0.0 && tca < dl && dot(L, L) - tca * tca < uRw * uRw * 0.98) seen = 0.3;
        }
        vColor = vec4(color.rgb, color.a * seen);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(W, 1.0);
      }`,
    fragmentShader: tail('glow'),
  });
  function glow(seq, at, radiusPx, colour, alpha, { occlude = false } = {}) {
    const K = 28;
    const pos = [], corner = [], col = [], size = [], idx = [];
    const vertex = (cx, cy, c) => { pos.push(at.x, at.y, at.z); corner.push(cx, cy); col.push(...c); size.push(radiusPx); };
    vertex(0, 0, lin(GOLD_WHITE, alpha));
    for (let i = 0; i < K; i++) vertex(Math.cos((i / K) * Math.PI * 2) * 0.35, Math.sin((i / K) * Math.PI * 2) * 0.35, lin(colour, alpha * 0.55));
    for (let i = 0; i < K; i++) vertex(Math.cos((i / K) * Math.PI * 2), Math.sin((i / K) * Math.PI * 2), lin(colour, 0));
    for (let i = 0; i < K; i++) {
      const j = (i + 1) % K;
      idx.push(0, 1 + i, 1 + j, 1 + i, 1 + K + i, 1 + K + j, 1 + i, 1 + K + j, 1 + j);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('corner', new THREE.Float32BufferAttribute(corner, 2));
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 4));
    g.setAttribute('size', new THREE.Float32BufferAttribute(size, 1));
    g.setIndex(idx);
    const material = glowMaterial.clone();
    material.uniforms = { ...F, uAt: { value: new THREE.Vector3() }, uOcclude: { value: occlude ? 1 : 0 } };
    const mesh = add(new THREE.Mesh(g, material), seq);
    return mesh;
  }

  // --- the glass ball --------------------------------------------------------------------
  // The design shades its disc from the middle (grey) to the edge (pale gold,
  // more opaque), with the lower part warmed by the light under it. Here that
  // is by how side-on each point of the sphere is to you, and which way it
  // faces: the same picture from the front, and a ball from anywhere else.
  const [cr, cg, cb] = lin('#6B6C6E');
  const [rr, rg, rb] = lin('#BCA57C');
  const [gr, gg, gb] = lin('#E2B561');
  const [lr, lg, lb] = lin(GOLD_DIM);
  const [hr, hg, hb] = lin(GOLD_HOT);
  const body = new THREE.Mesh(new THREE.SphereGeometry(1, lite ? 28 : 72, lite ? 20 : 54), new THREE.ShaderMaterial({
    ...base,
    side: THREE.FrontSide,
    uniforms: { ...F, uCore: { value: new THREE.Vector3(cr, cg, cb) }, uPale: { value: new THREE.Vector3(rr, rg, rb) },
      uWarm: { value: new THREE.Vector3(gr, gg, gb) }, uLimbA: { value: new THREE.Vector3(lr, lg, lb) }, uLimbB: { value: new THREE.Vector3(hr, hg, hb) } },
    vertexShader: /* glsl */`${FRAME}
      varying vec3 vN;
      varying vec3 vV;
      void main() {
        vec3 W = gworld(position);
        vN = normalize(uB * position);
        vV = normalize(uEye - W);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(W, 1.0);
      }`,
    fragmentShader: /* glsl */`
      uniform vec3 uCore, uPale, uWarm, uLimbA, uLimbB;
      uniform float uAlphaGamma;
      uniform float uFade;
      varying vec3 vN;
      varying vec3 vV;
      void main() {
        vec3 N = normalize(vN);
        float c = clamp(dot(N, normalize(vV)), 0.0, 1.0);
        float share = sqrt(max(0.0, 1.0 - c * c));
        vec3 rgb = mix(uCore, uPale, pow(share, 3.0));
        float low = clamp((-N.y * ${R.toFixed(1)} - 30.0) / 66.0, 0.0, 1.0);
        rgb = mix(rgb, uWarm, low * low * 0.75);
        float alpha = 0.50 + 0.30 * pow(share, 6.0);
        float limb = smoothstep(0.93, 0.995, share);
        float glowLow = clamp(0.5 - N.y * 0.5, 0.0, 1.0);
        rgb = mix(rgb, mix(uLimbA, uLimbB, 0.35 + 0.65 * glowLow), limb);
        alpha = max(alpha, limb * 0.85);
      ${FRAG_END}`,
  }));
  add(body, 4);
  // The glow just outside the limb, a ring in a plane facing you.
  // A lite globe keeps the lit glass and skips this extra veil.
  if (!lite) {
  const halo = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
    ...base,
    side: THREE.DoubleSide,
    uniforms: { ...F, uHot: { value: new THREE.Vector3(...lin('#FFB23A', 1).slice(0, 3)) } },
    vertexShader: /* glsl */`${FRAME}
      varying vec2 vUv;
      void main() {
        vUv = uv * 2.0 - 1.0;
        vec3 V = normalize(uEye - uC);
        vec3 R = normalize(cross(vec3(0.0, 1.0, 0.0), V));
        vec3 W = uC + (R * position.x + cross(V, R) * position.y) * uRw * 1.5;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(W, 1.0);
      }`,
    fragmentShader: /* glsl */`
      uniform vec3 uHot;
      uniform float uAlphaGamma;
      uniform float uFade;
      varying vec2 vUv;
      void main() {
        float rho = length(vUv) * 1.5;
        float below = clamp(0.5 - vUv.y / max(length(vUv), 1e-4) * 0.5, 0.0, 1.0);
        float ring = exp(-pow((rho - 1.0) / 0.035, 2.0));
        float soft = exp(-pow(max(0.0, rho - 1.0) / 0.13, 2.0)) * step(1.0, rho);
        vec3 rgb = mix(vec3(0.62, 0.40, 0.14), vec3(1.0, 0.86, 0.55), 0.35 + 0.65 * below);
        float alpha = ring * (0.45 + 0.5 * below) + soft * 0.30 * (0.4 + 0.6 * below);
      ${FRAG_END}`,
  }));
  add(halo, 8);
  }

  // --- its graticule: a line every 15 degrees, brighter toward the light below -----------
  if (!lite) {
    const runs = [];
    for (let lon = -180; lon < 180; lon += 15) { const r = []; for (let la = -87; la <= 87; la += 3) r.push([la, lon]); runs.push(r); }
    for (let la = -75; la <= 75; la += 15) { const r = []; for (let lon = -180; lon <= 180; lon += 3) r.push([la, lon]); runs.push(r); }
    const unit = (la, lo) => { const p = rad(la), l = rad(lo); return [Math.cos(p) * Math.sin(l), Math.sin(p), Math.cos(p) * Math.cos(l)]; };
    const aP = [], aT = [], aRow = [], idx = [];
    for (const r of runs) {
      const first = aRow.length;
      const m = r.length;
      for (let row = 0; row < 4; row++) {
        for (let i = 0; i < m; i++) {
          aP.push(...unit(...r[i]));
          const a = unit(...r[Math.max(0, i - 1)]), b = unit(...r[Math.min(m - 1, i + 1)]);
          aT.push(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
          aRow.push(row);
        }
      }
      for (let row = 0; row < 3; row++) {
        for (let i = 0; i < m - 1; i++) {
          const p = first + row * m + i, q = first + (row + 1) * m + i;
          idx.push(p, p + 1, q + 1, p, q + 1, q);
        }
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(aP, 3));
    g.setAttribute('along', new THREE.Float32BufferAttribute(aT, 3));
    g.setAttribute('row', new THREE.Float32BufferAttribute(aRow, 1));
    g.setIndex(idx);
    const mat = new THREE.ShaderMaterial({
      ...base,
      side: THREE.DoubleSide,
      uniforms: { ...F, uSpin, uDim: { value: new THREE.Vector3(...lin(GOLD_DIM).slice(0, 3)) }, uHot: { value: new THREE.Vector3(...lin(GOLD_HOT).slice(0, 3)) } },
      vertexShader: /* glsl */`${FRAME}
        attribute vec3 along;
        attribute float row;
        uniform mat3 uSpin;
        uniform vec3 uDim;
        uniform vec3 uHot;
        varying vec4 vColor;
        void main() {
          vec3 P = uSpin * position;
          vec3 W = gworld(P * 1.002);
          vec3 N = normalize(uB * P);
          vec3 V = normalize(uEye - W);
          float c = dot(N, V);
          vec3 n = cross(normalize(uB * (uSpin * along)), V);
          float l = length(n);
          float h = 0.425;
          float o = row < 0.5 ? -(h + 0.55) : row < 1.5 ? -(h - 0.2) : row < 2.5 ? (h - 0.2) : (h + 0.55);
          float edge = (row > 0.5 && row < 2.5) ? 1.0 : 0.0;
          W += (l > 1e-5 ? n / l : vec3(0.0, 1.0, 0.0)) * o * uPx;
          // brighter toward the light under the ball
          vec3 Lw = normalize(uB * vec3(0.0, -1.0, 0.25));
          float spot = exp(-dot(N - Lw, N - Lw) / 0.30);
          float b = 0.42 + 0.8 * spot;
          vec3 rgb = b <= 1.0 ? mix(uDim, uHot, clamp((b - 0.2) / 0.8, 0.0, 1.0)) : uHot;
          float a = 0.55 * min(1.0, 0.38 + 0.62 * b) * edge * step(0.02, c) * min(1.0, c * 6.0);
          vColor = vec4(rgb, a);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(W, 1.0);
        }`,
      fragmentShader: tail('grid'),
    });
    add(new THREE.Mesh(g, mat), 5);
  }

  // --- the continents: a disc for each, on the true sphere ----------------------------------
  const dotMaterial = (scale = { value: 1 }) => new THREE.ShaderMaterial({
    ...base,
    vertexColors: true,
    side: THREE.DoubleSide,
    uniforms: { ...F, uSpin, uScale: scale },
    vertexShader: /* glsl */`${FRAME}
      attribute vec3 centre;
      attribute vec2 corner;
      attribute float size;
      uniform mat3 uSpin;
      uniform float uScale;
      varying vec4 vColor;
      void main() {
        vec3 P = uSpin * centre;
        vec3 W = gworld(P);
        vec3 V = normalize(uEye - W);
        float c = dot(normalize(uB * P), V);
        if (c < 0.03) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
        vec3 R = normalize(cross(vec3(0.0, 1.0, 0.0), V));
        W += (R * corner.x + cross(V, R) * corner.y) * size * uScale * uPx * (0.55 + 0.45 * c);
        vColor = vec4(color.rgb, color.a * (0.35 + 0.65 * min(1.0, c * 2.2)));
        gl_Position = projectionMatrix * modelViewMatrix * vec4(W, 1.0);
      }`,
    fragmentShader: tail('dots'),
  });
  {
    const centre = land.geometry.getAttribute('position');
    const colour = land.geometry.getAttribute('color');
    const size = land.geometry.getAttribute('_size');
    const step = lite ? 24 : 1;
    const srcN = centre.count;
    const n = Math.ceil(srcN / step), K = 6, V = K + 1;
    const aCentre = new Float32Array(n * V * 3), aCorner = new Float32Array(n * V * 2);
    const aColor = new Float32Array(n * V * 4), aSize = new Float32Array(n * V);
    const idx = new Uint32Array(n * K * 3);
    for (let i = 0; i < n; i++) {
      const s = Math.min(srcN - 1, i * step);
      for (let k = 0; k < V; k++) {
        const v = i * V + k;
        aCentre.set([centre.getX(s), centre.getY(s), centre.getZ(s)], v * 3);
        if (k) aCorner.set([Math.cos(((k - 1) * Math.PI) / 3), Math.sin(((k - 1) * Math.PI) / 3)], v * 2);
        aColor.set([colour.getX(s), colour.getY(s), colour.getZ(s), colour.getW(s)], v * 4);
        aSize[v] = size.getX(s) * (lite ? 1.85 : 1);
      }
      for (let k = 0; k < K; k++) idx.set([i * V, i * V + 1 + k, i * V + 1 + ((k + 1) % K)], (i * K + k) * 3);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * V * 3), 3));
    g.setAttribute('centre', new THREE.BufferAttribute(aCentre, 3));
    g.setAttribute('corner', new THREE.BufferAttribute(aCorner, 2));
    g.setAttribute('color', new THREE.BufferAttribute(aColor, 4));
    g.setAttribute('size', new THREE.BufferAttribute(aSize, 1));
    g.setIndex(new THREE.BufferAttribute(idx, 1));
    add(new THREE.Mesh(g, dotMaterial()), 6);
  }
  // The pin: where you are, a bright dot in a pulsing glow, on the sphere.
  const pinScale = { value: 1 };
  const pin = (() => {
    const K = 24;
    const pos = [], centre = [], corner = [], color = [], size = [], idx = [];
    const disc = (r, rings) => {
      const first = centre.length / 3;
      for (const [k, cs, col] of rings) {
        for (let i = 0; i < (k ? K : 1); i++) {
          centre.push(0, 0, 1);
          pos.push(0, 0, 0);
          corner.push(k ? Math.cos((i / K) * Math.PI * 2) * cs : 0, k ? Math.sin((i / K) * Math.PI * 2) * cs : 0);
          color.push(...col);
          size.push(r);
        }
      }
      for (let i = 0; i < K; i++) idx.push(first, first + 1 + i, first + 1 + ((i + 1) % K));
      if (rings.length > 2) {
        for (let i = 0; i < K; i++) {
          const a = first + 1 + i, b = first + 1 + ((i + 1) % K);
          idx.push(a, a + K, b + K, a, b + K, b);
        }
      }
    };
    disc(14, [[0, 0, lin(GOLD_WHITE, 0.9)], [1, 0.35, lin('#FFB23A', 0.55)], [1, 1, lin('#FFB23A', 0)]]);
    disc(3.4, [[0, 0, lin('#FFF7E4', 1)], [1, 1, lin('#FFF4D2', 1)]]);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('centre', new THREE.Float32BufferAttribute(centre, 3));
    g.setAttribute('corner', new THREE.Float32BufferAttribute(corner, 2));
    g.setAttribute('color', new THREE.Float32BufferAttribute(color, 4));
    g.setAttribute('size', new THREE.Float32BufferAttribute(size, 1));
    g.setIndex(idx);
    const mesh = add(new THREE.Mesh(g, dotMaterial(pinScale)), 7);
    mesh.visible = false;
    return mesh;
  })();

  // --- the hologram pad: flat under the ball, with its two rings and its light ---------------
  const padY = -px(G.plate.cy - G.cy); // below the ball's middle, in the ball's units
  const padR = px(G.plate.rx);
  const circle = (radius, y, n = 128, a0 = 0, a1 = Math.PI * 2) => {
    const pts = [];
    const closed = a1 - a0 >= Math.PI * 2 - 1e-6;
    const m = closed ? n : n + 1;
    for (let i = 0; i < m; i++) {
      const a = a0 + ((a1 - a0) * i) / n;
      pts.push(new THREE.Vector3(Math.cos(a) * radius, y, -Math.sin(a) * radius)); // a = 270 deg is the side toward you
    }
    return pts;
  };
  {
    // The plate: its edge pale, then slate, in the design's own bands.
    const b = new Buffer();
    const n = lite ? 40 : 96;
    const up = new THREE.Vector3(0, 1, 0);
    const bands = [[0, lin('#BCA77D', 0.62)], [4, lin('#5C574D', 0.55)], [12, lin('#3D4049', 0.62)], [Infinity, lin('#3D4049', 0.62)]];
    const rings = [[1, bands[0][1]], [1 - 4 / G.plate.rx, bands[1][1]], [1 - 12 / G.plate.rx, bands[2][1]], [0, bands[3][1]]];
    const first = [];
    for (const [t, c] of rings) {
      first.push(b.pos.length / 3);
      for (let i = 0; i < (t === 0 ? 1 : n); i++) {
        const a = (i / n) * Math.PI * 2;
        b.vertex(new THREE.Vector3(Math.cos(a) * padR * t, padY, -Math.sin(a) * padR * t), up, 0, c);
      }
    }
    for (let r = 0; r < 2; r++) {
      for (let i = 0; i < n; i++) {
        const j = (i + 1) % n;
        const p = first[r] + i, q = first[r] + j, s = first[r + 1] + j, t = first[r + 1] + i;
        b.idx.push(p, q, s, p, s, t);
      }
    }
    for (let i = 0; i < n; i++) b.idx.push(first[2] + i, first[2] + ((i + 1) % n), first[3]);
    b.mesh(1);
    const edge = new Buffer();
    const ringN = lite ? 40 : 128;
    stroke(edge, circle(padR, padY, ringN), true, {
      width: 1.8, glow: lite ? null : [8, 0.3],
      paint: (i) => { const a = (i / ringN) * Math.PI * 2; return rimPaint(0.56, [[1.5 * Math.PI, 0.51, 1.1], [Math.PI, 0.39, 0.5], [0, 0.39, 0.5]], a); },
    });
    G.rings.forEach((ring, k) => {
      stroke(edge, circle(px(ring.rx), padY + 0.015 * (k + 1), ringN), true, {
        width: ring.width, glow: lite ? null : [8, 0.34],
        paint: (i) => rimPaint(0.8, [[1.5 * Math.PI, 34 / ring.rx, 0.75]], (i / ringN) * Math.PI * 2),
      });
    });
    edge.mesh(2);
  }
  if (!lite) {
    glow(3, new THREE.Vector3(px(G.padLight.x - G.cx), padY + 0.1, 0), G.padLight.r, '#FFB031', 0.6);
    glow(3, new THREE.Vector3(px(G.baseLight.x - G.cx), -px(G.baseLight.y - G.cy), 0.3), G.baseLight.r, '#FFB23A', 0.62);
  }

  // --- its orbit: a ring tilted round it, and a spark that travels it ---------------------------
  const O = G.orbit;
  const orbitR = px(O.rx);
  const q = O.ry / O.rx; // how thin the ring looks from the front
  const roll = rad(O.rot);
  const e1 = new THREE.Vector3(Math.cos(roll), Math.sin(roll), 0);
  // the second axis of the ring: its picture-plane part is the thin side of the ellipse, and its far half leans away from you
  const e2 = new THREE.Vector3(-Math.sin(roll) * q, Math.cos(roll) * q, -Math.sqrt(1 - q * q));
  const orbitAt = (a, out = new THREE.Vector3()) => out.copy(e1).multiplyScalar(Math.cos(a) * orbitR).addScaledVector(e2, Math.sin(a) * orbitR)
    .add(new THREE.Vector3(px(O.cx - G.cx), -px(O.cy - G.cy), 0));
  const arcN = lite ? 40 : 96;
  const arc = (a0, a1, n = arcN) => { const pts = []; for (let i = 0; i <= n; i++) pts.push(orbitAt(a0 + ((a1 - a0) * i) / n)); return pts; };
  {
    const back = new Buffer();
    stroke(back, arc(rad(8), rad(172)), false, { width: 0.9, taper: 12, paint: () => rimPaint(0.36, [], 0, 0.45) });
    back.mesh(0);
    const front = new Buffer();
    stroke(front, arc(rad(176), rad(364)), false, {
      width: 1.7, glow: lite ? null : [6, 0.26], taper: 8,
      paint: (i) => rimPaint(0.62, [[rad(305.6), 0.51, 0.4], [rad(207.4), 0.26, 0.35]], rad(176) + ((rad(364) - rad(176)) * i) / arcN, 0.95),
    });
    front.mesh(9);
  }
  const spark = glow(10, new THREE.Vector3(), 8, '#FFB43C', 0.95, { occlude: true });
  const sparkAngle = { a: rad(O.spark) };

  // --- placing it, turning it, finding it -----------------------------------------------------
  const m4 = new THREE.Matrix4();
  const m4b = new THREE.Matrix4();
  const lat0 = rad(G.lat0);
  let lon = G.lon0;
  const spin = () => {
    m4.makeRotationX(lat0).multiply(m4b.makeRotationY(-rad(lon)));
    uSpin.value.setFromMatrix4(m4);
  };
  spin();
  const globe3d = {
    group,
    // centre in the HUD's space, the frame's three axes there, radius in metres
    place(center, right, up, toward, radius) {
      F.uC.value.copy(center);
      F.uB.value.set(right.x, up.x, toward.x, right.y, up.y, toward.y, right.z, up.z, toward.z);
      F.uRw.value = radius;
      F.uPx.value = radius / R;
    },
    setLongitude(deg) { lon = deg; spin(); },
    get longitude() { return lon; },
    // a place on the ball: lat, lon in degrees (the pin sits on the turning ball)
    setPin(position) {
      pin.visible = Boolean(position);
      if (!position) return;
      const attr = pin.geometry.getAttribute('centre');
      for (let i = 0; i < attr.count; i++) attr.setXYZ(i, ...position);
      attr.needsUpdate = true;
    },
    update(dt, time, eye) {
      F.uEye.value.copy(eye);
      pinScale.value = 1 + 0.25 * Math.sin(time * 4);
      sparkAngle.a += dt * 0.55;
      const at = orbitAt(sparkAngle.a);
      spark.material.uniforms.uAt.value.copy(at);
    },
    // where a ray first meets the ball (a little generously, to be easy to point at)
    hit(origin, direction) {
      const L = F.uC.value.clone().sub(origin);
      const tca = L.dot(direction);
      const r = F.uRw.value * 1.12;
      const d2 = L.lengthSq() - tca * tca;
      if (tca < 0 || d2 > r * r) return null;
      return tca - Math.sqrt(r * r - d2);
    },
    get center() { return F.uC.value; },
    get radius() { return F.uRw.value; },
  };
  return globe3d;
}
