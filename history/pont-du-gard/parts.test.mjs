/* node history/pont-du-gard/parts.test.mjs

   Checks the selection logic and wording in parts.js against the model's own numbers in model/pdg-parts.json, and that
   the scripts and lesson pages fetch nothing from another host and carry no analytics. The browser behaviour (picking,
   the hologram, the layout) is not covered here: it needs a browser. */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const text = (p) => readFileSync(join(here, p), 'utf8');
// parts.js is a browser module with a .js name: load it from its text, so this runs whatever the package type is
const P = await import('data:text/javascript;base64,' + Buffer.from(text('parts.js')).toString('base64'));
const info = JSON.parse(text('model/pdg-parts.json'));

let n = 0;
const test = (name, fn) => { fn(); n++; console.log('ok', name); };

test('a selection round-trips through its key', () => {
  for (const s of [{ kind: 'tier', tier: 2 }, { kind: 'arch', tier: 3, n: 17 }, { kind: 'channel' }]) {
    assert.deepEqual(P.parse(P.key(s)), s);
    assert.ok(P.same(s, P.parse(P.key(s))));
  }
  assert.equal(P.key(null), '');
  assert.equal(P.parse(''), null);
  assert.equal(P.parse('nonsense'), null);
  assert.ok(!P.same({ kind: 'tier', tier: 1 }, { kind: 'arch', tier: 1, n: 1 }));
});

test('the ID map code stands for a tier or an arch', () => {
  assert.equal(P.fromCode(0, 0, 0), null);                                       // not the bridge
  assert.deepEqual(P.fromCode(2, 1, 0), { kind: 'tier', tier: 2 });              // plain masonry: the tier
  assert.deepEqual(P.fromCode(1, 2, 3), { kind: 'arch', tier: 1, n: 3 });        // an arch ring
  assert.deepEqual(P.fromCode(3, 3, 17), { kind: 'arch', tier: 3, n: 17 });      // an arch opening
  assert.deepEqual(P.fromCode(1, 2, 0), { kind: 'tier', tier: 1 });              // a ring with no number is only the tier
});

test('the names', () => {
  assert.equal(P.label({ kind: 'tier', tier: 1 }), 'Lowest tier');
  assert.equal(P.label({ kind: 'arch', tier: 1, n: 3 }), 'Arch 3 of 6 · lowest tier');
  assert.equal(P.label({ kind: 'arch', tier: 2, n: 11 }), 'Arch 11 of 11 · middle tier');
  assert.equal(P.label({ kind: 'arch', tier: 3, n: 35 }), 'Arch 35 of 35 · top tier');
  assert.equal(P.label({ kind: 'channel' }), 'Water channel');
  assert.equal(P.label(null), '');
});

test('the model file agrees with the published figures', () => {
  const per = { 1: [], 2: [], 3: [] };
  for (const a of info.arches) per[a.tier].push(a);
  for (const t of [1, 2, 3]) {
    assert.equal(per[t].length, P.TIER_COUNTS[t], `tier ${t} arch count`);
    assert.equal(info.tiers[t].arches, P.TIER_COUNTS[t]);
    assert.deepEqual(per[t].map((a) => a.n).sort((a, b) => a - b), per[t].map((_, i) => i + 1), `tier ${t} arches are numbered 1 to N`);
    // (an arch on the valley side can stand on ground that rises above its springing line, so footY is not compared)
    for (const a of per[t]) {
      assert.ok(a.span > 3 && a.span < 30 && a.crownY > a.springY && a.x1 > a.x0 && a.bayX1 > a.bayX0, `arch ${t}/${a.n} is a sensible shape`);
      assert.ok(a.bayX0 <= a.x0 && a.bayX1 >= a.x1 && Math.abs(a.x1 - a.x0 - a.span) < 0.05, `arch ${t}/${a.n} sits in its bay and is as wide as its span`);
      assert.ok(a.x0 >= info.tiers[t].x0 - 1e-6 && a.x1 <= info.tiers[t].x1 + 1e-6, `arch ${t}/${a.n} is inside its tier`);
    }
  }
  assert.deepEqual(per[1].map((a) => a.span), [19.2, 24.5, 19.1, 19.1, 18.1, 15.7], 'the six published spans of the lowest tier');
  assert.ok(per[1].every((a) => a.published), 'the lowest tier spans are published');
  assert.deepEqual([1, 2, 3].map((t) => info.tiers[t].height), [21.87, 19.5, 7.4]);
  assert.deepEqual([1, 2, 3].map((t) => info.tiers[t].length), [142.35, 242.55, 275]);
  assert.deepEqual([1, 2, 3].map((t) => info.tiers[t].thickness), [6.36, 4.56, 3.06]);
  assert.ok(Math.abs(info.tiers[1].height + info.tiers[2].height + info.tiers[3].height - 48.77) < 1e-6, 'the tiers add up to 48.77 m');
  assert.ok(Math.abs(info.bridge.topY - 48.77) < 1e-6);
  assert.ok(info.channel.height > 1 && info.channel.width > 0.5 && info.channel.ceilingY - info.channel.floorY - info.channel.height < 1e-6);
});

const LESSONS = ['history', 'science'];
const FACT_KINDS = new Set(['published', 'model']);

test('every part has a title, a lead and tagged facts in both lessons', () => {
  const parts = [{ kind: 'channel' }];
  for (const t of [1, 2, 3]) parts.push({ kind: 'tier', tier: t });
  for (const a of info.arches) parts.push({ kind: 'arch', tier: a.tier, n: a.n });
  for (const lesson of LESSONS) {
    for (const s of parts) {
      const d = P.describe(s, info, lesson, true);
      assert.equal(d.title, P.label(s));
      assert.ok(d.lead.length > 20, `${P.key(s)} has a lead`);
      assert.ok(d.facts.length >= 2, `${P.key(s)} has facts`);
      for (const f of d.facts) {
        assert.ok(FACT_KINDS.has(f.kind), `${P.key(s)}: a fact says whether it is published or the model's`);
        assert.ok(f.text && !/undefined|NaN|null/.test(f.text), `${P.key(s)}: ${f.text}`);
      }
      assert.equal(d.hidden, false);
    }
  }
  assert.equal(P.describe(null, info, 'history'), null);
});

test('a part out of sight is marked, nothing else changes', () => {
  const s = { kind: 'arch', tier: 3, n: 31 };
  const seen = P.describe(s, info, 'history', true);
  const hid = P.describe(s, info, 'history', false);
  assert.equal(seen.hidden, false);
  assert.equal(hid.hidden, true);
  assert.deepEqual({ ...hid, hidden: false }, seen);
});

test('the lessons say different things about the same part', () => {
  for (const s of [{ kind: 'tier', tier: 1 }, { kind: 'tier', tier: 3 }, { kind: 'arch', tier: 1, n: 3 }, { kind: 'channel' }]) {
    assert.notEqual(P.describe(s, info, 'history').lead, P.describe(s, info, 'science').lead, `${P.key(s)}: the leads differ`);
  }
  // Science counts the stones of an arch; History does not
  const hist = P.describe({ kind: 'arch', tier: 1, n: 3 }, info, 'history').facts.map((f) => f.text).join('|');
  const sci = P.describe({ kind: 'arch', tier: 1, n: 3 }, info, 'science').facts.map((f) => f.text).join('|');
  assert.ok(!/wedge-shaped|keystone/.test(hist));
  assert.ok(/wedge-shaped stones/.test(sci) && /keystones?/.test(sci));
});

test('tier and arch facts come from the model file and say where they come from', () => {
  const t1 = P.describe({ kind: 'tier', tier: 1 }, info, 'history').facts;
  assert.deepEqual(t1.map((f) => f.text), ['6 arches', 'Height 21.87 m', 'Length 142.35 m', 'Thickness 6.36 m']);
  assert.ok(t1.every((f) => f.kind === 'published'));
  const t2 = P.describe({ kind: 'tier', tier: 2 }, info, 'history').facts;
  assert.ok(t2.some((f) => f.kind === 'model' && /five extra arches/.test(f.text)), 'the second tier says its layout is the model\'s');
  const widest = P.describe({ kind: 'arch', tier: 1, n: 2 }, info, 'history').facts[0];
  assert.equal(widest.text, 'Span 24.5 m, the widest, over the river');
  assert.equal(widest.kind, 'published');
  for (const a of info.arches) {
    const f = P.describe({ kind: 'arch', tier: a.tier, n: a.n }, info, 'history').facts[0];
    assert.equal(f.kind, a.published ? 'published' : 'model', `arch ${a.tier}/${a.n}`);
  }
  const ch = P.describe({ kind: 'channel' }, info, 'history').facts;
  assert.ok(ch.some((f) => f.kind === 'published' && /^Height 1\.8 m/.test(f.text)));
  assert.ok(ch.some((f) => f.kind === 'model' && /^Width 1\.2 m/.test(f.text)));
});

test('the description still works while the model file has not loaded', () => {
  for (const s of [{ kind: 'tier', tier: 2 }, { kind: 'arch', tier: 2, n: 4 }, { kind: 'channel' }]) {
    const d = P.describe(s, null, 'science');
    assert.equal(d.title, P.label(s));
    assert.ok(d.lead.length > 20);
  }
});

test('the picture code of a selection, and which chip it lights', () => {
  assert.deepEqual(P.codeOf(null), { r: 0, g: 0, b: 0 });
  assert.deepEqual(P.codeOf({ kind: 'tier', tier: 2 }), { r: 2, g: 0, b: 0 });                 // 0 means "any": every pixel of the tier
  assert.deepEqual(P.codeOf({ kind: 'arch', tier: 3, n: 17 }), { r: 3, g: 0, b: 17 });
  assert.deepEqual(P.codeOf({ kind: 'channel' }), { r: 3, g: 0, b: 0 });                       // the channel is inside the top tier
  const t1 = { kind: 'tier', tier: 1 };
  assert.ok(P.chipOn(t1, t1) && !P.chipOn(t1, { kind: 'arch', tier: 1, n: 3 }) && !P.chipOn(t1, null));
  assert.ok(P.chipOn({ kind: 'channel' }, { kind: 'channel' }) && !P.chipOn({ kind: 'channel' }, t1));
  assert.ok(P.chipParent(t1, { kind: 'arch', tier: 1, n: 3 }) && !P.chipParent(t1, { kind: 'arch', tier: 2, n: 3 }) && !P.chipParent(t1, t1));
});

test('the stepper goes round a tier’s arches and up to the tier', () => {
  assert.equal(P.nav(null), null);
  assert.equal(P.nav({ kind: 'channel' }), null);
  const t = P.nav({ kind: 'tier', tier: 2 });
  assert.equal(t.text, '11 arches');
  assert.deepEqual([t.prev, t.next, t.up], [{ kind: 'arch', tier: 2, n: 11 }, { kind: 'arch', tier: 2, n: 1 }, null]);
  const first = P.nav({ kind: 'arch', tier: 1, n: 1 });
  assert.equal(first.text, 'Arch 1 of 6');
  assert.deepEqual([first.prev, first.next, first.up], [{ kind: 'arch', tier: 1, n: 6 }, { kind: 'arch', tier: 1, n: 2 }, { kind: 'tier', tier: 1 }]);
  const last = P.nav({ kind: 'arch', tier: 3, n: 35 });
  assert.deepEqual([last.prev, last.next], [{ kind: 'arch', tier: 3, n: 34 }, { kind: 'arch', tier: 3, n: 1 }]);
  assert.notEqual(P.foot('history'), P.foot('science'));
  assert.equal(P.foot('anything else'), P.foot('history'));
});

test('the scripts fetch nothing from another host, and the lesson pages carry no analytics', () => {
  for (const f of ['parts.js', 'world.js', 'holo-shapes.js', '../../lesson3d/sections.js', '../../lesson3d/holo.js', '../../lesson3d/viewer.js', '../../lesson3d/lesson3d.css']) {
    assert.ok(!/https?:\/\//.test(text(f)), `${f} has no web address in it`);
    assert.ok(!/gtag|googletagmanager|google-analytics/i.test(text(f)), `${f} has no analytics`);
  }
  for (const f of ['index.html', '../../science/aqueduct/index.html']) {
    assert.ok(!/gtag|googletagmanager|google-analytics/i.test(text(f)), `${f} has no analytics`);
    assert.ok(/<meta name="robots" content="noindex/.test(text(f)), `${f} asks not to be indexed`);
  }
});

console.log(`\n${n} groups passed`);
