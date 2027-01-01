// Keeps the whole studio on this device, so it works with no internet. Nothing is sent anywhere. /ai/sw.js hands the saved
// files out; the big ones live in a store of their own (KEEP), which a new version of the site does not empty.
// If a file in BIG ever changes, give KEEP a new number here and in /ai/sw.js.
const KEEP = 'hive-studio-keep-1', MB = 1e6, WASM = 'split/vendor/tfjs-4.22.0/', here = (f) => new URL(f, import.meta.url).href;
const SONGS = [['song/bass.mp3', 480653], ['song/choir.mp3', 769043], ['song/drums.mp3', 480653], ['song/keys.mp3', 769043], ['song/lead.mp3', 480653], ['song/plucks.mp3', 480653]];
const BIG = [...SONGS, [WASM + 'tf-core.min.js', 294062], [WASM + 'tf-backend-wasm.min.js', 149861], [WASM + 'tfjs-backend-wasm-simd.wasm', 424594], ...['vocals', 'drums', 'bass', 'other'].map((s) => [`split/model/${s}.bin`, 11959980])];
const CODE = ['./', 'studio.css', 'studio.mjs', 'offline.mjs', 'moves.mjs', 'files.mjs', 'engine.mjs', 'stage.mjs', 'xr.mjs', 'sand.bin', 'split/split.mjs', 'split/spectrum.mjs', 'split/unet.mjs', 'split/worker.mjs', '/science/sand-sphere/look.mjs', '/science/sand-sphere/grains.mjs', '/science/matter/optics/vendor/three-0.160.0/three.module.min.js', '/styles.css', '/frame.js'];
export const SIZE = Math.round(BIG.reduce((n, [, b]) => n + b, 0) / MB), possible = 'caches' in self && 'serviceWorker' in navigator;
const wait = (ms) => new Promise((ok) => setTimeout(ok, ms)), saved = (f) => caches.match(here(f), { ignoreSearch: true });
const missing = async (list) => { const got = await Promise.all(list.map((e) => saved(Array.isArray(e) ? e[0] : e))); return list.filter((_, i) => !got[i]); };
export const isSaved = async () => possible && !!navigator.serviceWorker.controller && !(await missing(BIG)).length && !(await missing(CODE)).length;
// The built-in song was just downloaded to play it, so keeping it costs nothing. Then the page opens without internet after one visit.
export async function keepSongs() { if (!possible) return; const c = await caches.open(KEEP); for (const [f] of await missing(SONGS)) await c.add(here(f)); }
export async function saveAll(onStep = () => {}, signal) {
  const ready = await Promise.race([navigator.serviceWorker.ready, wait(20000)]); if (!ready) throw Error('This browser did not allow it.');
  navigator.storage?.persist?.().catch(() => {}); const c = await caches.open(KEEP), todo = await missing(BIG), total = todo.reduce((n, [, b]) => n + b, 0); let got = 0;
  for (const f of await missing(CODE)) await c.add(here(f));
  for (const [f, bytes] of todo) {       // one after another; what is done stays, so a second try goes on from there
    const r = await fetch(here(f), { signal }); if (!r.ok) throw Error('A file could not be downloaded.'); const bits = [], from = r.body.getReader(); let n = 0;
    for (;;) { const { value, done } = await from.read(); if (done) break; bits.push(value); n += value.length; onStep(Math.min(0.99, (got + Math.min(n, bytes)) / total)); }
    if (n !== bytes) throw Error('A file did not arrive whole.'); got += bytes; await c.put(here(f), new Response(new Blob(bits), { headers: { 'Content-Type': r.headers.get('Content-Type') || 'application/octet-stream' } }));
  }
  // the Studio room next door looks after its own files
  await Promise.race([wait(20000), navigator.serviceWorker.register(here('room/offline.js'), { scope: here('room/') }).then((reg) => new Promise((ok) => { const w = reg.installing || reg.waiting; if (!w) return ok(); w.onstatechange = () => { if (/activated|redundant/.test(w.state)) ok(); }; })).catch(() => {})]);
  for (let i = 0; i < 20 && !navigator.serviceWorker.controller; i++) await wait(250);
  if (!await isSaved()) throw Error('Not everything was saved.');
}
