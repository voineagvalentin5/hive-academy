// The model basin as a block that has been cut open. Water south of the chosen row and above the chosen layer is
// taken away, so the front shows the slice and the top shows the layer. Every face has the color of its own cell;
// only the light on it, the land and the hairlines between cells are drawn.
import { bindOrbit, clamp } from '../lab-core/runtime.mjs';

const W = 8, D = 5.2, H = 2.3, LAND = 0.16;
/** draw({ grid, z, color(cell, layer) -> [r, g, b] 0..255, depthY(depth) -> 0..1, selected, layer }); onPick(cell, layer) after a click. */
export function createDepthBlock(THREE, canvas, host, { small = false, onPick } = {}) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true }); renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2)); renderer.outputColorSpace = THREE.SRGBColorSpace;
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(24, 1, 0.1, 100), block = new THREE.Group(); scene.add(block);
  const material = new THREE.ShaderMaterial({ uniforms: { uSun: { value: new THREE.Vector3() } },
    vertexShader: 'attribute vec3 tint;attribute vec4 face;varying vec3 vC,vN,vP;varying vec4 vF;void main(){vC=tint;vF=face;vN=normal;vP=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `uniform vec3 uSun;varying vec3 vC,vN,vP;varying vec4 vF;
float h(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
void main(){bool land=vC.r<0.;vec3 c=land?vec3(.105,.088,.070):vC;vec2 e=min(vF.xy,1.-vF.xy)*vF.zw,g=fwidth(vF.xy*vF.zw);float edge=min(smoothstep(0.,g.x*1.3,e.x),smoothstep(0.,g.y*1.3,e.y));
if(land){vec2 q=vN.y>.5?vP.xz:vec2(vP.x+vP.z,vP.y);float s=vN.y>.5?n(q*3.)*.6+n(q*11.)*.4:n(vec2(q.x*1.3,q.y*9.+n(q*2.)*2.))*.7+n(q*13.)*.3;c*=.62+.86*s;if(vN.y>.5)c*=vec3(1.14,1.18,.92)*1.12;}
float light=.80+.24*max(dot(vN,uSun),0.)+(vN.y>.5?.02:0.);if(land)light*=1.12;c*=light*mix(land?1.:.80,1.,edge);c*=1.-.20*smoothstep(0.,-${H.toFixed(1)},vP.y)*(vN.y>.5?0.:1.);gl_FragColor=vec4(c,1.);
#include <colorspace_fragment>
}` });
  const mesh = new THREE.Mesh(new THREE.BufferGeometry(), material); block.add(mesh);
  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(W + 6, D + 6).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, vertexShader: 'varying vec3 vQ;void main(){vQ=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: `varying vec3 vQ;void main(){vec2 e=max(abs(vQ.xz)-vec2(${(W / 2).toFixed(2)},${(D / 2).toFixed(2)}),0.);float d=length(e);gl_FragColor=vec4(.16,.34,.42,.34*exp(-d*1.9)*smoothstep(2.9,1.6,d));}` })); shadow.position.y = -H - 0.012; block.add(shadow);
  const lines = (color, opacity) => { const l = new THREE.LineSegments(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({ color, transparent: true, opacity, depthTest: opacity < 1 })); l.renderOrder = 4; block.add(l); return l; };
  const ghost = lines(0xbcd3e2, 0.28), marked = lines(0xffd98c, 1), tags = {};
  for (const [key, text] of [['W', 'West'], ['E', 'East'], ['N', 'North'], ['d0', '0 m'], ['d1', '100 m'], ['d2', '1,000 m'], ['d3', '3,000 m']]) { const el = document.createElement('div'); el.className = 'scene-tag end'; el.textContent = text; el.setAttribute('aria-hidden', 'true'); host.append(el); tags[key] = el; }

  let state = null, cells = [], view = null; const HOME = { yaw: -0.46, pitch: 0.52 }, sun = new THREE.Vector3(-0.35, 0.78, 0.52).normalize(), at = new THREE.Vector3(), ray = new THREE.Raycaster(); view = { ...HOME };
  function build() {
    const { grid, z, color, depthY, selected, layer } = state, { nx, ny } = grid, cut = grid.cells[selected].j, dx = W / nx, dz = D / ny, position = [], normal = [], tint = [], face = [], index = []; cells = [];
    const linear = (v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }, x = (i) => -W / 2 + i * dx, zz = (j) => D / 2 - j * dz, y = (depth) => -H * depthY(depth);
    const quad = (a, b, c, d, nrm, rgb, w, h, cell, k) => { const s = position.length / 3; position.push(...a, ...b, ...c, ...d); for (let q = 0; q < 4; q++) { normal.push(...nrm); tint.push(...rgb); } face.push(0, 0, w, h, 1, 0, w, h, 1, 1, w, h, 0, 1, w, h); index.push(s, s + 1, s + 2, s, s + 2, s + 3); cells.push([cell, k], [cell, k]); };
    const at2 = (i, j) => (i < 0 || j < cut || i >= nx || j >= ny ? null : grid.cells[j * nx + i]);
    const roof = (c) => (c.wet ? (layer < z.levels[c.j * nx + c.i] ? y(z.depths[layer]) : -Infinity) : LAND), floor = (c) => (c.wet ? y(c.H) : LAND); // top of what is still there, top of the ground
    for (let j = cut; j < ny; j++) for (let i = 0; i < nx; i++) {
      const c = at2(i, j), id = j * nx + i, x0 = x(i), x1 = x(i + 1), zs = zz(j), zn = zz(j + 1), ground = Math.max(-H, floor(c)), layers = [];
      if (c.wet) for (let k = layer; k < z.levels[id]; k++) layers.push([y(z.depths[k]), y(z.depths[k] + z.h[k * z.N + id]), color(id, k).map(linear), k]);
      const bands = [...layers, [ground, -H, [-1, 0, 0], -1]], top = Math.max(ground, layers[0]?.[0] ?? -Infinity);
      quad([x0, top, zs], [x1, top, zs], [x1, top, zn], [x0, top, zn], [0, 1, 0], layers.length ? layers[0][2] : [-1, 0, 0], dx, dz, id, layers.length ? layers[0][3] : -1);
      for (const [other, nrm, p, q, w] of [[at2(i, j - 1), [0, 0, 1], [x0, zs], [x1, zs], dx], [at2(i, j + 1), [0, 0, -1], [x1, zn], [x0, zn], dx], [at2(i - 1, j), [-1, 0, 0], [x0, zn], [x0, zs], dz], [at2(i + 1, j), [1, 0, 0], [x1, zs], [x1, zn], dz]]) {
        const hidden = other ? Math.max(roof(other), Math.max(-H, floor(other))) : -Infinity;
        for (const [hi, lo, rgb, k] of bands) { const low = Math.max(lo, hidden); if (hi - low < 1e-4) continue; quad([p[0], low, p[1]], [q[0], low, q[1]], [q[0], hi, q[1]], [p[0], hi, p[1]], nrm, rgb, w, hi - low, id, k); }
      }
    }
    const g = mesh.geometry; g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3)); g.setAttribute('tint', new THREE.Float32BufferAttribute(tint, 3)); g.setAttribute('face', new THREE.Float32BufferAttribute(face, 4)); g.setIndex(index); g.computeBoundingSphere();
    const frame = (x0, x1, y0, y1, z0, z1) => { const p = [[x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], [x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1]]; return [0, 1, 1, 2, 2, 3, 3, 0, 4, 5, 5, 6, 6, 7, 7, 4, 0, 4, 1, 5, 2, 6, 3, 7].flatMap((i) => p[i]); };
    ghost.geometry.setAttribute('position', new THREE.Float32BufferAttribute(frame(-W / 2, W / 2, -H, 0, -D / 2, D / 2), 3)); ghost.geometry.computeBoundingSphere();
    const c = grid.cells[selected], k = Math.min(layer, z.levels[selected] - 1), top = y(z.depths[k]), low = y(z.depths[k] + z.h[k * z.N + selected]), o = 0.012, mid = [x(c.i) + dx / 2, zz(c.j) - dz / 2];
    marked.geometry.setAttribute('position', new THREE.Float32BufferAttribute([...frame(x(c.i) - o, x(c.i + 1) + o, low - o, top + o, zz(c.j + 1) - o, zz(c.j) + o), mid[0], top, mid[1], mid[0], 0.62, mid[1]], 3)); marked.geometry.computeBoundingSphere();
  }
  function render() {
    const w = host.clientWidth, h = host.clientHeight; if (!w || !h || !state) return; const r = renderer.getPixelRatio(); if (Math.abs(canvas.width - Math.floor(w * r)) > 1 || Math.abs(canvas.height - Math.floor(h * r)) > 1) renderer.setSize(w, h, false);
    camera.aspect = w / h; const far = Math.max(17.8, 25.5 / camera.aspect); camera.position.set(0, 0, far); camera.lookAt(0, 0, 0); camera.updateProjectionMatrix(); block.rotation.set(view.pitch, view.yaw, 0); block.position.set(0, small ? 0.9 : 1.12, 0); block.updateMatrixWorld(true); material.uniforms.uSun.value.copy(sun);
    const put = (key, x, y, z, shown = true) => { const el = tags[key]; el.hidden = !shown; if (!shown) return; at.set(x, y, z); block.localToWorld(at); at.project(camera); el.style.transform = `translate(-50%,-50%) translate(${((at.x * 0.5 + 0.5) * w).toFixed(1)}px,${((0.5 - at.y * 0.5) * h).toFixed(1)}px)`; };
    const cut = D / 2 - state.grid.cells[state.selected].j * D / state.grid.ny, side = view.yaw < 0 ? 1 : -1, deepest = Math.max(...state.grid.cells.map((c) => c.H)); // the depth scale stands at the nearer end of the slice
    put('W', -W / 2 + 0.5, -H - 0.26, D / 2); put('E', W / 2 - 0.3, -H - 0.26, D / 2); put('N', 0, 0.34, -D / 2 - 0.1); [0, 100, 1000, 3000].forEach((depth, i) => put(`d${i}`, side * (W / 2 + (small ? 0.75 : 0.42)), -H * state.depthY(depth), cut, depth < deepest && !(small && i === 2))); renderer.render(scene, camera);
  }
  bindOrbit(canvas, { move: (dx, dy) => { moved += Math.abs(dx) + Math.abs(dy); view = { yaw: clamp(view.yaw + dx * 0.006, -1.1, 1.1), pitch: clamp(view.pitch + dy * 0.005, 0.12, 1.25) }; render(); }, reset: () => { view = { ...HOME }; render(); } });
  let moved = 0; canvas.addEventListener('pointerdown', () => { moved = 0; }, true);
  canvas.addEventListener('click', (event) => { if (moved > 6 || !state) return; const b = canvas.getBoundingClientRect(); ray.setFromCamera(new THREE.Vector2((event.clientX - b.left) / b.width * 2 - 1, 1 - (event.clientY - b.top) / b.height * 2), camera); const hit = ray.intersectObject(mesh)[0]; if (!hit) return; const [cell, k] = cells[hit.faceIndex]; if (k >= 0) onPick?.(cell, k); });
  new ResizeObserver(render).observe(host);
  return { draw(next) { state = next; build(); render(); } };
}
