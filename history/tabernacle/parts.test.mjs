/* node history/tabernacle/parts.test.mjs

   Checks the selection logic and wording in parts.js against the model's own numbers in model/tabernacle-parts.json (which
   must agree with the sizes in cubits that the text gives), that the files the lesson names exist, and that the scripts and
   the lesson page fetch nothing from another host and carry no analytics. The browser behaviour (picking, the hologram, the
   layout) is not covered here: it needs a browser. */
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const text = (p) => readFileSync(join(here, p), 'utf8');
// parts.js is a browser module with a .js name: load it from its text, so this runs whatever the package type is
const P = await import('data:text/javascript;base64,' + Buffer.from(text('parts.js')).toString('base64'));
const info = JSON.parse(text('model/tabernacle-parts.json'));

let n = 0;
const test = (name, fn) => { fn(); n++; console.log('ok', name); };

const upTo = (k) => Array.from({ length: k }, (_, i) => i + 1);
const ALL = [
  { kind: 'camp' }, { kind: 'court' }, { kind: 'gate' }, { kind: 'tent' }, { kind: 'altar' }, { kind: 'laver' },
  { kind: 'inside' }, ...upTo(5).map((n) => ({ kind: 'item', n })),
  { kind: 'levites' }, ...upTo(4).map((n) => ({ kind: 'levite', n })),
  { kind: 'tribes' }, ...upTo(4).map((n) => ({ kind: 'tribe', n })),
];

test('a selection round-trips through its key, and a bad key is nothing', () => {
  const keys = new Set();
  for (const s of ALL) {
    assert.deepEqual(P.parse(P.key(s)), s);
    assert.ok(P.same(s, P.parse(P.key(s))));
    keys.add(P.key(s));
  }
  assert.equal(keys.size, ALL.length, 'every selection has its own key');
  assert.equal(P.key(null), '');
  for (const bad of ['', 'nonsense', 'item:0', 'item:6', 'levite:5', 'tribe:x', 'tribe:1.5', 'tent:1x1x', 'pyramid:khufu']) {
    const got = P.parse(bad);
    assert.ok(got === null || (bad === 'tent:1x1x' && got.kind === 'tent'), `"${bad}"`);
  }
  assert.ok(!P.same({ kind: 'item', n: 1 }, { kind: 'inside' }));
});

test('the ID map code stands for a part of the camp', () => {
  assert.equal(P.fromCode(0, 0, 0), null);                                              // not the camp: the sky, the sand
  assert.deepEqual(P.fromCode(1, 1, 0), { kind: 'court' });                             // a hanging or a pillar
  assert.deepEqual(P.fromCode(1, 2, 0), { kind: 'gate' });                              // the screen across the entrance
  assert.deepEqual(P.fromCode(2, 1, 0), { kind: 'tent' });
  assert.deepEqual(P.fromCode(2, 2, 0), { kind: 'tent' });                              // the door of the tent is part of it
  assert.deepEqual(P.fromCode(3, 1, 0), { kind: 'altar' });
  assert.deepEqual(P.fromCode(4, 1, 0), { kind: 'laver' });
  assert.deepEqual(P.fromCode(5, 1, 3), { kind: 'levite', n: 3 });
  assert.deepEqual(P.fromCode(5, 1, 0), { kind: 'levites' });
  assert.deepEqual(P.fromCode(6, 1, 2), { kind: 'tribe', n: 2 });
  assert.deepEqual(P.fromCode(6, 2, 4), { kind: 'tribe', n: 4 });                       // a standard belongs to its camp
  assert.equal(P.fromCode(7, 1, 0), null);
});

test('what a selection lights up in the picture: its code, with 0 for "any"', () => {
  assert.deepEqual(P.codeOf(null), { r: 0, g: 0, b: 0 });
  assert.deepEqual(P.codeOf({ kind: 'camp' }), { r: 0, g: 0, b: 0 });                   // the whole picture is the camp: nothing is singled out
  assert.deepEqual(P.codeOf({ kind: 'court' }), { r: 1, g: 0, b: 0 });                  // hangings, pillars and the gate
  assert.deepEqual(P.codeOf({ kind: 'gate' }), { r: 1, g: 2, b: 0 });
  for (const s of [{ kind: 'inside' }, { kind: 'item', n: 4 }, { kind: 'tent' }]) assert.deepEqual(P.codeOf(s), { r: 2, g: 0, b: 0 }, P.key(s)); // what is inside lights up the tent
  assert.deepEqual(P.codeOf({ kind: 'levite', n: 2 }), { r: 5, g: 0, b: 2 });
  assert.deepEqual(P.codeOf({ kind: 'tribes' }), { r: 6, g: 0, b: 0 });
  for (const s of ALL.filter((x) => ['court', 'gate', 'tent', 'altar', 'laver', 'levites', 'levite', 'tribes', 'tribe'].includes(x.kind))) {
    const c = P.codeOf(s);                                                              // everything with a place in the picture comes back as itself
    assert.deepEqual(P.fromCode(c.r, c.g || 1, c.b), s.kind === 'court' ? { kind: 'court' } : s, P.key(s));
  }
});

test('the codes the viewer trusts are the ones the ID map holds, and noise is not one of them', () => {
  const good = [[0, 0, 0], [1, 1, 0], [1, 2, 0], [2, 1, 0], [2, 2, 0], [3, 1, 0], [4, 1, 0], [5, 1, 1], [5, 1, 4], [6, 1, 1], [6, 1, 4], [6, 2, 1], [6, 2, 4]];
  for (const c of good) assert.ok(P.isCode(...c), c.join());
  for (const c of [[0, 0, 1], [1, 0, 0], [1, 3, 0], [3, 2, 0], [4, 1, 1], [5, 1, 0], [5, 1, 5], [5, 2, 1], [6, 1, 0], [6, 3, 1], [7, 1, 0], [2, 1, 1]]) assert.ok(!P.isCode(...c), c.join());
  for (const c of good) { const s = P.fromCode(...c); assert.ok(c[0] === 0 ? s === null : s !== null, c.join()); }
});

test('the names', () => {
  const names = ALL.map((s) => P.label(s));
  assert.ok(names.every((t) => t && !/undefined|NaN/.test(t)));
  assert.equal(new Set(names).size, ALL.length, 'every selection has its own name');
  assert.equal(P.label({ kind: 'tent' }), 'The tent of meeting');
  assert.equal(P.label({ kind: 'item', n: 1 }), 'The ark of the covenant');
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
  assert.equal(info.tent.boards, 48, '20 + 20 + 6 + 2 boards');
  assert.equal(info.tent.sockets, 96, 'two silver sockets under each board');
  near(info.altar.side / c, 5, 0.01, 'altar'); near(info.altar.h / c, 3, 0.01, 'altar height');
  near(info.ark.l / c, 2.5, 0.01, 'ark length'); near(info.ark.w / c, 1.5, 0.01, 'ark width'); near(info.ark.h / c, 1.5, 0.01, 'ark height');
  near(info.table.l / c, 2, 0.01, 'table length'); near(info.table.w / c, 1, 0.01, 'table width'); near(info.table.h / c, 1.5, 0.01, 'table height');
  near(info.incense.s / c, 1, 0.01, 'altar of incense'); near(info.incense.h / c, 2, 0.01, 'altar of incense height');
  assert.equal(info.laver.size_given, false, 'the text gives no size for the basin');
  assert.equal(info.lamp.size_given, false, 'the text gives no height for the lampstand');
  assert.equal(info.camp.standards, 12, 'a standard for each of the twelve tribes');
  assert.ok(info.camp.tents > 200);
  assert.deepEqual(Object.values(info.camp.tribes).map((t) => t.side), ['east', 'south', 'west', 'north']);
  assert.equal(Object.values(info.camp.tribes).reduce((n, t) => n + t.names.length, 0), 12);
  // where things stand: the altar east of the tent, the basin between them, the ark at the back
  assert.ok(info.tent.b[0] < info.laver.c[0] && info.laver.c[0] < info.altar.c[0] && info.altar.c[0] < info.court.gate[0]);
  assert.ok(info.ark.c[0] < info.tent.veil_x && info.tent.veil_x < info.incense.c[0] && info.incense.c[0] < info.tent.b[0], 'the ark behind the veil, the altar of incense before it');
  assert.ok(info.table.c[2] < 0 && info.lamp.c[2] > 0, 'the table on the north side (z points south), the lampstand on the south');
});

const LESSON = 'history';
const FACT_KINDS = new Set(['published', 'model']);

test('every part has a title, a lead and tagged facts', () => {
  for (const s of ALL) {
    const d = P.describe(s, info, LESSON, true);
    assert.equal(d.title, P.label(s));
    assert.ok(d.lead.length > 20, `${P.key(s)} has a lead`);
    assert.ok(d.facts.length >= 2, `${P.key(s)} has facts`);
    assert.ok(d.facts.some((f) => f.kind === 'model'), `${P.key(s)} says what the model chose`);
    for (const f of d.facts) {
      assert.ok(FACT_KINDS.has(f.kind), `${P.key(s)}: a fact says whether it is Scripture or the model's`);
      assert.ok(f.text && !/undefined|NaN|null/.test(f.text), `${P.key(s)}: ${f.text}`);
    }
    assert.equal(d.hidden, false);
  }
  assert.equal(P.describe(null, info, LESSON), null);
});

test('every Scripture fact names the verses it comes from', () => {
  const noRef = [];
  for (const s of ALL) {
    for (const f of P.describe(s, info, LESSON).facts) {
      if (f.kind === 'published' && !/(Exodus|Numbers|Leviticus) \d/.test(f.text)) noRef.push(`${P.key(s)}: ${f.text}`);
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
  const facts = (s) => P.describe(s, info, LESSON).facts;
  const court = facts({ kind: 'court' });
  assert.ok(court.some((f) => f.kind === 'published' && /100 cubits long/.test(f.text) && /50/.test(f.text) && /5 cubits high/.test(f.text)));
  assert.ok(court.some((f) => f.kind === 'model' && /44\.5 m by 22\.2 m/.test(f.text)), 'the court in metres is the model’s, with its cubit');
  const tent = facts({ kind: 'tent' });
  assert.ok(tent.some((f) => f.kind === 'published' && /48 frames/.test(f.text)) && tent.some((f) => f.kind === 'published' && /96 in all/.test(f.text)));
  assert.ok(tent.some((f) => f.kind === 'model' && /44\.5 cm/.test(f.text)), 'the length of the cubit is the model’s, and is said');
  assert.ok(facts({ kind: 'altar' }).some((f) => f.kind === 'published' && /5 cubits long, 5 cubits wide and 3 cubits high/.test(f.text)));
  assert.ok(facts({ kind: 'laver' }).some((f) => f.kind === 'model' && /no size/.test(f.text)), 'the basin has no size in the text');
  assert.ok(facts({ kind: 'item', n: 1 }).some((f) => f.kind === 'published' && /2\.5 cubits long, 1\.5 wide and 1\.5 high/.test(f.text)));
  assert.ok(facts({ kind: 'item', n: 4 }).some((f) => f.kind === 'model' && /no height/.test(f.text)), 'the lampstand has no height in the text');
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

test('the description still works while the model file has not loaded', () => {
  for (const s of ALL) {
    const d = P.describe(s, null, LESSON);
    assert.equal(d.title, P.label(s));
    assert.ok(d.lead.length > 20 && d.facts.length >= 2, P.key(s));
    assert.ok(d.facts.every((f) => !/undefined|NaN|null/.test(f.text)), P.key(s));
  }
});

test('the stepper goes round what is inside the tent and the camps', () => {
  assert.equal(P.nav(null), null);
  for (const s of [{ kind: 'camp' }, { kind: 'court' }, { kind: 'gate' }, { kind: 'tent' }, { kind: 'altar' }, { kind: 'laver' }]) assert.equal(P.nav(s), null, P.key(s));
  const g = P.nav({ kind: 'inside' });
  assert.equal(g.text, '5 in all');
  assert.deepEqual([g.prev, g.next, g.up], [{ kind: 'item', n: 5 }, { kind: 'item', n: 1 }, null]);
  const i = P.nav({ kind: 'item', n: 5 });
  assert.equal(i.text, '5 of 5');
  assert.deepEqual([i.prev, i.next, i.up], [{ kind: 'item', n: 4 }, { kind: 'item', n: 1 }, { kind: 'inside' }]);
  assert.deepEqual(P.nav({ kind: 'levite', n: 1 }).prev, { kind: 'levite', n: 4 });
  assert.deepEqual(P.nav({ kind: 'tribe', n: 2 }), { text: '2 of 4', prev: { kind: 'tribe', n: 1 }, next: { kind: 'tribe', n: 3 }, up: { kind: 'tribes' } });
  for (const s of ALL) {                                                                  // every step lands on a selection that exists
    const v = P.nav(s);
    if (!v) continue;
    for (const t of [v.prev, v.next, v.up].filter(Boolean)) assert.ok(ALL.some((x) => P.same(x, t)), `${P.key(s)} steps to ${P.key(t)}`);
  }
});

test('which chip shows as pressed, and which as the parent of what is selected', () => {
  const inside = { kind: 'inside' }, ark = { kind: 'item', n: 1 };
  assert.ok(P.chipOn(inside, inside) && !P.chipOn(inside, ark) && !P.chipOn(inside, null));
  assert.ok(P.chipParent(inside, ark) && !P.chipParent(inside, inside) && !P.chipParent({ kind: 'levites' }, ark));
  assert.ok(P.chipParent({ kind: 'levites' }, { kind: 'levite', n: 2 }) && P.chipParent({ kind: 'tribes' }, { kind: 'tribe', n: 4 }));
  assert.ok(P.foot().length > 40 && P.FOOT === P.foot());
});

test('the files the lesson names are there', () => {
  const world = text('world.js');
  const files = [...world.matchAll(/file: '([^']+)'/g)].map((m) => m[1]);
  assert.deepEqual(files.sort(), ['tabernacle-evening', 'tabernacle-morning']);
  for (const f of files) for (const size of [640, 1280, 3072, 6144]) assert.ok(existsSync(join(here, `img/${f}-${size}.webp`)), `img/${f}-${size}.webp`);
  for (const size of [3072, 6144]) assert.ok(existsSync(join(here, `img/tabernacle-ids-${size}.png`)), `img/tabernacle-ids-${size}.png`);
  for (const f of ['model/tabernacle-parts.glb', 'model/tabernacle-parts.json']) assert.ok(existsSync(join(here, f)), f);
  assert.ok(/tags: \{ published: 'Scripture', model: 'Model' \}/.test(world), 'the facts are labelled Scripture and Model');
  const page = text('index.html');
  for (const m of page.matchAll(/(?:src|href)="((?:img|model)\/[^"]+)"/g)) assert.ok(existsSync(join(here, m[1])), m[1]);
  for (const m of page.matchAll(/(\bimg\/[\w-]+\.webp) \d+w/g)) assert.ok(existsSync(join(here, m[1])), m[1]);
  for (const m of page.matchAll(/data-part="([^"]+)"/g)) assert.ok(P.parse(m[1]), `chip ${m[1]}`);        // the chips the page offers all name a selection the lesson knows
  for (const s of ALL.filter((x) => !['item', 'levite', 'tribe'].includes(x.kind))) assert.ok(page.includes(`data-part="${P.key(s)}"`), `the page has a chip for ${P.key(s)}`);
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
