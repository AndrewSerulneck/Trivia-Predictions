Face tracker and art for the funny selfie filters (docs/funny-selfie-filters-plan.md). Served from our own site, cached for a year:
**never change a file here once it is live. A new version is a new folder (`v2`).**

- `vision_bundle.mjs`, `vision_wasm_module_internal.*`: Google MediaPipe `@mediapipe/tasks-vision` 1.5.0 (npm), unchanged. Apache-2.0, `LICENSE.txt`; copyright The MediaPipe Authors.
- `face_landmarker.task`: Google's face model, float16 version 1, Apache-2.0 (SHA-256 `64184e229b263107bc2b804c6625db1341ff2bb731874b0bcc2fe6544e0bc9ff`), **changed by us**: the part that reads expressions, which we don't use, is taken out so the first download is 1 MB smaller (`zip -d face_landmarker.task face_blendshapes.tflite`). The face points are the same. Ours: SHA-256 `31effd780cb60371468d27f7565a06c9ab0dc2faa1fbe42ea236845fa63191cc`. Never turn on `outputFaceBlendshapes`: it needs that part.
- `tracker-worker.js`: ours. It blocks the library's usage reports to Google. `next.config.ts` serves this folder with a policy that blocks them a second time.
- `art/`: ours, made by `scripts/face-filters/bake-art.mjs` and `bake-crown.mjs`. Don't edit by hand.
