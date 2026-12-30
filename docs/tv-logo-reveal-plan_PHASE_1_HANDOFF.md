# TV logo reveal: Phase 1 handoff (2026-12-29)

## For Andrew
Three moving samples and three chimes are ready to watch: <https://claude.ai/artifact/9gaQQ5jdPEovX6Cn6fPj8b>. Nothing on
the website or TVs has changed. **Needed from you:** one look (A, B or C) and one chime (1, 2 or 3).

## For the next agent

**1. Next phase.** Phase 2 of `docs/tv-logo-reveal-plan.md`: final artwork, chime, timeline, the web version, the "ready"
signal, and removing the explosion video. Out of scope: `native-tv/`, `native-tv-vega/`, any push. **Don't start until
Andrew has picked.** Write the picks into L10 and L11 of the plan first; that closes Phase 1.

**2. Starting state.** Branch `feat/tv-logo-reveal`, worktree `.claude/worktrees/tv-logo-reveal`, local commits only,
nothing pushed or deployed. No data, migration or env change.

**3. Decisions.** L1–L9 are settled. Default to confirm with Andrew alongside his pick: the chime plays even where a
venue's screen sound is off, because the app can't know that setting before the page loads.

**4. Files.**
- `scripts/make-tv-reveal-art.mjs <out-dir>` cuts `logo`, `logo-bright`, `logo-top`, `logo-bottom`, `coin`, `glow` and
  `glint` (WebP) from `public/brand/web/htc-logo-1254.webp`. The logo is never redrawn; only the glow and glint are drawn.
- `scripts/make-tv-chime.mjs <out-dir>` synthesizes `chime-1..3` as WAV and AAC. macOS only (`afconvert`).
- `docs/tv-logo-reveal-plan_PHASE_1_MOCKUPS.src.html` is the self-contained samples page. Its pictures and sounds are
  embedded in the one-line `const ART = {…}`. `LOOKS` holds each look's timeline: element, from, to, frames, easing.
  Copy the chosen look's numbers into `logoRevealTimeline.ts`.

**5. Facts and traps.**
- Sizes in bytes: logo 96,704; bright 61,402; top 53,006; bottom 51,066; coin 16,210; glow 11,770; glint 4,214. Look A
  adds up to about 174 KB, **over Phase 2's 150 KB budget**: lower the WebP quality or shrink the bright copy. B is about
  116 KB, C about 125 KB. Chimes are about 9 KB each.
- The bright copy must keep blacks black. Lifting every pixel evenly made the light band look like fog.
- The light band is a tilted 200 px window that slides one way while the bright logo inside slides back. Both need the
  same easing and distance or the logo swims. React Native and Android must apply the transforms in the same order.
- The coin is only about 170 px wide in the source, so it's shown at 260 px and is slightly soft. There's no larger
  original in the repo.
- B's two halves have a bare black edge where they were cut. It's hidden on navy, but wouldn't be on a light background.
- Chimes peak at 0.34 of full volume; today's boom peaks at 0.91.
- The worktree has no `node_modules`; Node finds the main checkout's. A script must live inside the worktree to resolve
  `sharp` or `playwright`. The bundled test Chromium has no AAC support: use `chromium.launch({ channel: "chrome" })`.
- The backdrop is a real capture of the `venue-uptown` display. It shows no player names; keep it that way (public repo).

**6. Verified** in desktop Chrome at 1920×1080: still frames of all three looks; at most 4 pictures each; only transform
and opacity animated; look A ran 3 s with no frame gap over 17 ms; the cover ends invisible; Slow Wi-Fi holds the logo,
then lifts; all three chimes decode; no sideways scroll at 390 px. ESLint passes on both scripts. The app's test suite
wasn't run, because no app code changed. **Not verified:** how the chimes sound to a person, the page inside claude.ai,
and anything on a real Fire Stick.

**7. Waiting on Andrew.** The look and the chime.

**8. First steps.** Record L10 and L11; re-run the two scripts to get the files; then Phase 2 step 1. Model / effort:
Opus 5.6 / high.
