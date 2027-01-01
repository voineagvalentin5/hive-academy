# Surround studio

`/ai/surround-studio/`: put the parts of a song in the space around the listener, move them, record the moves, and save the result. It works with a mouse, touch, the keyboard and a VR headset. Everything runs on the device; no music is uploaded.

## Three ways in

- **Our song**: "Six Lanterns", 48 seconds, six parts, written for this page by `tools/surround-studio/make_song.py` from arithmetic only (no samples).
- **Open separate tracks**: up to 12 files that start together.
- **Split a finished song**: Spleeter's four networks (Deezer, 2019, MIT) make vocals, drums, bass and the rest. 48 MB, loaded only when used; up to 8 minutes of music. The whole song plays as one ball meanwhile; the parts take over at the same spot.

## Without internet

After one visit the page, its song and your own tracks work offline. **Save for offline** adds the splitter and the Studio room (52 MB in all) and says when everything is there. `offline.mjs` saves and checks the files; `/ai/sw.js` hands them out. The big files sit in their own store, `hive-studio-keep-1`, so a new version of the site does not download them again. If one of them changes, give the store a new number in both files, and if a code file is added, list it in both.

## Files

| File | Job |
|---|---|
| `moves.mjs` | Where a part is at any moment of the song. Meters, listener at 0, 0, 0 facing -z. No sound, no drawing. |
| `engine.mjs` | Web Audio: head model, room, live playing and saving. Both use `moves.mjs`, so the file matches what was heard. |
| `files.mjs` | WAV files, stereo and 5.1, and which 5.1 speakers carry a direction. |
| `stage.mjs` | The 3D picture (three.js). The balls hold sand from the Sand Sphere. |
| `xr.mjs` | The headset: hands, panel, turning the listener with the head. |
| `studio.mjs` | The page: buttons, sliders, memory, opening and saving. |
| `split/` | The splitter: `spectrum.mjs` (sound to spectrum and back), `unet.mjs` (the network), `worker.mjs`, `split.mjs`. |

## In a headset

Grip (middle finger) or trigger grabs a ball, near or by pointing. While holding, the stick changes distance and loudness. A quick trigger tap mutes. A or X plays, B or Y records, pressing the stick centers the stage.

## What it does not do

- The head model is the browser's own (HRTF panning) and fits an average head. Front and back, and height, are hard to tell for some people.
- 5.1 has no height. It is not Dolby Atmos.
- Splitting leaks between parts. On our own song the parts came out at 8.5 dB (drums), 6.5 dB (bass) and 3.7 dB (the rest) signal to distortion, the same as the original model. On the 30 most sung seconds of 15 real songs from the MUSDB18 test set, the median was 7.5 dB (voice), 6.5 (drums), 5.1 (bass) and 4.0 (the rest); the worst were 2.2, 3.7, −0.3 and 0.1. Doing nothing scores −2.9 to −7.0. Measured as plain signal to distortion in 1 s windows, not with the museval tool, so do not compare it directly with published tables.
- VR has been tested in Meta's emulator (IWER, Quest 3), not on a headset.

## Checks

    node ai/surround-studio/studio.test.mjs
    python3 -m http.server 8000 &
    node ai/surround-studio/browser_check.cjs          # or one part: layout, controls, sound, upload, split, offline, vr

The browser check needs Playwright with Chromium. `vr` also needs `STUDIO_IWER`, the path of `iwer.min.js`.

## Making the big files again

    python tools/surround-studio/make_song.py /tmp/song
    for f in drums bass plucks lead; do ffmpeg -i /tmp/song/$f.wav -ac 1 -b:a 80k -id3v2_version 0 ai/surround-studio/song/$f.mp3; done
    for f in keys choir; do ffmpeg -i /tmp/song/$f.wav -b:a 128k -id3v2_version 0 ai/surround-studio/song/$f.mp3; done
    node tools/surround-studio/bake_sand.mjs
    python tools/surround-studio/pack_model.py spleeter_4stems.safetensors ai/surround-studio/split/model

`split/vendor/tfjs-4.22.0/` holds unchanged files of `@tensorflow/tfjs-core` and `@tensorflow/tfjs-backend-wasm` 4.22.0. Licenses: `split/LICENSES.txt`.

## For the capability registry (proposal)

`moves.mjs`, `engine.mjs` and `files.mjs` know nothing about this page and could give any Hive product placed sound. The grab code in `xr.mjs` is tied to this stage.
