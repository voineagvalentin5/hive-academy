// NUMERICAL ocean surface waves and sun glint. A Tessendorf-style FFT wave field (Phillips spectrum for the chosen wind)
// from the Ocean Dynamics Atlas V6/V10 wave engine is turned into a slope texture that tilts the globe's ocean normal,
// and a Cox-Munk slope distribution for the same wind speed shapes the broad glint seen from space.
// Backend: the V10 WebGPU FFT when the browser has it, otherwise the CPU FFT. Drawing is always WebGL2.
import { WaveField } from './ocean/wave-field.js';
let core, field, on = false, wind = 9, hostEl = null;
const TIER = { low: { n: 64, hz: 8, rep: 1024 }, medium: { n: 64, hz: 12, rep: 2048 }, high: { n: 128, hz: 12, rep: 2048 } };
function apply() { core.globe.setOceanWaves(on ? field.texture : null, { rep: TIER[core.quality]?.rep || 2048, amp: 0.45, wind, foam: 1 }); }
export default {
  id: 'ocean-waves', title: 'Ocean waves & sun glint', category: 'ocean', dataMode: 'numerical',
  modeNote: 'Computed: a random wave field for one steady wind (Phillips spectrum, FFT), not today’s sea state. The wave pattern is drawn much larger than real waves so it can be seen from space; the glint width follows the Cox–Munk wind law.',
  source: { name: 'Ocean Dynamics Atlas wave engine (V6 spectral waves, V10 WebGPU FFT), Codex Hive Labs, after Tessendorf (2001) “Simulating Ocean Water”; glint statistics after Cox & Munk (1954), J. Opt. Soc. Am. 44:838', date: 'model (Ocean Atlas @ 7e46bd2)' },
  attribution: 'Ocean waves: Codex Hive Labs Ocean Dynamics Atlas FFT wave model (after Tessendorf 2001); glint after Cox & Munk (1954). A model, not observed sea state.',
  license: '© Codex Hive Labs',
  quality: { low: { fft: 64, hz: 8 }, medium: { fft: 64, hz: 12 }, high: { fft: 128, hz: 12 } },
  async init(c) {
    core = c; const t = TIER[core.quality] || TIER.medium; const backend = new URLSearchParams(location.search).get('waves') === 'cpu' ? 'cpu' : 'auto';
    field = new WaveField({ n: t.n, hz: t.hz, wind, backend }); await field.start();
  },
  enable() { on = true; apply(); },
  disable() { on = false; apply(); },
  update(ms, dt) { if (!on) return false; if (core.reduceMotion) return false; field.update(dt); return true; },
  onPick(hit) {
    if (!on) return null;
    return { score: Infinity, context: [['Model sea state', `${wind} m/s wind · FFT ${field.n}² on ${field.backend === 'webgpu' ? 'WebGPU' : 'CPU'}`]] };
  },
  legend(host) {
    hostEl = host;
    host.innerHTML = `<p class="ea-legend__row"><label>Wind speed <input type="range" min="3" max="20" step="1" value="${wind}" data-ow-wind aria-label="Wind speed for the wave model"> <output data-ow-out>${wind} m/s</output></label></p>
      <p class="ea-legend__row ea-legend__small" data-ow-info></p>`;
    const r = host.querySelector('[data-ow-wind]'), o = host.querySelector('[data-ow-out]');
    r.addEventListener('input', () => this.setWind(Number(r.value)));
    this.info();
  },
  setWind(w) { wind = Math.max(3, Math.min(20, Math.round(w))); field.setWind(wind); apply(); core.requestRender(); const r = hostEl?.querySelector('[data-ow-wind]'), o = hostEl?.querySelector('[data-ow-out]'); if (r) r.value = wind; if (o) o.textContent = wind + ' m/s'; this.info(); },
  get wind() { return wind; },
  info() { const el = hostEl?.querySelector('[data-ow-info]'); if (el) el.textContent = `Wave solver: ${field.backend === 'webgpu' ? 'WebGPU compute FFT' : 'CPU FFT (WebGL fallback)'} · ${field.n}×${field.n} grid · ${field.tile} m tile · rms height ${field.rms ? field.rms.toFixed(2) : '–'} m. Stronger wind: rougher sea, wider glint${wind >= 10 ? ', whitecaps' : ''}.`; },
  setQuality() { apply(); },
  stats() { return { backend: field.backend, n: field.n, frames: field.frames, wind, gpuError: field.lastError }; },
  dispose() { core.globe.setOceanWaves(null); field.dispose(); },
};
