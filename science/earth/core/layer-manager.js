// Layer registry: static manifest metadata for the UI, lazy import() of the layer module on first enable,
// contract validation and enable/disable/dispose bookkeeping. See LAYER_CONTRACT.md.
export const DATA_MODES = {
  schematic: { label: 'Schematic', note: 'A simplified teaching drawing. Not measured data.' },
  analytical: { label: 'Analytical', note: 'Computed from a formula or physical model, not measured.' },
  numerical: { label: 'Numerical', note: 'Computed by a numerical simulation, not measured.' },
  observed: { label: 'Observed', note: 'Real measurements or a compiled scientific dataset, with source and date.' },
};
const REQUIRED = ['id', 'title', 'category', 'dataMode', 'init', 'enable', 'disable'];
export function validateLayer(m, entry) {
  const problems = [];
  for (const k of REQUIRED) if (m[k] == null) problems.push(`missing ${k}`);
  if (m.dataMode && !DATA_MODES[m.dataMode]) problems.push(`unknown dataMode ${m.dataMode}`);
  if (m.dataMode === 'observed' && !(m.source && m.source.name && m.source.date)) problems.push('observed layers need source.name and source.date');
  if (entry && (m.id !== entry.id || m.dataMode !== entry.dataMode)) problems.push(`manifest/module mismatch for ${entry.id}`);
  if (!m.attribution) problems.push('missing attribution');
  return problems;
}
export class LayerManager extends EventTarget {
  constructor(core, manifest) { super(); this.core = core; this.entries = manifest.map((e) => ({ ...e, enabled: false, loaded: false, loading: null, error: null, module: null })); for (const e of this.entries) core.layers.set(e.id, e); }
  get(id) { return this.entries.find((e) => e.id === id); }
  async load(e) {
    if (e.loaded) return e.module; if (e.loading) return e.loading;
    e.loading = (async () => {
      const mod = (await e.load()).default; const problems = validateLayer(mod, e);
      if (problems.length) throw new Error(`${e.id}: ${problems.join('; ')}`);
      e.module = mod; await mod.init(this.core, { quality: this.core.quality }); e.loaded = true; return mod;
    })();
    try { return await e.loading; } catch (err) { e.error = err; e.loading = null; throw err; }
  }
  async setEnabled(id, on) {
    const e = this.get(id); if (!e) return;
    if (!on && !e.enabled) { if (e.wanted) { e.wanted = false; this.emit(e, 'off'); } return; }
    if (on && (e.enabled || e.wanted)) return;
    e.wanted = on; this.emit(e, on ? 'loading' : 'off');
    if (on) {
      try { await this.load(e); } catch (err) { console.warn('[earth-atlas] layer failed', id, err); e.wanted = false; this.emit(e, 'error'); return; }
      if (!e.wanted) return; e.enabled = true; e.module.enable(); this.emit(e, 'on');
    } else { e.enabled = false; e.module.disable(); this.emit(e, 'off'); }
    this.core.requestRender();
  }
  setQuality(tier) { this.core.quality = tier; for (const e of this.entries) if (e.loaded && e.module.setQuality) e.module.setQuality(tier); }
  dispose(id) { const e = this.get(id); if (!e?.loaded) return; e.module.disable(); e.module.dispose?.(); e.loaded = false; e.enabled = false; e.module = null; e.loading = null; this.emit(e, 'off'); }
  emit(e, state) { this.dispatchEvent(new CustomEvent('change', { detail: { id: e.id, state, entry: e } })); }
  enabledIds() { return this.entries.filter((e) => e.enabled).map((e) => e.id); }
}
