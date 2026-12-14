// WebXR immersive-vr for the shared core (Quest 3/3S). The Earth group becomes a 0.7 m tabletop globe in front of
// the learner; thumbsticks turn and resize it, the trigger points and inspects (result on a floating panel),
// grip takes hold of the room (shared /learning/xr-hands.js).
// The VR ocean lab console (layers/ocean/xr-ocean-lab.js) is loaded on the first session and sits beside the globe.
import * as THREE from 'three';
import { attachXRHands } from '/learning/xr-hands.js';
export class XRSupport extends EventTarget {
  constructor(core, layerManager) {
    super(); this.core = core; this.lm = layerManager; this.supported = false; this.session = null; this.frames = 0;
    this.yaw = 0; this.scale = 0.35; this.prevQuality = core.quality;
    const xr = core.renderer.xr; xr.enabled = true; xr.setReferenceSpaceType('local-floor');
    this.controllers = [0, 1].map((i) => { const c = xr.getController(i); c.userData.index = i;
      const ray = new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3(0, 0, -1)]), new THREE.LineBasicMaterial({ color: 0xffd36b, transparent: true, opacity: 0.8, toneMapped: false })); ray.scale.z = 3; ray.name = 'ray'; c.add(ray); c.visible = false;
      c.addEventListener('connected', (e) => { c.userData.source = e.data; c.visible = true; }); c.addEventListener('disconnected', () => { c.visible = false; c.userData.source = null; });
      c.addEventListener('selectstart', () => this.select(c)); core.scene.add(c); return c; });
    this.panel = this.makePanel(); this.panel.visible = false; core.scene.add(this.panel);
    // Quest controllers: grip takes hold of the room around the globe (one hand moves and turns it, both grips resize and
    // turn it); B / stick press resets the view. The thumbsticks keep turning and
    // resizing the globe as before.
    this.hands = attachXRHands(THREE, core.renderer, core.scene, core.camera, {
      grabbables: () => [],   // the globe is the scene: grip takes hold of the room (one hand moves and turns it, both resize it)
      wake: () => core.requestRender(),
      stick: false,
    });
    this.check();
    core.onFrame((dt, frame) => this.frame(dt, frame));
  }
  async check() { try { this.supported = !!(navigator.xr && await navigator.xr.isSessionSupported('immersive-vr')); } catch (_) { this.supported = false; } this.dispatchEvent(new Event('support')); return this.supported; }
  async toggle() {
    if (this.session) { await this.session.end(); return; }
    const session = await navigator.xr.requestSession('immersive-vr', { optionalFeatures: ['local-floor', 'bounded-floor', 'hand-tracking'] });
    this.session = session; const c = this.core;
    session.addEventListener('end', () => this.onEnd());
    await c.renderer.xr.setSession(session);
    c.xrActive = true; c.orbit.enabled = false; this.prevQuality = c.quality; if (c.quality === 'high') this.lm.setQuality('medium');
    c.earth.position.set(0, 1.25, -1.1); c.earth.scale.setScalar(this.scale); c.earth.rotation.set(0, 0, 0);
    this.orient(); this.panel.visible = false; this.dispatchEvent(new Event('change'));
    try { if (!this.lab) { const { OceanLab } = await import('../layers/ocean/xr-ocean-lab.js'); this.lab = new OceanLab(c, this.lm, this); } if (this.session) this.lab.show(); }
    catch (err) { console.warn('ocean lab', err); }
  }
  orient() { // turn the Earth so the orbit view's longitude faces the learner, plus the thumbstick yaw
    const lon = this.core.orbit.lon * Math.PI / 180; this.core.earth.rotation.set(0, -Math.PI / 2 - lon + this.yaw, 0); }
  onEnd() { const c = this.core; this.session = null; this.lab?.hide(); c.xrActive = false; c.orbit.enabled = true; c.earth.position.set(0, 0, 0); c.earth.scale.setScalar(1); c.earth.rotation.set(0, 0, 0); this.panel.visible = false; if (this.prevQuality !== c.quality) this.lm.setQuality(this.prevQuality); c.resize(); c.requestRender(); this.dispatchEvent(new Event('change')); }
  frame(dt) {
    if (!this.core.xrActive) return false; this.frames++; this.lab?.frame(dt);
    for (const c of this.controllers) { const gp = c.userData.source?.gamepad; if (!gp) continue; const ax = gp.axes.length >= 4 ? [gp.axes[2], gp.axes[3]] : [gp.axes[0] || 0, gp.axes[1] || 0];
      if (this.lab?.mode === 'station') continue;
      if (Math.abs(ax[0]) > 0.15) { this.yaw += ax[0] * dt * 1.6; this.orient(); }
      if (Math.abs(ax[1]) > 0.15) { this.scale = Math.max(0.15, Math.min(0.9, this.scale * Math.exp(-ax[1] * dt * 1.2))); this.core.earth.scale.setScalar(this.scale); } }
    return true;
  }
  select(ctrl) {
    const o = new THREE.Vector3(), d = new THREE.Vector3(0, 0, -1); ctrl.getWorldPosition(o); d.transformDirection(ctrl.matrixWorld);
    if (this.lab?.ray(o, d) || this.lab?.mode === 'station') return;
    const hit = this.core.pickRay(o, d, 900); if (!hit) { this.panel.visible = false; return; }
    hit.kmPerPx = 25; const info = this.core.inspect(hit, 30); this.lastSelect = info; this.showPanel(info);
  }
  makePanel() { const cv = document.createElement('canvas'); cv.width = 1024; cv.height = 512; const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(0.64, 0.32), new THREE.MeshBasicMaterial({ map: t, transparent: true, toneMapped: false, depthTest: false })); m.renderOrder = 20000; m.userData = { cv, t }; return m; }
  showPanel(info) {
    const { cv, t } = this.panel.userData, g = cv.getContext('2d'); g.clearRect(0, 0, cv.width, cv.height);
    g.fillStyle = 'rgba(12,14,22,0.88)'; g.beginPath(); g.roundRect(4, 4, cv.width - 8, cv.height - 8, 28); g.fill(); g.strokeStyle = '#ffd36b'; g.lineWidth = 3; g.stroke();
    const b = info.best; g.fillStyle = '#ffd36b'; g.font = '600 46px system-ui, sans-serif'; g.fillText(b ? b.title : 'This spot', 36, 76);
    g.fillStyle = '#c9d2e3'; g.font = '30px system-ui, sans-serif'; let y = 124; if (b?.layer) { g.fillText(`${b.layer.title} · ${b.layer.dataMode}`, 36, y); y += 46; }
    for (const [k, v] of [...(b?.rows || []).slice(0, 4), ...info.base.slice(0, b ? 1 : 4), ...info.context.slice(0, 2)]) { g.fillStyle = '#8f9bb3'; g.fillText(k + ':', 36, y); g.fillStyle = '#ffffff'; g.fillText(String(v).slice(0, 48), 360, y); y += 44; if (y > 480) break; }
    t.needsUpdate = true; const e = this.core.earth; this.panel.position.set(e.position.x, e.position.y + this.scale + 0.22, e.position.z + 0.05); const head = new THREE.Vector3(); this.core.renderer.xr.getCamera().getWorldPosition(head); this.panel.lookAt(head); this.panel.visible = true;
  }
}
