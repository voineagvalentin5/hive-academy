/* Hive Academy · Genetics Laboratory preview of the cinematic DNA Double Helix.
   Mounts the shared viewer (dna-view.js) and the lesson backdrop (backdrop.js) as a smaller hero.
   Click, Enter or Space opens the full lesson. No inspector, quiz, tour or pairing UI is loaded.
   The GLB is fetched from the lesson path — this file never copies the model. */
import { createDnaView, SEQ } from './dna-view.js';

export async function mountDnaPreview({ stage, canvas, status, href = '/science/biology/genetics/dna/', getLayers, onFallback, onReady } = {}) {
  if (!stage || !canvas) throw Error('DNA preview needs a stage and a canvas');
  if (window.DNA_BACKDROP) window.DNA_BACKDROP.resize();
  const api = await createDnaView({
    canvas, stage, status, href,
    mode: 'preview',
    getLayers,
    onStatus: (t) => { if (status) status.textContent = t; },
    onFallback,
    onReady,
  });
  window.__dnaView = () => api.view();
  window.__dnaPreview = api;
  return api;
}

export { SEQ };
