// Small synthesized UI sounds (no audio files). Browsers only allow audio
// after a tap or click, so the context starts on the first one.

export function createSounds() {
  let ctx = null;
  let enabled = true;
  let lastHover = 0;

  function audio() {
    if (!ctx) {
      try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch { return null; }
    }
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    return ctx;
  }

  function tone(freq, duration, { type = 'sine', gain = 0.05, delay = 0, to = null } = {}) {
    if (!enabled) return;
    const a = audio();
    if (!a || a.state !== 'running') return;
    const t = a.currentTime + delay;
    const osc = a.createOscillator();
    const g = a.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (to) osc.frequency.exponentialRampToValueAtTime(to, t + duration);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(gain, t + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t + duration);
    osc.connect(g).connect(a.destination);
    osc.start(t);
    osc.stop(t + duration + 0.02);
  }

  return {
    unlock: () => { audio(); },
    set enabled(v) { enabled = Boolean(v); },
    get enabled() { return enabled; },
    hover() {
      const now = performance.now();
      if (now - lastHover < 60) return;
      lastHover = now;
      tone(1500, 0.03, { type: 'triangle', gain: 0.012 });
    },
    select() { tone(660, 0.08, { gain: 0.045 }); tone(990, 0.09, { gain: 0.03, delay: 0.035 }); },
    turn() { tone(540, 0.06, { type: 'triangle', gain: 0.03, to: 620 }); },
    back() { tone(520, 0.08, { gain: 0.035, to: 390 }); },
    success() { [523.25, 659.25, 783.99].forEach((f, i) => tone(f, 0.18, { gain: 0.045, delay: i * 0.075 })); },
    level() { [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => tone(f, 0.26, { gain: 0.05, delay: i * 0.09 })); },
    wrong() { tone(233, 0.16, { type: 'triangle', gain: 0.04, to: 196 }); },
  };
}
