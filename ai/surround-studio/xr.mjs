// The headset. Hold grip or trigger to take a stem in your hand and put it where you want to hear it.
// Taking hold works like the model in Hive Astra: the ball keeps its place in your hand until you let go.
import { handSpeed, inReach, MOVES, SCENES } from './moves.mjs';
import { BALL } from './stage.mjs';
const clock = (t) => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;
export function setupXR(stage, app, { onChange = () => {} } = {}) {
  const { THREE, renderer, scene, world } = stage, out = { supported: false, presenting: false, frames: 0, last: '', enter, update, head: null }; let session = null, settle = 0, drawn = 0;
  if (!navigator.xr) return out; renderer.xr.enabled = true; renderer.xr.setReferenceSpaceType('local-floor');
  const ask = () => navigator.xr.isSessionSupported('immersive-vr').then((ok) => { out.supported = ok; onChange(); }).catch(() => {}); ask(); navigator.xr.addEventListener?.('devicechange', ask);
  async function enter() {
    if (session) { await session.end(); return; } try { session = await navigator.xr.requestSession('immersive-vr', { optionalFeatures: ['local-floor', 'hand-tracking'] }); } catch (e) { session = null; app.say('The headset did not start VR. Try again from the headset’s own browser.'); return; }
    session.addEventListener('end', () => { hands.forEach((h) => letGo(h, true)); session = null; out.presenting = false; out.head = null; world.position.set(0, 0, 0); world.rotation.set(0, 0, 0); rig.visible = panel.visible = false; onChange(); }); await renderer.xr.setSession(session); out.presenting = true; settle = 4; rig.visible = panel.visible = true; world.position.y = 1.5; onChange();
  }
  // the panel, a little below your eyes
  const W = 1024, H = 640, sheet = document.createElement('canvas'), g = sheet.getContext('2d'); sheet.width = W; sheet.height = H; const map = new THREE.CanvasTexture(sheet); map.colorSpace = THREE.SRGBColorSpace; const panel = new THREE.Mesh(new THREE.PlaneGeometry(0.72, 0.45), new THREE.MeshBasicMaterial({ map, transparent: true })); panel.position.set(0, -0.58, -0.78); panel.rotation.x = -0.75; panel.visible = false; panel.renderOrder = 20; world.add(panel);
  const keys = []; const key = (x, y, w, h, text, act, on) => keys.push({ x, y, w, h, text, act, on });
  [['play', 'Play', 40], ['record', 'Record my moves', 260], ['undo', 'Undo', 634], ['center', 'Center me', 800]].forEach(([id, text, x], i) => key(x, 118, [204, 358, 150, 184][i], 78, text, id));
  Object.keys(MOVES).filter((m) => m !== 'path').forEach((m, i) => key(40 + i * 190, 278, 178, 78, MOVES[m].name, 'move:' + m)); Object.keys(SCENES).forEach((s, i) => key(40 + i * 238, 436, 226, 78, SCENES[s].name, 'scene:' + s));
  let over = null;
  function draw() {
    const s = app.state(), box = (x, y, w, h, r) => { g.beginPath(); g.roundRect(x, y, w, h, r); }; g.clearRect(0, 0, W, H); g.fillStyle = 'rgba(10,14,20,.94)'; box(4, 4, W - 8, H - 8, 34); g.fill(); g.strokeStyle = 'rgba(224,177,90,.75)'; g.lineWidth = 4; g.stroke(); g.textBaseline = 'middle';
    g.textAlign = 'left'; g.fillStyle = '#f0c878'; g.font = '700 34px Montserrat, system-ui'; g.fillText(s.title, 40, 54, 640); g.textAlign = 'right'; g.fillStyle = '#e8eef6'; g.font = '600 32px system-ui'; g.fillText(`${clock(s.now)} / ${clock(s.song)}`, W - 40, 54); g.fillStyle = '#27323f'; g.fillRect(40, 88, W - 80, 8); g.fillStyle = '#e0b15a'; g.fillRect(40, 88, (W - 80) * s.now / s.song, 8);
    g.textAlign = 'left'; g.font = '600 30px system-ui'; g.fillStyle = '#9aadc2'; g.fillText(s.stem ? 'Movement of ' : 'Point at a ball to choose it', 40, 242); if (s.stem) { const w = g.measureText('Movement of ').width; g.fillStyle = '#f3f0ea'; g.fillText(s.stem.name, 40 + w, 242, 600); } g.fillStyle = '#9aadc2'; g.fillText('Places for the whole song', 40, 400);
    for (const k of keys) { const on = k.act === 'play' ? s.playing : k.act === 'record' ? s.recording : k.act === 'move:' + s.stem?.move; box(k.x, k.y, k.w, k.h, 16); g.fillStyle = on ? (k.act === 'record' ? '#8d2f2a' : '#4b3a16') : over === k ? '#2b3b4e' : '#16202c'; g.fill(); g.lineWidth = 3; g.strokeStyle = on ? '#ffd98c' : over === k ? '#7ee7ff' : '#3d5570'; g.stroke(); g.fillStyle = '#f3f0ea'; g.textAlign = 'center'; g.font = '600 28px Montserrat, system-ui'; g.fillText(k.act === 'play' && s.playing ? 'Pause' : k.act === 'record' && s.recording ? 'Stop recording' : k.text, k.x + k.w / 2, k.y + k.h / 2 + 2, k.w - 16); }
    g.textAlign = 'left'; g.fillStyle = '#c5d2e0'; g.font = '500 25px system-ui'; if (s.busy) { g.fillStyle = '#7ee7ff'; g.fillText(`${s.busy} · ${Math.round(100 * s.done)}%`, 40, 552, W - 80); } else g.fillText('Hold grip or trigger: grab a ball. Stick while holding: nearer, farther, louder, softer.', 40, 552, W - 80); g.fillStyle = '#c5d2e0'; g.fillText('Quick trigger tap: mute. A or X: play. B or Y: record. Press the stick: center me.', 40, 594, W - 80); map.needsUpdate = true;
  }
  const press = (act) => { out.last = act; const [a, b] = act.split(':'); if (a === 'play') app.toggle(); else if (a === 'record') app.record(); else if (a === 'undo') app.undo(); else if (a === 'center') center(); else if (a === 'move') app.setMove(app.state().selected, b); else if (a === 'scene') app.setScene(b); drawn = 0; };
  function center() { const c = renderer.xr.getCamera(), p = new THREE.Vector3().setFromMatrixPosition(c.matrixWorld), f = new THREE.Vector3(0, 0, -1).applyQuaternion(new THREE.Quaternion().setFromRotationMatrix(c.matrixWorld)); world.position.copy(p); world.rotation.set(0, Math.atan2(-f.x, -f.z), 0); world.updateMatrixWorld(true); }

  // hands
  const rig = new THREE.Group(); rig.visible = false; scene.add(rig); const far = new THREE.Raycaster(), q = new THREE.Quaternion(), a = new THREE.Vector3(), b = new THREE.Vector3(), way = new THREE.Vector3();
  const hands = [0, 1].map((i) => { const c = renderer.xr.getController(i), grip = renderer.xr.getControllerGrip(i), beam = new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0, 0, -0.04), new THREE.Vector3(0, 0, -1)]), new THREE.LineBasicMaterial({ color: 0xe0b15a, transparent: true, opacity: 0.7 })), knob = new THREE.Mesh(new THREE.SphereGeometry(0.016, 20, 14), new THREE.MeshStandardMaterial({ color: 0xe0b15a, roughness: 0.4 })), dot = new THREE.Mesh(new THREE.SphereGeometry(0.008, 12, 8), new THREE.MeshBasicMaterial({ color: 0x7ee7ff }));
    c.add(beam, knob); dot.visible = false; rig.add(c, grip, dot); const h = { c, grip, beam, dot, source: null, by: null, stem: -1, hold: new THREE.Vector3(), trail: [], aim: -1, key: null, since: 0, start: new THREE.Vector3(), was: [] };
    c.addEventListener('connected', (e) => { h.source = e.data; }); c.addEventListener('disconnected', () => { letGo(h, true); h.source = null; }); c.addEventListener('selectstart', () => { if (h.key) { press(h.key.act); buzz(h, 0.3); } else take(h, 'trigger'); }); c.addEventListener('squeezestart', () => take(h, 'grip')); c.addEventListener('selectend', () => { if (h.by === 'trigger') letGo(h); }); c.addEventListener('squeezeend', () => { if (h.by === 'grip') letGo(h); }); return h; });
  const buzz = (h, k) => { try { h.source?.gamepad?.hapticActuators?.[0]?.pulse(k, 40); } catch (e) { /* no buzzing on this controller */ } };
  function find(h) {                                                          // the ball your hand is in, or else the one you point at
    a.setFromMatrixPosition(h.grip.visible ? h.grip.matrixWorld : h.c.matrixWorld); let best = -1, near = BALL + 0.07; const held = (i) => hands.some((o) => o !== h && o.stem === i); stage.balls.forEach((o, i) => { if (held(i)) return; const d = a.distanceTo(o.group.getWorldPosition(b)); if (d < near) { near = d; best = i; } }); if (best >= 0) return best;
    a.setFromMatrixPosition(h.c.matrixWorld); way.set(0, 0, -1).applyQuaternion(q.setFromRotationMatrix(h.c.matrixWorld)); let least = 1; stage.balls.forEach((o, i) => { if (held(i)) return; o.group.getWorldPosition(b).sub(a); const along = b.dot(way); if (along < 0.05) return; const miss = Math.sqrt(Math.max(0, b.lengthSq() - along * along)) / (BALL * 1.15 + along * 0.05); if (miss < least) { least = miss; best = i; } }); return best;
  }
  function take(h, by) { if (h.by) return; h.c.updateWorldMatrix(true, false); const i = find(h); if (i < 0) return; h.by = by; h.stem = i; h.since = performance.now(); h.trail = []; stage.balls[i].group.getWorldPosition(b); h.start.copy(b); h.hold.copy(b).applyMatrix4(new THREE.Matrix4().copy(h.c.matrixWorld).invert()); app.select(i); app.hold(i, world.worldToLocal(b.clone()).toArray()); buzz(h, 0.6); out.last = 'grab:' + i; }
  function letGo(h, quiet) {
    if (!h.by) return; const i = h.stem, tap = h.by === 'trigger' && performance.now() - h.since < 230 && h.start.distanceTo(stage.balls[i].group.getWorldPosition(b)) < 0.05; h.by = null; h.stem = -1; const speed = quiet ? [0, 0, 0] : handSpeed(h.trail, performance.now() / 1000); if (tap && !quiet) { app.drop(i); app.mute(i); out.last = 'mute:' + i; } else { app.letGo(i, speed); out.last = 'drop:' + i; } buzz(h, 0.25);
  }
  function update(dt) {
    if (!renderer.xr.isPresenting) return; out.frames++; if (settle && !--settle) center(); world.updateMatrixWorld(true); const back = q.clone().copy(world.quaternion).invert();
    for (const h of hands) {
      const pad = h.source?.gamepad, ax = pad ? pad.axes[pad.axes.length >= 4 ? 2 : 0] || 0 : 0, ay = pad ? pad.axes[pad.axes.length >= 4 ? 3 : 1] || 0 : 0, down = [3, 4, 5].map((i) => !!pad?.buttons[i]?.pressed); if (down[0] && !h.was[0]) press('center'); if (down[1] && !h.was[1]) press('play'); if (down[2] && !h.was[2]) press('record'); h.was = down; h.c.updateWorldMatrix(true, false);
      if (h.by) {
        if (Math.abs(ay) > 0.2) { const len = h.hold.length(), to = Math.min(8, Math.max(0.12, len * (1 - ay * dt * 1.6))); h.hold.multiplyScalar(to / len); out.last = 'distance'; } if (Math.abs(ax) > 0.35) { app.nudgeVolume(h.stem, ax * dt * 0.7); out.last = 'volume'; }
        const p = inReach(world.worldToLocal(b.copy(h.hold).applyMatrix4(h.c.matrixWorld)).toArray()); h.trail.push([performance.now() / 1000, ...p]); if (h.trail.length > 24) h.trail.shift(); app.hold(h.stem, p); h.key = null; h.dot.visible = false; h.beam.scale.z = Math.max(0.05, h.hold.length() - BALL); continue;
      }
      a.setFromMatrixPosition(h.c.matrixWorld); way.set(0, 0, -1).applyQuaternion(q.setFromRotationMatrix(h.c.matrixWorld)); far.set(a, way); const hit = far.intersectObject(panel, false)[0]; h.key = null; if (hit) { const x = hit.uv.x * W, y = (1 - hit.uv.y) * H; h.key = keys.find((k) => x >= k.x && x <= k.x + k.w && y >= k.y && y <= k.y + k.h) || null; h.dot.position.copy(hit.point); h.beam.scale.z = hit.distance; } h.dot.visible = !!hit;
      const i = hit ? -1 : find(h); if (i !== h.aim) { h.aim = i; if (i >= 0) { buzz(h, 0.15); app.select(i); } } if (!hit) h.beam.scale.z = i >= 0 ? Math.max(0.05, a.distanceTo(stage.balls[i].group.getWorldPosition(b)) - BALL) : 1.4;
    }
    const lit = hands.map((h) => h.key).find(Boolean) || null; if (lit !== over || performance.now() - drawn > 250) { over = lit; drawn = performance.now(); draw(); }
    const cam = renderer.xr.getCamera(), turn = q.setFromRotationMatrix(cam.matrixWorld).premultiply(back); out.head = { p: world.worldToLocal(a.setFromMatrixPosition(cam.matrixWorld)).toArray(), f: way.set(0, 0, -1).applyQuaternion(turn).toArray(), u: b.set(0, 1, 0).applyQuaternion(turn).toArray() };
  }
  out.hands = () => hands.map((h) => ({ by: h.by, stem: h.stem, aim: h.aim, key: h.key?.act || null })); out.keySpot = (act) => { const k = keys.find((o) => o.act === act); return panel.localToWorld(new THREE.Vector3((k.x + k.w / 2) / W * 0.72 - 0.36, 0.225 - (k.y + k.h / 2) / H * 0.45, 0)).toArray(); };
  return out;
}
