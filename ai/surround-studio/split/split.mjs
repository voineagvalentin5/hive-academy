// Splits a finished song into four stems on this device. Nothing is sent anywhere; the networks (48 MB) are fetched once.
import { STEMS } from './spectrum.mjs';
export const NAMES = { vocals: 'Vocals', drums: 'Drums', bass: 'Bass', other: 'Everything else' }, LONGEST = 8 * 60;
const helper = () => {
  const w = new Worker(new URL('./worker.mjs', import.meta.url), { type: 'module' }); let next = Promise.resolve();
  const ask = (m, t = []) => (next = next.catch(() => {}).then(() => new Promise((ok, no) => { w.onmessage = ({ data }) => (data.error ? no(Error(data.error)) : ok(data)); w.onerror = (e) => no(Error(e.message || 'The splitter stopped.')); w.postMessage(m, t); })));
  return { ask, end: () => w.terminate() };
};
// "gentle" runs all four networks in one helper, for phones and headsets: slower, but it takes a fraction of the memory.
// If a computer gives up with more helpers, it is tried once more that way.
export async function splitSong(buffer, { gentle = false, ...options } = {}) {
  const cores = navigator.hardwareConcurrency || 4, first = gentle ? 1 : Math.min(4, Math.max(1, cores > 4 ? cores - 1 : cores));
  try { return await attempt(buffer, first, options); } catch (e) { if (e.name === 'AbortError' || first === 1) throw e; return attempt(buffer, 1, options); }
}
async function attempt(buffer, wide, { onStep = () => {}, signal } = {}) {
  const sound = helper(), nets = Array.from({ length: wide }, helper), all = [sound, ...nets];
  const stop = () => all.forEach((h) => h.end()), check = () => { if (signal?.aborted) throw new DOMException('Stopped', 'AbortError'); }; const halted = new Promise((_, no) => signal?.addEventListener('abort', () => no(new DOMException('Stopped', 'AbortError')))); halted.catch(() => {});
  const run = async () => {
    onStep(0, 'Getting the splitter ready'); let ready = 0; await Promise.all(STEMS.map((stem, i) => nets[i % wide].ask({ do: 'net', stem, spare: wide === 1 }).then(() => onStep(0.04 * ++ready, 'Getting the splitter ready'))));
    const left = buffer.getChannelData(0).slice(), right = (buffer.numberOfChannels > 1 ? buffer.getChannelData(1) : buffer.getChannelData(0)).slice(), { parts } = await sound.ask({ do: 'open', left, right }, [left.buffer, right.buffer]);
    for (let part = 0; part < parts; part++) {
      check(); const { look } = await sound.ask({ do: 'look', part }), guess = new Array(STEMS.length);
      await Promise.all(STEMS.map(async (stem, i) => { guess[i] = (await nets[i % wide].ask({ do: 'guess', stem, look })).guess; }));
      await sound.ask({ do: 'share', part, guess }, guess.map((g) => g.buffer)); onStep(0.05 + 0.95 * (part + 1) / parts, 'Splitting');
    }
    nets.forEach((n) => n.end()); const stems = []; for (let i = 0; i < STEMS.length; i++) { const { out: [l, r] } = await sound.ask({ do: 'take', i }), b = new AudioBuffer({ length: l.length, numberOfChannels: 2, sampleRate: 44100 }); b.copyToChannel(l, 0); b.copyToChannel(r, 1); stems.push({ name: NAMES[STEMS[i]], buffer: b }); } return stems;      // one at a time, so memory is given back in between
  };
  try { return await Promise.race([run(), halted]); } finally { stop(); }
}
