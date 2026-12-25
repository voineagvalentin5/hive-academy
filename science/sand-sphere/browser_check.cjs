const { chromium } = require(process.env.SAND_PLAYWRIGHT || '/tmp/sand-pw/node_modules/playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const artifactDir = '/opt/cursor/artifacts';
const outDir = process.env.SAND_SHOTS || (fs.existsSync(artifactDir) ? artifactDir : path.join(os.tmpdir(), 'sand-shots'));
const base = process.env.SAND_BASE || 'http://127.0.0.1:8000';
fs.mkdirSync(outDir, { recursive: true });

const VIEWPORTS = [
  { width: 1920, height: 1080 },
  { width: 1280, height: 720 },
  { width: 1024, height: 768 },
  { width: 820, height: 1180 },
  { width: 390, height: 844 },
  { width: 844, height: 390 },
  { width: 360, height: 640 }
];

function writeToneWav(file, freqHz, seconds) {
  const sampleRate = 22050;
  const frames = Math.floor(sampleRate * seconds);
  const data = Buffer.alloc(frames * 2);
  for (let i = 0; i < frames; i++) {
    const sample = Math.sin(2 * Math.PI * freqHz * i / sampleRate) * 0.3;
    data.writeInt16LE(Math.max(-32767, Math.min(32767, Math.round(sample * 32767))), i * 2);
  }
  const header = Buffer.alloc(44);
  header.write('RIFF', 0);
  header.writeUInt32LE(36 + data.length, 4);
  header.write('WAVE', 8);
  header.write('fmt ', 12);
  header.writeUInt32LE(16, 16);
  header.writeUInt16LE(1, 20);
  header.writeUInt16LE(1, 22);
  header.writeUInt32LE(sampleRate, 24);
  header.writeUInt32LE(sampleRate * 2, 28);
  header.writeUInt16LE(2, 32);
  header.writeUInt16LE(16, 34);
  header.write('data', 36);
  header.writeUInt32LE(data.length, 40);
  fs.writeFileSync(file, Buffer.concat([header, data]));
}

function watch(page, errors, failed) {
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (msg) => { if (msg.type() === 'error') errors.push(msg.text()); });
  page.on('request', (req) => {
    const url = req.url();
    if (!url.startsWith(base) && !url.startsWith('data:') && !url.startsWith('blob:')) failed.push('external ' + url);
  });
}

async function ready(page) {
  await page.goto(base + '/science/sand-sphere/', { waitUntil: 'networkidle' });
  await page.waitForFunction(() => window.__sandStats && window.__sandStats().webgl, {}, { timeout: 20000 });
  await page.waitForSelector('#hive-depth[data-lesson="sand-sphere"]', { timeout: 10000, state: 'attached' });
}

async function layoutProof(page, viewport) {
  return page.evaluate(() => {
    const canvas = document.getElementById('scene');
    const box = canvas.getBoundingClientRect();
    const play = document.getElementById('play-tone').getBoundingClientRect();
    const hud = document.querySelector('.ss-hud').getBoundingClientRect();
    const ref = document.querySelector('.ss-ref').getBoundingClientRect();
    const stats = window.__sandStats();
    const sphere = stats.sphere;
    const overlaps = (a, b) => !(a.right <= b.left || a.left >= b.right || a.bottom <= b.top || a.top >= b.bottom);
    const sphereBox = sphere ? {
      left: box.left + sphere.minX,
      right: box.left + sphere.maxX,
      top: box.top + sphere.minY,
      bottom: box.top + sphere.maxY
    } : null;
    return {
      inside: !!(sphere && sphere.inside),
      sphere,
      overflow: document.documentElement.scrollWidth > window.innerWidth + 1,
      canvasOnScreen: box.bottom > 0 && box.top < window.innerHeight && box.width > 40 && box.height > 40,
      playVisible: play.top >= 0 && play.bottom <= window.innerHeight + 1 && play.height >= 44,
      canvasAndPlay: box.top >= -1 && box.bottom <= window.innerHeight + 1 && play.top >= 0 && play.bottom <= window.innerHeight + 1,
      hudClear: !sphereBox || hud.bottom <= box.top + 1 || !overlaps(hud, sphereBox),
      refClear: !sphereBox || ref.top >= box.bottom - 1 || !overlaps(ref, sphereBox),
      pixelRatio: canvas.width / Math.max(1, canvas.clientWidth),
      fps: stats.fps,
      grains: stats.grains,
      paused: stats.paused,
      nan: stats.nan
    };
  });
}

(async () => {
  const browser = await chromium.launch({
    headless: true,
    args: [
      '--use-angle=swiftshader',
      '--enable-unsafe-swiftshader',
      '--use-fake-ui-for-media-stream',
      '--use-fake-device-for-media-stream',
      '--autoplay-policy=no-user-gesture-required'
    ]
  });
  const results = [];
  try {
    for (const viewport of VIEWPORTS) {
      const page = await browser.newPage({
        viewport,
        deviceScaleFactor: viewport.width <= 390 ? 2 : 1,
        reducedMotion: viewport.width < 500 ? 'reduce' : 'no-preference'
      });
      const errors = [];
      const failed = [];
      watch(page, errors, failed);
      await ready(page);
      assert.equal(await page.locator('meta[name="robots"]').getAttribute('content'), 'noindex, nofollow');
      assert.equal(await page.locator('#hive-depth').getAttribute('data-lesson'), 'sand-sphere');
      assert.equal(await page.evaluate(() => window.__sandStats().labMode), 'notes');
      const modeTap = await page.evaluate(() => {
        const notes = document.getElementById('mode-notes').getBoundingClientRect();
        const music = document.getElementById('mode-music').getBoundingClientRect();
        return {
          notesH: notes.height,
          musicH: music.height,
          notesOn: notes.bottom > 0 && notes.top < window.innerHeight && notes.width >= 44,
          musicOn: music.bottom > 0 && music.top < window.innerHeight && music.width >= 44
        };
      });
      assert.ok(modeTap.notesH >= 44 && modeTap.musicH >= 44, `${viewport.width}x${viewport.height} mode switch needs a comfortable tap height`);
      assert.equal(modeTap.notesOn && modeTap.musicOn, true, `${viewport.width}x${viewport.height} mode switch must be on screen`);

      await page.waitForTimeout(700);
      const proof = await layoutProof(page, viewport);
      assert.equal(proof.inside, true, `${viewport.width}x${viewport.height} sphere outline must sit inside the canvas`);
      assert.equal(proof.overflow, false, `${viewport.width}x${viewport.height} horizontal overflow`);
      assert.equal(proof.canvasOnScreen, true, `${viewport.width}x${viewport.height} canvas on screen`);
      assert.equal(proof.hudClear, true, `${viewport.width}x${viewport.height} readouts cover the sphere`);
      assert.equal(proof.refClear, true, `${viewport.width}x${viewport.height} reference solid covers the sphere`);
      const chrome = await page.evaluate(() => {
        const hud = document.querySelector('.ss-hud').getBoundingClientRect();
        const ref = document.querySelector('.ss-ref').getBoundingClientRect();
        const time = document.querySelector('.ss-time').getBoundingClientRect();
        const overlaps = (a, b) => a.width > 0 && b.width > 0 && !(a.right <= b.left || a.left >= b.right || a.bottom <= b.top || a.top >= b.bottom);
        return { hudRef: overlaps(hud, ref), timeRef: overlaps(time, ref) };
      });
      assert.equal(chrome.hudRef, false, `${viewport.width}x${viewport.height} readouts overlap the reference solid`);
      assert.equal(chrome.timeRef, false, `${viewport.width}x${viewport.height} time note overlaps the reference solid`);
      assert.equal(proof.nan, 0);
      assert.ok(proof.pixelRatio <= 2.05, `pixel ratio ${proof.pixelRatio} exceeds the cap`);
      if (viewport.width <= 390 || viewport.height <= 390) {
        assert.equal(proof.playVisible, true, `${viewport.width}x${viewport.height} play control must be tappable without hunting`);
        assert.equal(proof.canvasAndPlay, true, `${viewport.width}x${viewport.height} sphere and Play must share the screen`);
      }

      const keyH = await page.locator('.ss-key').first().evaluate((el) => el.getBoundingClientRect().height);
      assert.ok(keyH >= 44, 'piano keys need a comfortable tap height');
      if (viewport.width <= 390) {
        await page.evaluate(() => window.scrollTo(0, 0));
        const keysOnScreen = await page.evaluate(() => {
          const key = document.querySelector('.ss-key').getBoundingClientRect();
          const play = document.getElementById('play-tone').getBoundingClientRect();
          const scene = document.getElementById('scene').getBoundingClientRect();
          return key.top >= 0 && key.bottom <= window.innerHeight + 1 && play.bottom <= window.innerHeight + 1 && scene.top >= 0 && scene.bottom <= window.innerHeight + 1;
        });
        assert.equal(keysOnScreen, true, `${viewport.width}x${viewport.height} ball, Play and piano keys must share the screen`);
      }

      if (viewport.width === 1920) {
        await page.screenshot({ path: path.join(outDir, 'sand-cloud-1920x1080.png'), fullPage: false });
        await page.locator('[data-preset="cube"]').click();
        await page.waitForTimeout(10000);
        await page.evaluate(() => window.scrollTo(0, 0));
        await page.screenshot({ path: path.join(outDir, 'sand-cube-1920x1080.png'), fullPage: false });
        await page.screenshot({ path: path.join(outDir, 'sand-notes-cube-1920x1080.png'), fullPage: false });
        await page.locator('[data-preset="dodeca"]').click();
        await page.waitForTimeout(10000);
        await page.evaluate(() => window.scrollTo(0, 0));
        await page.screenshot({ path: path.join(outDir, 'sand-dodeca-1920x1080.png'), fullPage: false });
        await page.locator('[data-preset="shell"]').click();
        await page.waitForTimeout(10000);
        await page.evaluate(() => window.scrollTo(0, 0));
        const shell = await page.evaluate(() => window.__sandStats().shell);
        assert.ok(shell.onShell > 0.9 && shell.even, 'sphere after the dodecahedron must be a full even shell');
        await page.screenshot({ path: path.join(outDir, 'sand-sphere-1920x1080.png'), fullPage: false });
      }

      if (viewport.width === 390 && viewport.height === 844) {
        await page.locator('[data-preset="cube"]').click();
        await page.waitForTimeout(10000);
        await page.evaluate(() => window.scrollTo(0, 0));
        await page.screenshot({ path: path.join(outDir, 'sand-cube-390x844.png'), fullPage: false });
      }
      if (viewport.width === 844 && viewport.height === 390) {
        await page.locator('[data-preset="cube"]').click();
        await page.waitForTimeout(10000);
        await page.evaluate(() => window.scrollTo(0, 0));
        await page.screenshot({ path: path.join(outDir, 'sand-cube-844x390.png'), fullPage: false });
      }
      if (viewport.width === 820 && viewport.height === 1180) {
        await page.locator('[data-preset="cube"]').click();
        await page.waitForTimeout(10000);
        await page.evaluate(() => window.scrollTo(0, 0));
        await page.screenshot({ path: path.join(outDir, 'sand-cube-820x1180.png'), fullPage: false });
      }

      const stats = await page.evaluate(() => window.__sandStats());
      if (viewport.width === 1920 && stats.fps < 40) {
        assert.ok(stats.grains < 40000, `slow frames must step grain count down, still ${stats.grains} at ${stats.fps} fps`);
      }
      results.push({
        viewport,
        fps: stats.fps,
        grains: stats.grains,
        pixelRatio: proof.pixelRatio,
        sphereInside: proof.inside
      });
      assert.deepEqual(errors, [], 'console errors: ' + errors.join(' | '));
      assert.deepEqual(failed, [], 'failed/external requests: ' + failed.join(' | '));
      await page.close();
    }

    // Live resize and a portrait-to-landscape rotation must refit the sphere.
    const live = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
    const liveErrors = [];
    watch(live, liveErrors, []);
    await ready(live);
    await live.setViewportSize({ width: 390, height: 844 });
    await live.waitForTimeout(500);
    let proof = await layoutProof(live);
    assert.equal(proof.inside, true, 'sphere must refit after a live resize to 390x844');
    assert.equal(proof.overflow, false);
    await live.setViewportSize({ width: 844, height: 390 });
    await live.waitForTimeout(500);
    proof = await layoutProof(live);
    assert.equal(proof.inside, true, 'sphere must refit after a portrait-to-landscape rotation');
    assert.equal(proof.overflow, false);
    assert.deepEqual(liveErrors, [], 'console errors during resize: ' + liveErrors.join(' | '));

    // A visitor orbit must survive a later refit.
    await live.setViewportSize({ width: 1280, height: 720 });
    await live.waitForTimeout(400);
    const canvas = live.locator('#scene');
    const box = await canvas.boundingBox();
    await live.mouse.move(box.x + box.width * 0.5, box.y + box.height * 0.5);
    await live.mouse.down();
    await live.mouse.move(box.x + box.width * 0.68, box.y + box.height * 0.42, { steps: 8 });
    await live.mouse.up();
    await live.waitForTimeout(200);
    const before = await live.evaluate(() => window.__sandStats());
    assert.equal(before.userAdjustedView, true, 'drag should count as the visitor orbit');
    await live.setViewportSize({ width: 1024, height: 768 });
    await live.waitForTimeout(400);
    const after = await live.evaluate(() => window.__sandStats());
    assert.equal(after.userAdjustedView, true, 'refit must keep the visitor orbit');
    await live.close();

    // Rendering pauses when the canvas leaves the view.
    const pausePage = await browser.newPage({ viewport: { width: 1280, height: 720 } });
    await ready(pausePage);
    await pausePage.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    await pausePage.waitForTimeout(600);
    const paused = await pausePage.evaluate(() => window.__sandStats().paused);
    assert.equal(paused, true, 'rendering should pause when the canvas is out of view');
    await pausePage.close();

    // High-density screens stay sharp, with the pixel-ratio cap.
    const dense = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 3 });
    await ready(dense);
    const ratio = await dense.evaluate(() => {
      const canvas = document.getElementById('scene');
      return canvas.width / canvas.clientWidth;
    });
    assert.ok(ratio > 1.5 && ratio <= 2.05, `dense screen pixel ratio ${ratio}`);
    await dense.close();

    const index = await browser.newPage({ viewport: { width: 1280, height: 720 } });
    await index.goto(base + '/science/', { waitUntil: 'networkidle' });
    assert.equal(await index.locator('a[href="/science/sand-sphere/"]').count() > 0, true);
    await index.goto(base + '/explore/', { waitUntil: 'networkidle' });
    assert.equal(await index.locator('a[href="/science/sand-sphere/"]').count() > 0, true);
    await index.close();

    // Switching to color and music, then back, must restore the note mode.
    const modePage = await browser.newPage({ viewport: { width: 1280, height: 720 } });
    const modeErrors = [];
    watch(modePage, modeErrors, []);
    await ready(modePage);
    await modePage.locator('[data-preset="cube"]').click();
    await modePage.waitForTimeout(8000);
    const beforeMode = await modePage.evaluate(() => window.__sandStats());
    assert.equal(beforeMode.labMode, 'notes');
    assert.equal(beforeMode.preset, 'cube');
    assert.equal(beforeMode.look.vertexColors, false);
    await modePage.locator('#mode-music').click();
    await modePage.locator('#music-demo').click();
    await modePage.waitForTimeout(2200);
    const inMusic = await modePage.evaluate(() => window.__sandStats());
    assert.equal(inMusic.labMode, 'music');
    assert.equal(inMusic.look.vertexColors, true);
    assert.equal(inMusic.music.playing, true);
    await modePage.locator('#mode-notes').click();
    await modePage.waitForTimeout(300);
    const afterMode = await modePage.evaluate(() => window.__sandStats());
    assert.equal(afterMode.labMode, 'notes');
    assert.equal(afterMode.preset, 'cube');
    assert.equal(afterMode.playing, beforeMode.playing);
    assert.equal(afterMode.freq, beforeMode.freq);
    assert.equal(afterMode.gravity, beforeMode.gravity);
    assert.equal(afterMode.look.vertexColors, false);
    assert.equal(afterMode.look.blending, beforeMode.look.blending);
    assert.equal(afterMode.look.color, beforeMode.look.color);
    assert.ok(Math.abs(afterMode.meanRadius - beforeMode.meanRadius) < 0.02, 'switching back must restore the note-mode sand');
    assert.equal(afterMode.music.playing, false);
    assert.equal(afterMode.music.micLive, false);
    assert.equal(await modePage.locator('#notes-panel').isVisible(), true);
    assert.equal(await modePage.locator('#music-panel').isVisible(), false);
    assert.deepEqual(modeErrors, [], 'console errors during mode switch: ' + modeErrors.join(' | '));
    await modePage.close();

    // Music mode follows silence, a steady tone, a pitch change and a beat.
    const musicPage = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
    const musicErrors = [];
    watch(musicPage, musicErrors, []);
    await ready(musicPage);
    await musicPage.locator('#mode-music').click();
    await musicPage.evaluate(() => window.__sandMusicTest({ pitchHz: 0, energy: 0, bass: 0 }));
    await musicPage.waitForTimeout(900);
    assert.equal(await musicPage.evaluate(() => window.__sandStats().preset), 'cloud');
    await musicPage.evaluate(() => window.__sandMusicTest({ pitchHz: 1115, energy: 0.2, bass: 0.04 }));
    await musicPage.waitForTimeout(2600);
    assert.equal(await musicPage.evaluate(() => window.__sandStats().music.patternId), 'shell');
    await musicPage.locator('[data-palette="tide"]').click();
    await musicPage.locator('[data-colorby="pitch"]').click();
    await musicPage.waitForTimeout(4000);
    await musicPage.evaluate(() => window.scrollTo(0, 0));
    await musicPage.screenshot({ path: path.join(outDir, 'sand-color-sphere-1920x1080.png'), fullPage: false });
    await musicPage.locator('[data-colorby="speed"]').click();
    await musicPage.evaluate(() => window.__sandMusicTest({ pitchHz: 3047, energy: 0.22, bass: 0.05 }));
    await musicPage.waitForFunction(() => window.__sandStats().music.patternId === 'cube', {}, { timeout: 8000 });
    await musicPage.waitForFunction(() => {
      const paint = window.__sandStats().grainPaint;
      return paint && paint.cool > 20 && paint.warm > 20;
    }, {}, { timeout: 8000 });
    await musicPage.waitForTimeout(1600);
    assert.equal(await musicPage.evaluate(() => window.__sandStats().preset), 'cube');
    await musicPage.evaluate(() => window.scrollTo(0, 0));
    await musicPage.screenshot({ path: path.join(outDir, 'sand-color-cube-1920x1080.png'), fullPage: false });
    await musicPage.evaluate(() => window.__sandMusicTest({ pitchHz: 4213, energy: 0.22, bass: 0.18 }));
    await musicPage.waitForFunction(() => window.__sandStats().music.patternId === 'dodeca', {}, { timeout: 8000 });
    await musicPage.waitForTimeout(1800);
    const beat = await musicPage.evaluate(() => window.__sandStats().music.beat);
    assert.ok(beat >= 0, 'beat readout stays available');
    await musicPage.evaluate(() => window.scrollTo(0, 0));
    await musicPage.screenshot({ path: path.join(outDir, 'sand-color-dodeca-1920x1080.png'), fullPage: false });
    await musicPage.evaluate(() => { window.__sandMusicTest(null); });
    await musicPage.locator('#music-demo').click();
    await musicPage.waitForTimeout(2500);
    assert.equal(await musicPage.evaluate(() => window.__sandStats().music.kind), 'demo');
    await musicPage.evaluate(() => window.scrollTo(0, 0));
    await musicPage.screenshot({ path: path.join(outDir, 'sand-music-1920x1080.png'), fullPage: false });
    assert.deepEqual(musicErrors, [], 'console errors in music mode: ' + musicErrors.join(' | '));
    await musicPage.close();

    const musicPhone = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
    await ready(musicPhone);
    await musicPhone.locator('#mode-music').click();
    await musicPhone.locator('#music-demo').click();
    await musicPhone.waitForTimeout(2500);
    await musicPhone.evaluate(() => window.scrollTo(0, 0));
    await musicPhone.screenshot({ path: path.join(outDir, 'sand-music-390x844.png'), fullPage: false });
    await musicPhone.close();

    // File picker and microphone, with a fake audio device.
    const media = await browser.newPage({ viewport: { width: 1280, height: 720 } });
    const mediaErrors = [];
    watch(media, mediaErrors, []);
    await ready(media);
    await media.locator('#mode-music').click();
    const wavPath = path.join(os.tmpdir(), 'sand-test-tone.wav');
    writeToneWav(wavPath, 1115, 1.2);
    await media.locator('#music-file').setInputFiles(wavPath);
    await media.waitForTimeout(1500);
    const fileState = await media.evaluate(() => window.__sandStats().music);
    assert.equal(fileState.kind, 'file');
    assert.equal(fileState.playing, true);
    await media.locator('#music-mic').click();
    await media.waitForTimeout(800);
    const micState = await media.evaluate(() => window.__sandStats().music);
    assert.equal(micState.kind, 'mic');
    assert.equal(micState.micLive, true);
    assert.equal(micState.micToSpeakers, false);
    await media.locator('#music-stop').click();
    await media.waitForTimeout(300);
    const stopped = await media.evaluate(() => window.__sandStats().music);
    assert.equal(stopped.micLive, false);
    assert.equal(stopped.playing, false);
    assert.deepEqual(mediaErrors, [], 'console errors on file or mic: ' + mediaErrors.join(' | '));
    await media.close();

    const musicVideoDir = path.join(outDir, 'sand-music-video');
    fs.mkdirSync(musicVideoDir, { recursive: true });
    const musicRecord = await browser.newPage({
      viewport: { width: 1280, height: 720 },
      recordVideo: { dir: musicVideoDir, size: { width: 1280, height: 720 } }
    });
    await ready(musicRecord);
    await musicRecord.locator('#mode-music').click();
    await musicRecord.locator('#music-demo').click();
    await musicRecord.waitForTimeout(24000);
    const musicVideoPath = await musicRecord.video().path();
    await musicRecord.close();
    const demoWav = path.join(outDir, 'sand-music-demo.wav');
    const wavWrite = spawnSync(process.execPath, ['--input-type=module', '-e', `
      import { renderDemoSample, demoDuration } from ${JSON.stringify(path.resolve('science/sand-sphere/sand-audio.mjs'))};
      import fs from 'node:fs';
      const rate = 22050;
      const frames = Math.floor(demoDuration() * rate);
      const data = Buffer.alloc(frames * 2);
      for (let i = 0; i < frames; i++) {
        const s = Math.max(-1, Math.min(1, renderDemoSample(i / rate)));
        data.writeInt16LE(Math.round(s * 32767), i * 2);
      }
      const header = Buffer.alloc(44);
      header.write('RIFF', 0); header.writeUInt32LE(36 + data.length, 4); header.write('WAVE', 8);
      header.write('fmt ', 12); header.writeUInt32LE(16, 16); header.writeUInt16LE(1, 20); header.writeUInt16LE(1, 22);
      header.writeUInt32LE(rate, 24); header.writeUInt32LE(rate * 2, 28); header.writeUInt16LE(2, 32); header.writeUInt16LE(16, 34);
      header.write('data', 36); header.writeUInt32LE(data.length, 40);
      fs.writeFileSync(${JSON.stringify(demoWav)}, Buffer.concat([header, data]));
    `], { encoding: 'utf8', cwd: path.resolve('.') });
    if (wavWrite.status !== 0) console.error(wavWrite.stderr || 'demo wav failed');
    const musicMp4 = path.join(outDir, 'sand-music-demo.mp4');
    const musicMux = spawnSync('ffmpeg', ['-y', '-i', musicVideoPath, '-i', demoWav, '-shortest', '-movflags', '+faststart', '-pix_fmt', 'yuv420p', '-c:v', 'libx264', '-c:a', 'aac', musicMp4], { encoding: 'utf8' });
    if (musicMux.status !== 0) {
      fs.copyFileSync(musicVideoPath, path.join(outDir, 'sand-music-demo.webm'));
      console.error(musicMux.stderr || 'music video mux failed');
    }

    const videoDir = path.join(outDir, 'sand-video');
    fs.mkdirSync(videoDir, { recursive: true });
    const recorded = await browser.newPage({
      viewport: { width: 1280, height: 720 },
      recordVideo: { dir: videoDir, size: { width: 1280, height: 720 } }
    });
    await ready(recorded);
    await recorded.waitForTimeout(1200);
    await recorded.locator('[data-preset="cube"]').click();
    await recorded.waitForTimeout(10000);
    await recorded.locator('[data-preset="dodeca"]').click();
    await recorded.waitForTimeout(10000);
    const videoPath = await recorded.video().path();
    await recorded.close();
    const mp4 = path.join(outDir, 'sand-cloud-cube-dodeca.mp4');
    const converted = spawnSync('ffmpeg', ['-y', '-i', videoPath, '-movflags', '+faststart', '-pix_fmt', 'yuv420p', mp4], { encoding: 'utf8' });
    if (converted.status !== 0) {
      fs.copyFileSync(videoPath, path.join(outDir, 'sand-cloud-cube-dodeca.webm'));
      console.error(converted.stderr || 'ffmpeg conversion failed');
    }
  } finally {
    await browser.close();
  }
  fs.writeFileSync(path.join(outDir, 'sand-browser-results.json'), JSON.stringify(results, null, 2));
  console.log(JSON.stringify(results, null, 2));
})().catch((err) => {
  console.error(err);
  process.exit(1);
});
