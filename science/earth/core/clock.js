// Global simulation clock shared by every layer: a UTC timestamp (ms) plus play state and rate (sim seconds per real second).
export class Clock extends EventTarget {
  constructor(ms = Date.now()) { super(); this.ms = ms; this.playing = false; this.rate = 3600; }
  set(ms) { if (!Number.isFinite(ms)) return; this.ms = ms; this.dispatchEvent(new Event('change')); }
  play(on = !this.playing) { this.playing = on; this.dispatchEvent(new Event('play')); }
  setRate(r) { this.rate = r; this.dispatchEvent(new Event('play')); }
  /** advance by real seconds dt; returns true if time moved */
  tick(dt) { if (!this.playing || !(dt > 0)) return false; this.ms += dt * this.rate * 1000; this.dispatchEvent(new Event('change')); return true; }
  get date() { return new Date(this.ms); }
}
