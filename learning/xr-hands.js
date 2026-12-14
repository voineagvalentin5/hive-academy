/* Hive Academy · XR hands. One shared helper so every WebXR lab can be handled with Quest controllers:
   - point a controller at a gold-outlined object and squeeze grip to pick it up, move it and turn it with the hand;
     the lab can take the drop (snap it into its own logic), otherwise it glides back to its home spot so lessons stay intact
   - squeeze grip on empty space to grab the whole scene and move or turn it; squeeze both grips to scale and turn it
   - thumbstick left / right: snap turn; up / down: push the scene away or pull it nearer
   - thumbstick click or B / Y: reset the view; A / X: the lab's main "next" action (it used to sit on grip)
   The scene itself is never re-parented: the helper moves a "dolly" that carries the XR camera and the controllers,
   so a lab's own objects, layout and desktop view stay exactly as they were. Outside XR the dolly sits at identity.
   Three.js is passed in (works with the vendored r160 and the tour build). No network, no globals. */

export const XR_HONEY = 0xF2A900;

/* ---------------- pure math (unit-tested in node) ---------------- */
const _v = (T, x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);

/* the heading of a rotation around the vertical axis, in radians */
export function yawOf(T, q) {
  const f = _v(T, 0, 0, -1).applyQuaternion(q);
  return Math.atan2(-f.x, -f.z);
}
/* the angle of a horizontal vector, measured like a rotation around +Y (so rotateY(a) adds a) */
function headingXZ(dx, dz) { return Math.atan2(-dz, dx); }

/* one hand holds the world: the point first grabbed stays under the hand, and twisting the hand turns the world.
   D0: dolly matrix at the grab; h0 / yaw0: hand position and heading (dolly space) at the grab; h1 / yaw1: now. */
export function oneHandDolly(T, D0, h0, yaw0, h1, yaw1) {
  return new T.Matrix4().copy(D0)
    .multiply(new T.Matrix4().makeTranslation(h0.x, h0.y, h0.z))
    .multiply(new T.Matrix4().makeRotationY(yaw0 - yaw1))
    .multiply(new T.Matrix4().makeTranslation(-h1.x, -h1.y, -h1.z));
}

/* two hands hold the world: spreading the hands makes the world bigger, turning them turns it, and the midpoint
   between the hands keeps the same spot of the world. Returns the new dolly matrix (scale kept inside limits). */
export function twoHandDolly(T, D0, a0, b0, a1, b1, lim) {
  const minDolly = (lim && lim.minDolly) || 0.125, maxDolly = (lim && lim.maxDolly) || 10;
  const d0 = Math.max(1e-4, Math.hypot(b0.x - a0.x, b0.y - a0.y, b0.z - a0.z));
  const d1 = Math.max(1e-4, Math.hypot(b1.x - a1.x, b1.y - a1.y, b1.z - a1.z));
  const s0 = _v(T).setFromMatrixScale(D0).x;
  let k = d0 / d1;
  k = Math.min(maxDolly / s0, Math.max(minDolly / s0, k));
  const h0 = headingXZ(b0.x - a0.x, b0.z - a0.z), h1 = headingXZ(b1.x - a1.x, b1.z - a1.z);
  const flat0 = Math.hypot(b0.x - a0.x, b0.z - a0.z) > 1e-3, flat1 = Math.hypot(b1.x - a1.x, b1.z - a1.z) > 1e-3;
  const turn = flat0 && flat1 ? h0 - h1 : 0;
  const m0 = _v(T, (a0.x + b0.x) / 2, (a0.y + b0.y) / 2, (a0.z + b0.z) / 2);
  const m1 = _v(T, (a1.x + b1.x) / 2, (a1.y + b1.y) / 2, (a1.z + b1.z) / 2);
  return new T.Matrix4().copy(D0)
    .multiply(new T.Matrix4().makeTranslation(m0.x, m0.y, m0.z))
    .multiply(new T.Matrix4().makeRotationY(turn))
    .multiply(new T.Matrix4().makeScale(k, k, k))
    .multiply(new T.Matrix4().makeTranslation(-m1.x, -m1.y, -m1.z));
}

/* snap turn around the head (dolly space position), by angle radians */
export function turnDolly(T, D, head, angle) {
  return new T.Matrix4().copy(D)
    .multiply(new T.Matrix4().makeTranslation(head.x, 0, head.z))
    .multiply(new T.Matrix4().makeRotationY(angle))
    .multiply(new T.Matrix4().makeTranslation(-head.x, 0, -head.z));
}

/* move the viewer by a dolly-space vector (moving the viewer back pushes the scene away) */
export function shiftDolly(T, D, v) { return new T.Matrix4().copy(D).multiply(new T.Matrix4().makeTranslation(v.x, v.y, v.z)); }

/* holding an object: the object's world matrix relative to the hand, and where it goes as the hand moves */
export function grabOffset(T, handWorld, objWorld) { return new T.Matrix4().copy(handWorld).invert().multiply(objWorld); }
export function heldLocal(T, handWorld, offset, parentWorld) {
  const w = new T.Matrix4().multiplyMatrices(handWorld, offset);
  if (parentWorld) w.premultiply(new T.Matrix4().copy(parentWorld).invert());
  const p = _v(T), q = new T.Quaternion(), s = _v(T); w.decompose(p, q, s);
  return { position: p, quaternion: q, scale: s };
}
/* the glide home after a drop: u from 0 to 1, eased */
export function homeStep(T, from, home, u) {
  const e = u >= 1 ? 1 : 1 - Math.pow(1 - Math.max(0, u), 3);
  return {
    position: from.position.clone().lerp(home.position, e),
    quaternion: from.quaternion.clone().slerp(home.quaternion, e),
    scale: from.scale.clone().lerp(home.scale, e)
  };
}
export function setMatrix(obj, m) { m.decompose(obj.position, obj.quaternion, obj.scale); obj.updateMatrixWorld(true); }

/* ---------------- the controller wiring ---------------- */
/* o: {
     grabbables(): Object3D[]           things a hand may pick up (roots; hits on their children count)
     resolve(hitObject, roots): root    optional: which grabbable a hit belongs to
     onGrab(obj, hand) / onMove(obj, worldPos, hand)
     onRelease(obj, worldPos, hand, cancelled)  return true when the lab used the drop (then no glide home);
                                        cancelled is true when the session ended mid-hold (the object just goes home)
     onPrimary()                        A / X button (the lab's "next")
     onReset()                          after the view resets
     wake()                             tell a resting render loop to draw
     turnStep (degrees, 30), moveSpeed (m/s, 0.9)
     stick: false                       leave the thumbsticks to the lab (no snap turn or push / pull) } */
export const instances = [];    // every attached helper on the page (for tests)
export function attachXRHands(T, renderer, scene, camera, o = {}) {
  const xr = renderer.xr;
  const dolly = new T.Group(); dolly.name = 'xr-hands-dolly';
  const mq = typeof matchMedia === 'function' ? matchMedia('(prefers-reduced-motion: reduce)') : null;
  const reduced = () => !!(mq && mq.matches);
  const turnStep = ((o.turnStep || 30) * Math.PI) / 180, moveSpeed = o.moveSpeed || 0.9;
  const ray = new T.Raycaster();
  const hands = [0, 1].map((i) => ({
    i, ctrl: xr.getController(i), source: null, squeezing: false,
    hold: null,               // { kind:'obj', obj, offset, home } or { kind:'world', D0, h0, yaw0 }
    hover: null, box: null, prevButtons: [], stickArmed: true
  }));
  let two = null;             // { D0, a0, b0 }
  const gliding = [];         // { obj, from, home, t }
  let last = 0, installed = false;

  function boxFor(h) {
    if (!h.box) {
      h.box = new T.BoxHelper(new T.Object3D(), XR_HONEY);
      h.box.material.depthTest = false; h.box.material.transparent = true; h.box.material.opacity = 0.95;
      h.box.renderOrder = 20; h.box.visible = false; h.box.frustumCulled = false; h.box.name = 'xr-hands-glow';
      scene.add(h.box);
      h.halo = new T.Mesh(new T.BoxGeometry(1, 1, 1), new T.MeshBasicMaterial({ color: XR_HONEY, transparent: true, opacity: 0.16, depthWrite: false, depthTest: false }));
      h.halo.renderOrder = 19; h.halo.visible = false; h.halo.frustumCulled = false; h.halo.name = 'xr-hands-glow';
      scene.add(h.halo);
    }
    return h.box;
  }
  function install() {                       // put the camera and the controllers on the dolly (once, at session start)
    if (installed) return;
    const host = camera.parent || scene;
    host.add(dolly);
    dolly.add(camera);
    for (let i = 0; i < 2; i++) for (const g of [xr.getController(i), xr.getControllerGrip(i)]) {
      if (g && (g.parent === host || g.parent === null || g.parent === scene)) dolly.add(g);
    }
    installed = true;
  }
  for (const h of hands) {
    h.ctrl.addEventListener('connected', (e) => { h.source = e.data || null; });
    h.ctrl.addEventListener('disconnected', () => { release(h, true); h.source = null; });
    h.ctrl.addEventListener('squeezestart', () => { if (xr.isPresenting) squeeze(h); });
    h.ctrl.addEventListener('squeezeend', () => { if (xr.isPresenting) release(h, false); });
  }
  xr.addEventListener('sessionstart', () => { install(); resetView(true); last = 0; });
  xr.addEventListener('sessionend', () => { for (const h of hands) release(h, true); finishGlides(); resetView(true); for (const h of hands) { if (h.box) h.box.visible = false; if (h.halo) h.halo.visible = false; } });

  const prevBefore = scene.onBeforeRender;
  scene.onBeforeRender = function (...a) { if (prevBefore) prevBefore.apply(this, a); if (xr.isPresenting) update(); };

  /* helpers */
  function roots() { try { return (o.grabbables && o.grabbables()) || []; } catch (e) { return []; } }
  function visibleChain(obj) { for (let n = obj; n; n = n.parent) if (n.visible === false) return false; return true; }
  function resolve(hit, list) {
    if (o.resolve) return o.resolve(hit, list);
    for (let n = hit; n; n = n.parent) if (list.includes(n)) return n;
    return null;
  }
  function aim(h) {
    const m = h.ctrl.matrixWorld, rot = new T.Matrix4().extractRotation(m);
    ray.set(_v(T).setFromMatrixPosition(m), _v(T, 0, 0, -1).applyMatrix4(rot).normalize());
    ray.far = 50;
    ray.camera = renderer.xr.isPresenting ? renderer.xr.getCamera() : camera; // sprites need a camera to raycast
    const list = roots().filter((r) => r && r.parent && visibleChain(r));
    if (!list.length) return null;
    const hits = ray.intersectObjects(list, true).filter((x) => !x.object.isLine && visibleChain(x.object));
    for (const x of hits) { const r = resolve(x.object, list); if (r) return r; }
    return null;
  }
  function handLocal(h) {                     // hand pose in dolly space (the raw tracked pose)
    const p = _v(T), q = new T.Quaternion(), s = _v(T); h.ctrl.matrix.decompose(p, q, s);
    return { p, yaw: yawOf(T, q) };
  }
  function squeeze(h) {
    if (h.hold) return;
    h.ctrl.updateMatrixWorld(true);
    const obj = aim(h);
    const other = hands[1 - h.i];
    if (obj && !(other.hold && other.hold.kind === 'obj' && other.hold.obj === obj)) {
      stopGlide(obj);
      obj.updateMatrixWorld(true);
      h.hold = { kind: 'obj', obj, offset: grabOffset(T, h.ctrl.matrixWorld, obj.matrixWorld),
        home: { position: obj.position.clone(), quaternion: obj.quaternion.clone(), scale: obj.scale.clone() } };
      if (o.onGrab) o.onGrab(obj, h.i);
    } else {
      const L = handLocal(h);
      h.hold = { kind: 'world', D0: dolly.matrix.clone(), h0: L.p, yaw0: L.yaw };
      if (other.hold && other.hold.kind === 'world') startTwo();
    }
    pulse(h, 0.4, 30);
    wake();
  }
  function startTwo() {
    const a = handLocal(hands[0]).p, b = handLocal(hands[1]).p;
    two = { D0: dolly.matrix.clone(), a0: a, b0: b };
  }
  function reanchor(h) { const L = handLocal(h); h.hold = { kind: 'world', D0: dolly.matrix.clone(), h0: L.p, yaw0: L.yaw }; }
  function release(h, cancel) {
    const hold = h.hold; if (!hold) return;
    h.hold = null;
    if (hold.kind === 'world') {
      if (two) { two = null; const other = hands[1 - h.i]; if (other.hold && other.hold.kind === 'world') reanchor(other); }
    } else {
      const obj = hold.obj;
      obj.updateMatrixWorld(true);
      const wp = _v(T).setFromMatrixPosition(obj.matrixWorld);
      let used = false;
      if (o.onRelease && obj.parent) { try { used = !!o.onRelease(obj, wp, h.i, !!cancel) && !cancel; } catch (e) { used = false; } }
      if (!used && obj.parent) {
        if (reduced() || cancel) { obj.position.copy(hold.home.position); obj.quaternion.copy(hold.home.quaternion); obj.scale.copy(hold.home.scale); obj.updateMatrixWorld(true); follow(obj); }
        else gliding.push({ obj, from: { position: obj.position.clone(), quaternion: obj.quaternion.clone(), scale: obj.scale.clone() }, home: hold.home, t: 0 });
      }
      pulse(h, 0.25, 20);
    }
    wake();
  }
  function follow(obj) {                     // parts that share the object's place (obj.userData.xrFollow) move with it
    const f = obj.userData && obj.userData.xrFollow;
    if (f) for (const c of f) { c.position.copy(obj.position); c.quaternion.copy(obj.quaternion); c.scale.copy(obj.scale); c.updateMatrixWorld(true); }
  }
  function stopGlide(obj) { for (let k = gliding.length - 1; k >= 0; k--) if (gliding[k].obj === obj) { const g = gliding[k]; obj.position.copy(g.home.position); obj.quaternion.copy(g.home.quaternion); obj.scale.copy(g.home.scale); follow(obj); gliding.splice(k, 1); } }
  function finishGlides() { while (gliding.length) stopGlide(gliding[0].obj); }
  function resetView(silent) {
    for (const h of hands) if (h.hold && h.hold.kind === 'world') h.hold = null;
    two = null;
    dolly.position.set(0, 0, 0); dolly.quaternion.identity(); dolly.scale.set(1, 1, 1); dolly.updateMatrixWorld(true);
    if (!silent && o.onReset) o.onReset();
    wake();
  }
  function wake() { if (o.wake) o.wake(); }
  function pulse(h, value, ms) {
    try { const a = h.source && h.source.gamepad && h.source.gamepad.hapticActuators && h.source.gamepad.hapticActuators[0]; if (a && a.pulse) a.pulse(value, ms); } catch (e) { /* no haptics */ }
  }
  function headLocal() {
    const cam = xr.getCamera ? xr.getCamera(camera) : camera;
    const w = _v(T).setFromMatrixPosition(cam.matrixWorld);
    dolly.updateMatrixWorld(true);
    const q = new T.Quaternion(); cam.matrixWorld.decompose(_v(T), q, _v(T));
    const dq = new T.Quaternion(); dolly.matrixWorld.decompose(_v(T), dq, _v(T));
    return { p: w.applyMatrix4(new T.Matrix4().copy(dolly.matrixWorld).invert()), yaw: yawOf(T, dq.invert().multiply(q)) };
  }
  function buttons(h, dt) {
    const gp = h.source && h.source.gamepad; if (!gp) return;
    const b = gp.buttons || [], pressed = (k) => !!(b[k] && b[k].pressed);
    const was = h.prevButtons;
    const edge = (k) => pressed(k) && !was[k];
    if (edge(3) || edge(5)) resetView(false);
    if (edge(4) && o.onPrimary) { o.onPrimary(); wake(); }
    h.prevButtons = b.map((x) => !!(x && x.pressed));
    const ax = gp.axes || [], x = ax.length >= 4 ? ax[2] : (ax[0] || 0), y = ax.length >= 4 ? ax[3] : (ax[1] || 0);
    if (o.stick === false) return;          // the lab keeps its own thumbstick controls
    if (Math.abs(x) < 0.35) h.stickArmed = true;
    if (h.stickArmed && Math.abs(x) > 0.7 && !two) {
      h.stickArmed = false;
      const head = headLocal();
      setMatrix(dolly, turnDolly(T, dolly.matrix, head.p, x > 0 ? -turnStep : turnStep));
      for (const hh of hands) if (hh.hold && hh.hold.kind === 'world') reanchor(hh);
      wake();
    }
    if (Math.abs(y) > 0.25 && !two && Math.abs(x) < 0.6) {
      const head = headLocal(), f = _v(T, -Math.sin(head.yaw), 0, -Math.cos(head.yaw));
      const step = (Math.abs(y) - 0.25) / 0.75 * moveSpeed * dt;
      setMatrix(dolly, shiftDolly(T, dolly.matrix, f.multiplyScalar(y > 0 ? step : -step)));   // stick forward (y < 0): viewer back, scene farther
      for (const hh of hands) if (hh.hold && hh.hold.kind === 'world') reanchor(hh);
      wake();
    }
  }

  /* every rendered XR frame */
  function update() {
    const now = performance.now(), dt = last ? Math.min(0.1, (now - last) / 1000) : 0; last = now;
    if (dt === 0 && update.lastFrameNow === now) return; update.lastFrameNow = now;
    for (const h of hands) buttons(h, dt);
    // move the world
    if (two && hands[0].hold && hands[1].hold) {
      setMatrix(dolly, twoHandDolly(T, two.D0, two.a0, two.b0, handLocal(hands[0]).p, handLocal(hands[1]).p, o));
    } else {
      const h = hands.find((x) => x.hold && x.hold.kind === 'world');
      if (h) { const L = handLocal(h); setMatrix(dolly, oneHandDolly(T, h.hold.D0, h.hold.h0, h.hold.yaw0, L.p, L.yaw)); }
    }
    for (const h of hands) h.ctrl.updateMatrixWorld(true);
    // carry held objects
    for (const h of hands) {
      if (!h.hold || h.hold.kind !== 'obj') continue;
      const obj = h.hold.obj;
      if (!obj.parent) { h.hold = null; continue; }
      obj.parent.updateWorldMatrix(true, false);
      const L = heldLocal(T, h.ctrl.matrixWorld, h.hold.offset, obj.parent.matrixWorld);
      obj.position.copy(L.position); obj.quaternion.copy(L.quaternion); obj.scale.copy(L.scale); obj.updateMatrixWorld(true); follow(obj);
      if (o.onMove) o.onMove(obj, _v(T).setFromMatrixPosition(obj.matrixWorld), h.i);
    }
    // glide dropped objects home
    for (let k = gliding.length - 1; k >= 0; k--) {
      const g = gliding[k]; g.t += dt / 0.3;
      if (!g.obj.parent) { gliding.splice(k, 1); continue; }
      const s = homeStep(T, g.from, g.home, g.t);
      g.obj.position.copy(s.position); g.obj.quaternion.copy(s.quaternion); g.obj.scale.copy(s.scale); g.obj.updateMatrixWorld(true); follow(g.obj);
      if (g.t >= 1) gliding.splice(k, 1);
    }
    // gold glow on what each hand points at (or holds)
    for (const h of hands) {
      const target = h.hold && h.hold.kind === 'obj' ? h.hold.obj : (h.source ? aim(h) : null);
      h.hover = target;
      const box = boxFor(h);
      if (target) {
        box.setFromObject(target); box.visible = true;
        const bb = new T.Box3().setFromObject(target), c = _v(T), sz = _v(T); bb.getCenter(c); bb.getSize(sz);
        h.halo.position.copy(c); h.halo.scale.set(Math.max(sz.x, 0.01) * 1.12, Math.max(sz.y, 0.01) * 1.12, Math.max(sz.z, 0.01) * 1.12);
        h.halo.material.opacity = h.hold ? 0.24 : 0.14; h.halo.visible = true; h.halo.updateMatrixWorld(true);
      } else { box.visible = false; h.halo.visible = false; }
    }
    if (gliding.length || hands.some((h) => h.hold)) wake();
  }

  const api = {
    dolly, resetView: () => resetView(false), update,
    state: () => ({ dolly: dolly.matrix.toArray(), holds: hands.map((h) => h.hold ? (h.hold.kind === 'obj' ? 'obj:' + (h.hold.obj.name || h.hold.obj.type) : 'world') : null),
      hover: hands.map((h) => h.hover ? (h.hover.name || h.hover.type) : null), two: !!two, gliding: gliding.length }),
    holding: (obj) => hands.some((h) => h.hold && h.hold.kind === 'obj' && h.hold.obj === obj),
    // world centres of what can be picked up now (used by the emulated-headset tests to point at things)
    targets: () => roots().filter((r) => r && r.parent).map((r) => new T.Box3().setFromObject(r).getCenter(_v(T)).toArray())
  };
  instances.push(api);
  return api;
}
