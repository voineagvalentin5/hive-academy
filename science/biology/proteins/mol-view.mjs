// Hive Academy · Protein Architecture · the 3D view.
// Two renderers draw the same scene description with the same orthographic camera, so callouts, picking and leader lines work whichever
// one is running: WebGL2 through the site's own pinned three.js (/tour/vendor), and a Canvas 2D painter's-algorithm fallback for devices
// without WebGL. Nothing is fetched from another host. The scene format is documented in scenes.mjs.

export const DEFAULT_CAM = { yaw: -0.45, pitch: 0.2, zoom: 1, slice: 0, target: [0, 0, 0], radius: 30 };

/** Where the model sits on screen: px per angstrom and the screen centre (the left of the stage is kept clear for the title). */
export function frameFor(w, h, cam) {
  const small = w < 701;
  const span = Math.min(w * (small ? 0.84 : 0.58), h * (small ? 0.55 : 0.8));
  return { w, h, px: (span / (2 * cam.radius)) * cam.zoom, cx: w * (small ? 0.5 : 0.64), cy: h * (small ? 0.54 : 0.5) };
}
/** Turn about the vertical axis by yaw, then about the horizontal axis by pitch (the same order three.js uses for the WebGL view). */
export function rotate(p, yaw, pitch) {
  const c = Math.cos(yaw), d = Math.sin(yaw), u = Math.cos(pitch), v = Math.sin(pitch);
  const a = c * p[0] + d * p[2], b = -d * p[0] + c * p[2];
  return [a, u * p[1] - v * b, v * p[1] + u * b];
}
/** A point in the model → [screen x, screen y, depth in angstroms toward the viewer]. */
export function projectPoint(p, cam, fr) {
  const t = cam.target;
  const q = rotate([p[0] - t[0], p[1] - t[1], p[2] - t[2]], cam.yaw, cam.pitch);
  return [fr.cx + q[0] * fr.px, fr.cy - q[1] * fr.px, q[2]];
}
/** The slice control removes everything in front of this depth (null when the slice is off). */
export const sliceDepth = (cam) => (cam.slice > 0 ? cam.radius * (1 - 2 * cam.slice) : null);

const lin = (c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
const LIGHT = (() => { const v = [-0.3, 0.75, 0.65], l = Math.hypot(...v); return v.map((x) => x / l); })();

// ---------------------------------------------------------------------------------------------------------------------------------
export function softwareView(canvas) {
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas unavailable');
  let S = null, last = null;
  const cache = new Map();
  const rgb = (c, k) => `rgb(${Math.min(255, Math.round(c[0] * 255 * k))},${Math.min(255, Math.round(c[1] * 255 * k))},${Math.min(255, Math.round(c[2] * 255 * k))})`;

  function draw(cam) {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w || !h || !S) return;
    const dpr = Math.min(devicePixelRatio || 1, 1.25);
    const cw = Math.round(w * dpr), ch = Math.round(h * dpr);
    if (canvas.width !== cw || canvas.height !== ch) { canvas.width = cw; canvas.height = ch; }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    const fr = frameFor(w, h, cam);
    last = { cam: { ...cam, target: [...cam.target] }, fr };
    const zc = sliceDepth(cam) ?? Infinity;
    const R = cam.radius;
    const fade = (z) => 1 - 0.3 * Math.max(0, Math.min(1, (R - z) / (2 * R)));
    const items = [];
    cache.clear();
    for (const rb of S.ribbons) {
      if (rb.on === false) continue;
      const { positions, normals, vres, indices } = rb.mesh;
      const nv = positions.length / 3;
      const X = new Float32Array(nv), Y = new Float32Array(nv), Z = new Float32Array(nv), L = new Float32Array(nv);
      const t = cam.target;
      for (let v = 0; v < nv; v++) {
        const q = rotate([positions[v * 3] - t[0], positions[v * 3 + 1] - t[1], positions[v * 3 + 2] - t[2]], cam.yaw, cam.pitch);
        X[v] = fr.cx + q[0] * fr.px; Y[v] = fr.cy - q[1] * fr.px; Z[v] = q[2];
        const n = rotate([normals[v * 3], normals[v * 3 + 1], normals[v * 3 + 2]], cam.yaw, cam.pitch);
        L[v] = 0.3 + 0.7 * Math.abs(n[0] * LIGHT[0] + n[1] * LIGHT[1] + n[2] * LIGHT[2]);
      }
      for (let k = 0; k < indices.length; k += 3) {
        const a = indices[k], b = indices[k + 1], c = indices[k + 2];
        const z = (Z[a] + Z[b] + Z[c]) / 3;
        if (z > zc) continue;
        const col = rb.colors.subarray(vres[a] * 3, vres[a] * 3 + 3);
        items.push({ z, kind: 0, a, b, c, X, Y, color: rgb(col, L[a] * fade(z) * (rb.opacity < 1 ? 1 : 1)), alpha: rb.opacity });
      }
    }
    if (S.cylinders) for (let i = 0; i < S.cylinders.n; i++) {
      if (!S.cylinders.on[i]) continue;
      const a = projectPoint([S.cylinders.a[i * 3], S.cylinders.a[i * 3 + 1], S.cylinders.a[i * 3 + 2]], cam, fr);
      const b = projectPoint([S.cylinders.b[i * 3], S.cylinders.b[i * 3 + 1], S.cylinders.b[i * 3 + 2]], cam, fr);
      const z = (a[2] + b[2]) / 2;
      if (z > zc) continue;
      items.push({ z, kind: 1, a, b, w: Math.max(1.2, 2 * S.cylinders.r[i] * fr.px), color: S.cylinders.color.subarray(i * 3, i * 3 + 3), f: fade(z) });
    }
    if (S.spheres) for (let i = 0; i < S.spheres.n; i++) {
      if (!S.spheres.on[i]) continue;
      const p = projectPoint([S.spheres.p[i * 3], S.spheres.p[i * 3 + 1], S.spheres.p[i * 3 + 2]], cam, fr);
      if (p[2] > zc) continue;
      items.push({ z: p[2], kind: 2, p, rad: Math.max(1.5, S.spheres.r[i] * fr.px), color: S.spheres.color.subarray(i * 3, i * 3 + 3), f: fade(p[2]) });
    }
    for (const poly of S.polys || []) {
      if (!poly.on) continue;
      const n = poly.positions.length / 3;
      for (let k = 0; k < poly.indices.length; k += 3) {
        const pts = [0, 1, 2].map((q) => { const v = poly.indices[k + q]; return projectPoint([poly.positions[v * 3], poly.positions[v * 3 + 1], poly.positions[v * 3 + 2]], cam, fr); });
        const z = (pts[0][2] + pts[1][2] + pts[2][2]) / 3;
        if (z > zc || n < 3) continue;
        items.push({ z, kind: 3, pts, color: poly.color, alpha: poly.opacity });
      }
    }
    items.sort((p, q) => p.z - q.z);
    for (const it of items) {
      if (it.kind === 0) {
        ctx.globalAlpha = it.alpha ?? 1;
        ctx.fillStyle = it.color; ctx.strokeStyle = it.color; ctx.lineWidth = 0.45;
        ctx.beginPath(); ctx.moveTo(it.X[it.a], it.Y[it.a]); ctx.lineTo(it.X[it.b], it.Y[it.b]); ctx.lineTo(it.X[it.c], it.Y[it.c]); ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.globalAlpha = 1;
      } else if (it.kind === 1) {
        ctx.lineCap = 'round';
        ctx.strokeStyle = rgb(it.color, 0.78 * it.f); ctx.lineWidth = it.w;
        ctx.beginPath(); ctx.moveTo(it.a[0], it.a[1]); ctx.lineTo(it.b[0], it.b[1]); ctx.stroke();
        if (it.w > 3) { ctx.strokeStyle = rgb(it.color, 1.15 * it.f); ctx.lineWidth = it.w * 0.38; ctx.beginPath(); ctx.moveTo(it.a[0] - it.w * 0.12, it.a[1] - it.w * 0.12); ctx.lineTo(it.b[0] - it.w * 0.12, it.b[1] - it.w * 0.12); ctx.stroke(); }
      } else if (it.kind === 2) {
        const [x, y] = it.p, r = it.rad;
        const g = ctx.createRadialGradient(x - r * 0.3, y - r * 0.35, r * 0.05, x, y, r);
        g.addColorStop(0, rgb(it.color, 1.55 * it.f)); g.addColorStop(0.45, rgb(it.color, 1.0 * it.f)); g.addColorStop(1, rgb(it.color, 0.45 * it.f));
        ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill();
      } else {
        ctx.globalAlpha = it.alpha; ctx.fillStyle = rgb(it.color, 1);
        ctx.beginPath(); ctx.moveTo(it.pts[0][0], it.pts[0][1]); ctx.lineTo(it.pts[1][0], it.pts[1][1]); ctx.lineTo(it.pts[2][0], it.pts[2][1]); ctx.closePath(); ctx.fill(); ctx.globalAlpha = 1;
      }
    }
  }
  return {
    mode: 'Software 3D · Canvas 2D', quality: 'low',
    load(scene) { S = scene; },
    refresh() {},
    draw,
    project(p) { return last ? projectPoint(p, last.cam, last.fr) : null; },
    dispose() {},
  };
}

// ---------------------------------------------------------------------------------------------------------------------------------
export async function webglView(canvas, onLoss) {
  const THREE = await import('three');
  const r = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true });
  r.setPixelRatio(Math.min(devicePixelRatio || 1, 1.5));
  r.setClearColor(0x000000, 0);
  r.outputColorSpace = THREE.SRGBColorSpace;
  r.toneMapping = THREE.ACESFilmicToneMapping;
  r.toneMappingExposure = 1.3;
  r.localClippingEnabled = true;
  const world = new THREE.Scene();
  world.fog = new THREE.Fog(0x04111e, 250, 400);
  world.add(new THREE.HemisphereLight(0xf2f7ff, 0x26324a, 1.45));
  for (const [p, c, i] of [[[-20, 25, 35], 0xfff0d8, 3.1], [[20, 8, -20], 0x5fcfff, 2.1], [[10, -25, 25], 0xb4a8ff, 0.9]]) { const l = new THREE.DirectionalLight(c, i); l.position.set(...p); world.add(l); }
  const pivot = new THREE.Group(), root = new THREE.Group();
  pivot.add(root); world.add(pivot);
  const camera = new THREE.OrthographicCamera(-20, 20, 20, -20, 0.1, 1000);
  camera.position.z = 300;
  const clip = new THREE.Plane(new THREE.Vector3(0, 0, -1), 1e6);
  const dummy = new THREE.Object3D(), tint = new THREE.Color(), up = new THREE.Vector3(0, 1, 0), dir = new THREE.Vector3();
  const sphereGeo = new THREE.SphereGeometry(1, 20, 14);
  const cylGeo = new THREE.CylinderGeometry(1, 1, 1, 12, 1, false);
  let S = null, last = null, built = [];

  function clear() {
    for (const o of built) { o.geometry?.dispose?.(); o.material?.dispose?.(); root.remove(o); o.dispose?.(); }
    built = [];
  }
  const track = (o) => { root.add(o); built.push(o); return o; };

  function load(scene) {
    clear();
    S = scene;
    for (const rb of S.ribbons) {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(rb.mesh.positions, 3));
      g.setAttribute('normal', new THREE.BufferAttribute(rb.mesh.normals, 3));
      g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(rb.mesh.positions.length), 3));
      g.setIndex(new THREE.BufferAttribute(rb.mesh.indices, 1));
      const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.38, metalness: 0.1, side: THREE.DoubleSide, clippingPlanes: [clip], transparent: true });
      const mesh = track(new THREE.Mesh(g, m));
      mesh.frustumCulled = false;
      rb.gl = mesh;
    }
    if (S.spheres?.n) { const m = new THREE.MeshStandardMaterial({ roughness: 0.3, metalness: 0.08, clippingPlanes: [clip] }); const im = track(new THREE.InstancedMesh(sphereGeo.clone(), m, S.spheres.n)); im.frustumCulled = false; S.spheres.gl = im; }
    if (S.cylinders?.n) { const m = new THREE.MeshStandardMaterial({ roughness: 0.4, metalness: 0.05, clippingPlanes: [clip] }); const im = track(new THREE.InstancedMesh(cylGeo.clone(), m, S.cylinders.n)); im.frustumCulled = false; S.cylinders.gl = im; }
    for (const poly of S.polys || []) {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(poly.positions, 3));
      g.setIndex(new THREE.BufferAttribute(poly.indices, 1));
      const m = new THREE.MeshBasicMaterial({ color: new THREE.Color().setRGB(lin(poly.color[0]), lin(poly.color[1]), lin(poly.color[2])), transparent: true, opacity: poly.opacity, side: THREE.DoubleSide, depthWrite: false, clippingPlanes: [clip] });
      const mesh = track(new THREE.Mesh(g, m)); mesh.frustumCulled = false; poly.gl = mesh;
    }
    refresh();
  }

  function refresh() {
    if (!S) return;
    for (const rb of S.ribbons) {
      const attr = rb.gl.geometry.getAttribute('color'), vres = rb.mesh.vres, c = rb.colors;
      for (let v = 0; v < vres.length; v++) { const o = vres[v] * 3; attr.array[v * 3] = lin(c[o]); attr.array[v * 3 + 1] = lin(c[o + 1]); attr.array[v * 3 + 2] = lin(c[o + 2]); }
      attr.needsUpdate = true;
      rb.gl.material.opacity = rb.opacity ?? 1;
      rb.gl.material.depthWrite = (rb.opacity ?? 1) >= 0.99;
      rb.gl.visible = rb.on !== false;
    }
    const sp = S.spheres;
    if (sp?.gl) {
      for (let i = 0; i < sp.n; i++) {
        dummy.position.set(sp.p[i * 3], sp.p[i * 3 + 1], sp.p[i * 3 + 2]); dummy.scale.setScalar(sp.on[i] ? sp.r[i] : 0); dummy.quaternion.identity(); dummy.updateMatrix();
        sp.gl.setMatrixAt(i, dummy.matrix); tint.setRGB(lin(sp.color[i * 3]), lin(sp.color[i * 3 + 1]), lin(sp.color[i * 3 + 2])); sp.gl.setColorAt(i, tint);
      }
      sp.gl.instanceMatrix.needsUpdate = true; if (sp.gl.instanceColor) sp.gl.instanceColor.needsUpdate = true;
    }
    const cy = S.cylinders;
    if (cy?.gl) {
      for (let i = 0; i < cy.n; i++) {
        const ax = cy.a[i * 3], ay = cy.a[i * 3 + 1], az = cy.a[i * 3 + 2], bx = cy.b[i * 3], by = cy.b[i * 3 + 1], bz = cy.b[i * 3 + 2];
        dir.set(bx - ax, by - ay, bz - az); const len = dir.length() || 1e-6; dir.divideScalar(len);
        dummy.position.set((ax + bx) / 2, (ay + by) / 2, (az + bz) / 2); dummy.quaternion.setFromUnitVectors(up, dir);
        dummy.scale.set(cy.on[i] ? cy.r[i] : 0, cy.on[i] ? len : 0, cy.on[i] ? cy.r[i] : 0); dummy.updateMatrix();
        cy.gl.setMatrixAt(i, dummy.matrix); tint.setRGB(lin(cy.color[i * 3]), lin(cy.color[i * 3 + 1]), lin(cy.color[i * 3 + 2])); cy.gl.setColorAt(i, tint);
      }
      cy.gl.instanceMatrix.needsUpdate = true; if (cy.gl.instanceColor) cy.gl.instanceColor.needsUpdate = true;
    }
    for (const poly of S.polys || []) { poly.gl.visible = !!poly.on; poly.gl.material.opacity = poly.opacity; }
  }

  function draw(cam) {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w || !h || !S) return;
    const fr = frameFor(w, h, cam);
    last = { cam: { ...cam, target: [...cam.target] }, fr };
    r.setSize(w, h, false);
    camera.left = -fr.cx / fr.px; camera.right = (w - fr.cx) / fr.px; camera.top = fr.cy / fr.px; camera.bottom = -(h - fr.cy) / fr.px;
    camera.updateProjectionMatrix();
    root.position.set(-cam.target[0], -cam.target[1], -cam.target[2]);
    pivot.rotation.set(cam.pitch, cam.yaw, 0, 'XYZ');
    clip.constant = sliceDepth(cam) ?? 1e6;
    world.fog.near = 300 - cam.radius; world.fog.far = 300 + 6 * cam.radius;
    r.render(world, camera);
  }

  let disposed = false;
  function dispose() {
    if (disposed) return;
    disposed = true;
    clear(); sphereGeo.dispose(); cylGeo.dispose(); r.dispose();
  }
  canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); dispose(); onLoss?.(); }, { once: true });
  return {
    mode: 'WebGL2 · three.js', quality: 'high',
    load, refresh, draw, dispose,
    project(p) { return last ? projectPoint(p, last.cam, last.fr) : null; },
  };
}
