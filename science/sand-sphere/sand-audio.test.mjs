import assert from 'node:assert/strict';
import {
  foldPitch,
  nearestPattern,
  detectPitch,
  peakFrequency,
  lowEnergy,
  rms,
  createMusicMapper,
  stepMusicMapper,
  synthTone,
  synthBeatTrain,
  demoDuration,
  demoFreqAt,
  renderDemoSample,
  renderDemoBuffer,
  DEMO_SCORE
} from './sand-audio.mjs';
import { modeFrequency } from './sand-core.mjs';

const sampleRate = 22050;

const silence = new Float32Array(2048);
assert.equal(rms(silence), 0);
assert.equal(detectPitch(silence, sampleRate), 0);

const tone = synthTone(440, sampleRate, 2048 / sampleRate, 0.25);
const heard = detectPitch(tone, sampleRate);
assert.ok(Math.abs(heard - 440) < 12, `steady tone should read near 440 Hz, got ${heard}`);

function spectrumOf(samples, rate) {
  const fftSize = 2048;
  const bins = new Float32Array(fftSize / 2);
  for (let k = 1; k < bins.length; k++) {
    let re = 0, im = 0;
    for (let i = 0; i < fftSize; i++) {
      const s = samples[i] || 0;
      const ang = 2 * Math.PI * k * i / fftSize;
      re += s * Math.cos(ang);
      im -= s * Math.sin(ang);
    }
    bins[k] = 20 * Math.log10(Math.hypot(re, im) / fftSize + 1e-12);
  }
  return bins;
}
const shellTone = synthTone(1115, sampleRate, 2048 / sampleRate, 0.25);
const shellPeak = peakFrequency(spectrumOf(shellTone, sampleRate), sampleRate, 2048);
assert.ok(Math.abs(shellPeak - 1115) < 25, `shell peak should read near 1115 Hz, got ${shellPeak}`);
const cubePeak = peakFrequency(spectrumOf(synthTone(3047, sampleRate, 2048 / sampleRate, 0.25), sampleRate), sampleRate, 2048);
assert.ok(Math.abs(cubePeak - 3047) < 40, `cube peak should read near 3047 Hz, got ${cubePeak}`);

const high = synthTone(880, sampleRate, 2048 / sampleRate, 0.25);
const heardHigh = detectPitch(high, sampleRate);
assert.ok(Math.abs(heardHigh - 880) < 20, `pitch change should read near 880 Hz, got ${heardHigh}`);

assert.ok(Math.abs(foldPitch(220) - 880) < 1e-6);
assert.ok(Math.abs(foldPitch(8800) - 1100) < 1e-6);

for (const [l, n, id] of [[1, 1, 'ball'], [2, 1, 'square'], [3, 1, 'cube'], [4, 1, 'squares'], [6, 1, 'sixty']]) assert.ok(nearestPattern(modeFrequency(l, n)).shapes.includes(id), id);
assert.equal(nearestPattern(220).family, nearestPattern(440).family, 'octaves share a shape');

const mapper = createMusicMapper({ holdSeconds: 1.2 });
for (let i = 0; i < 20; i++) stepMusicMapper(mapper, { pitchHz: 0, energy: 0, bass: 0 }, 0.05);
assert.equal(mapper.patternId, 'cloud', 'silence stays a cloud');
assert.ok(mapper.glow < 0.45);

let glowMin = mapper.glow;
let glowMax = mapper.glow;
for (let i = 0; i < 40; i++) {
  stepMusicMapper(mapper, { pitchHz: modeFrequency(0, 1), energy: 0.2, bass: 0.05 }, 0.05);
  glowMin = Math.min(glowMin, mapper.glow);
  glowMax = Math.max(glowMax, mapper.glow);
}
assert.equal(mapper.patternId, 'cube', 'a steady 1115 Hz should choose a shape that rings there');

const before = mapper.patternId;
stepMusicMapper(mapper, { pitchHz: modeFrequency(6, 1), energy: 0.2, bass: 0.05 }, 0.05);
assert.equal(mapper.patternId, before, 'a sudden pitch change should not jump the pattern immediately');
for (let i = 0; i < 40; i++) stepMusicMapper(mapper, { pitchHz: modeFrequency(6, 1), energy: 0.22, bass: 0.05 }, 0.05);
assert.equal(mapper.patternId, 'sixty', 'a held new pitch should change the pattern');
for (let i = 0; i < 60; i++) stepMusicMapper(mapper, { pitchHz: modeFrequency(3, 1), energy: 0.22, bass: 0.05 }, 0.05);
assert.equal(mapper.patternId, 'hexagon', 'a pitch that holds more than one shape takes turns');

const beatMapper = createMusicMapper();
const beats = synthBeatTrain(sampleRate, 1.2, 120);
let beatHits = 0;
const hop = 512;
for (let start = 0; start + hop < beats.length; start += hop) {
  const slice = beats.subarray(start, start + hop);
  const energy = rms(slice);
  const beforeBeat = beatMapper.beat;
  stepMusicMapper(beatMapper, { pitchHz: 196, energy, bass: energy }, hop / sampleRate);
  if (beatMapper.beat > 0.8 && beforeBeat < 0.4) beatHits++;
}
assert.ok(beatHits >= 2, `a beat train should register beats, got ${beatHits}`);
assert.ok(lowEnergy(beats.subarray(0, 512), sampleRate) > lowEnergy(beats.subarray(2000, 2512), sampleRate), 'a kick should raise the low band');

const flashMapper = createMusicMapper();
stepMusicMapper(flashMapper, { pitchHz: 517, energy: 0.2, bass: 0.02 }, 0.05);
const beforeFlash = flashMapper.glow;
stepMusicMapper(flashMapper, { pitchHz: 517, energy: 0.25, bass: 0.4 }, 0.05);
assert.ok(flashMapper.beat > 0.8, 'a kick should register as a beat');
assert.ok(flashMapper.glow > beforeFlash + 0.08, 'a beat should brighten the sand');
for (let i = 0; i < 8; i++) stepMusicMapper(flashMapper, { pitchHz: 517, energy: 0.2, bass: 0.03 }, 0.05);
assert.ok(flashMapper.glow < 0.85, 'the beat flash should settle instead of staying bright');

assert.ok(demoDuration() >= 20 && demoDuration() <= 30, `demo length ${demoDuration()}`);
assert.ok(Math.abs(demoFreqAt(1.2) - modeFrequency(1, 1)) < 1e-6);
assert.ok(Math.abs(demoFreqAt(5.2) - modeFrequency(2, 1)) < 1e-6);
assert.ok(DEMO_SCORE.some((note) => note.name === 'cube'));
assert.ok(DEMO_SCORE.some((note) => note.name === 'sixty'));
assert.ok(Math.abs(renderDemoSample(0.2)) < 0.8);
assert.ok(Number.isFinite(renderDemoSample(5)));
const demo = renderDemoBuffer(sampleRate);
let peak = 0, beatEnergy = 0, melodyEnergy = 0;
for (let i = 0; i < demo.length; i++) peak = Math.max(peak, Math.abs(demo[i]));
for (let i = 0; i < 2048; i++) { beatEnergy += demo[i] * demo[i]; melodyEnergy += demo[Math.floor(sampleRate * 1.1) + i] ** 2; }
assert.ok(peak > 0.08 && peak < 0.95, `demo peak ${peak}`);
assert.ok(beatEnergy > 0 && melodyEnergy > 0, 'the demo should have both a beat and a melody');
assert.ok(Math.abs(demo[0] - demo[demo.length - 1]) < 0.12, 'the demo should loop without a jump');
let kickBand = 0, phraseBand = 0;
for (let i = 0; i < demo.length; i++) {
  const t = i / sampleRate, sample = demo[i];
  if ((t % 0.6) < 0.04) kickBand += sample * sample;
  if (t > 1 && t < 1.4) phraseBand += sample * sample;
}
assert.ok(kickBand > 0.02 && phraseBand > 0.01, 'the demo groove and the held phrase should both be audible');
let lateKick = 0, lateGap = 0;
for (let i = 0; i < demo.length; i++) {
  const t = i / sampleRate, sample = demo[i];
  if (t > 9 && t < 9.08) lateKick += sample * sample;
  if (t > 9.28 && t < 9.36) lateGap += sample * sample;
}
assert.ok(lateKick > lateGap * 1.15, 'a later kick should still land in the low groove');

console.log('sand-audio tests passed');
console.log(`demo ${demoDuration().toFixed(1)} s, pitch ${heard.toFixed(1)} then ${heardHigh.toFixed(1)} Hz, beats ${beatHits}`);
