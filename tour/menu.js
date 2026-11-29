// Study menu: one panel per subject in /subjects.json, standing in an arc on the teaching floor.
import * as THREE from 'three';

const W = 0.62, H = 0.42, RADIUS = 2.0, STEP = 19 * Math.PI / 180;

function face(subject, hot) {
  const c = document.createElement('canvas');
  c.width = 620; c.height = 420;
  const g = c.getContext('2d');
  g.fillStyle = hot ? '#f2b632' : '#141416';
  g.beginPath(); g.roundRect(5, 5, 610, 410, 34); g.fill();
  g.lineWidth = 8; g.strokeStyle = '#f2b632'; g.stroke();
  g.textAlign = 'center';
  g.fillStyle = hot ? '#141416' : '#ffffff';
  let size = 84;
  do g.font = `600 ${size}px Inter, system-ui, sans-serif`; while (g.measureText(subject.title).width > 550 && (size -= 4) > 40);
  g.fillText(subject.title, 310, 175);
  g.font = '400 34px Inter, system-ui, sans-serif';
  const lines = [''];
  for (const word of subject.blurb.split(' ')) {
    const next = (lines.at(-1) + ' ' + word).trim();
    if (g.measureText(next).width > 530 && lines.at(-1)) lines.push(word); else lines[lines.length - 1] = next;
  }
  lines.forEach((line, i) => g.fillText(line, 310, 260 + i * 46));
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

/** at / toward: [x, z] in three.js space. The arc is centred on `at`, facing back to someone standing there. */
export function createMenu(subjects, at, toward) {
  const group = new THREE.Group();
  group.position.set(at[0], 0, at[1]);
  group.rotation.y = Math.atan2(-(toward[0] - at[0]), -(toward[1] - at[1]));
  group.visible = false;
  const panels = subjects.map((subject, i) => {
    const maps = [face(subject, false), face(subject, true)];
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(W, H),
      new THREE.MeshBasicMaterial({ map: maps[0], transparent: true, toneMapped: false }));
    const a = (i - (subjects.length - 1) / 2) * STEP;
    mesh.position.set(Math.sin(a) * RADIUS, 1.25, -Math.cos(a) * RADIUS);
    mesh.rotation.y = -a;
    mesh.userData = { subject, maps };
    group.add(mesh);
    return mesh;
  });
  const cast = new THREE.Raycaster();
  return {
    group, panels,
    /** The panel a ray lands on, or null (always null while the menu is hidden). */
    pick(origin, direction) {
      if (!group.visible) return null;
      group.updateMatrixWorld(true);
      cast.set(origin, direction);
      return cast.intersectObjects(panels, false)[0]?.object ?? null;
    },
    highlight(hot) {
      for (const p of panels) p.material.map = p.userData.maps[hot.has(p) ? 1 : 0];
    },
  };
}
