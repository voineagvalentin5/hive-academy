// Splits a finished song into four stems on this device. Nothing is sent anywhere; the networks (48 MB) are fetched once.
import { STEMS } from './spectrum.mjs';
export const NAMES = { vocals: 'Vocals', drums: 'Drums', bass: 'Bass', other: 'Everything else' }, LONGEST = 8 * 60;
const helper = () => {
  const w = new Worker(new URL('./worker.mjs', import.meta.url), { type: 'module' }); let next = Promise.resolve();
  const ask = (m, t = []) => (next = next.catch(() => {}).then(() => new Promise((ok, no) => { w.onmessage = ({ data }) => (data.error ? no(Error(data.error)) : ok(data)); w.onerror = (e) => no(Error(e.message || 'The splitter stopped.')); w.postMessage(m, t); })));
  return { ask, end: () => w.terminate() };
};
export async function splitSong(buffer, { onStep = () => {}, signal } = {}) {
  const wide = Math.min(STEMS.length, Math.max(1, (navigator.hardwareConcurrency || 4) - (navigator.hardwareConcurrency > 4 ? 1 : 0))), sound = helper(), nets = STEMS.map(helper), all = [sound, ...nets];
  const stop = () => all.forEach((h) => h.end()), check = () => { if (signal?.aborted) throw new DOMException('Stopped', 'AbortError'); }; const halted = new Promise((_, no) => signal?.addEventListener('abort', () => no(new DOMException('Stopped', 'AbortError')))); halted.catch(() => {});
  const run = async () => {
    onStep(0, 'Getting the splitter ready'); let ready = 0; await Promise.all(nets.map((n, i) => n.ask({ do: 'net', stem: STEMS[i] }).then(() => onStep(0.04 * ++ready, 'Getting the splitter ready'))));
    const left = buffer.getChannelData(0).slice(), right = (buffer.numberOfChannels > 1 ? buffer.getChannelData(1) : buffer.getChannelData(0)).slice(), { parts } = await sound.ask({ do: 'open', left, right }, [left.buffer, right.buffer]);
    for (let part = 0; part < parts; part++) {
      check(); const { look } = await sound.ask({ do: 'look', part }), guess = new Array(STEMS.length); let at = 0;
      await Promise.all(Array.from({ length: wide }, async () => { while (at < STEMS.length) { const i = at++, copy = look.slice(); guess[i] = (await nets[i].ask({ do: 'guess', look: copy }, [copy.buffer])).guess; } }));
      await sound.ask({ do: 'share', part, guess }, guess.map((g) => g.buffer)); onStep(0.16 + 0.84 * (part + 1) / parts, 'Splitting');
    }
    const { out } = await sound.ask({ do: 'done' }); return out.map(([l, r], i) => { const b = new AudioBuffer({ length: l.length, numberOfChannels: 2, sampleRate: 44100 }); b.copyToChannel(l, 0); b.copyToChannel(r, 1); return { name: NAMES[STEMS[i]], buffer: b }; });
  };
  try { return await Promise.race([run(), halted]); } finally { stop(); }
}
