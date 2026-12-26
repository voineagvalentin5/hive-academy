// Music-mode mapping for the Sand Sphere. No DOM and no network.
// The browser measures pitch, loudness, bass and beats. This module turns
// those measurements into a sphere pattern, a held drive, and a safe glow.

import { modeFrequency, nearestNote, presetById } from './sand-core.mjs';

// The sphere's ringing pitches and the shapes each one can hold. Where a pitch holds more than one, the lab takes turns.
export const MUSIC_PATTERNS = Object.freeze([
  { freqHz: modeFrequency(1, 1), shapes: ['ball'] },
  { freqHz: modeFrequency(2, 1), shapes: ['rings', 'square'] },
  { freqHz: modeFrequency(3, 1), shapes: ['cube', 'hexagon', 'shell'] },
  { freqHz: modeFrequency(4, 1), shapes: ['squares'] },
  { freqHz: modeFrequency(6, 1), shapes: ['sixty'] }
]);

export function foldPitch(freqHz, low = 450, high = 2100) {
  if (!(freqHz > 0) || !Number.isFinite(freqHz)) return 0;
  let hz = freqHz;
  while (hz < low) hz *= 2;
  while (hz > high) hz /= 2;
  return hz;
}

export function nearestPattern(freqHz) {
  const folded = foldPitch(freqHz);
  if (!(folded > 0)) return null;
  let family = 0;
  for (let i = 1; i < MUSIC_PATTERNS.length; i++) if (Math.abs(Math.log2(folded / MUSIC_PATTERNS[i].freqHz)) < Math.abs(Math.log2(folded / MUSIC_PATTERNS[family].freqHz))) family = i;
  return { family, freqHz: MUSIC_PATTERNS[family].freqHz, shapes: MUSIC_PATTERNS[family].shapes, foldedHz: folded, heardNote: nearestNote(freqHz).name };
}

export function rms(samples) {
  if (!samples || !samples.length) return 0;
  let sum = 0;
  for (let i = 0; i < samples.length; i++) sum += samples[i] * samples[i];
  return Math.sqrt(sum / samples.length);
}

export function peakFrequency(freqDb, sampleRate, fftSize, { minHz = 70, maxHz = 5200 } = {}) {
  if (!freqDb || !freqDb.length || !(sampleRate > 0) || !(fftSize > 0)) return 0;
  const binHz = sampleRate / fftSize;
  let best = 1;
  let bestDb = -Infinity;
  for (let i = 1; i < freqDb.length - 1; i++) {
    const hz = i * binHz;
    if (hz < minHz || hz > maxHz) continue;
    const db = freqDb[i];
    if (db > bestDb) {
      bestDb = db;
      best = i;
    }
  }
  if (!(bestDb > -72)) return 0;
  const left = freqDb[best - 1];
  const right = freqDb[best + 1];
  const denom = left - 2 * freqDb[best] + right;
  const shift = Number.isFinite(denom) && Math.abs(denom) > 1e-6 ? 0.5 * (left - right) / denom : 0;
  return (best + Math.max(-0.5, Math.min(0.5, shift))) * binHz;
}

export function bandEnergy(freqDb, sampleRate, fftSize, lowHz, highHz) {
  if (!freqDb || !freqDb.length || !(sampleRate > 0) || !(fftSize > 0)) return 0;
  const binHz = sampleRate / fftSize;
  let sum = 0;
  let count = 0;
  for (let i = 1; i < freqDb.length; i++) {
    const hz = i * binHz;
    if (hz < lowHz || hz > highHz) continue;
    const db = freqDb[i];
    if (!Number.isFinite(db)) continue;
    const amp = 10 ** (db / 20);
    sum += amp * amp;
    count++;
  }
  return count ? Math.sqrt(sum / count) : 0;
}

// Autocorrelation pitch. Returns 0 when the sound is too quiet or unclear.
export function detectPitch(samples, sampleRate, { minHz = 70, maxHz = 5200, minRms = 0.004 } = {}) {
  if (!samples || samples.length < 32 || !(sampleRate > 0)) return 0;
  if (rms(samples) < minRms) return 0;
  const n = samples.length;
  const minLag = Math.max(2, Math.floor(sampleRate / maxHz));
  const maxLag = Math.min(n - 2, Math.floor(sampleRate / minHz));
  let bestLag = 0;
  let bestCorr = 0;
  let prev = 0;
  let rising = false;
  for (let lag = minLag; lag <= maxLag; lag++) {
    let corr = 0;
    let normA = 0;
    let normB = 0;
    const last = n - lag;
    for (let i = 0; i < last; i++) {
      const a = samples[i];
      const b = samples[i + lag];
      corr += a * b;
      normA += a * a;
      normB += b * b;
    }
    const denom = Math.sqrt(normA * normB) || 1;
    const value = corr / denom;
    if (value > prev) rising = true;
    else if (rising && prev > bestCorr && prev > 0.55) {
      bestCorr = prev;
      bestLag = lag - 1;
      rising = false;
    }
    prev = value;
  }
  if (!bestLag) return 0;
  return sampleRate / bestLag;
}

export function smoothToward(current, target, dt, tau) {
  if (!(tau > 0) || !(dt > 0)) return target;
  const alpha = 1 - Math.exp(-dt / tau);
  return current + (target - current) * alpha;
}

export function createMusicMapper({ holdSeconds = 1.8, sensitivity = 1 } = {}) {
  return {
    holdSeconds,
    sensitivity,
    patternId: 'cloud',
    family: -1,
    candidate: -1,
    turns: MUSIC_PATTERNS.map(() => 0),
    candidateAge: 0,
    heldFor: 0,
    pitchHz: 0,
    energy: 0,
    bass: 0,
    glow: 0.35,
    beat: 0,
    bassFloor: 0.02,
    sinceBeat: 1
  };
}

export function setSensitivity(mapper, sensitivity) {
  mapper.sensitivity = Math.max(0.25, Math.min(2.5, sensitivity));
  return mapper;
}

// One analysis frame. `sample` is already measured: pitch, loudness, bass.
// Pattern changes wait until a pitch has held, and a pattern stays long
// enough for sand to gather. Glow follows energy slowly and never strobes.
export function stepMusicMapper(mapper, sample, dt) {
  const step = Math.max(0, dt || 0);
  const gain = mapper.sensitivity;
  const energy = Math.max(0, Math.min(1, (sample.energy || 0) * gain * 4));
  const bass = Math.max(0, Math.min(1, (sample.bass || 0) * gain * 5));
  const pitchHz = sample.pitchHz > 0 && energy > 0.04 ? sample.pitchHz : 0;
  mapper.energy = smoothToward(mapper.energy, energy, step, 0.18);
  mapper.bass = smoothToward(mapper.bass, bass, step, 0.12);
  mapper.pitchHz = pitchHz ? smoothToward(mapper.pitchHz || pitchHz, pitchHz, step, 0.16) : smoothToward(mapper.pitchHz, 0, step, 0.25);
  mapper.sinceBeat += step;

  mapper.bassFloor = smoothToward(mapper.bassFloor, mapper.bass, step, 0.6);
  const onset = mapper.bass > mapper.bassFloor * 1.22 + 0.012 && mapper.sinceBeat > 0.28;
  if (onset) {
    mapper.beat = 1;
    mapper.sinceBeat = 0;
  } else {
    mapper.beat = Math.max(0, mapper.beat - step * 2.4);
  }

  const quiet = mapper.energy < 0.045;
  let wanted = quiet ? -1 : mapper.family;
  if (!quiet && mapper.pitchHz > 0) wanted = nearestPattern(mapper.pitchHz).family;
  else if (!quiet && mapper.family < 0) wanted = 1;

  if (wanted !== mapper.candidate) {
    mapper.candidate = wanted;
    mapper.candidateAge = 0;
  } else {
    mapper.candidateAge += step;
  }

  mapper.heldFor += step;
  const ready = mapper.candidateAge >= (quiet ? 0.35 : 0.28);
  const heldLongEnough = mapper.heldFor >= mapper.holdSeconds || mapper.family < 0 || quiet;
  if (ready && heldLongEnough && mapper.candidate !== mapper.family) {
    mapper.family = mapper.candidate;
    mapper.heldFor = 0;
    if (mapper.family < 0) mapper.patternId = 'cloud';
    else {
      const { shapes } = MUSIC_PATTERNS[mapper.family];
      mapper.patternId = shapes[mapper.turns[mapper.family]++ % shapes.length];
    }
  }

  const glowTarget = 0.32 + mapper.energy * 0.28 + mapper.beat * 0.08;
  // Brightness may rise or fall by at most 0.55 per second, so a beat cannot flash.
  const maxStep = 0.55 * step;
  const delta = glowTarget - mapper.glow;
  mapper.glow += Math.max(-maxStep, Math.min(maxStep, delta));
  mapper.glow = Math.max(0.28, Math.min(0.72, mapper.glow));
  return mapper;
}

// Original demo, generated from this score. Pitches sit on the sphere's own
// modes so each held note can gather a pattern. A soft pulse marks the beat.
export const DEMO_BPM = 96;
const note = (at, dur, id) => { const p = presetById(id); return { at, dur, freqHz: modeFrequency(p.l, p.n), name: id }; };
export const DEMO_SCORE = Object.freeze([
  { at: 0, dur: 0.7, freqHz: 0, name: 'rest' },
  note(0.7, 3.6, 'ball'),
  note(4.3, 3.8, 'rings'),
  note(8.1, 4.0, 'cube'),
  note(12.1, 3.8, 'squares'),
  note(15.9, 3.8, 'square'),
  note(19.7, 4.0, 'hexagon'),
  note(23.7, 4.4, 'sixty'),
  note(28.1, 3.8, 'shell')
]);

export function demoDuration() {
  const last = DEMO_SCORE[DEMO_SCORE.length - 1];
  return last.at + last.dur;
}

export function demoFreqAt(time) {
  for (const note of DEMO_SCORE) {
    if (time >= note.at && time < note.at + note.dur) return note.freqHz;
  }
  return 0;
}

export function renderDemoSample(time) {
  const freq = demoFreqAt(time);
  const beatHz = DEMO_BPM / 60;
  const phase = (time * beatHz) % 1;
  const pulse = Math.exp(-phase * 7) * 0.42;
  const bass = Math.sin(2 * Math.PI * 98 * time) * pulse;
  if (!(freq > 0)) return bass * 0.35;
  const tone = Math.sin(2 * Math.PI * freq * time) * 0.18;
  const fifth = Math.sin(2 * Math.PI * freq * 1.5 * time) * 0.04;
  return tone + fifth + bass;
}

export function synthTone(freqHz, sampleRate, seconds, amplitude = 0.2) {
  const n = Math.max(1, Math.floor(sampleRate * seconds));
  const out = new Float32Array(n);
  if (!(freqHz > 0)) return out;
  for (let i = 0; i < n; i++) out[i] = Math.sin(2 * Math.PI * freqHz * i / sampleRate) * amplitude;
  return out;
}

export function synthBeatTrain(sampleRate, seconds, bpm = 96) {
  const n = Math.max(1, Math.floor(sampleRate * seconds));
  const out = new Float32Array(n);
  const period = 60 / bpm;
  for (let i = 0; i < n; i++) {
    const t = i / sampleRate;
    const phase = t % period;
    const env = Math.exp(-phase * 18);
    out[i] = Math.sin(2 * Math.PI * 90 * t) * env * 0.7;
  }
  return out;
}
