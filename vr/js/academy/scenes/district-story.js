// The story of a district: which stop is open, what has been answered, and the journal. The words are the lesson's own (history.js,
// pinned). A stop is finished by answering its question, as on the lesson's page, and is kept on this device in the page's own place, so
// what is finished in here is finished there too. Nothing is sent anywhere. No drawing here: district-panel.js shows it.
import { createSharedState } from '../pages/progress.js';

export function createStory({ def, words, world, storage, changed = () => {} }) {
  const { historyStops: stops, historyDepths: depths, sources } = words;
  const record = createSharedState({ key: def.record, ...(storage ? { storage } : {}) });
  const read = () => { const a = record.get(); return Array.isArray(a) ? [...new Set(a.filter((n) => Number.isInteger(n) && n >= 0 && n < stops.length))] : []; };
  let open = null; // the stop that is open, or null for the journal
  let tab = 'story'; // 'story', 'question' or 'evidence'
  let view = 'journal'; // 'journal', 'depths' or 'about', when no stop is open
  let depth = 0;
  let shown = false; // the answer to the learning depth
  const answers = stops.map(() => null); // the last choice of each stop, this visit
  const on = stops.map(() => false); // the scenes that are changed (the figure is there, the stone is rolled away)
  let said = null; // what the last thing done at this stop shows

  const act = {
    tab(id) { if (['story', 'question', 'evidence'].includes(id)) tab = id; },
    answer(i) {
      if (open === null || !stops[open].choices[i]) return;
      answers[open] = i;
      if (i === stops[open].right) record.set([...new Set([...read(), open])]); // read again: the page may have added one
    },
    /** What this place lets you do: the water gate, or the change the lesson describes. */
    do(id) {
      if (open === null) return;
      const own = def.places[open].acts?.find((a) => a.id === id);
      if (own) { own.run(world); said = own.says; } else if (stops[open].action) {
        on[open] = Boolean(world.toggle(open));
        said = on[open] ? stops[open].reveal : null;
      } else return;
      changed('did');
    },
    view(id) { view = id; shown = false; },
    depth(i) { if (depths[i]) { view = 'depths'; depth = i; shown = false; } },
    show() { shown = true; },
  };

  return {
    act,
    on,
    /** Open a stop (null for the journal). */
    open(i) {
      open = Number.isInteger(i) && stops[i] ? i : null;
      tab = 'story';
      view = 'journal';
      said = open !== null && on[open] ? stops[open].reveal : null;
      if (open !== null) def.places[open].onOpen?.(world);
    },
    done: read,
    status() {
      const done = read();
      const s = open === null ? null : stops[open];
      const place = open === null ? null : def.places[open];
      const picked = open === null ? null : answers[open];
      return {
        places: def.places.map((p, i) => ({ name: p.name, done: done.includes(i), open: i === open })),
        count: done.length,
        view,
        journal: { ...def.journal, complete: done.length === stops.length, findings: done.sort((a, b) => a - b).map((i) => ({ place: def.places[i].name, text: stops[i].finding })) },
        about: { text: def.about, sources: sources.map(([name]) => name) },
        depths: { names: depths.map(([n]) => n), at: depth, name: depths[depth][0], question: depths[depth][1], answer: shown ? depths[depth][2] : null },
        stop: s && {
          index: open, place: place.name, title: s.title, story: s.story, tab, said,
          actions: place.acts?.map(({ id, label }) => ({ id, label })) ?? (s.action ? [{ id: 'change', label: on[open] ? place.undo : s.action, lit: on[open] }] : []),
          question: s.question, choices: s.choices, picked, right: picked === null ? null : picked === s.right,
          reply: picked === null ? null : picked === s.right ? s.why : s.hint,
          finding: s.finding, done: done.includes(open), evidence: s.evidence, source: sources[s.source][0], next: open + 1 < stops.length ? def.places[open + 1].name : null,
        },
      };
    },
  };
}
