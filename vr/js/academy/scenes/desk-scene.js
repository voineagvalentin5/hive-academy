// The scribe's desk as a scene: a table, a clay tablet, a lamp and a stylus in front of you, in the same session as the HUD.
//
// This is the half of a desk that belongs to the HUD: where the desk stands, what the controllers and keys do to it, and the task the
// stage shows. The desk itself (the tablet, the clay, the lamp) and the lab's rules (what a number looks like, what is right) are the
// Academy lab's own modules, pinned in vendor/languages/cuneiform/, so the lab's page and the headset judge a tablet the same way.
//
// Nothing here moves you: the session's space is left alone (a desk is not a place to walk). The desk is set down in front of you, at
// arm's length, when it starts. Pointing is the HUD's ordinary ray: scenes.js hands this the rays that are not on the HUD.
//   trigger         press the chosen wedge into the clay where the ray lands (a stylus hovers there, and a ghost wedge shows the spot)
//   grip            carry the lamp with that hand, for as long as it is held
//   left stick      swing the lamp round the tablet (sideways) and raise or lower it (up and down)
//   W A S D         the same, on a screen
// The tools, the task, the check and the way out are on the stage (desk-panel.js).
import * as THREE from 'three';

const AHEAD = 0.5; // metres in front of your head the desk is set down, in a headset
const BELOW = 0.5; // and how far under your head the table's top is
const axes = (gp) => (gp.axes.length >= 4 ? [gp.axes[2] ?? 0, gp.axes[3] ?? 0] : [gp.axes[0] ?? 0, gp.axes[1] ?? 0]);

export function createDeskScene({ renderer, root, camera, look, worlds, inputs, notify, reduceMotion, keys }) {
  let on = null; // { id, def, desk, engine, session, ROOM }
  let feedback = null; // what the last check said: { ok, message }
  let engaged = false; // has anything been pressed yet (the first press clears the HUD)
  const _v = new THREE.Vector3();
  const _f = new THREE.Vector3();
  const EYE = new THREE.Vector3();

  /** The task on the tablet: the teacher's row, or the number to read, in smooth clay; a hidden number starts under an overhead light. */
  function setTask() {
    const v = on.session.view();
    on.desk.smooth();
    on.desk.setModel(v.model, v.modelDepth);
    if (v.kind === 'hidden') on.desk.setLamp({ azimuth: 0, elevation: 78 });
    feedback = null;
  }

  /** Set the desk down and start. `mods` is [desk.js, engine.js]; `head` is { position, quaternion } in the session's space. */
  function mount({ id, def, mods }, head) {
    const [deskMod, engine] = mods;
    const desk = deskMod.createDesk({ reduced: reduceMotion });
    on = { id, def, desk, engine, session: engine.createSession(), ROOM: deskMod.ROOM, LAMP: deskMod.LAMP_DEFAULT };
    engaged = false;
    feedback = null;
    if (renderer.xr.isPresenting) {
      _f.set(0, 0, -1).applyQuaternion(head.quaternion);
      _f.y = 0;
      if (_f.lengthSq() < 1e-6) _f.set(0, 0, -1);
      _f.normalize();
      desk.group.position.set(head.position.x + _f.x * AHEAD, head.position.y - BELOW, head.position.z + _f.z * AHEAD);
      desk.group.rotation.y = Math.atan2(-_f.x, -_f.z); // the desk's far side is the way you face
    } else {
      desk.group.position.set(0, 0, 0);
      desk.group.rotation.y = 0;
      EYE.set(...desk.views.wide.eye);
      camera.position.copy(EYE);
      look.yaw = 0;
      look.pitch = THREE.MathUtils.degToRad(desk.views.wide.pitch); // level enough that the stage's panel is above the tablet in the same view
    }
    desk.group.updateWorldMatrix(true, true);
    root.add(desk.group);
    root.background = new THREE.Color(on.ROOM);
    root.fog = null;
    worlds.hold(on.ROOM);
    setTask();
    return on.ROOM;
  }

  function unmount() {
    if (!on) return;
    root.remove(on.desk.group);
    on.desk.dispose();
    on = null;
    feedback = null;
  }

  /** Every frame: the lamp (a hand carries it, the left stick or W A S D swing it), then the desk. */
  function update(dt) {
    if (!on) return;
    const { desk } = on;
    if (renderer.xr.isPresenting) {
      const list = inputs().filter((i) => i.gamepad);
      const carrier = list.find((i) => i.gamepad.buttons[1]?.pressed && i.controller);
      if (carrier) {
        carrier.controller.getWorldPosition(_v);
        desk.carryLamp(_v);
      } else {
        const left = list.find((i) => i.handedness === 'left');
        if (left) {
          const [ax, ay] = axes(left.gamepad);
          if (Math.abs(ax) > 0.2 || Math.abs(ay) > 0.2) desk.nudgeLamp(ax * 80 * dt, -ay * 50 * dt);
        }
      }
    } else {
      const k = keys();
      const dA = (k.has('d') ? 1 : 0) - (k.has('a') ? 1 : 0);
      const dE = (k.has('w') ? 1 : 0) - (k.has('s') ? 1 : 0);
      if (dA || dE) desk.nudgeLamp(dA * 70 * dt, dE * 45 * dt);
      camera.position.copy(EYE.set(...desk.views.wide.eye)); // a desk is not walked about: the camera stays at its stool
    }
    desk.update(dt);
  }

  /** A ray over the desk: shows where a press would land and returns how far away that is, or null. */
  const hover = (origin, direction) => (on ? on.desk.aim(origin, direction)?.distance ?? null : null);
  function clearHover() { on?.desk.clearAim(); }
  /** A press on the desk. Returns true when a desk is on. */
  function press(origin, direction) {
    if (!on) return false;
    on.desk.aim(origin, direction);
    const w = on.desk.press();
    if (w) {
      feedback = null;
      notify('press');
      if (!engaged) { engaged = true; notify('engaged'); }
    }
    return true;
  }

  // --- what the stage can do -------------------------------------------------------------------------------------------------------
  const act = {
    tool(kind) { on.desk.setTool(kind); notify('tool'); },
    light(dir) {
      const d = on.desk;
      if (dir === 'left') d.nudgeLamp(-25, 0);
      else if (dir === 'right') d.nudgeLamp(25, 0);
      else if (dir === 'higher') d.nudgeLamp(0, 9);
      else if (dir === 'lower') d.nudgeLamp(0, -9);
      else if (dir === 'reset') d.setLamp(on.LAMP);
      notify('light');
    },
    undo() { on.desk.undo(); feedback = null; notify('press'); },
    smooth() { on.desk.smooth(); feedback = null; notify('press'); },
    check() { feedback = on.session.check(on.desk.wedges); notify('feedback'); },
    answer(n) { feedback = on.session.check(n); notify('feedback'); },
    next() { on.session.next(); setTask(); notify('task'); },
    skip() { on.session.skip(); setTask(); notify('task'); },
    goto(step) { on.session.goto(step); setTask(); notify('task'); },
  };

  function status() {
    if (!on) return null;
    const lamp = on.desk.lampTarget;
    return {
      tool: on.desk.tool,
      tools: on.engine.KINDS.map((k) => ({ kind: k, label: on.engine.SHAPES[k].label, note: on.engine.SHAPES[k].note })),
      wedges: on.desk.wedges.length,
      lamp,
      lampWords: on.engine.lampWords(lamp), // the lab's own words for where the light is, so the page and the headset say the same
      task: on.session.view(),
      feedback,
      sentence: on.desk.describe(),
    };
  }

  return { mount, unmount, update, hover, clearHover, press, act, status, get active() { return Boolean(on); }, get desk() { return on?.desk ?? null; }, get session() { return on?.session ?? null; } };
}
