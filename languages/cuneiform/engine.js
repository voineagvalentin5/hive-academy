// The cuneiform lab's logic: the four wedges, the numbers they make (base 60), the tasks, and how a tablet is checked.
//
// No page, no renderer, no clock. The lab page (languages/cuneiform/) and the Hive Academy HUD's desk scene both build on this one file,
// so a tablet is judged the same way wherever you press it.
//
// Coordinates are the clay's. The tablet's face is FACE.w by FACE.h units, x to the right and y DOWN from the top-left corner, and one
// unit is the length of a standard wedge. A wedge is { kind, x, y }: (x, y) is its head, the point where the stylus went in.
//
// What is taught here, and what is a choice of this lab:
//  - A wedge is one press of the stylus's corner into soft clay, then a lift: it is not dragged. The four wedges here are the vertical,
//    the horizontal, the diagonal and the corner wedge (the Winkelhaken, made with the stylus's point and with no tail). Sign lists also
//    count a second diagonal, leaning the other way; it is left for the signs.
//  - Numbers are base 60. A vertical wedge is 1 and a corner wedge is 10; a group of them makes 1 to 59, tens on the left of the ones; a
//    second group, after a gap, counts the ones of the next place, so the first group is worth sixty times as much.
//  - How the wedges of one digit are arranged (2 to 9, 20 to 50) varied by time and place. Teacher's rows here use one common layout; the
//    checker counts wedges and reads the groups, and accepts any tidy layout.
//  - The empty place (60, 120...) is left out: a tablet of this lab never needs a zero.

export const FACE = { w: 12, h: 9 };
export const KINDS = ['vertical', 'horizontal', 'diagonal', 'corner'];

/**
 * The shape of each wedge, from its head. dir: the way the tail runs (a unit vector, y down). len: head to tail tip. width: across the head.
 * The corner wedge has no tail: it is a short, wide head pointing left.
 */
export const SHAPES = {
  vertical: { label: 'Vertical wedge', dir: [0, 1], len: 1, width: 0.44, note: 'Head at the top, tail down. In a number it is 1.' },
  horizontal: { label: 'Horizontal wedge', dir: [1, 0], len: 1, width: 0.44, note: 'Head on the left, tail to the right.' },
  diagonal: { label: 'Diagonal wedge', dir: [Math.SQRT1_2, Math.SQRT1_2], len: 1, width: 0.44, note: 'Head at the top left, tail down to the right.' },
  corner: { label: 'Corner wedge', dir: [-1, 0], len: 0.5, width: 0.5, note: 'Pressed with the point of the stylus, so it has no tail. In a number it is 10.' },
};

/** The box a wedge fills: { x0, y0, x1, y1 }. */
export function extentOf(w) {
  const s = SHAPES[w.kind];
  const [dx, dy] = s.dir;
  const hw = s.width / 2;
  const px = -dy;
  const py = dx;
  const xs = [w.x + px * hw, w.x - px * hw, w.x + dx * s.len];
  const ys = [w.y + py * hw, w.y - py * hw, w.y + dy * s.len];
  return { x0: Math.min(...xs), y0: Math.min(...ys), x1: Math.max(...xs), y1: Math.max(...ys) };
}

// --- the light ----------------------------------------------------------------------------------------------------------------

const SIDES = ['bottom', 'bottom right', 'right', 'top right', 'top', 'top left', 'left', 'bottom left']; // as seen on the tablet's face: your side is the bottom

/**
 * Where the lamp is, in words, for a place that has no picture of it. `lamp` is { azimuth, elevation } in degrees: round the face from
 * your side (0), positive toward your right (90 is the right, 180 the far side), and above the face.
 */
export function lampWords(lamp) {
  if (lamp.elevation >= 65) return 'overhead';
  const a = ((lamp.azimuth % 360) + 360) % 360;
  const height = lamp.elevation < 18 ? 'very low' : lamp.elevation < 40 ? 'low' : 'high';
  return `from the ${SIDES[Math.round(a / 45) % 8]}, ${height}`;
}

// --- numbers ------------------------------------------------------------------------------------------------------------------

const ONES_ROWS = [null, [1], [2], [3], [2, 2], [3, 2], [3, 3], [4, 3], [4, 4], [3, 3, 3]];
const TENS_ROWS = [null, [1], [2], [3], [2, 2], [3, 2]];
const V = { pitch: 0.62, row: 1.2 }; // vertical wedges: along a row, and from row to row
const C = { pitch: 0.72, row: 0.66 }; // corner wedges
const GAP_IN = 0.5; // between the tens and the ones of one group
const GAP_OUT = 1.9; // between two groups: the teacher's gap
/** The least clear space that makes two neighbours two groups when a tablet is read. */
export const GROUP_GAP = 1.0;

/** The numbers a tablet of this lab can hold: 1 to 59, and two groups (1,1 to 59,59: 61 to 3599, but not the multiples of 60). */
export const canWrite = (n) => Number.isInteger(n) && n >= 1 && n <= 3599 && (n < 60 || n % 60 !== 0);

/** A number as the groups of its places: 83 is [1, 23]. */
export function placesOf(n) {
  if (!canWrite(n)) throw new RangeError(`${n} cannot be written on a tablet of this lab`);
  return n < 60 ? [n] : [Math.floor(n / 60), n % 60];
}

/** One group (1 to 59) as a teacher would arrange it, from its top-left corner. */
function digitLayout(d, x0, y0) {
  const tens = Math.floor(d / 10);
  const ones = d % 10;
  const wedges = [];
  let x = x0;
  let h = 0;
  if (tens) {
    const rows = TENS_ROWS[tens];
    rows.forEach((n, r) => {
      for (let i = 0; i < n; i++) wedges.push({ kind: 'corner', x: x + i * C.pitch + 0.5, y: y0 + r * C.row + 0.25 });
    });
    x += (Math.max(...rows) - 1) * C.pitch + 0.5;
    h = Math.max(h, (rows.length - 1) * C.row + 0.5);
    if (ones) x += GAP_IN;
  }
  if (ones) {
    const rows = ONES_ROWS[ones];
    rows.forEach((n, r) => {
      for (let i = 0; i < n; i++) wedges.push({ kind: 'vertical', x: x + i * V.pitch + 0.22, y: y0 + r * V.row });
    });
    x += (Math.max(...rows) - 1) * V.pitch + 0.44;
    h = Math.max(h, (rows.length - 1) * V.row + 1);
  }
  return { wedges, w: x - x0, h };
}

/** A number as a teacher's row: its groups, left to right, from the top-left corner (x, y). Returns { wedges, w, h }. */
export function numberLayout(n, x = 0, y = 0) {
  const places = placesOf(n);
  const wedges = [];
  let at = x;
  let h = 0;
  places.forEach((d, i) => {
    const g = digitLayout(d, at, y);
    wedges.push(...g.wedges);
    at += g.w + (i < places.length - 1 ? GAP_OUT : 0);
    h = Math.max(h, g.h);
  });
  return { wedges, w: at - x, h };
}

/** The same, centred across the face with its top at y. */
export function centredNumber(n, y) {
  const probe = numberLayout(n, 0, y);
  return numberLayout(n, (FACE.w - probe.w) / 2, y);
}

/** In words: 23 is "2 corner wedges, then 3 vertical wedges". */
export function spell(d) {
  const tens = Math.floor(d / 10);
  const ones = d % 10;
  const a = tens ? `${tens} corner wedge${tens > 1 ? 's' : ''}` : '';
  const b = ones ? `${ones} vertical wedge${ones > 1 ? 's' : ''}` : '';
  return a && b ? `${a}, then ${b}` : a || b;
}

/** Why a number is written the way it is. */
export function explain(n) {
  const p = placesOf(n);
  if (p.length === 1) {
    const tens = Math.floor(n / 10);
    const ones = n % 10;
    return tens && ones ? `${n} is ${tens} ten${tens > 1 ? 's' : ''} and ${ones}: ${spell(n)}.` : `${n} is ${spell(n)}.`;
  }
  const sixties = p[0] === 1 ? '1 sixty (1 × 60 = 60)' : `${p[0]} sixties (${p[0]} × 60 = ${p[0] * 60})`;
  return `${n} is ${sixties} and ${p[1]}. The first group is ${spell(p[0])}, the second is ${spell(p[1])}.`;
}

/**
 * Read a tablet as a number. Wedges close together make a group; a clear gap starts the next. In a group the corner wedges (tens) must
 * stand to the left of the vertical wedges (ones). Returns { ok, value, groups: [{ tens, ones, value }], problems: [text] }.
 */
export function readTablet(wedges) {
  const list = (wedges || []).filter(Boolean);
  if (!list.length) return { ok: false, value: null, groups: [], problems: ['There are no wedges in the clay yet.'] };
  const problems = [];
  if (list.some((w) => w.kind !== 'vertical' && w.kind !== 'corner')) problems.push('Only two wedges make numbers: the vertical wedge (1) and the corner wedge (10).');
  const items = list
    .filter((w) => w.kind === 'vertical' || w.kind === 'corner')
    .map((w) => ({ w, e: extentOf(w) }))
    .sort((a, b) => a.e.x0 - b.e.x0);
  const clusters = [];
  let cur = null;
  let reach = -Infinity;
  for (const it of items) {
    if (!cur || it.e.x0 - reach > GROUP_GAP) { cur = []; clusters.push(cur); reach = -Infinity; }
    cur.push(it);
    reach = Math.max(reach, it.e.x1);
  }
  const groups = clusters.map((c) => {
    const tensW = c.filter((i) => i.w.kind === 'corner');
    const onesW = c.filter((i) => i.w.kind === 'vertical');
    const cx = (i) => (i.e.x0 + i.e.x1) / 2;
    if (tensW.length && onesW.length && Math.max(...tensW.map(cx)) > Math.min(...onesW.map(cx))) problems.push('The tens go on the left of the ones: put the corner wedges first.');
    return { tens: tensW.length, ones: onesW.length, value: tensW.length * 10 + onesW.length };
  });
  if (groups.length > 2) problems.push('Two groups is enough here: the first counts sixties, the second counts ones.');
  for (const g of groups) {
    if (g.tens > 5 || g.ones > 9) problems.push('One group holds at most 5 corner wedges and 9 vertical wedges, which is 59. For more, start a new group after a gap.');
    else if (g.value === 0) problems.push('A group needs at least one wedge.');
  }
  const ok = problems.length === 0 && groups.length > 0;
  const value = ok ? (groups.length === 1 ? groups[0].value : groups[0].value * 60 + groups[1].value) : null;
  return { ok, value, groups, problems: [...new Set(problems)] };
}

/** Check a written number against the target; the message says what to change. */
export function checkWrite(target, wedges) {
  const r = readTablet(wedges);
  if (!r.ok) return { ok: false, message: r.problems[0], reading: r };
  if (r.value === target) return { ok: true, message: `Yes. ${explain(target)}`, reading: r };
  const want = placesOf(target);
  let hint;
  if (want.length !== r.groups.length) {
    hint = want.length === 2
      ? `${target} is more than 59, so it needs two groups with a clear gap between them.`
      : `${target} is less than 60, so it is one group.`;
  } else {
    const i = want.findIndex((d, k) => d !== r.groups[k].value);
    const g = r.groups[i];
    hint = `${want.length > 1 ? (i === 0 ? 'The first group' : 'The second group') : 'It'} needs ${spell(want[i])}. You have ${spell(g.value) || 'nothing'}.`;
  }
  return { ok: false, message: `That reads ${r.value}, and you need ${target}. ${hint}`, reading: r };
}

/** Check a number someone chose against the target. */
export function checkRead(target, answer) {
  if (answer === target) return { ok: true, message: `Yes, ${explain(target)}` };
  const places = canWrite(target) ? placesOf(target) : [target];
  let why = '';
  if (places.length === 2 && (answer === places[0] + places[1] || answer === Number(`${places[0]}${places[1]}`))) {
    why = ' You read the two groups side by side. The first group counts sixties.';
  } else if (places.length === 1 && Math.floor(target / 10) && answer === (target % 10) * 10 + Math.floor(target / 10)) {
    why = ' The tens and the ones are swapped: the corner wedges (tens) come first.';
  }
  return { ok: false, message: `Not quite.${why}` };
}

/**
 * Match a copy to a model. The copy is the model moved by `offset`; each model wedge needs a wedge of its own kind within `tol`
 * units, and the copy may have nothing else. Returns { ok, matched, missing: [wedge], extra: [wedge] }.
 */
export function matchCopy(model, offset, copy, tol = 0.5) {
  const free = (copy || []).map((w) => ({ ...w, used: false }));
  const missing = [];
  let matched = 0;
  for (const m of model) {
    const want = { x: m.x + offset.x, y: m.y + offset.y };
    let best = null;
    let bestD = tol;
    for (const c of free) {
      if (c.used || c.kind !== m.kind) continue;
      const d = Math.hypot(c.x - want.x, c.y - want.y);
      if (d <= bestD) { best = c; bestD = d; }
    }
    if (best) { best.used = true; matched++; } else missing.push(m);
  }
  const extra = free.filter((c) => !c.used).map(({ used, ...w }) => w);
  return { ok: !missing.length && !extra.length, matched, missing, extra };
}

// --- the tasks ----------------------------------------------------------------------------------------------------------------

/** A small seeded random generator (mulberry32), so a session can be replayed. */
export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const pick = (r, a) => a[Math.floor(r() * a.length)];
function shuffle(r, a) {
  const b = [...a];
  for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; }
  return b;
}

/** Four numbers to choose from: the answer, the usual slips (always), and neighbours to fill up. */
export function choicesFor(target, r) {
  const places = placesOf(target);
  const valid = (n) => Number.isInteger(n) && n >= 1 && n <= 3599 && n !== target;
  const slips = [];
  const rest = [];
  if (places.length === 2) {
    slips.push(places[0] + places[1], Number(`${places[0]}${places[1]}`)); // the two groups added, or read side by side
    rest.push(target + 1, target - 1, target + 60, target - 60);
  } else {
    const t = Math.floor(target / 10);
    const o = target % 10;
    if (t && o) slips.push(o * 10 + t); // tens and ones swapped
    if (t && !o) slips.push(t); // the corner wedges read as ones
    rest.push(target + 1, target - 1, target + 10, target - 10);
  }
  const chosen = [...new Set(slips.filter(valid))];
  for (const n of shuffle(r, [...new Set(rest.filter(valid))])) if (chosen.length < 3 && !chosen.includes(n)) chosen.push(n);
  while (chosen.length < 3) { const n = 1 + Math.floor(r() * 59); if (valid(n) && !chosen.includes(n)) chosen.push(n); }
  return shuffle(r, [target, ...chosen.slice(0, 3)]);
}

const TEACHER_Y = 1.2;
const COPY_DY = 3.4;
const COPIES = [
  { say: 'three vertical wedges', model: [['vertical', 4.6, 1.2], ['vertical', 5.4, 1.2], ['vertical', 6.2, 1.2]] },
  { say: 'a horizontal, a vertical, a diagonal and a corner wedge', model: [['horizontal', 2.6, 1.5], ['vertical', 4.8, 1.2], ['diagonal', 6.4, 1.2], ['corner', 8.8, 1.45]] },
  { say: 'two rows of wedges', model: [['horizontal', 3.6, 1.0], ['vertical', 5.6, 0.9], ['vertical', 6.5, 0.9], ['diagonal', 3.6, 2.2], ['corner', 6.2, 2.45], ['corner', 7.2, 2.45]] },
];

/** The steps of the lab, in order: { id, title, tasks } with each task fixed when the session is made. */
function plan(r) {
  const read = (lo, hi, extra = {}) => { const n = lo + Math.floor(r() * (hi - lo + 1)); return { kind: 'read', target: n, ...extra }; };
  const ones = () => read(1, 9);
  const tens = () => { let n; do { n = 10 + Math.floor(r() * 50); } while (n % 10 === 0 && r() < 0.6); return { kind: 'read', target: n }; };
  const sixties = () => {
    const a = 1 + Math.floor(r() * 3);
    const b = pick(r, [5, 12, 18, 23, 30, 37, 41, 46, 52]);
    return { kind: 'read', target: a * 60 + b };
  };
  const asWrite = (t) => ({ ...t, kind: 'write' });
  const steps = [
    { id: 'wedges', title: 'The four wedges', tasks: [{ kind: 'press' }] },
    { id: 'copy', title: 'Copy the teacher’s row', tasks: COPIES.map((c) => ({ kind: 'copy', say: c.say, model: c.model.map(([kind, x, y]) => ({ kind, x, y })) })) },
    { id: 'read-ones', title: 'Read the ones', tasks: [ones(), ones(), ones()] },
    { id: 'write-ones', title: 'Write the ones', tasks: [asWrite(ones()), asWrite(ones()), asWrite(ones())] },
    { id: 'read-tens', title: 'Tens and ones', tasks: [tens(), tens(), tens()] },
    { id: 'write-tens', title: 'Write tens and ones', tasks: [asWrite(tens()), asWrite(tens()), asWrite(tens())] },
    { id: 'sixties', title: 'Count in sixties', tasks: [sixties(), sixties(), asWrite(sixties()), asWrite(sixties())] },
    { id: 'hidden', title: 'Read by raking light', tasks: [{ kind: 'hidden', target: 10 + Math.floor(r() * 49) }, { kind: 'hidden', target: 10 + Math.floor(r() * 49) }] },
  ];
  return steps;
}

const HINTS = {
  wedges: 'Press the stylus in and lift it. Do not drag. Pick a wedge in the list, then press it into the clay.',
  copy: 'Match each wedge: its kind, which way it points and how far it is from the others.',
  'read-ones': 'Count the vertical wedges. Each one is 1.',
  'write-ones': 'Press one vertical wedge for each 1. Keep them together in a tidy group.',
  'read-tens': 'Corner wedges are tens and vertical wedges are ones. Count the corner wedges first, then the vertical wedges.',
  'write-tens': 'Corner wedges first, on the left, for the tens. Then the vertical wedges for the ones.',
  sixties: 'There are two groups. The first group counts sixties, the second counts ones.',
  hidden: 'Lower the light toward the clay. Shadows fill the wedges, and the number shows.',
};

function describeTask(step, t) {
  switch (t.kind) {
    case 'press': return { ...t, prompt: 'Press each of the four wedges into the clay once. A scribe pressed the corner of the stylus in and lifted it: no dragging.', done: 'All four. Every cuneiform sign is built from wedges like these.' };
    case 'copy': return { ...t, prompt: `Copy the teacher’s row: ${t.say}. Press your wedges in the clay below it.`, offset: { x: 0, y: COPY_DY }, done: 'A close copy. At Nippur a teacher wrote a model and the student copied it underneath, just like this.' };
    case 'read': return { ...t, prompt: 'How much is this?', model: centredNumber(t.target, 2.6).wedges, choices: null };
    case 'write': return { ...t, prompt: `Write ${t.target} in the clay.`, model: null };
    case 'hidden': return { ...t, prompt: 'A number is pressed into the clay, but the light hides it. Lower the light until the wedges show, then say what it is.', model: centredNumber(t.target, 2.6).wedges, depth: 0.2, choices: null };
    default: return t;
  }
}

/**
 * A session: the steps of the lab, one task at a time.
 *   s.view()            what to show: { step, steps, stepTitle, task, tasks, kind, prompt, hint, model, modelDepth, offset, choices, solved, done }
 *   s.check(input)      wedges (press, copy, write) or a number (read, hidden); { ok, message }. A task is solved once it is checked right.
 *   s.next() / s.skip() / s.goto(step)
 */
export function createSession({ seed = Date.now() } = {}) {
  const r = rng(seed);
  const steps = plan(r).map((s) => ({ ...s, tasks: s.tasks.map((t) => describeTask(s, t)) }));
  for (const s of steps) for (const t of s.tasks) if (t.kind === 'read' || t.kind === 'hidden') t.choices = choicesFor(t.target, r);
  let si = 0;
  let ti = 0;
  let solved = false;
  let finished = false;
  let misses = 0;
  const task = () => steps[si].tasks[ti];

  function view() {
    const s = steps[si];
    const t = task();
    return {
      step: si, steps: steps.length, stepId: s.id, stepTitle: s.title,
      task: ti, tasks: s.tasks.length, kind: t.kind, prompt: t.prompt,
      hint: HINTS[s.id] ?? '',
      showHint: misses > 0,
      model: t.model ?? null, modelDepth: t.depth ?? 1, offset: t.offset ?? null,
      choices: t.choices ?? null, target: t.kind === 'write' ? t.target : null,
      solved, done: finished,
    };
  }
  function check(input) {
    if (finished) return { ok: true, message: 'You have finished every step.' };
    const t = task();
    let res;
    if (t.kind === 'press') {
      const have = new Set((input || []).map((w) => w.kind));
      const lack = KINDS.filter((k) => !have.has(k));
      res = lack.length ? { ok: false, message: `Not yet. Still to press: ${lack.map((k) => SHAPES[k].label.toLowerCase()).join(', ')}.` } : { ok: true, message: t.done };
    } else if (t.kind === 'copy') {
      const m = matchCopy(t.model, t.offset, input);
      res = m.ok ? { ok: true, message: t.done }
        : { ok: false, message: m.extra.length && !m.missing.length ? 'Too many wedges: take one away.' : `${m.matched} of ${t.model.length} wedges are in the right place. Match the kind and the spacing.` };
    } else if (t.kind === 'write') res = checkWrite(t.target, input);
    else if (t.kind === 'read') res = checkRead(t.target, input);
    else {
      res = checkRead(t.target, input); // hidden: the same question, answered once the light has shown the wedges
      if (res.ok) res.message += ' Scholars still light a tablet from the side to read it.';
    }
    if (res.ok) solved = true; else misses++;
    return res;
  }
  function advance() {
    solved = false;
    misses = 0;
    if (ti + 1 < steps[si].tasks.length) ti++;
    else if (si + 1 < steps.length) { si++; ti = 0; } else finished = true;
    return view();
  }
  return {
    view, check,
    next: () => (solved ? advance() : view()),
    skip: () => advance(),
    goto(step) { si = Math.max(0, Math.min(steps.length - 1, step | 0)); ti = 0; solved = false; finished = false; misses = 0; return view(); },
    get finished() { return finished; },
    get solved() { return solved; },
    get seed() { return seed; },
  };
}
