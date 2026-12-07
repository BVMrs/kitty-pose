# vendor/

Third-party files served from this repo so the page contacts only its own origin (CSP `connect-src 'self'`, no
CDN, no font host). They are used exactly as downloaded; nothing is built. Hashes are checked by
`test/vendor.test.js`. To update one: download it, change the row, bump `V` in `sw.js`.

Licences: MediaPipe and the models are Apache-2.0 (`LICENSE-mediapipe.txt`); Anton and Inter are SIL OFL 1.1
(`LICENSE-anton-OFL.txt`, `LICENSE-inter-OFL.txt`).

| file | sha256 | source | what | licence |
|---|---|---|---|---|
| `vision_bundle.mjs` | `e77f281f9619150d937023c355bae170e9120e3b9e43f1e23a2a7bee07197669` | https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/vision_bundle.mjs | @mediapipe/tasks-vision 0.10.14 | Apache-2.0 |
| `wasm/vision_wasm_internal.js` | `9440cf0cc0cea21800e31581ec32aeedcc5fbf9df4509796bbc7d3f99e52ab9c` | https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/wasm/vision_wasm_internal.js | same package (SIMD runtime) | Apache-2.0 |
| `wasm/vision_wasm_internal.wasm` | `f82a8e6c05e08a44cc9f9e7ec5f845935bcbb1b1500ebe8c2f4812fb4e2917dc` | https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/wasm/vision_wasm_internal.wasm | same package (SIMD runtime) | Apache-2.0 |
| `wasm/vision_wasm_nosimd_internal.js` | `abe9b6fbeaf86fcb53a5edce3926c82ccb0619e18fed4d9d9ce561ee7f55e054` | https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/wasm/vision_wasm_nosimd_internal.js | same package (no-SIMD fallback) | Apache-2.0 |
| `wasm/vision_wasm_nosimd_internal.wasm` | `38b61feab2fd7934e05cbe9f68baa308978a5e3b7f85c1913bb8ae89b8ef8b97` | https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/wasm/vision_wasm_nosimd_internal.wasm | same package (no-SIMD fallback) | Apache-2.0 |
| `models/face_landmarker.task` | `64184e229b263107bc2b804c6625db1341ff2bb731874b0bcc2fe6544e0bc9ff` | https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task | Face Landmarker float16 v1 | Apache-2.0 |
| `models/hand_landmarker.task` | `fbc2a30080c3c557093b5ddfc334698132eb341044ccee322ccf8bcf3607cde1` | https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task | Hand Landmarker float16 v1 | Apache-2.0 |
| `fonts/anton-latin.woff2` | `23aab0b2692a0c89eb7997d3c7cf5bda41276d6cd4ab6cc0edc3edfcece32b09` | https://fonts.gstatic.com/s/anton/v27/1Ptgg87LROyAm3Kz-C8CSKlv.woff2 | Anton, Latin subset (Google Fonts v27) | SIL OFL 1.1 |
| `fonts/inter-latin.woff2` | `c940764593d0fe5d596be327ca7558855e018039fb78509aa21921fd3644c3e4` | https://fonts.gstatic.com/s/inter/v20/UcC73FwrK3iLTeHuS_nVMrMxCp50SjIa1ZL7W0Q5nw.woff2 | Inter variable (wght 100-900), Latin subset (Google Fonts v20) | SIL OFL 1.1 |
