// What you have done in a lab, kept on this device only and in the same place the lab's web page keeps it. The published HUD is at the same
// address as the lessons, so a round finished in VR is finished on the page too, and the other way round. Nothing is sent anywhere.
//
// The site's lab kit (math/labs/lab.js, ai/ uses it too) keeps { v: 1, labs: { <lab>: { done: [round ids] } } }, under one key for the Math
// labs and one for the AI labs. The Multiplication trainer (math/times-tables/app.js) keeps its whole state under a key of its own.
//
// Before it shared the page's places this HUD kept a list of its own (academy.page.<lab>.done, academy.page.math-times-tables.state): `earlier`
// gives that once, and it is moved over.

export const STORES = { math: 'hive-math-labs-v1', ai: 'hive-ai-labs-v1' };
export const TRAINER = 'hiveAcademy.timesTables.v1';

const local = () => globalThis.localStorage; // asked for each time, inside a try: a browser that blocks storage throws here
const load = (storage, key) => { try { return JSON.parse(storage().getItem(key)); } catch { return null; } };
const keep = (storage, key, value) => { try { storage().setItem(key, JSON.stringify(value)); return true; } catch { return false; /* private mode: nothing is kept */ } };

/** What was kept under `key` before, given once: it is gone from there afterwards. */
export function takeEarlier(key, storage = local) {
  const v = load(storage, key);
  if (v != null) { try { storage().removeItem(key); } catch { /* it stays, and is offered again next time */ } }
  return v;
}

/** The finished rounds of one lab: read() gives their ids, mark(id) adds one. */
export function createProgress({ store, lab, earlier = null, storage = local }) {
  const read = () => { const d = load(storage, store); return d && d.v === 1 && d.labs ? d : { v: 1, labs: {} }; };
  const list = (d) => (Array.isArray(d.labs[lab]?.done) ? d.labs[lab].done : []);
  const mark = (...rounds) => {
    const d = read(); // read again: the page may have added a round since
    const done = [...new Set([...list(d), ...rounds])];
    d.labs[lab] = { ...d.labs[lab], done };
    keep(storage, store, d);
  };
  if (Array.isArray(earlier) && earlier.length) mark(...earlier);
  return {
    read: () => [...list(read())],
    mark,
    reset() { const d = read(); delete d.labs[lab]; keep(storage, store, d); },
  };
}

/** A state the page loads and saves whole. */
export function createSharedState({ key, earlier = null, storage = local }) {
  if (earlier && load(storage, key) == null) keep(storage, key, earlier);
  return {
    get() { const s = load(storage, key); return s && typeof s === 'object' ? s : null; },
    set(s) { keep(storage, key, s); },
  };
}
