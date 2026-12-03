/* node history/machu-picchu/parts.test.mjs

   Checks the selection logic and wording in parts.js against the model's own numbers in model/machu-picchu-parts.json, that
   the hologram's node names are all understood, that the files the lesson names exist, that the page keeps its Universal
   Learning host, its feedback button and its knowledge check, and that the scripts and the lesson page fetch nothing from
   another host and carry no analytics. The browser behaviour (picking, the hologram, the layout) is not covered here: it
   needs a browser. */
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const text = (p) => readFileSync(join(here, p), 'utf8');
// parts.js and holo-shapes.js are browser modules with a .js name: load them from their text, so this runs whatever the package type is
const load = async (f) => import('data:text/javascript;base64,' + Buffer.from(text(f)).toString('base64'));
const P = await load('parts.js');
const { shapes } = await load('holo-shapes.js');
const info = JSON.parse(text('model/machu-picchu-parts.json'));

let n = 0;
const test = (name, fn) => { fn(); n++; console.log('ok', name); };

const upTo = (k) => Array.from({ length: k }, (_, i) => i + 1);
const GROUPS = { sacred: 3, inti: 2, residences: 3, water: 2, ridge: 3 };
const SINGLES = ['site', 'terraces', 'plaza', 'sun'];
const ALL = [
  ...SINGLES.map((kind) => ({ kind })),
  ...Object.entries(GROUPS).flatMap(([kind, k]) => [{ kind }, ...upTo(k).map((m) => ({ kind, n: m }))]),
];

test('a selection round-trips through its key, and a bad key is nothing', () => {
  const keys = new Set();
  for (const s of ALL) {
    assert.deepEqual(P.parse(P.key(s)), s);
    assert.ok(P.same(s, P.parse(P.key(s))));
    keys.add(P.key(s));
  }
  assert.equal(keys.size, ALL.length, 'every selection has its own key');
  assert.equal(ALL.length, 4 + 5 + 3 + 2 + 3 + 2 + 3, 'four singles, five groups and their 13 members');
  assert.equal(P.key(null), '');
  for (const bad of ['', 'nonsense', 'sacred:0', 'sacred:4', 'sacred:x', 'sacred:1.5', 'inti:3', 'water:3', 'ridge:4', 'terraces:1', 'plaza:2', 'site:1', 'sun:1']) {
    assert.equal(P.parse(bad), null, `"${bad}"`);
  }
  assert.ok(!P.same({ kind: 'sacred', n: 1 }, { kind: 'sacred' }));
});

test('the ID map code stands for a part', () => {
  assert.equal(P.fromCode(0, 0, 0), null);                                           // not a part: the sky
  assert.deepEqual(P.fromCode(1, 1, 0), { kind: 'terraces' });
  assert.deepEqual(P.fromCode(1, 2, 0), { kind: 'terraces' });                       // a storehouse on the terraces is still the terraces
  assert.deepEqual(P.fromCode(2, 1, 2), { kind: 'plaza' });                          // the plaza's upper level
  assert.deepEqual(P.fromCode(3, 1, 0), { kind: 'sun' });
  assert.deepEqual(P.fromCode(3, 3, 1), { kind: 'sun' });                            // the platform, too
  assert.deepEqual(P.fromCode(4, 1, 0), { kind: 'sacred', n: 1 });                   // the Three Windows
  assert.deepEqual(P.fromCode(4, 3, 0), { kind: 'sacred', n: 3 });
  assert.deepEqual(P.fromCode(4, 4, 1), { kind: 'sacred' });                         // the court's floor is the whole Sacred Plaza
  assert.deepEqual(P.fromCode(5, 1, 0), { kind: 'inti', n: 1 });
  assert.deepEqual(P.fromCode(5, 2, 3), { kind: 'inti', n: 2 });                     // a ring of the hill
  assert.deepEqual(P.fromCode(6, 2, 4), { kind: 'residences', n: 2 });
  assert.deepEqual(P.fromCode(6, 3, 2), { kind: 'residences', n: 3 });
  assert.deepEqual(P.fromCode(7, 2, 0), { kind: 'water', n: 2 });
  assert.deepEqual(P.fromCode(8, 1, 0), { kind: 'ridge', n: 1 });
  assert.deepEqual(P.fromCode(8, 3, 0), { kind: 'ridge', n: 3 });
  assert.equal(P.fromCode(9, 1, 0), null);
});

test('what a selection lights up in the picture: its code, with 0 for "any"', () => {
  assert.deepEqual(P.codeOf(null), { r: 0, g: 0, b: 0 });
  assert.deepEqual(P.codeOf({ kind: 'site' }), { r: 0, g: 0, b: 0 });                // the whole picture is the site: nothing is singled out
  assert.deepEqual(P.codeOf({ kind: 'plaza' }), { r: 2, g: 0, b: 0 });
  assert.deepEqual(P.codeOf({ kind: 'sacred' }), { r: 4, g: 0, b: 0 });
  assert.deepEqual(P.codeOf({ kind: 'sacred', n: 2 }), { r: 4, g: 2, b: 0 });
  assert.deepEqual(P.codeOf({ kind: 'ridge', n: 1 }), { r: 8, g: 1, b: 0 });
  for (const s of ALL.filter((x) => x.kind !== 'site')) {                            // everything else comes back as itself from the code it lights
    const c = P.codeOf(s);
    assert.deepEqual(P.fromCode(c.r, c.g, c.b), s, P.key(s));
  }
});

test('where the look-around turns: to the middle of a part, except for the mountains, which run all round the picture', () => {
  assert.deepEqual(P.turnCode({ kind: 'ridge' }), { r: 8, g: 1, b: 0 });              // the group turns to Huayna Picchu
  assert.deepEqual(P.turnCode({ kind: 'ridge', n: 1 }), null);                         // a member turns to its own middle
  assert.deepEqual(P.turnCode({ kind: 'ridge', n: 2 }), null);
  assert.equal(P.turnCode({ kind: 'ridge', n: 3 }), false);                            // the slopes and forest are everywhere: the view stays
  for (const s of ALL.filter((x) => x.kind !== 'ridge')) assert.equal(P.turnCode(s), null, P.key(s));
  assert.equal(P.turnCode(null), null);
  const c = P.turnCode({ kind: 'ridge' });
  assert.ok(P.isCode(c.r, c.g, c.b) && P.fromCode(c.r, c.g, c.b).n === 1);            // and the code it names is one the map holds
});

test('the codes the viewer trusts are the ones the ID map holds, and noise is not one of them', () => {
  assert.ok(P.isCode(0, 0, 0));
  for (const c of [[1, 1, 0], [1, 2, 0], [2, 1, 1], [2, 1, 2], [3, 3, 1], [4, 4, 1], [5, 2, 3], [6, 2, 6], [6, 3, 2], [7, 2, 0], [8, 3, 0]]) assert.ok(P.isCode(...c), c.join());
  for (const c of [[0, 1, 0], [9, 1, 0], [1, 3, 0], [2, 2, 0], [3, 4, 0], [4, 5, 0], [5, 3, 0], [7, 3, 0], [8, 4, 0], [1, 1, 7], [255, 255, 255], [3, 0, 0]]) assert.ok(!P.isCode(...c), c.join());
});

test('the names', () => {
  assert.equal(P.label({ kind: 'site' }), 'Machu Picchu');
  assert.equal(P.label({ kind: 'sun' }), 'Temple of the Sun');
  assert.equal(P.label({ kind: 'sacred' }), 'Sacred Plaza');
  assert.equal(P.label({ kind: 'sacred', n: 1 }), 'Temple of the Three Windows');
  assert.equal(P.label({ kind: 'water', n: 1 }), 'Stairway of the Fountains');
  assert.equal(P.label({ kind: 'ridge', n: 1 }), 'Huayna Picchu');
  assert.equal(P.label(null), '');
  for (const s of ALL) assert.ok(P.label(s).length > 3, P.key(s));
  assert.equal(new Set(ALL.map(P.label)).size, ALL.length, 'every selection has a name of its own');
});

test('the model file agrees with the published figures', () => {
  assert.equal(info.site_asl, 2430);                                                  // published: about 2,430 m
  assert.equal(info.huayna_picchu_asl, 2693);                                         // published: Huayna Picchu's summit
  assert.equal(Math.round(info.ridge.huayna_picchu[1]), 263);                          // 2,693 less 2,430
  assert.equal(info.water.fountains, 16);                                              // published: sixteen
  assert.ok(Math.abs(info.water.length - 180 * 0.3048) < 1.5, `stairway length ${info.water.length} (published 180 ft)`);
  assert.ok(Math.abs(info.water.fall - 65 * 0.3048) < 0.5, `stairway fall ${info.water.fall} (published 65 ft)`);
  assert.ok(info.water.slope > 0.33 && info.water.slope < 0.4);
  assert.deepEqual(info.sun.windows.map((w) => w.bearing), [65, 132]);                // the bearings the caption gives
  assert.equal(info.intihuatana.lean_degrees, 13);                                     // published
  assert.equal(info.sacred.windows, 3);                                                // published: three windows
  assert.ok(info.buildings >= 40 && info.buildings <= 90, `buildings ${info.buildings}`);   // the model draws a fraction of about 180
  assert.ok(info.plaza.size[0] > 20 && info.plaza.size[1] > info.plaza.size[0]);
  assert.ok(info.terraces.step > 2 && info.terraces.step < 4);
  // the camera stands on the hill's top platform
  const [sx, sy, sz] = info.intihuatana.stone, [cx, cy, cz] = info.ridge.camera;
  assert.ok(Math.hypot(cx - sx, cz - sz) < 7 && cy > sy && cy - sy < 3, 'the camera is on the platform, at eye height');
});

test('every selection has a title, a lead and tagged facts', () => {
  for (const s of ALL) {
    const d = P.describe(s, info, 'history');
    assert.equal(d.title, P.label(s), P.key(s));
    assert.ok(d.lead.length > 60, `lead of ${P.key(s)}`);
    assert.ok(d.facts.length >= 2, `facts of ${P.key(s)}`);
    for (const f of d.facts) {
      assert.ok(['published', 'model'].includes(f.kind), P.key(s));
      assert.ok(f.text.length > 15 && !/undefined|NaN|\[object/.test(f.text), `${P.key(s)}: ${f.text}`);
    }
    assert.ok(d.facts.some((f) => f.kind === 'model'), `${P.key(s)} says what is the model's`);
    assert.equal(P.describe(s, info, 'history', true).hidden, false);
  }
  assert.equal(P.describe(null, info, 'history'), null);
});

test('a part out of sight is marked, nothing else changes', () => {
  const s = { kind: 'water', n: 2 };
  const a = P.describe(s, info, 'history', true);
  const b = P.describe(s, info, 'history', false);
  assert.equal(b.hidden, true);
  assert.deepEqual({ ...b, hidden: false }, a);
});

test('the facts that matter come from the figures, and say where they come from', () => {
  const facts = (s) => P.describe(s, info, 'history').facts;
  const pub = (s) => facts(s).filter((f) => f.kind === 'published').map((f) => f.text).join(' | ');
  const mod = (s) => facts(s).filter((f) => f.kind === 'model').map((f) => f.text).join(' | ');
  assert.match(pub({ kind: 'water' }), /749 m/);
  assert.match(pub({ kind: 'water' }), /Sixteen fountains/);
  assert.match(pub({ kind: 'water' }), /about 55 m long falling about 20 m/);
  assert.match(mod({ kind: 'water', n: 1 }), new RegExp(`${info.water.length} m long with 16 fountains, falling 20 m`));
  assert.match(pub({ kind: 'inti' }), /13°/);
  assert.match(pub({ kind: 'sun' }), /65°.*132°/);
  assert.match(pub({ kind: 'sacred', n: 1 }), /Three large trapezoidal windows/);
  assert.match(pub({ kind: 'ridge', n: 1 }), /2,693 m/);
  assert.match(mod({ kind: 'ridge', n: 1 }), /2,585 m/);
  assert.match(pub({ kind: 'terraces' }), /130 drainage holes/);
  assert.match(mod({ kind: 'terraces' }), /2\.8 m high/);
  assert.match(mod({ kind: 'plaza' }), /44 m by 110 m/);
  assert.match(mod({ kind: 'site' }), new RegExp(`about ${info.buildings} of the buildings`));
  assert.match(pub({ kind: 'site' }), /2,430 m/);
});

test('the description still works while the model file has not loaded', () => {
  for (const s of ALL) {
    const d = P.describe(s, null, 'history');
    assert.ok(d.title && d.lead && d.facts.length >= 2, P.key(s));
    for (const f of d.facts) assert.ok(!/undefined|NaN/.test(f.text), `${P.key(s)}: ${f.text}`);
  }
});

test('the stepper goes through a group of parts', () => {
  for (const s of ALL.filter((x) => !(x.kind in GROUPS))) assert.equal(P.nav(s), null, P.key(s));
  assert.equal(P.nav(null), null);
  for (const [kind, k] of Object.entries(GROUPS)) {
    const whole = P.nav({ kind });
    assert.equal(whole.up, null);
    assert.deepEqual(whole.next, { kind, n: 1 });
    assert.deepEqual(whole.prev, { kind, n: k });
    for (const m of upTo(k)) {
      const g = P.nav({ kind, n: m });
      assert.deepEqual(g.up, { kind });
      assert.deepEqual(g.next, { kind, n: m % k + 1 });
      assert.deepEqual(g.prev, { kind, n: (m + k - 2) % k + 1 });
      assert.equal(g.text, `${m} of ${k}`);
    }
  }
});

test('which chip shows as pressed, and which as the parent of what is selected', () => {
  const sacred = { kind: 'sacred' }, one = { kind: 'sacred', n: 1 };
  assert.ok(P.chipOn(sacred, sacred) && !P.chipOn(sacred, one) && !P.chipOn(sacred, null));
  assert.ok(P.chipParent(sacred, one) && !P.chipParent(sacred, sacred) && !P.chipParent({ kind: 'water' }, one));
  assert.ok(!P.chipParent({ kind: 'plaza' }, { kind: 'plaza' }));
  assert.ok(P.foot().length > 40 && P.FOOT === P.foot());
});

test('the hologram understands every node of the model', () => {
  const glb = readFileSync(join(here, 'model/machu-picchu-parts.glb'));
  const json = JSON.parse(glb.subarray(20, 20 + glb.readUInt32LE(12)).toString('utf8'));
  const names = json.nodes.map((nd) => nd.name).filter(Boolean);
  assert.ok(names.length >= 30, `${names.length} nodes`);
  const groups = new Set();
  for (const nm of names) {
    const c = shapes.classify(nm);
    assert.notEqual(c.group, 'other', `node ${nm} is a part`);
    groups.add(c.group);
  }
  for (const g of ['terraces', 'plaza', 'sun', 'sacred', 'inti', 'residences', 'water', 'ridge', 'ground']) assert.ok(groups.has(g), `a node for ${g}`);
  // every selection lights something, and the whole citadel lights all of the parts
  for (const s of ALL) {
    const lit = names.filter((nm) => shapes.membership(s, shapes.classify(nm)) === 'sel');
    assert.ok(lit.length >= 1, `${P.key(s)} lights a node`);
  }
  // a member of a group lights its own nodes and carries the rest of the group as support
  const one = { kind: 'sacred', n: 2 };
  assert.deepEqual(names.filter((nm) => shapes.membership(one, shapes.classify(nm)) === 'sel').sort(), ['Sacred_niches', 'Sacred_temple']);
  assert.ok(names.filter((nm) => shapes.membership(one, shapes.classify(nm)) === 'support').includes('Sacred_windows'));
  // every selection has measurements that point at real places in the model's own axes
  for (const s of ALL) for (const d of shapes.dims(s, info, null)) {
    assert.ok(d.a.length === 3 && d.b.length === 3 && d.a.concat(d.b).every(Number.isFinite), P.key(s));
    assert.ok(['published', 'model'].includes(d.kind) && d.text.length > 2, P.key(s));
  }
});

test('the files the lesson names are there', () => {
  const world = text('world.js');
  const files = [...world.matchAll(/file: '([^']+)'/g)].map((m) => m[1]);
  assert.deepEqual(files.sort(), ['machu-morning', 'machu-sunset']);
  for (const f of files) for (const size of [640, 1280, 3072, 6144]) assert.ok(existsSync(join(here, `img/${f}-${size}.webp`)), `img/${f}-${size}.webp`);
  for (const size of [3072, 6144]) assert.ok(existsSync(join(here, `img/machu-ids-${size}.png`)), `img/machu-ids-${size}.png`);
  for (const f of ['model/machu-picchu-parts.glb', 'model/machu-picchu-parts.json']) assert.ok(existsSync(join(here, f)), f);
  const page = text('index.html');
  for (const m of page.matchAll(/(?:src|href)="((?:img|model)\/[^"]+)"/g)) assert.ok(existsSync(join(here, m[1])), m[1]);
  for (const m of page.matchAll(/(\bimg\/[\w-]+\.webp) \d+w/g)) assert.ok(existsSync(join(here, m[1])), m[1]);
  // the chips the page offers all name a selection the lesson knows, and every top-level selection has a chip
  for (const m of page.matchAll(/data-part="([^"]+)"/g)) assert.ok(P.parse(m[1]), `chip ${m[1]}`);
  for (const s of ALL.filter((x) => !x.n)) assert.ok(page.includes(`data-part="${P.key(s)}"`), `the page has a chip for ${P.key(s)}`);
});

test('the page keeps its host for the learning depths, its feedback button, its knowledge check and its links', () => {
  const page = text('index.html');
  assert.ok(/<section class="hive-depth" id="hive-depth" data-lesson="machu-picchu"/.test(page), 'the Universal Learning host');
  assert.ok(/<div id="hive-original-lesson"><\/div>/.test(page));
  assert.ok(/href="\/learning\/depth\.css"/.test(page) && /src="\/learning\/depth\.js"/.test(page));
  assert.ok(/<script src="\/feedback\.js" defer><\/script>/.test(page), 'the feedback button');
  assert.ok((page.match(/class="q" data-answer/g) || []).length >= 3, 'the knowledge check');
  for (const href of ['/science/aqueduct/', '/science/geology/', '/science/matter/mechanics/', '/math/ratios/', '/history/']) assert.ok(page.includes(`href="${href}"`), href);
  assert.ok(page.includes('1420–1532') && page.includes('1911') && page.includes('1983'), 'the history, as before');
  for (const url of ['whc.unesco.org/en/list/274', 'asce.org', 'mdpi.com/2073-4441/13/21/3049', 'cambridge.org/core/journals/antiquity', 'nature.com/articles/s41598-023-43361-x', 'khanacademy.org', 'whc.unesco.org/en/documents/9434']) assert.ok(page.includes(url), `the source ${url}`);
});

test('the scripts fetch nothing from another host, and the lesson page carries no analytics', () => {
  for (const f of ['parts.js', 'world.js', 'holo-shapes.js']) {
    assert.ok(!/https?:\/\//.test(text(f)), `${f} has no web address in it`);
    assert.ok(!/gtag|googletagmanager|google-analytics/i.test(text(f)), `${f} has no analytics`);
  }
  const page = text('index.html');
  assert.ok(!/gtag|googletagmanager|google-analytics/i.test(page), 'the page has no analytics');
  assert.ok(/<meta name="robots" content="noindex/.test(page), 'the page asks not to be indexed');
  // a web address may appear only as a link in the list of sources and in the table: never as something the page loads
  assert.ok(!/<(?:img|script|iframe|source|video|audio|embed|object)\b[^>]*\b(?:src|srcset|data)="https?:/i.test(page), 'nothing is loaded from another host');
  assert.ok(!/<link\b[^>]*\bhref="https?:/i.test(page), 'no stylesheet or icon from another host');
  assert.ok(!/@import|url\(\s*["']?https?:/i.test(page), 'no CSS fetches anything from another host');
  assert.ok(/<html[^>]*data-world="\/history\/machu-picchu\/world\.js"/.test(page), 'the page names its world');
});

console.log(`\n${n} groups passed`);
