"""Writes "Six Lanterns", the original song built into Surround Studio, one file per part.

  python make_song.py <folder for wav files>      then encode with ffmpeg (see the folder README)

Every sound is made here from arithmetic: no samples, no recordings, no other song. 100 beats a minute, 20 bars, 48 s;
tails run over the end into the beginning, so it loops without a seam.
"""
import sys, wave
import numpy as np
SR, BPM, BARS = 44100, 100, 20
BEAT = 60 / BPM; N = int(SR * BEAT * 4 * BARS); rng = np.random.default_rng(7)
hz = lambda m: 440 * 2 ** ((m - 69) / 12)

def put(track, start, sound, gain=1.0):
    i = (int(round(start * SR)) + np.arange(sound.shape[-1])) % N
    if track.ndim == 1: np.add.at(track, i, sound * gain)
    else:
        for c in range(2): np.add.at(track[c], i, (sound if sound.ndim == 1 else sound[c]) * gain)
def times(d): return np.arange(int(d * SR)) / SR
def edge(t, d, a, r): return np.clip(t / a, 0, 1) * np.clip((d - t) / r, 0, 1)
def band(x, lo, hi):
    X = np.fft.rfft(x); f = np.fft.rfftfreq(x.shape[-1], 1 / SR); return np.fft.irfft(X / np.sqrt(1 + (lo / np.maximum(f, 1)) ** 6) / np.sqrt(1 + (f / hi) ** 6), x.shape[-1])

CHORDS = [[50, 57, 60, 64, 65], [46, 53, 57, 60, 62], [41, 57, 60, 64, 67], [48, 55, 58 + 2, 62, 64]]      # Dm9, Bbmaj9, Fmaj9, Cadd9
bar = lambda b, beat=0: (b * 4 + beat) * BEAT

def drums():
    x = np.zeros(N); t = times(.5)
    kick = np.sin(2 * np.pi * (48 * t + 95 / 28 * (1 - np.exp(-28 * t)))) * np.exp(-7.5 * t) + band(rng.normal(size=t.size), 1500, 6000) * np.exp(-260 * t) * .5
    clap = band(rng.normal(size=t.size), 900, 5200) * (np.exp(-17 * t) + .8 * (np.exp(-140 * np.mod(t, .011)) * (t < .033))) + np.sin(2 * np.pi * 186 * t) * np.exp(-26 * t) * .5
    h = times(.3); hat = band(rng.normal(size=h.size), 7000, 15000)
    for b in range(4, 18):
        full = b >= 8
        for k in ([0, 1.5, 2.5] if b % 2 else [0, 2.25]) if full else [0, 2.5]: put(x, bar(b, k), kick, .95)
        for k in (1, 3): put(x, bar(b, k), clap, .5 if full else .34)
        for s in range(8 if not full else 16):
            step = s * (.5 if not full else .25) + (.035 if s % 2 and full else 0); put(x, bar(b, step), hat * np.exp(-(14 if s % 8 == 6 else 60) * h), (.22 if s % 2 else .32) * rng.uniform(.8, 1.1))
        if b in (7, 11, 15, 17):
            for j, f in enumerate((210, 170, 130, 100)): m = times(.35); put(x, bar(b, 3 + j * .25), np.sin(2 * np.pi * (f * m + 30 / 16 * (1 - np.exp(-16 * m)))) * np.exp(-9 * m), .55)
    return x
def bass():
    x = np.zeros(N)
    for b in range(4, 20):
        root = CHORDS[b % 4][0]; root -= 12 if root >= 46 else 0; line = [(0, 1.4, 0), (1.5, .45, 12), (2, .9, 0), (3, .45, 7), (3.5, .45, 10 if b % 4 == 0 else 12)] if b < 18 else [(0, 3.8, 0)]
        for at, d, up in line:
            t = times(d * BEAT); f = hz(root + up); s = sum(np.sin(2 * np.pi * f * k * t) / k * np.exp(-t * k * 1.6) for k in range(1, 10)); put(x, bar(b, at), np.tanh(1.5 * s) * edge(t, d * BEAT, .006, .05), .8)
    return x
def keys():
    x = np.zeros((2, N))
    for b in range(BARS):
        for at, d in ([(0, 2.4), (2.5, 1.4)] if b < 16 else [(0, 3.9)]):
            for j, m in enumerate(CHORDS[b % 4][1:]):
                L = d * BEAT + .9; t = times(L); f = hz(m + (12 if m < 55 else 0)); s = np.sin(2 * np.pi * f * t + 1.5 * np.exp(-3.2 * t) * np.sin(2 * np.pi * f * t) + .5 * np.exp(-9 * t) * np.sin(2 * np.pi * 14 * f * t)) * np.exp(-1.3 * t) * edge(t, L, .004, .8)
                w = .5 + .32 * np.sin(2 * np.pi * (2.5 / BEAT / 4) * (t + bar(b, at)) + j); put(x, bar(b, at) + .012 * j, np.stack([s * np.sqrt(w), s * np.sqrt(1 - w)]), .3)
    return x
def pluck(m, d=1.6, soft=.5):                   # a string: a burst of noise going round a loop that dulls it a little each time
    n = int(SR / hz(m)); real = SR / (n + .5); size = int(d * SR * hz(m) / real) + 4; out = np.zeros(size); k = 0        # the loop rings at "real"; reading it at another speed tunes it
    buf = band(rng.uniform(-1, 1, max(n, 8) * 4), 60, 2500 + 5000 * soft)[:n]; buf = buf - buf.mean()
    while k < size: e = min(n, size - k); out[k:k + e] = buf[:e]; buf = .996 * (.5 * buf + .5 * np.roll(buf, 1)); k += n
    t = times(d); return np.interp(np.arange(t.size) * hz(m) / real, np.arange(size), out) * edge(t, d, .001, .2)
def plucks():
    x = np.zeros(N); shape = [0, 2, 1, 3, 2, 3, 1, 2]
    for b in range(BARS):
        notes = [m + 12 for m in CHORDS[b % 4][1:]]
        for s in range(16 if 4 <= b < 18 else 8):
            step = .25 if 4 <= b < 18 else .5
            if 4 <= b < 18 and s % 8 == 5: continue
            m = notes[shape[(s + b) % 8] % 4] + (12 if s % 7 == 3 else 0); put(x, bar(b, s * step) + rng.uniform(0, .006), pluck(m, soft=.4 + .5 * (s % 4 == 0)), .75 if s % 4 == 0 else .5)
    return x
def lead():
    x = np.zeros(N); tune = [(0, 1.5, 81), (1.5, .5, 79), (2, 1, 77), (3, 1, 76), (4, 2.5, 77), (6.5, .5, 74), (7, 1, 72), (8, 1.5, 72), (9.5, .5, 74), (10, 1, 76), (11, 1, 77), (12, 3, 79), (15, 1, 76)]
    second = tune[:8] + [(9.5, .5, 77), (10, 1, 81), (11, 1, 84), (12, 2, 83), (14, 2, 79)]
    for first, notes in ((8, tune), (12, second), (16, [(0, 3, 81), (3, 1, 79), (4, 4, 77)])):
        for at, d, m in notes:
            L = d * BEAT * .96 + .06; t = times(L); vib = 5.2 * np.clip(t - .18, 0, .35); f = hz(m); ph = 2 * np.pi * f * (t + .0016 * vib / 5.2 * np.sin(2 * np.pi * 5.3 * t) / 1.2); s = np.sin(ph) + .42 * np.sin(2 * ph) * np.exp(-t) + .2 * np.sin(3 * ph) + .06 * np.sin(5 * ph) + band(rng.normal(size=t.size), 1800, 6000) * .05
            put(x, bar(first, at), s * edge(t, L, .035, .09), .5)
            put(x, bar(first, at) + .75 * BEAT, s * edge(t, L, .035, .09), .1)
    return x
def choir():
    x = np.zeros((2, N)); vowel = {'a': [(730, 90, 1), (1090, 110, .55), (2440, 160, .28), (3300, 220, .16)], 'o': [(430, 80, 1), (820, 100, .4), (2350, 160, .12), (3100, 220, .07)]}
    for b in list(range(0, 4)) + list(range(10, 20)):
        d = 4 * BEAT + .5; t = times(d); f0s = [m + 12 for m in CHORDS[b % 4][1:4]]; v = vowel['o' if b < 4 or b % 2 else 'a']
        for m in f0s:
            for c in range(2):
                for _ in range(3):
                    f = hz(m) * 2 ** (rng.normal(0, 7) / 1200); ph = 2 * np.pi * f * t + .35 * np.sin(2 * np.pi * rng.uniform(4.6, 5.8) * t + rng.uniform(0, 6)) * np.clip(t, 0, 1) + rng.uniform(0, 6); s = np.zeros_like(t)
                    for k in range(1, int(4200 / f) + 1): s += np.sin(k * ph) / k ** .7 * sum(g / (1 + ((k * f - F) / B) ** 2) for F, B, g in v)
                    put(x[c], bar(b) + rng.uniform(0, .03), s * edge(t, d, .35, .5), .16 if b < 4 else .24)
    return x

LEVEL = dict(drums=-17.5, bass=-18.5, keys=-21, plucks=-22, lead=-20.5, choir=-21.5)
if __name__ == '__main__':
    made = {f.__name__: f() for f in (drums, bass, keys, plucks, lead, choir)}; mix = 0
    for k, x in made.items():
        loud = np.sqrt(np.mean(x[..., np.abs(x).max(axis=0) > .02 if x.ndim == 2 else np.abs(x) > .02] ** 2)); x *= 10 ** (LEVEL[k] / 20) / loud; peak = np.abs(x).max()
        if peak > .8: x[...] = np.tanh(x / peak * 1.4) / np.tanh(1.4) * .8
        mix = mix + (x if x.ndim == 2 else np.stack([x, x]))
    top = np.abs(mix).max(); print('mix peak', round(float(top), 2))
    for k, x in made.items():
        y = x / top * .92 if top > .92 else x; y = np.atleast_2d(y); a = (y.T * 32767 + rng.uniform(-.5, .5, y.T.shape)).round().astype('<i2')
        with wave.open(f'{sys.argv[1]}/{k}.wav', 'wb') as w: w.setnchannels(a.shape[1]); w.setsampwidth(2); w.setframerate(SR); w.writeframes(a.tobytes())
        print(k, a.shape, 'peak', round(float(np.abs(y).max()), 2), 'rms dB', round(float(20 * np.log10(np.sqrt(np.mean(y ** 2)) + 1e-9)), 1))
