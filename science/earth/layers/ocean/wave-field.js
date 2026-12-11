// Animated ocean wave-slope texture for the globe, driven by the Ocean Atlas Tessendorf spectrum (V6, CPU FFT) or its
// WebGPU FFT backend (V10) when the browser has WebGPU. The GPU result is read back into the same WebGL texture, so
// rendering never needs WebGPU: Quest Browser, older iPhones and any GPU failure fall back to the CPU FFT.
// Texture: R,G = surface slope dh/dx, dh/dy (scaled to 0..1), B = whitecap (fold) indicator, A = 1.
import * as THREE from 'three';
import { waveSpectrum } from './wave-spectrum.mjs';
import { createWaveGPU } from './wave-gpu.mjs';
export const SLOPE_SCALE = 0.4; // slopes are stored as s / SLOPE_SCALE * 0.5 + 0.5
export class WaveField {
  constructor({ n = 64, tile = 160, wind = 10, direction = 0.6, backend = 'auto', hz = 12 } = {}) {
    this.n = n; this.tile = tile; this.hz = hz; this.backendWanted = backend; this.backend = 'cpu'; this.gpu = null; this.pending = false; this.acc = 1; this.t = 0; this.frames = 0; this.lastError = null;
    this.data = new Uint8Array(n * n * 4); this.texture = new THREE.DataTexture(this.data, n, n, THREE.RGBAFormat, THREE.UnsignedByteType);
    const T = this.texture; T.wrapS = T.wrapT = THREE.RepeatWrapping; T.magFilter = THREE.LinearFilter; T.minFilter = THREE.LinearMipmapLinearFilter; T.generateMipmaps = true; T.anisotropy = 4;
    this.setWind(wind, direction);
  }
  setWind(wind, direction = this.direction) { this.wind = wind; this.direction = direction; this.spec = waveSpectrum(this.n, this.tile, wind, direction, 7); this.seed = this.spec.packedSeed(); if (this.gpu) { try { this.gpu.setSeed(this.seed); } catch (e) { this.dropGPU(e); } } this.acc = 1; }
  async start() {
    if (this.backendWanted === 'cpu' || !globalThis.navigator?.gpu) { this.backend = 'cpu'; this.compute(this.spec.frame(0)); return this.backend; }
    try { this.gpu = await createWaveGPU(this.n); this.gpu.setSeed(this.seed); const f = await this.gpu.frame(0); this.compute(f); this.backend = 'webgpu'; }
    catch (e) { this.dropGPU(e); this.compute(this.spec.frame(0)); }
    return this.backend;
  }
  dropGPU(e) { this.lastError = String(e?.message || e); try { this.gpu?.dispose(); } catch {} this.gpu = null; this.backend = 'cpu'; }
  /** advance wave time by dt seconds; returns true when the texture changed */
  update(dt) {
    this.t += dt; this.acc += dt; if (this.acc < 1 / this.hz) return false; this.acc = 0;
    if (this.gpu) { if (this.pending) return false; this.pending = true; const t = this.t;
      this.gpu.frame(t).then((f) => { this.compute(f); }).catch((e) => { this.dropGPU(e); }).finally(() => { this.pending = false; }); return false; }
    this.compute(this.spec.frame(this.t)); return true;
  }
  compute(f) {
    const { n, tile, data } = this, h = f.height, dx = f.dx, dy = f.dy, cell = tile / n, k = 0.5 / SLOPE_SCALE;
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      const i = y * n + x, xp = y * n + (x + 1) % n, xm = y * n + (x + n - 1) % n, yp = ((y + 1) % n) * n + x, ym = ((y + n - 1) % n) * n + x;
      const sx = (h[xp] - h[xm]) / (2 * cell), sy = (h[yp] - h[ym]) / (2 * cell);
      const jac = (1 + (dx[xp] - dx[xm]) / (2 * cell)) * (1 + (dy[yp] - dy[ym]) / (2 * cell)) - ((dx[yp] - dx[ym]) / (2 * cell)) * ((dy[xp] - dy[xm]) / (2 * cell));
      const o = i * 4; data[o] = Math.max(0, Math.min(255, (sx * k + 0.5) * 255)); data[o + 1] = Math.max(0, Math.min(255, (sy * k + 0.5) * 255));
      data[o + 2] = Math.max(0, Math.min(255, (0.75 - jac) * 600)); data[o + 3] = 255;
    }
    this.rms = f.rms; this.frames++; this.texture.needsUpdate = true; this.changed = true;
  }
  dispose() { this.texture.dispose(); try { this.gpu?.dispose(); } catch {} this.gpu = null; }
}
