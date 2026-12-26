// Works away from the page so nothing freezes. One of these handles the sound; the others each run one network.
import { createSplitter } from './spectrum.mjs';
// "spare" keeps a network packed and unpacks it only while it works: a little slower, much less memory.
const nets = {}; let job = null, ready = null;
self.onmessage = async ({ data }) => {
  try {
    if (data.do === 'net') {
      ready ||= (async () => {
        await import('./vendor/tfjs-4.22.0/tf-core.min.js'); await import('./vendor/tfjs-4.22.0/tf-backend-wasm.min.js');
        const tf = self.tf, path = new URL('./vendor/tfjs-4.22.0/tfjs-backend-wasm-simd.wasm', import.meta.url).href; tf.wasm.setWasmPaths({ 'tfjs-backend-wasm.wasm': path, 'tfjs-backend-wasm-simd.wasm': path, 'tfjs-backend-wasm-threaded-simd.wasm': path });
        if (!await tf.setBackend('wasm')) throw Error('This browser cannot run the splitter.'); await tf.ready(); return tf;
      })();
      const tf = await ready;
      const { makeUnet, readStem } = await import('./unet.mjs'); const r = await fetch(new URL(`./model/${data.stem}.bin`, import.meta.url)); if (!r.ok) throw Error('The splitter could not be downloaded.');
      const packed = await r.arrayBuffer(), make = () => makeUnet(tf, readStem(packed)); if (data.spare) nets[data.stem] = (look) => { const run = make(), g = run(look); run.end(); return g; }; else nets[data.stem] = make(); self.postMessage({ ok: 1 });
    } else if (data.do === 'guess') { const g = nets[data.stem](data.look); self.postMessage({ guess: g }, [g.buffer]); }
    else if (data.do === 'open') { job = createSplitter(data.left, data.right); self.postMessage({ parts: job.parts }); }
    else if (data.do === 'look') { const look = job.look(data.part); self.postMessage({ look }, [look.buffer]); }
    else if (data.do === 'share') { job.share(data.part, data.guess); self.postMessage({ ok: 1 }); }
    else if (data.do === 'take') { const out = job.out[data.i]; job.out[data.i] = null; self.postMessage({ out }, out.map((x) => x.buffer)); }
  } catch (e) { self.postMessage({ error: e.message || String(e) }); }
};
