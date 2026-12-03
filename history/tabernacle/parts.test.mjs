/* node history/tabernacle/parts.test.mjs

   Checks the selection logic and wording in parts.js against the model's own numbers in model/tabernacle-parts.json (which
   must agree with the sizes in cubits that the text gives), that the nodes of the model (model/tabernacle-parts.glb) are all
   known to holo-shapes.js and that every selection lights something up there, that world.js is well formed (four places to look
   from, each with its pictures and its map), that the files the lesson names exist, and that the scripts and the lesson page
   fetch nothing from another host and carry no analytics. The browser behaviour (picking, the hologram, the layout) is not covered
   here: it needs a browser. */
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const text = (p) => readFileSync(join(here, p), 'utf8');
const load = (source) => import('data:text/javascript;base64,' + Buffer.from(source).toString('base64'));
// parts.js is a browser module with a .js name: load it from its text, so this runs whatever the package type is
const P = await load(text('parts.js'));
const info = JSON.parse(text('model/tabernacle-parts.json'));

// holo-shapes.js and world.js import three.js and each other: give them stand-ins, so that their logic can be run here
const THREE_STUB = `const THREE = { Vector3: class { constructor(x = 0, y = 0, z = 0) { this.x = x; this.y = y; this.z = z; } } };`;
const { shapes } = await load(text('holo-shapes.js').replace(/^import \* as THREE from 'three';$/m, THREE_STUB));
const worldSrc = 'const parts = null, shapes = null;\n' + text('world.js').replace(/^import .*$/gm, '').replace("new URL('./', import.meta.url).href", "'file:///lesson/'").replace('export default', 'export const world =');
const { world } = await load(worldSrc);

let n = 0;
const test = (name, fn) => { fn(); n++; console.log('ok', name); };

const upTo = (k) => Array.from({ length: k }, (_, i) => i + 1);
const ALL = [
  { kind: 'camp' }, { kind: 'court' }, { kind: 'gate' }, { kind: 'tent' }, { kind: 'door' }, { kind: 'altar' }, { kind: 'laver' },
  { kind: 'inside' }, ...upTo(12).map((n) => ({ kind: 'item', n })),
  { kind: 'levites' }, ...upTo(4).map((n) => ({ kind: 'levite', n })),
  { kind: 'tribes' }, ...upTo(4).map((n) => ({ kind: 'tribe', n })),
];
const STATIONS = ['camp', 'court', 'holy', 'most'];

test('a selection round-trips through its key, and a bad key is nothing', () => {
  const keys = new Set();
  for (const s of ALL) {
    assert.deepEqual(P.parse(P.key(s)), s);
    assert.ok(P.same(s, P.parse(P.key(s))));
    keys.add(P.key(s));
  }
  assert.equal(keys.size, ALL.length, 'every selection has its own key');
  assert.equal(P.key(null), '');
  for (const bad of ['', 'nonsense', 'item:0', 'item:13', 'levite:5', 'tribe:x', 'tribe:1.5', 'tent:1x1x', 'pyramid:khufu']) {
    const got = P.parse(bad);
    assert.ok(got === null || (bad === 'tent:1x1x' && got.kind === 'tent'), `"${bad}"`);
  }
  assert.ok(!P.same({ kind: 'item', n: 1 }, { kind: 'inside' }));
});

test('the ID map code stands for a part of the camp, or of what is inside the tent', () => {
  assert.equal(P.fromCode(0, 0, 0), null);                                              // not the camp: the sky, the sand
  assert.deepEqual(P.fromCode(1, 1, 0), { kind: 'court' });                             // a hanging or a pillar
  assert.deepEqual(P.fromCode(1, 2, 0), { kind: 'gate' });                              // the screen across the entrance
  assert.deepEqual(P.fromCode(2, 1, 0), { kind: 'tent' });
  assert.deepEqual(P.fromCode(2, 2, 0), { kind: 'door' });                              // the door of the tent has a part of its own, the way in
  assert.deepEqual(P.fromCode(3, 1, 0), { kind: 'altar' });
  assert.deepEqual(P.fromCode(4, 1, 0), { kind: 'laver' });
  assert.deepEqual(P.fromCode(5, 1, 3), { kind: 'levite', n: 3 });
  assert.deepEqual(P.fromCode(5, 1, 0), { kind: 'levites' });
  assert.deepEqual(P.fromCode(6, 1, 2), { kind: 'tribe', n: 2 });
  assert.deepEqual(P.fromCode(6, 2, 4), { kind: 'tribe', n: 4 });                       // a standard belongs to its camp
  for (let g = 1; g <= 12; g++) assert.deepEqual(P.fromCode(7, g, 0), { kind: 'item', n: g }, `inside, green ${g}`);   // red 7: inside the tent, green the piece
  assert.deepEqual(P.fromCode(7, 13, 0), { kind: 'door' });                              // the door seen from inside
  assert.equal(P.fromCode(8, 1, 0), null);
});

test('what a selection lights up in the picture of a station: its code, with 0 for "any"', () => {
  assert.deepEqual(P.codeOf(null), { r: 0, g: 0, b: 0 });
  assert.deepEqual(P.codeOf({ kind: 'camp' }, 'camp'), { r: 0, g: 0, b: 0 });           // the whole picture is the camp: nothing is singled out
  assert.deepEqual(P.codeOf({ kind: 'court' }, 'court'), { r: 1, g: 0, b: 0 });         // hangings, pillars and the gate
  assert.deepEqual(P.codeOf({ kind: 'gate' }, 'camp'), { r: 1, g: 2, b: 0 });
  assert.deepEqual(P.codeOf({ kind: 'tent' }, 'court'), { r: 2, g: 0, b: 0 });
  assert.deepEqual(P.codeOf({ kind: 'door' }, 'court'), { r: 2, g: 2, b: 0 });
  assert.deepEqual(P.codeOf({ kind: 'door' }, 'holy'), { r: 7, g: 13, b: 0 });          // seen from inside, the door is another code
  assert.deepEqual(P.codeOf({ kind: 'inside' }, 'camp'), { r: 2, g: 0, b: 0 });         // from outside, the inside is the tent
  assert.deepEqual(P.codeOf({ kind: 'inside' }, 'holy'), { r: 0, g: 0, b: 0 });         // from inside, the whole picture is the inside: nothing is singled out, and the view does not turn
  assert.deepEqual(P.codeOf({ kind: 'item', n: 6 }, 'holy'), { r: 7, g: 6, b: 0 });
  assert.deepEqual(P.codeOf({ kind: 'levite', n: 2 }, 'camp'), { r: 5, g: 0, b: 2 });
  assert.deepEqual(P.codeOf({ kind: 'tribes' }, 'camp'), { r: 6, g: 0, b: 0 });
  for (const s of ALL.filter((x) => !['camp', 'inside'].includes(x.kind))) {
    for (const st of STATIONS) {
      if (P.stationOf(s, st)) continue;                                                 // only what can be shown from there
      const c = P.codeOf(s, st);
      assert.deepEqual(P.fromCode(c.r, c.g || 1, c.b), s.kind === 'court' ? { kind: 'court' } : s, `${P.key(s)} from ${st}`);   // everything with a place in a picture comes back as itself
    }
  }
});

test('the codes the viewer trusts are the ones the ID maps hold, and noise is not one of them', () => {
  const good = [[0, 0, 0], [1, 1, 0], [1, 2, 0], [2, 1, 0], [2, 2, 0], [3, 1, 0], [4, 1, 0], [5, 1, 1], [5, 1, 4], [6, 1, 1], [6, 1, 4], [6, 2, 1], [6, 2, 4],
    ...upTo(13).map((g) => [7, g, 0])];
  for (const c of good) assert.ok(P.isCode(...c), c.join());
  for (const c of [[0, 0, 1], [1, 0, 0], [1, 3, 0], [3, 2, 0], [4, 1, 1], [5, 1, 0], [5, 1, 5], [5, 2, 1], [6, 1, 0], [6, 3, 1], [7, 0, 0], [7, 14, 0], [7, 1, 1], [8, 1, 0], [2, 1, 1]]) assert.ok(!P.isCode(...c), c.join());
  for (const c of good) { const s = P.fromCode(...c); assert.ok(c[0] === 0 ? s === null : s !== null, c.join()); }
});

test('the names', () => {
  const names = ALL.map((s) => P.label(s));
  assert.ok(names.every((t) => t && !/undefined|NaN/.test(t)));
  assert.equal(new Set(names).size, ALL.length, 'every selection has its own name');
  assert.equal(P.label({ kind: 'tent' }), 'The tent of meeting');
  assert.equal(P.label({ kind: 'door' }), 'The door of the tent');
  assert.equal(P.label({ kind: 'item', n: 1 }), 'The ark of the covenant');
  assert.equal(P.label({ kind: 'item', n: 9 }), 'The golden lampstand');
  assert.equal(P.label({ kind: 'levite', n: 1 }), 'Moses, Aaron and his sons (east)');
  assert.equal(P.label({ kind: 'tribe', n: 1 }), 'Judah, Issachar and Zebulun (east)');
  assert.equal(P.label(null), '');
});

test('the model file agrees with the sizes the text gives, in cubits', () => {
  const c = info.cubit;
  const near = (a, b, tol, what) => assert.ok(Math.abs(a - b) <= tol, `${what}: ${a}, expected ${b}`);
  near(c, 0.4445, 1e-9, 'the model’s cubit');
  near(info.court.length / c, 100, 0.01, 'court length in cubits'); near(info.court.width / c, 50, 0.01, 'court width');
  near(info.court.height / c, 5, 0.01, 'hanging height'); near(info.court.gate_width / c, 20, 0.01, 'gate width');
  near(info.tent.length / c, 30, 0.01, 'tent length'); near(info.tent.width / c, 10, 0.01, 'tent width'); near(info.tent.height / c, 10, 0.01, 'tent height');
  near(info.tent.board_width / c, 1.5, 0.01, 'board width');
  near(info.door.width / c, 10, 0.01, 'the door closes the whole opening');
  assert.equal(info.door.pillars, 5, 'five pillars for the door screen');
  assert.equal(info.tent.boards, 48, '20 + 20 + 6 + 2 boards');
  assert.equal(info.tent.sockets, 96, 'two silver sockets under each board');
  near(info.altar.side / c, 5, 0.01, 'altar'); near(info.altar.h / c, 3, 0.01, 'altar height');
  near(info.ark.l / c, 2.5, 0.01, 'ark length'); near(info.ark.w / c, 1.5, 0.01, 'ark width'); near(info.ark.h / c, 1.5, 0.01, 'ark height');
  near(info.table.l / c, 2, 0.01, 'table length'); near(info.table.w / c, 1, 0.01, 'table width'); near(info.table.h / c, 1.5, 0.01, 'table height');
  near(info.incense.s / c, 1, 0.01, 'altar of incense'); near(info.incense.h / c, 2, 0.01, 'altar of incense height');
  assert.equal(info.laver.size_given, false, 'the text gives no size for the basin');
  assert.equal(info.lamp.size_given, false, 'the text gives no height for the lampstand');
  assert.equal(info.lamp.lamps, 7, 'seven lamps');
  assert.equal(info.camp.standards, 12, 'a standard for each of the twelve tribes');
  assert.ok(info.camp.tents > 200);
  assert.deepEqual(Object.values(info.camp.tribes).map((t) => t.side), ['east', 'south', 'west', 'north']);
  assert.equal(Object.values(info.camp.tribes).reduce((n, t) => n + t.names.length, 0), 12);
  // where things stand: the altar east of the tent, the basin between them, the ark at the back
  assert.ok(info.tent.b[0] < info.laver.c[0] && info.laver.c[0] < info.altar.c[0] && info.altar.c[0] < info.court.gate[0]);
  assert.ok(info.ark.c[0] < info.tent.veil_x && info.tent.veil_x < info.incense.c[0] && info.incense.c[0] < info.tent.b[0], 'the ark behind the veil, the altar of incense before it');
  assert.ok(info.table.c[2] < 0 && info.lamp.c[2] > 0, 'the table on the north side (z points south), the lampstand on the south');
  // the pieces inside the tent lie inside it, where the lesson puts them: the Holy Place or behind the veil
  const inRoom = (name, behind) => {
    const b = info.nodes[name];
    assert.ok(b, `the model has a node ${name}`);
    const [a0, z0] = [info.tent.a[0], info.tent.veil_x];
    const lo = behind ? a0 : z0, hi = behind ? z0 : info.tent.b[0];
    assert.ok(b.min[0] >= lo - 0.05 && b.max[0] <= hi + 0.05, `${name} stands in the ${behind ? 'Most Holy Place' : 'Holy Place'}`);
    assert.ok(Math.abs(b.min[2]) < info.tent.width / 2 && Math.abs(b.max[2]) < info.tent.width / 2, `${name} lies between the walls`);
  };
  for (const name of ['In_ark', 'In_mercy', 'In_cherubim']) inRoom(name, true);
  for (const name of ['In_table', 'In_bread', 'In_frankincense', 'In_vessels', 'In_lamp', 'In_lamps', 'In_flames', 'In_incense']) inRoom(name, false);
  // the cherubim stand on the mercy seat, which lies on the ark; the loaves on the table
  assert.ok(Math.abs(info.nodes.In_mercy.min[1] - info.nodes.In_ark.max[1]) < 0.02 && info.nodes.In_cherubim.min[1] >= info.nodes.In_mercy.max[1] - 0.02);
  assert.ok(info.nodes.In_bread.min[1] >= info.table.h - 0.01 && info.nodes.In_bread.max[1] < info.table.h + 0.4);
});

const LESSON = 'history';
const FACT_KINDS = new Set(['published', 'model']);

test('every part has a title, a lead and tagged facts, wherever the visitor stands', () => {
  for (const s of ALL) {
    for (const st of [null, ...STATIONS]) {
      const d = P.describe(s, info, LESSON, true, st);
      assert.equal(d.title, P.label(s));
      assert.ok(d.lead.length > 20, `${P.key(s)} has a lead`);
      assert.ok(d.facts.length >= 2, `${P.key(s)} has facts`);
      assert.ok(d.facts.some((f) => f.kind === 'model'), `${P.key(s)} says what the model chose`);
      for (const f of d.facts) {
        assert.ok(FACT_KINDS.has(f.kind), `${P.key(s)}: a fact says whether it is Scripture or the model's`);
        assert.ok(f.text && !/undefined|NaN|null/.test(f.text), `${P.key(s)}: ${f.text}`);
      }
      assert.equal(d.hidden, false);
      assert.ok(d.go === null || (STATIONS.includes(d.go.station) && d.go.label.length > 3), `${P.key(s)}: a button that goes somewhere names the place`);
    }
  }
  assert.equal(P.describe(null, info, LESSON), null);
});

test('every Scripture fact names the verses it comes from', () => {
  const noRef = [];
  for (const s of ALL) {
    for (const f of P.describe(s, info, LESSON).facts) {
      if (f.kind === 'published' && !/(Exodus|Numbers|Leviticus|Hebrews|1 Kings|Joshua) \d/.test(f.text)) noRef.push(`${P.key(s)}: ${f.text}`);
    }
  }
  assert.deepEqual(noRef, [], 'a Scripture fact without a reference');
});

test('a part out of sight is marked, nothing else changes', () => {
  const s = { kind: 'levite', n: 3 };
  const seen = P.describe(s, info, LESSON, true);
  const hid = P.describe(s, info, LESSON, false);
  assert.equal(seen.hidden, false);
  assert.equal(hid.hidden, true);
  assert.deepEqual({ ...hid, hidden: false }, seen);
});

test('the facts that matter say what the text says, and say where the model chose', () => {
  const facts = (s, st = null) => P.describe(s, info, LESSON, true, st).facts;
  const has = (list, kind, re, what) => assert.ok(list.some((f) => f.kind === kind && re.test(f.text)), what || `${kind}: ${re}`);
  const court = facts({ kind: 'court' });
  has(court, 'published', /100 cubits long on the south and north sides and 50/);
  assert.ok(court.some((f) => f.kind === 'published' && /5 cubits high/.test(f.text)));
  has(court, 'model', /44\.5 m by 22\.2 m/, 'the court in metres is the model’s, with its cubit');
  const tent = facts({ kind: 'tent' });
  assert.ok(tent.some((f) => f.kind === 'published' && /48 frames/.test(f.text)) && tent.some((f) => f.kind === 'published' && /96 in all/.test(f.text)));
  has(tent, 'model', /44\.5 cm/, 'the length of the cubit is the model’s, and is said');
  has(facts({ kind: 'door' }), 'published', /five pillars of acacia wood covered with gold/);
  has(facts({ kind: 'altar' }), 'published', /5 cubits long, 5 cubits wide and 3 cubits high/);
  has(facts({ kind: 'laver' }), 'model', /no size/, 'the basin has no size in the text');
  // inside the tent
  const piece = (k) => facts({ kind: 'item', n: k }, k <= 3 ? 'most' : 'holy');
  has(piece(1), 'published', /2\.5 cubits long, 1\.5 wide and 1\.5 high/);
  has(piece(1), 'published', /1 Kings 8:9/, 'what the ark held: the two readings are both given');
  has(piece(1), 'published', /Hebrews 9:4/);
  has(piece(2), 'published', /pure gold, 2\.5 cubits long and 1\.5 wide/);
  has(piece(3), 'published', /wings spread upward/);
  has(piece(3), 'model', /does not describe/, 'the cherubim’s looks are the model’s');
  has(piece(4), 'published', /four pillars/);
  has(piece(5), 'published', /1 cubit long, 1 wide and 2 high/);
  has(piece(5), 'published', /Hebrews 9:4/, 'where the altar of incense stood: the two readings are both given');
  has(piece(6), 'published', /2 cubits long, 1 wide and 1\.5 high/);
  has(piece(7), 'published', /Twelve loaves/);
  has(piece(7), 'published', /two piles, six in a pile/);
  has(piece(7), 'model', /rows or as piles/, 'rows or piles: the text can be read both ways');
  has(piece(9), 'published', /one piece of pure gold/);
  has(piece(9), 'model', /no height/, 'the lampstand has no height in the text');
  has(piece(10), 'published', /Seven lamps/);
  has(piece(10), 'published', /evening to morning/);
  has(piece(11), 'published', /10 cubits high and 1\.5 cubits wide/);
  has(piece(12), 'published', /28 cubits long and 4 wide/);
  for (const st of ['holy', 'most']) {
    const room = facts({ kind: 'inside' }, st);
    assert.ok(room.some((f) => f.kind === 'model' && /no window|no light/.test(f.text)), `${st}: the light is the model’s, and is said`);
  }
  // the camp's numbers: each camp's men add up to the group's total, and the groups to 603,550
  const sums = [[74600, 54400, 57400, 186400], [46500, 59300, 45650, 151450], [40500, 32200, 35400, 108100], [62700, 41500, 53400, 157600]];
  sums.forEach(([a, b, c, t], i) => {
    assert.equal(a + b + c, t, `group ${i + 1} adds up`);
    const d = facts({ kind: 'tribe', n: i + 1 }).find((f) => f.kind === 'published');
    assert.ok(new RegExp(t.toLocaleString('en-US')).test(d.text) && new RegExp(a.toLocaleString('en-US')).test(d.text), `tribe group ${i + 1}: ${d.text}`);
  });
  assert.equal(sums.reduce((x, r) => x + r[3], 0), 603550);
  assert.ok(facts({ kind: 'camp' }).some((f) => /603,550/.test(f.text)));
  // the Levites' numbers: the clans add up to 22,300 but the text says 22,000, and the lesson says so
  assert.equal(7500 + 8600 + 6200, 22300);
  const lv = facts({ kind: 'levites' });
  assert.ok(lv.some((f) => f.kind === 'published' && /22,000/.test(f.text)) && lv.some((f) => f.kind === 'model' && /22,300/.test(f.text)));
});

test('a part with a place of its own offers a way there', () => {
  const go = (s, st) => P.describe(s, info, LESSON, true, st).go;
  assert.deepEqual(go({ kind: 'tent' }, 'court'), { station: 'holy', label: 'Go inside the tent' });
  assert.deepEqual(go({ kind: 'door' }, 'camp'), { station: 'holy', label: 'Go inside the tent' });
  assert.deepEqual(go({ kind: 'door' }, 'holy'), { station: 'court', label: 'Step back outside' });
  assert.equal(go({ kind: 'inside' }, 'holy').station, 'most');
  assert.equal(go({ kind: 'inside' }, 'most').station, 'holy');
  assert.equal(go({ kind: 'item', n: 4 }, 'holy').station, 'most', 'the veil is the way through');
  assert.equal(go({ kind: 'altar' }, 'camp'), null);
});

test('the description still works while the model file has not loaded', () => {
  for (const s of ALL) {
    const d = P.describe(s, null, LESSON);
    assert.equal(d.title, P.label(s));
    assert.ok(d.lead.length > 20 && d.facts.length >= 2, P.key(s));
    assert.ok(d.facts.every((f) => !/undefined|NaN|null/.test(f.text)), P.key(s));
  }
});

test('the stepper goes round what is in the room the visitor is in, and the camps', () => {
  assert.equal(P.nav(null), null);
  for (const s of [{ kind: 'camp' }, { kind: 'court' }, { kind: 'gate' }, { kind: 'tent' }, { kind: 'door' }, { kind: 'altar' }, { kind: 'laver' }]) assert.equal(P.nav(s, 'camp'), null, P.key(s));
  assert.deepEqual(P.ROOM.holy, [6, 7, 8, 9, 10, 5, 4, 11, 12], 'in the order a visitor meets them');
  assert.deepEqual(P.ROOM.most, [1, 2, 3, 4, 11, 12]);
  const g = P.nav({ kind: 'inside' }, 'holy');
  assert.equal(g.text, '9 in all');
  assert.deepEqual([g.prev, g.next, g.up], [{ kind: 'item', n: 12 }, { kind: 'item', n: 6 }, null]);
  const m = P.nav({ kind: 'inside' }, 'most');
  assert.equal(m.text, '6 in all');
  assert.deepEqual([m.prev, m.next], [{ kind: 'item', n: 12 }, { kind: 'item', n: 1 }]);
  const i = P.nav({ kind: 'item', n: 5 }, 'holy');
  assert.equal(i.text, '6 of 9');
  assert.deepEqual([i.prev, i.next, i.up], [{ kind: 'item', n: 10 }, { kind: 'item', n: 4 }, { kind: 'inside' }]);
  assert.equal(P.nav({ kind: 'item', n: 2 }, 'most').text, '2 of 6');
  assert.deepEqual(P.nav({ kind: 'levite', n: 1 }, 'camp').prev, { kind: 'levite', n: 4 });
  assert.deepEqual(P.nav({ kind: 'tribe', n: 2 }, 'camp'), { text: '2 of 4', prev: { kind: 'tribe', n: 1 }, next: { kind: 'tribe', n: 3 }, up: { kind: 'tribes' } });
  for (const s of ALL) {                                                                  // every step lands on a selection that exists, and one that can be shown from where the visitor is
    for (const st of STATIONS) {
      if (P.stationOf(s, st)) continue;                                                   // a selection is only ever there once the visitor has gone to its place
      const v = P.nav(s, st);
      if (!v) continue;
      for (const t of [v.prev, v.next, v.up].filter(Boolean)) {
        assert.ok(ALL.some((x) => P.same(x, t)), `${P.key(s)} steps to ${P.key(t)}`);
        if (t.kind === 'item' && P.ROOM[st]) assert.equal(P.stationOf(t, st), null, `from ${st}, ${P.key(s)} steps to ${P.key(t)}, which is in the other room`);   // (from outside, nothing inside is selected: it goes in first)
      }
    }
  }
});

test('a selection goes to the place it belongs to', () => {
  const at = (s, st) => P.stationOf(s, st);
  for (const st of ['camp', 'court']) {
    assert.equal(at({ kind: 'inside' }, st), 'holy');
    for (const k of [6, 7, 8, 9, 10, 5, 4, 11, 12]) assert.equal(at({ kind: 'item', n: k }, st), 'holy', `item ${k} from ${st}`);
    for (const k of [1, 2, 3]) assert.equal(at({ kind: 'item', n: k }, st), 'most', `item ${k} from ${st}`);
    for (const s of [{ kind: 'court' }, { kind: 'gate' }, { kind: 'tent' }, { kind: 'door' }, { kind: 'altar' }, { kind: 'laver' }]) assert.equal(at(s, st), null, P.key(s));
  }
  assert.equal(at({ kind: 'levites' }, 'court'), 'camp');
  assert.equal(at({ kind: 'tribe', n: 3 }, 'court'), 'camp');
  assert.equal(at({ kind: 'camp' }, 'holy'), 'camp');
  assert.equal(at({ kind: 'tribes' }, 'camp'), null);
  assert.equal(at({ kind: 'inside' }, 'holy'), null);
  assert.equal(at({ kind: 'inside' }, 'most'), null);
  for (const k of [6, 7, 8, 9, 10, 5, 4, 11, 12]) assert.equal(at({ kind: 'item', n: k }, 'holy'), null, `item ${k} in the Holy Place`);
  for (const k of [1, 2, 3]) assert.equal(at({ kind: 'item', n: k }, 'holy'), 'most', `item ${k} from the Holy Place`);
  for (const k of [1, 2, 3, 4, 11, 12]) assert.equal(at({ kind: 'item', n: k }, 'most'), null, `item ${k} in the Most Holy Place`);
  for (const k of [5, 6, 7, 8, 9, 10]) assert.equal(at({ kind: 'item', n: k }, 'most'), 'holy', `item ${k} from the Most Holy Place`);
  assert.equal(at({ kind: 'door' }, 'holy'), null);
  assert.equal(at({ kind: 'door' }, 'most'), 'holy');
  assert.equal(at({ kind: 'tent' }, 'holy'), 'court');
  assert.equal(at({ kind: 'altar' }, 'most'), 'court');
});

test('how the view turns to a selection: not at all to the whole room or the walls, up for the ceiling', () => {
  assert.equal(P.turnTo({ kind: 'inside' }, 'holy'), false);
  assert.equal(P.turnTo({ kind: 'inside' }, 'most'), false);
  assert.equal(P.turnTo({ kind: 'item', n: 11 }, 'holy'), false);           // the walls are all round the visitor
  assert.deepEqual(P.turnTo({ kind: 'item', n: 12 }, 'most'), { pitch: 60 }); // the ceiling: tilt up, and keep the rest of the view
  for (const n of [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]) assert.equal(P.turnTo({ kind: 'item', n }, n <= 3 ? 'most' : 'holy'), undefined, `item ${n} turns to its middle`);
  assert.equal(P.turnTo({ kind: 'door' }, 'holy'), undefined);
  for (const st of ['camp', 'court']) for (const s of ALL) assert.equal(P.turnTo(s, st), undefined, `${P.key(s)} from ${st}`);   // outside, everything turns to its middle
  assert.equal(P.turnTo(null, 'holy'), undefined);
});

test('which chip shows as pressed, and which as the parent of what is selected', () => {
  const inside = { kind: 'inside' }, ark = { kind: 'item', n: 1 };
  assert.ok(P.chipOn(inside, inside) && !P.chipOn(inside, ark) && !P.chipOn(inside, null));
  assert.ok(P.chipParent(inside, ark) && !P.chipParent(inside, inside) && !P.chipParent({ kind: 'levites' }, ark));
  assert.ok(P.chipParent({ kind: 'levites' }, { kind: 'levite', n: 2 }) && P.chipParent({ kind: 'tribes' }, { kind: 'tribe', n: 4 }));
  assert.ok(P.foot().length > 40 && P.FOOT === P.foot());
});

// ---- the hologram's shapes against the model's nodes ---------------------------------------------------------------------------

/** The names of the nodes in a binary glTF file. */
function glbNodes(path) {
  const b = readFileSync(path);
  assert.equal(b.toString('latin1', 0, 4), 'glTF');
  const len = b.readUInt32LE(12);
  assert.equal(b.toString('latin1', 16, 20), 'JSON');
  return JSON.parse(b.toString('utf8', 20, 20 + len)).nodes.map((x) => x.name);
}
const NODES = glbNodes(join(here, 'model/tabernacle-parts.glb'));

test('every node of the model is known to the hologram, and every selection lights something up there', () => {
  assert.ok(NODES.length > 40);
  const parts = NODES.map((name) => ({ name, ...shapes.classify(name) }));
  assert.deepEqual(parts.filter((p) => p.group === 'other').map((p) => p.name), [], 'a node the shapes do not know');
  for (const s of ALL) {
    const mem = parts.map((p) => shapes.membership(s, p));
    assert.ok(mem.includes('sel'), `${P.key(s)} lights up something in the model`);
    for (const p of parts) {
      const w = shapes.weights(p, shapes.membership(s, p), true, s);
      assert.ok(Number.isFinite(w.f) && Number.isFinite(w.l) && w.f >= 0 && w.l >= 0, `${P.key(s)}: weights of ${p.name}`);
    }
  }
  // what each piece inside the tent is, by name
  const item = (name) => shapes.classify(name).item;
  assert.deepEqual(['In_ark', 'In_mercy', 'In_cherubim', 'In_veil', 'In_incense', 'In_table', 'In_bread', 'In_vessels', 'In_lamp', 'In_lamps'].map(item), [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
  assert.equal(item('In_frankincense'), 7); assert.equal(item('In_flames'), 10); assert.equal(item('In_veil_pillars'), 4);
  // an item lights its own pieces and nothing else inside; the walls are the frame, the ceiling the innermost covering
  const sel = (s) => parts.filter((p) => shapes.membership(s, p) === 'sel').map((p) => p.name).sort();
  assert.deepEqual(sel({ kind: 'item', n: 7 }), ['In_bread', 'In_frankincense']);
  assert.deepEqual(sel({ kind: 'item', n: 11 }), ['Tent_bars', 'Tent_boards', 'Tent_sockets']);
  assert.deepEqual(sel({ kind: 'item', n: 12 }), ['Cover_linen']);
  assert.deepEqual(sel({ kind: 'door' }), ['Tent_door_pillars', 'Tent_door_screen', 'Tent_door_sockets']);
  // the coverings are not drawn while looking inside, except the ceiling when it is the thing to see
  const cover = (name, s) => shapes.weights(parts.find((p) => p.name === name), shapes.membership(s, parts.find((p) => p.name === name)), true, s);
  assert.deepEqual(cover('Cover_tachash', { kind: 'item', n: 6 }), { f: 0, l: 0 });
  assert.ok(cover('Cover_linen', { kind: 'item', n: 12 }).l > 0.5);
  // pieces whose shape the text leaves to the model glow amber
  const color = (name, s) => shapes.color(s, parts.find((p) => p.name === name), shapes.membership(s, parts.find((p) => p.name === name)));
  assert.equal(color('In_cherubim', { kind: 'item', n: 3 }), 'amber');
  assert.equal(color('In_bread', { kind: 'item', n: 7 }), 'amber');
  assert.equal(color('In_table', { kind: 'item', n: 6 }), 'cyan');
});

test('the hologram frames each selection, and its measurements are the text’s or marked as the model’s', () => {
  const BOX = { getCenter: (v) => Object.assign(v, { x: -9, y: 0.7, z: 0 }), getSize: (v) => Object.assign(v, { x: 1, y: 1, z: 1 }) };
  for (const s of ALL) {
    const v = shapes.view(s, BOX, info);
    assert.ok(v && typeof v === 'object' && 'base' in v, P.key(s));
    if (v.special) assert.ok(v.special.dist > 1 && v.special.dist < 40 && Number.isFinite(v.special.yaw), `${P.key(s)}: a sensible distance`);
    const dims = shapes.dims(s, info, BOX);
    assert.ok(Array.isArray(dims), P.key(s));
    for (const d of dims) {
      assert.ok(d.a.length === 3 && d.b.length === 3 && d.a.concat(d.b).every(Number.isFinite), `${P.key(s)}: ${d.text}`);
      assert.ok(d.text && ['published', 'model'].includes(d.kind), `${P.key(s)}: ${d.text}`);
    }
  }
  // what the inside views draw: lengths in cubits, each as long as the text says
  const lengths = (s) => shapes.dims(s, info, BOX).map((d) => [d.text, Math.hypot(d.b[0] - d.a[0], d.b[1] - d.a[1], d.b[2] - d.a[2]) / info.cubit]);
  const near = (got, want, what) => assert.ok(Math.abs(got - want) < 0.02, `${what}: ${got} cubits, expected ${want}`);
  for (const [text, len] of lengths({ kind: 'item', n: 6 })) near(len, Number(text.split(' ')[0]), `the table: ${text}`);
  for (const [text, len] of lengths({ kind: 'item', n: 2 })) near(len, Number(text.split(' ')[0]), `the mercy seat: ${text}`);
  for (const [text, len] of lengths({ kind: 'item', n: 5 })) near(len, Number(text.split(' ')[0]), `the altar of incense: ${text}`);
  for (const [text, len] of lengths({ kind: 'item', n: 11 })) near(len, Number(text.split(' ')[0]), `the golden walls: ${text}`);
  for (const [text, len] of lengths({ kind: 'item', n: 12 })) near(len, Number(text.split(' ')[0]), `the ceiling: ${text}`);
});

// ---- the world and its files ------------------------------------------------------------------------------------------------------

test('the world has four places to look from, each with its pictures and its map', () => {
  assert.deepEqual(Object.keys(world.stations), STATIONS);
  assert.equal(world.defaultStation, 'camp');
  for (const [key, st] of Object.entries(world.stations)) {
    assert.ok(st.name && st.name.length > 5, key);
    assert.ok(Object.keys(st.lights).length >= 1 && st.lights[st.defaultLight], `${key} has its default light`);
    for (const l of Object.values(st.lights)) assert.ok(l.name && l.file && /^#[0-9a-f]{6}$/.test(l.zenith) && /^#[0-9a-f]{6}$/.test(l.nadir), `${key}: a light has a name, a file and the colours above and below the picture`);
    assert.ok(st.band.length === 2 && st.band[0] < 0 && st.band[1] > 0 && st.band[1] <= 90 && st.band[0] >= -90, `${key} band`);
    assert.ok(st.start.hfov >= 40 && st.start.hfov <= 110 && Math.abs(st.start.pitch) <= 60 && Math.abs(st.start.yaw) <= 180, `${key} start`);
    assert.ok(st.ids && st.minSeen >= 1, key);
    for (const [to, v] of Object.entries(st.dive || {})) assert.ok(world.stations[to] && to !== key && Number.isFinite(v.yaw) && Number.isFinite(v.pitch), `${key} dives toward ${to}`);
  }
  // the two rooms are closed (the view cannot tilt to the plain colour above and below the picture); the open places are not
  assert.deepEqual(Object.entries(world.stations).filter(([, st]) => st.closed).map(([k]) => k), ['holy', 'most']);
  // outside, two lights; inside, the lamps
  assert.deepEqual(Object.keys(world.stations.camp.lights), ['morning', 'evening']);
  assert.deepEqual(Object.keys(world.stations.court.lights), ['morning', 'evening']);
  assert.deepEqual(Object.keys(world.stations.holy.lights), ['lamp']);
  assert.deepEqual(Object.keys(world.stations.most.lights), ['lamp']);
  // the way in and out: the camp to the court, the court to the Holy Place, the Holy Place to the Most Holy Place and back
  assert.ok(world.stations.camp.dive.court && world.stations.court.dive.holy && world.stations.holy.dive.most && world.stations.most.dive.holy);
});

test('the files the lesson names are there', () => {
  const src = text('world.js');
  const files = [...src.matchAll(/file: '([^']+)'/g)].map((m) => m[1]);
  assert.deepEqual(files.sort(), ['tabernacle-court-evening', 'tabernacle-court-morning', 'tabernacle-evening', 'tabernacle-holy-lamp', 'tabernacle-morning', 'tabernacle-most-lamp']);
  for (const f of files) for (const size of [640, 1280, 3072, 6144]) assert.ok(existsSync(join(here, `img/${f}-${size}.webp`)), `img/${f}-${size}.webp`);
  for (const id of [...src.matchAll(/ids: '([^']+)'/g)].map((m) => m[1])) for (const size of [3072, 6144]) assert.ok(existsSync(join(here, `img/${id}-${size}.png`)), `img/${id}-${size}.png`);
  assert.equal([...src.matchAll(/ids: '([^']+)'/g)].length, 4, 'a map for each place');
  for (const f of ['model/tabernacle-parts.glb', 'model/tabernacle-parts.json']) assert.ok(existsSync(join(here, f)), f);
  assert.ok(/tags: \{ published: 'Scripture', model: 'Model' \}/.test(src), 'the facts are labelled Scripture and Model');
  const page = text('index.html');
  for (const m of page.matchAll(/(?:src|href)="((?:img|model)\/[^"]+)"/g)) assert.ok(existsSync(join(here, m[1])), m[1]);
  for (const m of page.matchAll(/(\bimg\/[\w-]+\.webp) \d+w/g)) assert.ok(existsSync(join(here, m[1])), m[1]);
  for (const m of page.matchAll(/data-part="([^"]+)"/g)) assert.ok(P.parse(m[1]), `chip ${m[1]}`);        // the chips the page offers all name a selection the lesson knows
  for (const s of ALL.filter((x) => !['levite', 'tribe'].includes(x.kind))) assert.ok(page.includes(`data-part="${P.key(s)}"`), `the page has a chip for ${P.key(s)}`);
  for (const st of STATIONS) assert.ok(page.includes(`data-station="${st}"`), `the page has a button for ${st}`);
  for (const m of page.matchAll(/data-stations="([^"]+)"/g)) for (const st of m[1].split(/\s+/)) assert.ok(STATIONS.includes(st), `a chip names the place ${st}`);
  assert.ok(page.includes('id="holo-go"'), 'the panel has its button for going somewhere');
});

test('every selection has a chip in the place it can be shown from', () => {
  const page = text('index.html');
  const chips = [...page.matchAll(/<button[^>]*data-part="([^"]+)"[^>]*>/g)].map((m) => ({ key: m[1], at: ((/data-stations="([^"]+)"/.exec(m[0]) || [])[1] || STATIONS.join(' ')).split(/\s+/) }));
  for (const st of STATIONS) {
    for (const s of ALL) {
      if (P.stationOf(s, st)) continue;                                                  // shown from elsewhere: the chip takes the visitor there
      if (['levite', 'tribe'].includes(s.kind)) continue;                                // the camps go by their group
      if (s.kind === 'item' && !P.ROOM[st]) continue;                                    // the pieces are listed in their own room
      if (s.kind === 'door' && st === 'camp') continue;                                  // from the lookout the door is part of the tent
      const chip = chips.find((c) => c.key === P.key(s));
      assert.ok(chip && chip.at.includes(st), `from ${st} there is a chip for ${P.key(s)}`);
    }
  }
});

test('the scripts fetch nothing from another host, and the lesson page carries no analytics', () => {
  for (const f of ['parts.js', 'world.js', 'holo-shapes.js']) {
    assert.ok(!/https?:\/\//.test(text(f)), `${f} has no web address in it`);
    assert.ok(!/gtag|googletagmanager|google-analytics/i.test(text(f)), `${f} has no analytics`);
  }
  const page = text('index.html');
  assert.ok(!/gtag|googletagmanager|google-analytics/i.test(page), 'the page has no analytics');
  assert.ok(/<meta name="robots" content="noindex/.test(page), 'the page asks not to be indexed');
  assert.ok(!/<(?:img|script|iframe|source|video|audio|embed|object)\b[^>]*\b(?:src|srcset|data)="https?:/i.test(page), 'nothing is loaded from another host');
  assert.ok(!/<link\b[^>]*\bhref="https?:/i.test(page), 'no stylesheet or icon from another host');
  assert.ok(!/@import|url\(\s*["']?https?:/i.test(page), 'no CSS fetches anything from another host');
  assert.ok(/<html[^>]*data-world="\/history\/tabernacle\/world\.js"/.test(page), 'the page names its world');
});

console.log(`\n${n} groups passed`);
