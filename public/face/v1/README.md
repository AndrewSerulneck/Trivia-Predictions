Face tracker and art for the funny selfie filters (docs/funny-selfie-filters-plan.md). Served from our own site, cached for a year:
**never change a file here once it is live. A new version is a new folder (`v2`).**

- `vision_bundle.mjs`, `vision_wasm_module_internal.*`: Google MediaPipe `@mediapipe/tasks-vision` 1.5.0 (npm), unchanged. Apache-2.0, `LICENSE.txt`; copyright The MediaPipe Authors.
- `face_landmarker.task`: Google's face model, float16 version 1, Apache-2.0. SHA-256 `64184e229b263107bc2b804c6625db1341ff2bb731874b0bcc2fe6544e0bc9ff`.
- `tracker-worker.js`: ours. It blocks the library's usage reports to Google. `next.config.ts` serves this folder with a policy that blocks them a second time.
- `art/`: ours, made by `scripts/face-filters/bake-art.mjs` and `bake-crown.mjs`. Don't edit by hand.
