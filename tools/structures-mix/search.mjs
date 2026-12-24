// Which mix of hexagons and triangles holds most? node tools/structures-mix/search.mjs [--draw]
// Every sheet gets the same weight and is pressed and slid by the solver the page uses. Where the plates cut through a pattern matters, so each
// pattern is tried at several places and the middle result is printed with the lowest and highest. --draw prints the small drawings on the page.
import { lattice, testBlock, MATERIALS } from '../../science/structures/structures-core.mjs';

const key = (p) => p.map((v) => Math.round(v * 1e5)).join(), toward = (P, Q, s) => [P[0] + (Q[0] - P[0]) * s, P[1] + (Q[1] - P[1]) * s];
/** A block from line segments, with corners in order of height as the solver expects. */
function block(segments) {
  const id = new Map(), nodes = [], walls = new Map(), at = (p) => { const k = key(p); if (!id.has(k)) { id.set(k, nodes.length); nodes.push(p); } return id.get(k); };
  for (const [p, q] of segments) { const a = at(p), b = at(q); if (a !== b) walls.set(a < b ? `${a}|${b}` : `${b}|${a}`, [a, b]); }
  const order = nodes.map((_, i) => i).sort((i, j) => nodes[i][1] - nodes[j][1] || nodes[i][0] - nodes[j][0]), to = []; order.forEach((i, k) => { to[i] = k; });
  const x0 = Math.min(...nodes.map((p) => p[0])), y0 = nodes[order[0]][1], moved = order.map((i) => [nodes[i][0] - x0, nodes[i][1] - y0]);
  return { nodes: moved, walls: [...walls.values()].map(([a, b]) => [to[a], to[b]]), width: Math.max(...moved.map((p) => p[0])), height: moved.at(-1)[1] };
}
/** The bee's sheet with a triangle around every joint, `s` of a wall away from it; keep: false takes the joint itself out. */
function joints(s, size, keep) {
  const b = lattice('hexagon', size), P = b.nodes, near = P.map(() => []), out = [];
  for (const [p, q] of b.walls) { near[p].push(q); near[q].push(p); const A = toward(P[p], P[q], s), B = toward(P[q], P[p], s); if (keep) out.push([P[p], A], [B, P[q]]); out.push([A, B]); }
  near.forEach((q, i) => { for (let a = 0; a < q.length; a++) for (let c = a + 1; c < q.length; c++) out.push([toward(P[i], P[q[a]], s), toward(P[i], P[q[c]], s)]); });
  return block(out);
}
/** A triangle sheet with corners taken out at every (i, j) step on axes at 60 degrees. Each one leaves a hexagon. */
function rooms(i, j, size, [a0, r0]) {
  const l = Math.sqrt(4 / Math.sqrt(3)), h = l * Math.sqrt(3) / 2, b = lattice('triangle', size), T = i * i + i * j + j * j;
  const gone = b.nodes.map(([x, y]) => { const r = Math.round(y / h), a = Math.round(x / l - r / 2) - a0, c = r - r0; return ((i + j) * a + j * c) % T === 0 && (-j * a + i * c) % T === 0; });
  const c = block(b.walls.filter(([p, q]) => !gone[p] && !gone[q]).map(([p, q]) => [b.nodes[p], b.nodes[q]])); return Math.abs(c.height - b.height) < 1e-6 ? c : null;
}
const places = (i, j, size) => { const out = []; for (let a = 0; a < Math.max(i + j, 2); a++) for (let r = 0; r < Math.min(i, 3); r++) { const b = rooms(i, j, size, [a, r]); if (b) out.push(b); } return out; };
const N = 12, PATTERNS = {
  Hexagon: () => [lattice('hexagon', N)], Square: () => [lattice('square', N)], Triangle: () => [lattice('triangle', N)],
  'Braced hexagon': () => [joints(0.3, 9, true)], 'Triangle for each joint': () => [joints(0.3, 9, false)],
  Kagome: () => places(2, 0, N), Snub: () => places(2, 1, N), 'Tri-comb': () => places(3, 0, N),
};
if (process.argv.includes('--draw')) {
  for (const [name, b] of [['Braced hexagon', joints(0.3, 4, true)], ['Kagome', rooms(2, 0, 9, [1, 1])], ['Tri-comb', lattice('mix', 9)]]) {
    const k = 100 / Math.max(b.width, b.height), f = (p) => `${(p[0] * k).toFixed(1)} ${((b.height - p[1]) * k).toFixed(1)}`;
    console.log(`${name}\t${(b.width * k).toFixed(0)}\t${(b.height * k).toFixed(0)}\t${b.walls.map(([p, q]) => `M${f(b.nodes[p])}L${f(b.nodes[q])}`).join('')}`);
  }
} else for (const [material, rho] of [['aluminum', 0.03], ['aluminum', 0.1], ['aluminum', 0.2]]) {
  console.log(`\n${MATERIALS[material].name}, ${rho * 100}% wall: MPa held, middle (lowest to highest)`);
  for (const [name, make] of Object.entries(PATTERNS)) console.log(name.padEnd(24), ['press', 'slide'].map((load) => {
    const v = []; let missed = 0;
    for (const b of make()) { const m = MATERIALS[material], length = b.walls.reduce((s, [p, q]) => s + Math.hypot(b.nodes[p][0] - b.nodes[q][0], b.nodes[p][1] - b.nodes[q][1]), 0);
      try { const r = testBlock(b, rho * b.width * b.height / length, load), pull = r.force / b.width; v.push(Math.min(pull * m.yield / r.maxStress, pull * m.E * r.buckle)); } catch { missed++; } } // the buckling search does not always settle
    v.sort((a, b) => a - b); return `${load} ${v[v.length >> 1].toFixed(3)} (${v[0].toFixed(3)} to ${v.at(-1).toFixed(3)})${missed ? ` ${missed} unsolved` : ''}`; }).join('   '));
}
