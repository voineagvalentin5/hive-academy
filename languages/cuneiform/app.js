// Press a tablet: the page of the Academy's cuneiform lab.
//
// The tablet, the lamp and the stylus are desk.js; what is right and what comes next is engine.js. This file is only the page's half:
// a camera you can turn, the mouse, a finger or the keyboard to press with, the lamp you can drag, and the words beside it. The Hive
// Academy HUD builds its desk (in VR) from the same two files, so a tablet is judged the same way there.
//
// Nothing is sent anywhere and nothing is kept: a session lives in this page.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { createDesk, ROOM, LAMP_DEFAULT } from './desk.js';
import { dressDesk } from './dress.js';
import { createSession, KINDS, SHAPES, FACE, lampWords } from './engine.js';

const $ = (id) => document.getElementById(id);
const view = $('view');
const mq = window.matchMedia ? matchMedia('(prefers-reduced-motion: reduce)') : null;
const reduced = () => Boolean(mq?.matches);

let renderer = null;
try {
  renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  if (!renderer.getContext()) throw new Error('no gl');
} catch { $('nogl').hidden = false; renderer = null; }
if (renderer) start();

function start() {
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  const canvas = renderer.domElement;
  canvas.tabIndex = 0;
  canvas.setAttribute('aria-label', 'The clay tablet. Arrow keys move the stylus, Enter presses the chosen wedge.');
  canvas.setAttribute('aria-describedby', 'cu-count');
  view.prepend(canvas);
  // A finger taps and a mouse clicks: the little hint on the picture says the one that fits.
  if (window.matchMedia?.('(pointer: coarse)').matches) view.querySelector('.s3-pill').textContent = 'Tap the clay to press · drag to look · the Light sliders move the lamp';

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(ROOM);
  const desk = createDesk({ reduced });
  scene.add(desk.group);
  const look = dressDesk({ renderer, desk });
  const cam = desk.views.close;
  const camera = new THREE.PerspectiveCamera(cam.fov, 1, 0.05, 20);
  const roomy = view.clientWidth >= 600; // room for the lamp in the picture: stand a little further back than the desk's own close view
  if (roomy) camera.position.set(0.02, 0.5, 0.67); else camera.position.set(...cam.eye);

  // The lamp can be grabbed with the mouse or a finger: this listener comes first, so a drag that starts on the lamp is not a turn.
  const ray = new THREE.Raycaster();
  const point = (ev) => {
    const r = canvas.getBoundingClientRect();
    ray.setFromCamera(new THREE.Vector2(((ev.clientX - r.left) / r.width) * 2 - 1, -((ev.clientY - r.top) / r.height) * 2 + 1), camera);
    return ray.ray;
  };
  let drag = null; // the lamp being dragged: { x, y, az, el }
  let down = null; // a press that may turn out to be a click: { x, y }
  canvas.addEventListener('pointerdown', (ev) => {
    if (ev.button !== 0) return;
    down = { x: ev.clientX, y: ev.clientY };
    const s = desk.lampSphere();
    if (point(ev).intersectSphere(new THREE.Sphere(s.centre, s.radius), new THREE.Vector3())) {
      const l = desk.lampTarget;
      drag = { x: ev.clientX, y: ev.clientY, az: l.azimuth, el: l.elevation };
      canvas.setPointerCapture(ev.pointerId);
      ev.stopImmediatePropagation();
    } else {
      const r = point(ev);
      desk.aim(r.origin, r.direction); // a finger shows the ghost where it is about to press
    }
  }, true);

  const controls = new OrbitControls(camera, canvas);
  controls.target.set(...(roomy ? [-0.06, 0.16, -0.05] : [-0.02, 0.07, 0]));
  controls.enablePan = false;
  controls.enableDamping = !reduced();
  controls.dampingFactor = 0.1;
  controls.minDistance = 0.3;
  controls.maxDistance = 1.3;
  controls.minPolarAngle = 0.25;
  controls.maxPolarAngle = 1.45;
  controls.minAzimuthAngle = -1;
  controls.maxAzimuthAngle = 1;
  controls.touches = { ONE: THREE.TOUCH.ROTATE, TWO: THREE.TOUCH.DOLLY_ROTATE };

  canvas.addEventListener('pointermove', (ev) => {
    if (drag) {
      desk.setLamp({ azimuth: drag.az + (ev.clientX - drag.x) * 0.45, elevation: drag.el - (ev.clientY - drag.y) * 0.3 }, { now: true });
      paintLight();
      return;
    }
    if (down && Math.hypot(ev.clientX - down.x, ev.clientY - down.y) > 6) down = null; // it is a turn, not a click
    if (ev.pointerType === 'mouse' || down) { const r = point(ev); desk.aim(r.origin, r.direction); }
  });
  canvas.addEventListener('pointerleave', () => { if (!drag) desk.clearAim(); });
  canvas.addEventListener('pointerup', (ev) => {
    if (drag) { drag = null; return; }
    const click = down && ev.button === 0;
    down = null;
    if (!click) return;
    const r = point(ev);
    desk.aim(r.origin, r.direction);
    pressNow();
  });
  canvas.addEventListener('pointercancel', () => { drag = null; down = null; });

  // --- the keyboard: a stylus you move over the clay, and the keys for the rest ----------------------------------------------------
  const cursor = { x: FACE.w / 2, y: FACE.h / 2 };
  const aimAtCursor = () => {
    desk.group.updateWorldMatrix(true, true);
    const p = desk.tablet.group.localToWorld(desk.tablet.surfacePoint(cursor.x, cursor.y));
    desk.aim(camera.position, p.sub(camera.position).normalize());
  };
  canvas.addEventListener('focus', aimAtCursor);
  canvas.addEventListener('blur', () => desk.clearAim());
  canvas.addEventListener('keydown', (ev) => {
    if (ev.ctrlKey || ev.metaKey || ev.altKey) return;
    const step = ev.shiftKey ? 1 : 0.25;
    const k = ev.key;
    let handled = true;
    if (k === 'ArrowLeft') cursor.x -= step;
    else if (k === 'ArrowRight') cursor.x += step;
    else if (k === 'ArrowUp') cursor.y -= step;
    else if (k === 'ArrowDown') cursor.y += step;
    else if (k === 'Enter' || k === ' ') { aimAtCursor(); pressNow(); } else if (k === 'Backspace' || k === 'Delete') undo();
    else if (/^[1-4]$/.test(k)) chooseTool(KINDS[Number(k) - 1]);
    else if (k === 'a' || k === 'A') desk.nudgeLamp(-15, 0);
    else if (k === 'd' || k === 'D') desk.nudgeLamp(15, 0);
    else if (k === 'w' || k === 'W') desk.nudgeLamp(0, 6);
    else if (k === 's' || k === 'S') desk.nudgeLamp(0, -6);
    else handled = false;
    if (!handled) return;
    ev.preventDefault();
    cursor.x = Math.min(FACE.w, Math.max(0, cursor.x));
    cursor.y = Math.min(FACE.h, Math.max(0, cursor.y));
    if (/^Arrow/.test(k)) aimAtCursor();
    paintLight();
  });

  // --- the lab ---------------------------------------------------------------------------------------------------------------------------
  let session = createSession();
  let feedback = null;

  function setTask() {
    const v = session.view();
    desk.smooth();
    desk.setModel(v.model, v.modelDepth);
    if (v.kind === 'hidden') desk.setLamp({ azimuth: 0, elevation: 78 }); // under an overhead light the number hides
    feedback = null;
  }
  function pressNow() {
    if (!writes()) return;
    if (desk.press()) { feedback = null; paint(); }
  }
  function undo() { if (writes() && desk.undo()) { feedback = null; paint(); } }
  function chooseTool(kind) { if (!writes()) return; desk.setTool(kind); paintTools(); }
  const writes = () => ['press', 'copy', 'write'].includes(session.view().kind) && !session.view().done;

  // the tools
  const toolRow = document.querySelector('#cu-tools .cu-tool-row');
  const POLY = { vertical: '-8,-16 8,-16 0,17', horizontal: '-16,-8 -16,8 17,0', diagonal: '-17,-4 -4,-17 13,13', corner: '8,-10 8,10 -9,0' };
  const toolButtons = KINDS.map((kind, i) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'cu-tool';
    b.dataset.kind = kind;
    b.title = SHAPES[kind].note;
    b.innerHTML = `<span>${SHAPES[kind].label.replace(' wedge', '')}<small> ${i + 1}</small></span><svg viewBox="-20 -20 40 40" aria-hidden="true"><polygon points="${POLY[kind]}"/></svg>`;
    b.addEventListener('click', () => { chooseTool(kind); });
    toolRow.append(b);
    return b;
  });
  function paintTools() {
    const on = writes();
    for (const b of toolButtons) { b.setAttribute('aria-pressed', String(on && desk.tool === b.dataset.kind)); b.disabled = !on; }
  }

  // the text
  const out = { step: $('cu-step'), prompt: $('cu-prompt'), feedback: $('cu-feedback'), hint: $('cu-hint'), count: $('cu-count'), answers: $('cu-answers'), tools: $('cu-tools') };
  const btn = { check: $('cu-check'), next: $('cu-next'), undo: $('cu-undo'), smooth: $('cu-smooth'), skip: $('cu-skip') };
  function paint() {
    const v = session.view();
    out.step.textContent = v.done ? 'All done' : `Step ${v.step + 1} of ${v.steps} · ${v.stepTitle}${v.tasks > 1 ? ` · ${v.task + 1} of ${v.tasks}` : ''}`;
    out.prompt.textContent = v.done ? 'Every step is done. You pressed the four wedges, copied a teacher’s row, and read and wrote numbers in base 60, the way scribes counted.' : v.prompt;
    out.feedback.textContent = feedback?.message ?? '';
    out.feedback.className = `cu-feedback${feedback ? (feedback.ok ? ' is-ok' : ' is-no') : ''}`;
    out.hint.hidden = !(v.showHint && !v.solved && !v.done);
    out.hint.textContent = `Hint: ${v.hint}`;
    const on = writes();
    out.tools.hidden = v.done;
    out.answers.hidden = !(v.choices && !v.solved && !v.done);
    btn.check.hidden = !on || v.solved;
    btn.check.disabled = desk.wedges.length === 0;
    btn.undo.hidden = btn.smooth.hidden = !on;
    btn.undo.disabled = btn.smooth.disabled = desk.wedges.length === 0;
    btn.next.hidden = !(v.solved || v.done);
    btn.next.textContent = v.done ? 'Start again' : v.step === v.steps - 1 && v.task === v.tasks - 1 ? 'Finish' : 'Next';
    btn.skip.hidden = v.done;
    out.count.textContent = on ? desk.describe() : '';
    if (v.choices && !v.solved) {
      out.answers.replaceChildren(...v.choices.map((n) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.textContent = String(n);
        b.addEventListener('click', () => { feedback = session.check(n); paint(); });
        return b;
      }));
    }
    paintTools();
    paintLight();
  }

  // the light
  const az = $('cu-az');
  const el = $('cu-el');
  function paintLight() {
    const l = desk.lampTarget;
    if (document.activeElement !== az) az.value = String(Math.round(l.azimuth));
    if (document.activeElement !== el) el.value = String(Math.round(l.elevation));
    $('cu-az-out').textContent = `${Math.round(l.azimuth)}°`;
    $('cu-el-out').textContent = `${Math.round(l.elevation)}°`;
    $('cu-lamp').textContent = `Light ${lampWords(l)}`;
  }
  const fromSliders = () => { desk.setLamp({ azimuth: Number(az.value), elevation: Number(el.value) }, { now: true }); paintLight(); };
  az.addEventListener('input', fromSliders);
  el.addEventListener('input', fromSliders);
  $('cu-reset').addEventListener('click', () => { desk.setLamp(LAMP_DEFAULT, { now: true }); paintLight(); });

  btn.check.addEventListener('click', () => { feedback = session.check(desk.wedges); paint(); });
  btn.next.addEventListener('click', () => {
    if (session.view().done) { session = createSession(); } else session.next();
    setTask();
    paint();
  });
  btn.skip.addEventListener('click', () => { session.skip(); setTask(); paint(); });
  btn.undo.addEventListener('click', undo);
  btn.smooth.addEventListener('click', () => { desk.smooth(); feedback = null; paint(); });

  // --- drawing -------------------------------------------------------------------------------------------------------------------------
  function resize() {
    const w = view.clientWidth || 640;
    const h = view.clientHeight || 400;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }
  new ResizeObserver(resize).observe(view);
  resize();
  let last = performance.now();
  // Nothing on the desk moves by itself, so it is drawn at full speed only for a moment after something happens, and twice a second otherwise.
  // That keeps a laptop without a graphics chip quick to answer, and saves battery everywhere.
  let awake = last + 3000;
  let drawn = 0;
  // Ten slow frames in a row (under about 25 a second) and the desk drops its shadows and grain for good. ?full keeps them, for pictures.
  let slow = new URLSearchParams(location.search).has('full') ? -Infinity : 0;
  const wake = () => { awake = performance.now() + 1200; };
  for (const type of ['pointerdown', 'pointermove', 'pointerup', 'wheel', 'keydown', 'input', 'click', 'focusin']) document.addEventListener(type, wake, { capture: true, passive: true });
  controls.addEventListener('change', wake);
  new ResizeObserver(wake).observe(view);
  renderer.setAnimationLoop((now) => {
    const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
    if (!document.hidden && now < awake && slow < 10) { slow = now - last > 40 ? slow + 1 : Math.min(slow, 0); if (slow === 10) look.lighter(); }
    last = now;
    desk.update(dt);
    look.shadows();
    controls.update();
    if (now > awake && now - drawn < 500) return;
    drawn = now;
    renderer.render(scene, camera);
  });

  setTask();
  paint();
  if (new URLSearchParams(location.search).has('debug')) window.__cu = { THREE, desk, camera, controls, canvas, renderer, scene, get session() { return session; }, paint, setTask, get feedback() { return feedback; } };
}
