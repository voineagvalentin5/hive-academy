/* Hive Academy · Genetics Laboratory preview of the cinematic DNA Double Helix.
   Mounts the shared viewer (dna-view.js) and the lesson backdrop (backdrop.js) as a smaller hero.
   Click, Enter or Space opens the full lesson. No inspector, quiz, tour or pairing UI is loaded.
   The GLB is fetched from the lesson path — this file never copies the model. */
import { createDnaView, SEQ } from './dna-view.js';

export async function mountDnaPreview({ stage, canvas, status, href = '/science/biology/genetics/dna/', getLayers, onFallback, onReady, xrButton, xrStatus } = {}) {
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
  if (xrButton) mountPreviewXR(api, { xrButton, xrStatus, getLayers }).catch((e) => console.warn('VR setup skipped', e));
  return api;
}

export { SEQ };

/* VR (WebXR immersive-vr) for the preview: same helix, picking, depth panel, legend and labels as the lesson. */
async function mountPreviewXR(api, { xrButton, xrStatus, getLayers }) {
  const { setupDnaXR, markQuest } = await import('./dna-xr.js');
  markQuest();
  let wasPlaying = false;
  const mask = () => { const L = getLayers ? getLayers() : { backbones: true, bases: true, bonds: true }; return (L.backbone || L.backbones ? 1 : 0) | (L.bases ? 2 : 0) | (L.bonds ? 4 : 0); };
  return setupDnaXR({
    button: xrButton,
    status: xrStatus,
    getData: () => (api.data ? api.data() : null),
    getLayers: mask,
    getState: () => ({ ...api.view(), labels: true }),
    onPart: (id, p, s) => api.showPart(id, p, s, true),
    onBases: (list) => api.setBases(list),
    onEnter: () => { wasPlaying = api.view().play; api.setPlay(false); },
    onExit: () => { if (wasPlaying) api.setPlay(true); api.redraw(); },
  });
}
