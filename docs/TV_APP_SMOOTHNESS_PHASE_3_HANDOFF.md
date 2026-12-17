# TV app smoothness — Phase 3 handoff

**For Andrew:** The intro animation now exists as a video file, ready for Phase 4 to play it instead of drawing it live on
the TV. It is 4.3 s, 1080p, 60 frames per second, 2.2 MB, with the boom and the shine sounds built in. Nothing on the TVs
changed yet and nothing is deployed. **Please watch it once on the Mac:**
`/Users/andrewserulneck/Documents/Trivia-Predictions/public/brand/web/htc-stinger-v1.mp4`. Tell me if it looks or sounds wrong.

**What changed (files):**
- `scripts/render-stinger-video.mjs` — bundles `renderStingerFrame` + `buildScene` with esbuild, serves `public/` on a local port,
  draws t = i/60 for 258 frames in headless Chromium at 1920×1080 (fixed `STINGER_SEED`), composited over the navy stage so the
  navy stays opaque to the last frame (the fade to the live screen is Phase 4's job). Writes PNGs to a folder you give it (not the repo).
  Run: `node scripts/render-stinger-video.mjs <frames-dir> 60` (~25 s).
- `scripts/encode-stinger-video.swift` — AVFoundation, no ffmpeg: H.264 High, BT.709, no B-frames, keyframe every 1 s, 3600 kbps,
  `shouldOptimizeForNetworkUse` (moov atom first, checked). Audio: boom at 0.00 s + shine at 2.15 s decoded, summed into one 48 kHz
  mono track, AAC 96 kbps. Run: `swift scripts/encode-stinger-video.swift <frames-dir> <out.mp4> 60 3600`.
- `public/brand/web/htc-stinger-v1.mp4` — the output (new name: `/brand/web/*` is immutable-cached).
- `components/venue-screen/TvIntroStinger.tsx` — only added `export` to `buildScene` and `Scene` so the script can use them. No behaviour change.

**Verified:** frames at 0.3, 1.2, 2.5 s match the live canvas look (viewed); video frame at 2.5 s decoded back from the mp4 matches;
tagline appears only from t ≥ 2.15 (drawn by `taglineAlpha`); audio track 48 kHz, total 4.3 s; moov before mdat; 2.27 MB (< 2.5 MB cap).
`npm run test` (10,231 pass), `npx tsc --noEmit`, `npm run lint` clean.
**Not verified:** playback on any browser/TV; audio sync by ear; exact 3.3 s frame side-by-side. Andrew's watch is the "done when".

**State:** branch `feat/tv-smoothness`, one new local commit on top of Phase 1 (519a6e7b, already shipped); not pushed. No data, env or store changes.

**Next agent:** Phase 4 (Opus 5.5 / high, see plan): play `/brand/web/htc-stinger-v1.mp4` in place of the canvas, keep all fail-open and
timing rules, fade the element out for the reveal (video ends opaque navy), delete the canvas code, then re-export nothing—but
note `TvIntroStinger.tsx` contract tests pin the canvas code (`tests/*stinger*`); update them with the swap. Sound on Vega depends on Phase 2's
H1 verdict (Phase 2 not done). If the file needs re-encoding (e.g. 30 fps if a stick stutters), rerun the two commands above with a new file name.
Open: Andrew's OK on the video; Phase 2 session at the TV.
