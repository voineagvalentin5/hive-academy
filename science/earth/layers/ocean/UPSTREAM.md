# Ocean Dynamics Atlas code vendored into the Earth Atlas

Source: `voineagvalentin5/hive-academy`, branch `ocean-dynamics-atlas` (draft PR #38, ChatGPT's Ocean Dynamics Atlas),
commit **7e46bd2** (`7e46bd2bff4fdca66ff22ba0cc84062d6c1f6593`, 10 Dec 2026), folder `science/oceans/`. That commit
contains V11 (coupled thermohaline box model, commits ebc7bbc → 4f9309f) and the first V12 VR station commits.
The ocean branch was read only; nothing was pushed to it. Once PR #38 merges, these copies can be replaced by
imports from `../../oceans/` (same file names) and this folder shrinks to the adapters.

| File here | Upstream file | Change | SHA-256 of upstream file |
| --- | --- | --- | --- |
| `thermohaline-model.mjs` | `science/oceans/thermohaline-model.mjs` (V11) | one header comment line added | `cf3d61040139781998cf3edeb5a2fb48902691e5f2f424600ec282d541ac2a4b` |
| `wave-spectrum.mjs` | `science/oceans/wave-spectrum.mjs` (V6) | one header comment line added | `55fcc2bbb2bafc203085b0a6ebfa355ffe30bb6abe87092d7647c29c3cffcfdd` |
| `wave-gpu.mjs` | `science/oceans/wave-gpu.mjs` (V10) | one header comment line added | `c2c16d5074c2ec6e4b0b47ce3a0abd3a573053af8514eb9425573c331e9e13ae` |
| `flow-model.mjs` | `science/oceans/flow-model.mjs` (`ribbonTracer`) | one header comment line added | `0c0d301bbaee7ea41b68b10c9620c29fc16e483ccee74d34d7617a9115650a19` |
| `currents.mjs` | `CURRENTS` + `WIDTHS` from `science/oceans/app.js`, names/text from `science/oceans/index.html` | moved into an importable module (the "CURRENTS export" from LAYER_CONTRACT §6) | – |

`tests/ocean.test.mjs` checks that the four vendored solver files still match these hashes byte for byte (after the
header line), so any local edit is caught.

Earth-side adapters (new code, not upstream): `paths.js` (even-speed tracer sampling along great circles),
`wave-field.js` (FFT → slope texture; WebGPU backend with automatic CPU fallback; rendering stays WebGL2), and the
three layers `../ocean-currents.js` (schematic), `../ocean-overturning.js` (numerical), `../ocean-waves.js` (numerical).
