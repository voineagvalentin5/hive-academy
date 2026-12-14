// optics-xr.js - shared Quest 3S / WebXR helpers for the Optics & Light 3D benches.
// Self-hosted ES module, no network. Pages pass in their own vendored THREE (r160).
//
//  createXRPanel(THREE, parent, opts)        canvas-texture HUD panel shown inside VR
//  bindXRControllers(THREE, renderer, scene, { onTrigger, onGrip })
//                                            gold pointer rays + trigger (selectstart) / grip (squeezestart)
//  registerOpticsGrabbables({ ... })         names and tags the movable optics in one clear group and
//                                            publishes window.HiveOpticsLab so a later grab / move / scale
//                                            helper can register them without touching page internals.

export const XR_GOLD = 0xe8c78b;
export const HONEY = '#F2A900';
export const AMBER = '#C87600';

export function createXRPanel(THREE, parent, opts = {}) {
  const W = opts.canvasWidth || 1024;
  const H = opts.canvasHeight || 360;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d');
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(opts.width || 4.8, (opts.width || 4.8) * H / W),
    new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, fog: false })
  );
  mesh.name = 'optics:xr-panel';
  if (opts.position) mesh.position.copy(opts.position);
  if (opts.rotationX) mesh.rotation.x = opts.rotationX;
  mesh.renderOrder = 10;
  mesh.visible = false;
  parent.add(mesh);

  function draw({ title = '', lines = [], hint = '' } = {}) {
    if (!ctx) return;
    ctx.clearRect(0, 0, W, H);
    ctx.fillStyle = 'rgba(10, 12, 16, 0.9)';
    ctx.strokeStyle = 'rgba(242, 169, 0, 0.65)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(6, 6, W - 12, H - 12, 28); else ctx.rect(6, 6, W - 12, H - 12);
    ctx.fill();
    ctx.stroke();
    ctx.textAlign = 'left';
    ctx.fillStyle = HONEY;
    ctx.font = '700 30px Montserrat, ui-sans-serif, system-ui, sans-serif';
    ctx.fillText(title, 40, 60);
    let y = 122;
    for (const ln of lines.slice(0, 3)) {
      const text = typeof ln === 'string' ? ln : ln.text;
      ctx.fillStyle = (ln && ln.color) || '#F8FAFC';
      ctx.font = '600 40px ui-monospace, Menlo, Consolas, monospace';
      ctx.fillText(text, 40, y);
      y += 60;
    }
    if (hint) {
      ctx.fillStyle = '#A8B3C2';
      ctx.font = '500 26px ui-monospace, Menlo, Consolas, monospace';
      ctx.fillText(hint, 40, H - 34);
    }
    tex.needsUpdate = true;
  }

  return {
    mesh,
    draw,
    show(v) { mesh.visible = !!v; },
    dispose() { tex.dispose(); mesh.geometry.dispose(); mesh.material.dispose(); }
  };
}

export function bindXRControllers(THREE, renderer, scene, { onTrigger, onGrip } = {}) {
  const rayGeo = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, 0, -3.5)]);
  const rayMat = new THREE.LineBasicMaterial({ color: XR_GOLD, transparent: true, opacity: 0.8 });
  const controllers = [];
  for (let i = 0; i < 2; i++) {
    const controller = renderer.xr.getController(i);
    const ray = new THREE.Line(rayGeo, rayMat);
    ray.name = 'optics:xr-ray';
    controller.add(ray);
    if (onTrigger) controller.addEventListener('selectstart', (ev) => onTrigger(ev, i));
    if (onGrip) controller.addEventListener('squeezestart', (ev) => onGrip(ev, i));
    scene.add(controller);
    controllers.push(controller);
  }
  return controllers;
}

// Tag the bench's movable optics. Objects that sit directly under 'root' move into one
// identity-transform child group named 'opticsGrabbables' (local coordinates unchanged), so the
// whole set is easy to find; anything already nested elsewhere is tagged in place.
// getState/setState are the page's single source of truth (setState drives the same UI path
// the sliders use), so a grab helper can read or nudge the experiment without duplicating logic.
export function registerOpticsGrabbables({ THREE, lab, root, objects, getState, setState, actions = {} }) {
  let group = root.getObjectByName('opticsGrabbables');
  if (!group) {
    group = new THREE.Group();
    group.name = 'opticsGrabbables';
    root.add(group);
  }
  const table = {};
  for (const [key, obj] of Object.entries(objects)) {
    if (!obj) continue;
    obj.name = 'optics:' + lab + ':' + key;
    obj.userData.grabbable = true;
    obj.userData.opticsLab = lab;
    obj.userData.opticsKey = key;
    if (obj.parent === root) group.add(obj);
    table[key] = obj;
  }
  // actions: the same trigger / grip functions the Quest controllers call (handy for tests and future tools)
  const api = { version: 1, lab, group, objects: table, getState, setState, actions };
  window.HiveOpticsLab = api;
  try { window.dispatchEvent(new CustomEvent('hive-optics-lab-ready', { detail: { lab } })); } catch (e) { /* old browsers */ }
  return api;
}
