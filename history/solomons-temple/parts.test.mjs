/* node history/solomons-temple/parts.test.mjs

   Checks the selection logic and wording in parts.js against the model's own numbers in model/solomon-temple-parts.json (which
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
const info = JSON.parse(text('model/solomon-temple-parts.json'));

let n = 0;
const test = (name, fn) => { fn(); n++; console.log('ok', name); };

const upTo = (k) => Array.from({ length: k }, (_, i) => i + 1);
const ALL = [
  { kind: 'complex' }, { kind: 'house' }, { kind: 'porch' }, { kind: 'chambers' },
  { kind: 'pillars' }, ...upTo(2).map((n) => ({ kind: 'pillar', n })),
  { kind: 'altar' }, { kind: 'sea' },
  { kind: 'stands' }, ...upTo(10).map((n) => ({ kind: 'stand', n })),
  { kind: 'court' },
  { kind: 'palace' }, ...upTo(3).map((n) => ({ kind: 'building', n })),
  { kind: 'inside' }, ...upTo(5).map((n) => ({ kind: 'item', n })),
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
  for (const bad of ['', 'nonsense', 'pillar:0', 'pillar:3', 'stand:11', 'building:4', 'item:6', 'stand:x', 'stand:1.5', 'tent', 'pyramid:khufu', 'laver']) {
    assert.equal(P.parse(bad), null, `"${bad}"`);
  }
  assert.ok(!P.same({ kind: 'item', n: 1 }, { kind: 'inside' }));
});

test('the ID map code stands for a part of the temple', () => {
  assert.equal(P.fromCode(0, 0, 0), null);                                              // not the temple: the sky, the hills
  assert.deepEqual(P.fromCode(1, 1, 0), { kind: 'house' });                             // walls, roof and windows
  assert.deepEqual(P.fromCode(1, 2, 0), { kind: 'chambers' });
  assert.deepEqual(P.fromCode(1, 3, 0), { kind: 'porch' });
  assert.deepEqual(P.fromCode(2, 1, 1), { kind: 'pillar', n: 1 });
  assert.deepEqual(P.fromCode(2, 1, 2), { kind: 'pillar', n: 2 });
  assert.deepEqual(P.fromCode(3, 1, 0), { kind: 'altar' });
  assert.deepEqual(P.fromCode(4, 1, 0), { kind: 'sea' });
  assert.deepEqual(P.fromCode(5, 1, 7), { kind: 'stand', n: 7 });
  assert.deepEqual(P.fromCode(6, 1, 0), { kind: 'court' });
  assert.deepEqual(P.fromCode(6, 2, 0), { kind: 'court' });                             // the gate is part of the court
  assert.deepEqual(P.fromCode(7, 1, 3), { kind: 'building', n: 3 });
  assert.equal(P.fromCode(8, 1, 0), null);
});

test('what a selection lights up in the picture: its code, with 0 for "any"', () => {
  assert.deepEqual(P.codeOf(null), { r: 0, g: 0, b: 0 });
  assert.deepEqual(P.codeOf({ kind: 'complex' }), { r: 0, g: 0, b: 0 });                // the whole picture is the hill: nothing is singled out
  assert.deepEqual(P.codeOf({ kind: 'house' }), { r: 1, g: 1, b: 0 });
  assert.deepEqual(P.codeOf({ kind: 'chambers' }), { r: 1, g: 2, b: 0 });
  assert.deepEqual(P.codeOf({ kind: 'porch' }), { r: 1, g: 3, b: 0 });
  for (const s of [{ kind: 'inside' }, { kind: 'item', n: 3 }]) assert.deepEqual(P.codeOf(s), { r: 1, g: 0, b: 0 }, P.key(s)); // what is inside lights up the whole house
  assert.deepEqual(P.codeOf({ kind: 'pillars' }), { r: 2, g: 0, b: 0 });
  assert.deepEqual(P.codeOf({ kind: 'pillar', n: 2 }), { r: 2, g: 0, b: 2 });
  assert.deepEqual(P.codeOf({ kind: 'stand', n: 10 }), { r: 5, g: 0, b: 10 });
  assert.deepEqual(P.codeOf({ kind: 'palace' }), { r: 7, g: 0, b: 0 });
  for (const s of ALL.filter((x) => !['complex', 'inside', 'item'].includes(x.kind))) {
    const c = P.codeOf(s);                                                              // everything with a place in the picture comes back as itself
    assert.deepEqual(P.fromCode(c.r, c.g || 1, c.b), s, P.key(s));
  }
});

test('the codes the viewer trusts are the ones the ID map holds, and noise is not one of them', () => {
  const good = [[0, 0, 0], [1, 1, 0], [1, 2, 0], [1, 3, 0], [2, 1, 1], [2, 1, 2], [3, 1, 0], [4, 1, 0], [5, 1, 1], [5, 1, 10], [6, 1, 0], [6, 2, 0], [7, 1, 1], [7, 1, 3]];
  for (const c of good) assert.ok(P.isCode(...c), c.join());
  for (const c of [[0, 0, 1], [1, 0, 0], [1, 4, 0], [1, 1, 1], [2, 1, 0], [2, 1, 3], [3, 2, 0], [4, 1, 1], [5, 1, 0], [5, 1, 11], [5, 2, 1], [6, 3, 0], [6, 1, 1], [7, 1, 0], [7, 1, 4], [8, 1, 0]]) assert.ok(!P.isCode(...c), c.join());
  for (const c of good) { const s = P.fromCode(...c); assert.ok(c[0] === 0 ? s === null : s !== null, c.join()); }
});

test('the names', () => {
  const names = ALL.map((s) => P.label(s));
  assert.ok(names.every((t) => t && !/undefined|NaN/.test(t)));
  assert.equal(new Set(names).size, ALL.length, 'every selection has its own name');
  assert.equal(P.label({ kind: 'house' }), 'The house');
  assert.equal(P.label({ kind: 'pillar', n: 1 }), 'Jachin (south)');
  assert.equal(P.label({ kind: 'pillar', n: 2 }), 'Boaz (north)');
  assert.equal(P.label({ kind: 'sea' }), 'The Sea');
  assert.equal(P.label({ kind: 'stand', n: 1 }), 'Stand 1 (south)');
  assert.equal(P.label({ kind: 'stand', n: 6 }), 'Stand 6 (north)');
  assert.equal(P.label({ kind: 'item', n: 3 }), 'The ark of the covenant');
  assert.equal(P.label({ kind: 'building', n: 1 }), 'The House of the Forest of Lebanon');
  assert.equal(P.label(null), '');
});

test('the model file agrees with the sizes the text gives, in cubits', () => {
  const c = info.cubit;
  const near = (a, b, tol, what) => assert.ok(Math.abs(a - b) <= tol, `${what}: ${a}, expected ${b}`);
  near(c, 0.4445, 1e-9, 'the model’s cubit');
  near(info.house.length / c, 60, 0.01, 'house length'); near(info.house.width / c, 20, 0.01, 'house width'); near(info.house.height / c, 30, 0.01, 'house height');
  near(info.house.nave / c, 40, 0.01, 'the nave');
  near(info.debir.size / c, 20, 0.01, 'inner sanctuary'); near(info.debir.h / c, 20, 0.01, 'its height');
  near((info.debir.x1 - info.debir.x0) / c, 20, 0.01, 'its length');
  near(info.porch.width / c, 20, 0.01, 'porch width'); near(info.porch.depth / c, 10, 0.01, 'porch depth');
  assert.deepEqual(info.chambers.widths.map((w) => Math.round(w / c)), [5, 6, 7], 'side chambers 5, 6 and 7 broad');
  near(info.chambers.height / c, 5, 0.01, 'side chamber height'); assert.equal(info.chambers.storeys, 3);
  near(info.pillars.height / c, 18, 0.01, 'pillar height'); near(info.pillars.circumference / c, 12, 0.01, 'pillar circumference'); near(info.pillars.capital / c, 5, 0.01, 'capital');
  near(info.altar.side / c, 20, 0.01, 'altar'); near(info.altar.h / c, 10, 0.01, 'altar height');
  near(info.sea.d / c, 10, 0.01, 'Sea'); near(info.sea.h / c, 5, 0.01, 'Sea height');
  near(info.stands.l / c, 4, 0.01, 'stand'); near(info.stands.h / c, 3, 0.01, 'stand height'); near(info.stands.laver / c, 4, 0.01, 'basin');
  assert.equal(info.stands.places.length, 10, 'ten stands');
  assert.equal(info.stands.places.filter((p) => p[2] > 0).length, 5, 'five on the south side (z points south)');
  near(info.palace['1'].length / c, 100, 0.01, 'House of the Forest of Lebanon'); near(info.palace['1'].width / c, 50, 0.01, 'its width'); near(info.palace['1'].h / c, 30, 0.01, 'its height');
  near(info.palace['2'].length / c, 50, 0.05, 'Hall of Pillars'); near(info.palace['2'].width / c, 30, 0.05, 'its width');
  near(info.cherubim.h / c, 10, 0.01, 'cherubim'); near(info.cherubim.wing / c, 5, 0.01, 'wing');
  near(info.ark.l / c, 2.5, 0.01, 'ark length'); near(info.ark.w / c, 1.5, 0.01, 'ark width'); near(info.ark.h / c, 1.5, 0.01, 'ark height');
  assert.equal(info.lamps.xs.length, 5, 'five lampstands in each row');
  // where things stand: the altar east of the porch, the Sea at the south-east, Jachin on the south
  assert.ok(info.altar.c[0] > info.porch.x1, 'the altar in front of the porch');
  assert.ok(info.sea.c[2] > 0 && info.sea.c[0] > info.house.b[0], 'the Sea south-east of the house (z points south)');
  assert.ok(info.pillars.jachin[2] > 0 && info.pillars.boaz[2] < 0, 'Jachin on the south, Boaz on the north');
  assert.ok(info.debir.x1 < info.incense.c[0] && info.incense.c[0] < info.house.x1, 'the altar before the inner sanctuary');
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
      if (f.kind === 'published' && !/(Kings|Chronicles|Exodus|Jeremiah) \d/.test(f.text)) noRef.push(`${P.key(s)}: ${f.text}`);
    }
  }
  assert.deepEqual(noRef, [], 'a Scripture fact without a reference');
});

test('a part out of sight is marked, nothing else changes', () => {
  const s = { kind: 'pillar', n: 2 };
  const seen = P.describe(s, info, LESSON, true);
  const hid = P.describe(s, info, LESSON, false);
  assert.equal(seen.hidden, false);
  assert.equal(hid.hidden, true);
  assert.deepEqual({ ...hid, hidden: false }, seen);
});

test('the facts that matter say what the text says, and say where the model chose', () => {
  const facts = (s) => P.describe(s, info, LESSON).facts;
  const house = facts({ kind: 'house' });
  assert.ok(house.some((f) => f.kind === 'published' && /60 cubits long, 20 wide and 30 high/.test(f.text) && /1 Kings 6:2/.test(f.text)));
  assert.ok(house.some((f) => f.kind === 'model' && /44\.5 cm/.test(f.text)), 'the length of the cubit is the model’s, and is said');
  const porch = facts({ kind: 'porch' });
  assert.ok(porch.some((f) => f.kind === 'published' && /120 cubits/.test(f.text) && /2 Chronicles 3:4/.test(f.text)), 'the porch’s 120 cubits is reported');
  assert.ok(porch.some((f) => f.kind === 'model' && /30 cubits/.test(f.text)), 'the model’s porch height is the model’s');
  assert.ok(facts({ kind: 'chambers' }).some((f) => f.kind === 'published' && /5 cubits broad in the lowest, 6 in the middle and 7 in the third/.test(f.text)));
  const pil = facts({ kind: 'pillars' });
  assert.ok(pil.some((f) => f.kind === 'published' && /18 cubits high and a line of 12 cubits round/.test(f.text)));
  assert.ok(pil.some((f) => f.kind === 'published' && /35 cubits/.test(f.text) && /3 cubits/.test(f.text)), 'the other numbers in the text are reported');
  assert.ok(facts({ kind: 'pillar', n: 1 }).some((f) => f.kind === 'published' && /Jachin/.test(f.text) && /south/.test(f.text)));
  assert.ok(facts({ kind: 'pillar', n: 2 }).some((f) => f.kind === 'published' && /Boaz/.test(f.text) && /north/.test(f.text)));
  assert.ok(facts({ kind: 'altar' }).some((f) => f.kind === 'published' && /20 cubits long, 20 wide and 10 high/.test(f.text)));
  const sea = facts({ kind: 'sea' });
  assert.ok(sea.some((f) => f.kind === 'published' && /10 cubits from brim to brim, 5 high/.test(f.text)));
  assert.ok(sea.some((f) => f.kind === 'published' && /2,000 baths/.test(f.text) && /3,000/.test(f.text)), 'Kings and Chronicles differ and the lesson says so');
  assert.ok(sea.some((f) => f.kind === 'model' && /31\.4/.test(f.text)), 'a circle 10 cubits across is not 30 round');
  assert.ok(facts({ kind: 'stands' }).some((f) => f.kind === 'published' && /4 cubits long, 4 wide and 3 high/.test(f.text)));
  assert.ok(facts({ kind: 'stand', n: 7 }).some((f) => f.kind === 'published' && /north side/.test(f.text)));
  assert.ok(facts({ kind: 'stand', n: 2 }).some((f) => f.kind === 'published' && /south side/.test(f.text)));
  assert.ok(facts({ kind: 'court' }).some((f) => f.kind === 'model' && /176 cubits long and 96 wide/.test(f.text)), 'the court’s size is the model’s, worked out from the file');
  assert.ok(facts({ kind: 'building', n: 1 }).some((f) => f.kind === 'published' && /100 cubits long, 50 wide and 30 high/.test(f.text)));
  assert.ok(facts({ kind: 'building', n: 2 }).some((f) => f.kind === 'published' && /50 cubits long and 30 wide/.test(f.text)));
  assert.ok(facts({ kind: 'building', n: 3 }).some((f) => f.kind === 'model' && /no size/.test(f.text)), 'the king’s house has no size in the text');
  assert.ok(facts({ kind: 'item', n: 1 }).some((f) => f.kind === 'published' && /20 cubits long, 20 wide and 20 high/.test(f.text)));
  const ch = facts({ kind: 'item', n: 2 });
  assert.ok(ch.some((f) => f.kind === 'published' && /each 10 cubits high/.test(f.text)) && ch.some((f) => f.kind === 'published' && /5 cubits long: 10 cubits from the tip/.test(f.text)));
  assert.ok(facts({ kind: 'item', n: 3 }).some((f) => f.kind === 'published' && /2\.5 cubits long, 1\.5 wide and 1\.5 high/.test(f.text) && /Exodus 25:10/.test(f.text)));
  assert.ok(facts({ kind: 'item', n: 4 }).some((f) => f.kind === 'model' && /no size/.test(f.text)), 'the altar before the inner sanctuary has no size in the text');
  assert.ok(facts({ kind: 'item', n: 5 }).some((f) => f.kind === 'model' && /no height/.test(f.text)), 'the lampstands have no height in the text');
  // the court is 176 by 96 in the model: the arithmetic is the file's, not the page's
  assert.equal(Math.round((info.court.x1 - info.court.x0) / info.cubit), 176);
  assert.equal(Math.round((info.court.y1 - info.court.y0) / info.cubit), 96);
});

test('the description still works while the model file has not loaded', () => {
  for (const s of ALL) {
    const d = P.describe(s, null, LESSON);
    assert.equal(d.title, P.label(s));
    assert.ok(d.lead.length > 20 && d.facts.length >= 2, P.key(s));
    assert.ok(d.facts.every((f) => !/undefined|NaN|null/.test(f.text)), P.key(s));
  }
});

test('the stepper goes round the pillars, the stands, the buildings and what is inside the house', () => {
  assert.equal(P.nav(null), null);
  for (const s of [{ kind: 'complex' }, { kind: 'house' }, { kind: 'porch' }, { kind: 'chambers' }, { kind: 'altar' }, { kind: 'sea' }, { kind: 'court' }]) assert.equal(P.nav(s), null, P.key(s));
  const g = P.nav({ kind: 'inside' });
  assert.equal(g.text, '5 in all');
  assert.deepEqual([g.prev, g.next, g.up], [{ kind: 'item', n: 5 }, { kind: 'item', n: 1 }, null]);
  const i = P.nav({ kind: 'item', n: 5 });
  assert.equal(i.text, '5 of 5');
  assert.deepEqual([i.prev, i.next, i.up], [{ kind: 'item', n: 4 }, { kind: 'item', n: 1 }, { kind: 'inside' }]);
  assert.deepEqual(P.nav({ kind: 'pillars' }).next, { kind: 'pillar', n: 1 });
  assert.deepEqual(P.nav({ kind: 'pillar', n: 2 }), { text: '2 of 2', prev: { kind: 'pillar', n: 1 }, next: { kind: 'pillar', n: 1 }, up: { kind: 'pillars' } });
  assert.deepEqual(P.nav({ kind: 'stands' }).prev, { kind: 'stand', n: 10 });
  assert.deepEqual(P.nav({ kind: 'stand', n: 10 }).next, { kind: 'stand', n: 1 });
  assert.equal(P.nav({ kind: 'stand', n: 4 }).text, '4 of 10');
  assert.deepEqual(P.nav({ kind: 'building', n: 1 }).prev, { kind: 'building', n: 3 });
  for (const s of ALL) {                                                                  // every step lands on a selection that exists
    const v = P.nav(s);
    if (!v) continue;
    for (const t of [v.prev, v.next, v.up].filter(Boolean)) assert.ok(ALL.some((x) => P.same(x, t)), `${P.key(s)} steps to ${P.key(t)}`);
  }
});

test('which chip shows as pressed, and which as the parent of what is selected', () => {
  const inside = { kind: 'inside' }, ark = { kind: 'item', n: 3 };
  assert.ok(P.chipOn(inside, inside) && !P.chipOn(inside, ark) && !P.chipOn(inside, null));
  assert.ok(P.chipParent(inside, ark) && !P.chipParent(inside, inside) && !P.chipParent({ kind: 'pillars' }, ark));
  assert.ok(P.chipParent({ kind: 'pillars' }, { kind: 'pillar', n: 2 }) && P.chipParent({ kind: 'stands' }, { kind: 'stand', n: 4 }) && P.chipParent({ kind: 'palace' }, { kind: 'building', n: 1 }));
  assert.ok(P.foot().length > 40 && P.FOOT === P.foot());
});

test('the files the lesson names are there', () => {
  const world = text('world.js');
  const files = [...world.matchAll(/file: '([^']+)'/g)].map((m) => m[1]);
  assert.deepEqual(files.sort(), ['temple-evening', 'temple-morning']);
  for (const f of files) for (const size of [640, 1280, 3072, 6144]) assert.ok(existsSync(join(here, `img/${f}-${size}.webp`)), `img/${f}-${size}.webp`);
  for (const size of [3072, 6144]) assert.ok(existsSync(join(here, `img/temple-ids-${size}.png`)), `img/temple-ids-${size}.png`);
  for (const f of ['model/solomon-temple-parts.glb', 'model/solomon-temple-parts.json']) assert.ok(existsSync(join(here, f)), f);
  assert.ok(/tags: \{ published: 'Scripture', model: 'Model' \}/.test(world), 'the facts are labelled Scripture and Model');
  const page = text('index.html');
  for (const m of page.matchAll(/(?:src|href)="((?:img|model)\/[^"]+)"/g)) assert.ok(existsSync(join(here, m[1])), m[1]);
  for (const m of page.matchAll(/(\bimg\/[\w-]+\.webp) \d+w/g)) assert.ok(existsSync(join(here, m[1])), m[1]);
  for (const m of page.matchAll(/data-part="([^"]+)"/g)) assert.ok(P.parse(m[1]), `chip ${m[1]}`);        // the chips the page offers all name a selection the lesson knows
  for (const s of ALL.filter((x) => !['item', 'pillar', 'stand', 'building'].includes(x.kind))) assert.ok(page.includes(`data-part="${P.key(s)}"`), `the page has a chip for ${P.key(s)}`);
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
  assert.ok(/<html[^>]*data-world="\/history\/solomons-temple\/world\.js"/.test(page), 'the page names its world');
});

console.log(`\n${n} groups passed`);
