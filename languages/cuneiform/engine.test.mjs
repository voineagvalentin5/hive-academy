// node --test languages/cuneiform/engine.test.mjs
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import {
  FACE, KINDS, SHAPES, GROUP_GAP, extentOf, canWrite, placesOf, numberLayout, centredNumber, spell, explain,
  readTablet, checkWrite, checkRead, matchCopy, choicesFor, rng, createSession, lampWords,
} from './engine.js';

const count = (wedges, kind) => wedges.filter((w) => w.kind === kind).length;
const WRITABLE = Array.from({ length: 3599 }, (_, i) => i + 1).filter(canWrite);

describe('the wedges', () => {
  test('there are four, each with a shape', () => {
    assert.deepEqual(KINDS, ['vertical', 'horizontal', 'diagonal', 'corner']);
    for (const k of KINDS) {
      const s = SHAPES[k];
      assert.ok(s.label && s.note, k);
      assert.ok(Math.abs(Math.hypot(...s.dir) - 1) < 1e-9, `${k}: dir is a unit vector`);
      assert.ok(s.len > 0 && s.width > 0);
    }
  });
  test('a wedge has a head and, except the corner wedge, a tail of a whole unit', () => {
    for (const k of ['vertical', 'horizontal', 'diagonal']) assert.equal(SHAPES[k].len, 1);
    assert.ok(SHAPES.corner.len < SHAPES.vertical.len, 'the corner wedge is short: it is pressed with the stylus point');
  });
  test('the vertical wedge hangs from its head, the horizontal one runs right, the corner one points left', () => {
    const v = extentOf({ kind: 'vertical', x: 5, y: 2 });
    assert.ok(Math.abs(v.y0 - 2) < 1e-9 && Math.abs(v.y1 - 3) < 1e-9 && v.x0 < 5 && v.x1 > 5);
    const h = extentOf({ kind: 'horizontal', x: 5, y: 2 });
    assert.ok(Math.abs(h.x0 - 5) < 1e-9 && Math.abs(h.x1 - 6) < 1e-9 && h.y0 < 2 && h.y1 > 2);
    const c = extentOf({ kind: 'corner', x: 5, y: 2 });
    assert.ok(Math.abs(c.x1 - 5) < 1e-9 && Math.abs(c.x0 - 4.5) < 1e-9);
  });
});

describe('the light, in words', () => {
  test('eight sides as seen on the tablet, and four heights', () => {
    assert.equal(lampWords({ azimuth: -135, elevation: 30 }), 'from the top left, low');
    assert.equal(lampWords({ azimuth: 0, elevation: 10 }), 'from the bottom, very low');
    assert.equal(lampWords({ azimuth: 90, elevation: 50 }), 'from the right, high');
    assert.equal(lampWords({ azimuth: 180, elevation: 30 }), 'from the top, low');
    assert.equal(lampWords({ azimuth: 45, elevation: 30 }), 'from the bottom right, low');
    assert.equal(lampWords({ azimuth: -90, elevation: 80 }), 'overhead');
  });
  test('a turn all the way round says the same thing', () => {
    for (const el of [5, 30, 60]) for (let a = -180; a < 180; a += 15) assert.equal(lampWords({ azimuth: a, elevation: el }), lampWords({ azimuth: a + 360, elevation: el }));
  });
});

describe('base 60', () => {
  test('1 to 59 are one group, and what follows is two groups', () => {
    assert.deepEqual(placesOf(5), [5]);
    assert.deepEqual(placesOf(59), [59]);
    assert.deepEqual(placesOf(61), [1, 1]);
    assert.deepEqual(placesOf(83), [1, 23]);
    assert.deepEqual(placesOf(3599), [59, 59]);
  });
  test('an empty place cannot be written here, so 60 and its multiples are left out', () => {
    for (const n of [0, 60, 120, 3600, -1, 2.5, 4000, NaN]) { assert.equal(canWrite(n), false, String(n)); assert.throws(() => placesOf(n), RangeError); }
    assert.equal(WRITABLE.length, 59 + (3540 - 59)); // 1 to 59, then 60 to 3599 without its 59 multiples of 60
  });
  test('a vertical wedge is 1 and a corner wedge is 10: the teacher’s row for every number has exactly those wedges', () => {
    for (const n of WRITABLE) {
      const { wedges } = numberLayout(n);
      const places = placesOf(n);
      assert.equal(count(wedges, 'vertical'), places.reduce((a, d) => a + (d % 10), 0), `${n}: vertical wedges`);
      assert.equal(count(wedges, 'corner'), places.reduce((a, d) => a + Math.floor(d / 10), 0), `${n}: corner wedges`);
      assert.equal(wedges.length, count(wedges, 'vertical') + count(wedges, 'corner'), `${n}: nothing else`);
    }
  });
  test('the teacher’s row for every number reads back as that number', () => {
    for (const n of WRITABLE) {
      const r = readTablet(numberLayout(n).wedges);
      assert.ok(r.ok, `${n}: ${r.problems}`);
      assert.equal(r.value, n);
    }
  });
  test('every writable number fits on the face, centred, with a margin all round', () => {
    for (const n of WRITABLE) {
      const { wedges, w } = centredNumber(n, 2.6);
      assert.ok(w < FACE.w - 0.3, `${n} is ${w} wide`);
      for (const wd of wedges) { const e = extentOf(wd); assert.ok(e.x0 >= 0.15 && e.x1 <= FACE.w - 0.15 && e.y0 >= 1 && e.y1 <= FACE.h - 1, `${n}`); }
    }
  });
  test('the tens stand left of the ones, and two groups are a clear gap apart', () => {
    const one = numberLayout(23).wedges;
    assert.ok(Math.max(...one.filter((w) => w.kind === 'corner').map((w) => w.x)) < Math.min(...one.filter((w) => w.kind === 'vertical').map((w) => w.x)));
    const two = numberLayout(83).wedges;
    const first = two.filter((w) => extentOf(w).x1 < numberLayout(1).w + 1);
    assert.equal(first.length, 1);
    const rest = two.filter((w) => !first.includes(w)).map((w) => extentOf(w).x0);
    assert.ok(Math.min(...rest) - Math.max(...first.map((w) => extentOf(w).x1)) > GROUP_GAP);
  });
  test('words: spell and explain', () => {
    assert.equal(spell(1), '1 vertical wedge');
    assert.equal(spell(23), '2 corner wedges, then 3 vertical wedges');
    assert.equal(spell(40), '4 corner wedges');
    assert.match(explain(23), /2 tens and 3/);
    assert.match(explain(5), /^5 is 5 vertical wedges\./);
    assert.match(explain(83), /1 sixty \(1 × 60 = 60\) and 23/);
    assert.match(explain(143), /2 sixties \(2 × 60 = 120\) and 23/);
  });
});

describe('reading a tablet', () => {
  const shuffle = (arr, r) => { const a = [...arr]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  test('the order the wedges were pressed in does not matter, and a small wobble does not either', () => {
    const r = rng(11);
    for (const n of [1, 9, 10, 23, 47, 59, 61, 83, 128, 3599]) {
      for (let k = 0; k < 20; k++) {
        const wob = shuffle(numberLayout(n, 1, 2).wedges, r).map((w) => ({ ...w, x: w.x + (r() - 0.5) * 0.2, y: w.y + (r() - 0.5) * 0.2 }));
        assert.equal(readTablet(wob).value, n, `${n}`);
      }
    }
  });
  test('any tidy layout counts: nine vertical wedges in one long row read as 9', () => {
    const row = Array.from({ length: 9 }, (_, i) => ({ kind: 'vertical', x: 2 + i * 0.6, y: 3 }));
    assert.equal(readTablet(row).value, 9);
    const rows = Array.from({ length: 4 }, (_, i) => ({ kind: 'corner', x: 3.5 + (i % 2) * 0.7, y: 3 + Math.floor(i / 2) * 0.7 }));
    assert.equal(readTablet(rows).value, 40);
  });
  test('an empty tablet says so', () => {
    const r = readTablet([]);
    assert.equal(r.ok, false);
    assert.match(r.problems[0], /no wedges/);
  });
  test('horizontal and diagonal wedges do not make numbers', () => {
    const r = readTablet([{ kind: 'vertical', x: 3, y: 3 }, { kind: 'horizontal', x: 5, y: 3 }]);
    assert.equal(r.ok, false);
    assert.match(r.problems.join(' '), /vertical wedge \(1\) and the corner wedge \(10\)/);
    assert.equal(readTablet([{ kind: 'diagonal', x: 3, y: 3 }]).ok, false);
  });
  test('the tens must stand on the left of the ones', () => {
    const swapped = [{ kind: 'vertical', x: 3, y: 3 }, { kind: 'vertical', x: 3.6, y: 3 }, { kind: 'corner', x: 4.9, y: 3.3 }];
    const r = readTablet(swapped);
    assert.equal(r.ok, false);
    assert.match(r.problems[0], /tens go on the left/);
  });
  test('too many wedges for one group is explained', () => {
    const six = Array.from({ length: 6 }, (_, i) => ({ kind: 'corner', x: 3 + i * 0.7, y: 3 }));
    assert.match(readTablet(six).problems[0], /at most 5 corner wedges and 9 vertical wedges/);
    const ten = Array.from({ length: 10 }, (_, i) => ({ kind: 'vertical', x: 2 + i * 0.6, y: 3 }));
    assert.equal(readTablet(ten).ok, false);
  });
  test('three groups are one too many', () => {
    const w = [numberLayout(1, 1, 3).wedges, numberLayout(1, 4, 3).wedges, numberLayout(1, 7, 3).wedges].flat();
    assert.match(readTablet(w).problems.join(' '), /Two groups is enough/);
  });
  test('two groups pressed with no gap are not read as two', () => {
    const closed = [...numberLayout(1, 3, 3).wedges, ...numberLayout(23, 3.7, 3).wedges];
    const r = readTablet(closed);
    assert.notEqual(r.value, 83);
  });
});

describe('checking what was written', () => {
  test('the right number is accepted, with the reason', () => {
    const r = checkWrite(23, numberLayout(23, 3, 3).wedges);
    assert.equal(r.ok, true);
    assert.match(r.message, /^Yes\. 23 is 2 tens and 3/);
  });
  test('a wrong number says what was written and what is missing', () => {
    const r = checkWrite(23, numberLayout(32, 3, 3).wedges);
    assert.equal(r.ok, false);
    assert.match(r.message, /That reads 32, and you need 23\. It needs 2 corner wedges, then 3 vertical wedges\. You have 3 corner wedges, then 2 vertical wedges\./);
  });
  test('writing 83 as one group, or 23 as two, is explained', () => {
    assert.match(checkWrite(83, numberLayout(23, 3, 3).wedges).message, /more than 59, so it needs two groups/);
    assert.match(checkWrite(23, numberLayout(83, 1, 3).wedges).message, /less than 60, so it is one group/);
  });
  test('in two groups the message names the group that is wrong', () => {
    const wrong = [...numberLayout(1, 1, 3).wedges, ...numberLayout(24, 4, 3).wedges];
    assert.match(checkWrite(83, wrong).message, /The second group needs 2 corner wedges, then 3 vertical wedges/);
  });
  test('an unreadable tablet gives the reader’s own explanation', () => {
    assert.match(checkWrite(5, []).message, /no wedges/);
    assert.match(checkWrite(5, [{ kind: 'horizontal', x: 3, y: 3 }]).message, /Only two wedges make numbers/);
  });
  test('reading answers: right, tens and ones swapped, and the two groups run together', () => {
    assert.equal(checkRead(23, 23).ok, true);
    assert.match(checkRead(23, 32).message, /swapped/);
    assert.match(checkRead(83, 24).message, /side by side/);
    assert.match(checkRead(83, 123).message, /side by side/);
    assert.match(checkRead(7, 8).message, /^Not quite\.$/);
  });
});

describe('copying the teacher’s row', () => {
  const model = [{ kind: 'vertical', x: 4, y: 1 }, { kind: 'corner', x: 7, y: 1.5 }];
  const offset = { x: 0, y: 3.4 };
  const exact = model.map((m) => ({ ...m, y: m.y + 3.4 }));
  test('an exact copy matches', () => assert.equal(matchCopy(model, offset, exact).ok, true));
  test('a copy a little off still matches, a lot off does not', () => {
    assert.equal(matchCopy(model, offset, exact.map((w) => ({ ...w, x: w.x + 0.3, y: w.y - 0.2 }))).ok, true);
    const r = matchCopy(model, offset, exact.map((w) => ({ ...w, x: w.x + 1.2 })));
    assert.equal(r.ok, false);
    assert.equal(r.matched, 0);
  });
  test('the kind has to match', () => {
    const r = matchCopy(model, offset, [{ ...exact[0], kind: 'horizontal' }, exact[1]]);
    assert.equal(r.ok, false);
    assert.equal(r.missing.length, 1);
    assert.equal(r.extra.length, 1);
  });
  test('a missing wedge and an extra wedge are both reported, and no wedge is matched twice', () => {
    assert.equal(matchCopy(model, offset, [exact[0]]).missing.length, 1);
    assert.equal(matchCopy(model, offset, [...exact, { kind: 'vertical', x: 9, y: 8 }]).extra.length, 1);
    const twice = matchCopy([model[0], { ...model[0], x: model[0].x + 0.1 }], offset, [exact[0]]);
    assert.equal(twice.matched, 1);
    assert.equal(twice.missing.length, 1);
  });
});

describe('the questions', () => {
  test('four different choices, one of them right, none impossible', () => {
    for (const n of [...WRITABLE.filter((x) => x % 7 === 0), 1, 9, 10, 59, 61, 3599]) {
      const c = choicesFor(n, rng(n));
      assert.equal(c.length, 4, `${n}`);
      assert.equal(new Set(c).size, 4, `${n}: ${c}`);
      assert.ok(c.includes(n));
      for (const x of c) assert.ok(Number.isInteger(x) && x >= 1 && x <= 3599, `${n}: ${x}`);
    }
  });
  test('the usual slips are among the choices', () => {
    for (let s = 0; s < 40; s++) {
      assert.ok(choicesFor(23, rng(s)).includes(32), 'swapped');
      const c = choicesFor(83, rng(s));
      assert.ok(c.includes(24) && c.includes(123), `sixties: ${c}`);
    }
  });
  test('the same seed gives the same choices', () => assert.deepEqual(choicesFor(41, rng(5)), choicesFor(41, rng(5))));
});

describe('a session', () => {
  const solve = (s) => {
    const v = s.view();
    if (v.kind === 'press') return s.check(KINDS.map((k, i) => ({ kind: k, x: 3 + i * 2, y: 4 })));
    if (v.kind === 'copy') return s.check(v.model.map((m) => ({ ...m, x: m.x + v.offset.x, y: m.y + v.offset.y })));
    if (v.kind === 'write') return s.check(centredNumber(v.target, 3).wedges);
    return s.check(v.choices.find((c) => s.check(c).ok) ?? -1); // read and hidden: the right choice is among the four
  };
  test('it has eight steps and walks through to the end', () => {
    const s = createSession({ seed: 3 });
    assert.equal(s.view().steps, 8);
    let n = 0;
    while (!s.finished && n++ < 100) {
      const r = solve(s);
      assert.equal(r.ok, true, `${JSON.stringify(s.view().stepId)} / ${s.view().kind}: ${r.message}`);
      s.next();
    }
    assert.equal(s.finished, true);
    assert.equal(s.view().done, true);
    assert.ok(n > 15 && n < 40, `${n} tasks`);
  });
  test('the same seed makes the same session, a different one a different session', () => {
    const run = (seed) => { const s = createSession({ seed }); const out = []; while (!s.finished) { const v = s.view(); out.push([v.kind, v.target, v.choices?.join(',')]); solve(s); s.next(); } return JSON.stringify(out); };
    assert.equal(run(9), run(9));
    assert.notEqual(run(9), run(10));
  });
  test('every task has what the page and the HUD need', () => {
    const s = createSession({ seed: 1 });
    while (!s.finished) {
      const v = s.view();
      assert.ok(v.prompt.length > 8, v.kind);
      assert.ok(['press', 'copy', 'read', 'write', 'hidden'].includes(v.kind));
      if (v.kind === 'read' || v.kind === 'hidden') {
        assert.ok(v.model.length > 0); assert.equal(v.choices.length, 4);
        for (const wd of v.model) { const e = extentOf(wd); assert.ok(e.x0 >= 1 && e.x1 <= FACE.w - 1, 'the lab’s own numbers leave a wide margin'); }
      }
      if (v.kind === 'hidden') assert.ok(v.modelDepth < 0.5, 'a hidden number is pressed shallow');
      if (v.kind === 'write') assert.ok(canWrite(v.target));
      if (v.kind === 'copy') assert.ok(v.model.length && v.offset.y > 2);
      solve(s); s.next();
    }
  });
  test('a task is not left until it is solved, unless it is skipped', () => {
    const s = createSession({ seed: 4 });
    const first = s.view();
    s.next();
    assert.deepEqual(s.view(), first);
    assert.equal(s.check([]).ok, false);
    assert.equal(s.view().showHint, true, 'a hint appears after a miss');
    s.skip();
    assert.equal(s.view().step, 1);
    assert.equal(s.view().showHint, false);
  });
  test('pressing the four wedges asks for the ones that are missing', () => {
    const s = createSession({ seed: 4 });
    const r = s.check([{ kind: 'vertical', x: 3, y: 3 }, { kind: 'corner', x: 6, y: 3 }]);
    assert.match(r.message, /horizontal wedge, diagonal wedge/);
  });
  test('goto jumps to a step', () => {
    const s = createSession({ seed: 4 });
    assert.equal(s.goto(6).stepId, 'sixties');
    assert.equal(s.goto(99).stepId, 'hidden');
    assert.equal(s.goto(-3).stepId, 'wedges');
  });
  test('the words are short: no sentence of more than 30 words anywhere a learner reads', () => {
    const texts = [];
    const s = createSession({ seed: 2 });
    while (!s.finished) {
      const v = s.view();
      texts.push(v.prompt, v.hint);
      texts.push(s.check(v.kind === 'read' || v.kind === 'hidden' ? -1 : []).message);
      solve(s); texts.push(solve(s).message); s.next();
    }
    for (const k of KINDS) texts.push(SHAPES[k].note);
    for (const t of texts.join(' ').split(/(?<=[.?!])\s+/)) assert.ok(t.split(/\s+/).length <= 30, t);
  });
});
