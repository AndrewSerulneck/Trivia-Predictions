# TV app smoothness: CR1.2 handoff (a slow-loading TV never has its intro cut mid-logo)

**For Andrew:** on a TV that loads the page slowly (say the first open after an update, on venue Wi-Fi), the intro
could vanish halfway through while its sound kept playing over the live screen. Now it either plays in full or, if the
page took more than ~6 s to load, is skipped. Not live yet (it goes out with Ship); no TV app update needed. Nothing
needs you.

## For the next agent

1. **Next phase:** CR1.3 (a pick whose preload fails gets a full 10 s request of its own), Sonnet 5.5 / medium, steps in
   `docs/tv-app-smoothness-plan.md` under "Phase CR1.3". It waits for Andrew's OK. Then Ship (one PR for Phases 3–8 +
   CR1.1–CR1.3), then Release. Out of scope here: any shell (`native-tv/`, `native-tv-vega/`) or store build.
2. **Starting state:** branch `feat/tv-smoothness`, local only, not pushed. This phase is one commit on top of
   `f3958ea2` (CR1.1). No data, env, migration or shell changes.
3. **Decisions:** F2's fix as planned, with one departure (recorded under the plan's CR1.2 heading): the failsafe is
   detected by the cover's computed style and switched off by `root.style.animation = "none"` rather than
   `getAnimations()` + `CSSAnimation.cancel()`, so it needs nothing newer than WAAPI (older Fire OS / Vega WebViews).
4. **Files:**
   - `components/venue-screen/TvIntroStinger.tsx`: `failsafeBegun()` (cover `visibility: hidden` or `opacity < 1`,
     only possible from the CSS failsafe before `fadeOut` runs). `onPlaying`: if it has begun → `video.pause()` +
     `fadeOut("late start")`, before `started` is set (no hard stop, no exit). After `root.animate(...)` is set up →
     `root.style.animation = "none"` (the compositor exit, `fill: "forwards"`, is the failsafe from then). The no-WAAPI
     timer branch leaves the CSS failsafe on. Before `play()`: `if (failsafeBegun()) fadeOut("late start"); else void
     play();` so a page hydrated after the fade began never starts the video. Header comments updated.
   - `components/venue-screen/stingerTimeline.ts`: `STINGER_COVER_FAILSAFE_MS` comment (counts from first paint;
     how the component handles that). Value unchanged (6 s); `tailwind.config.ts` unchanged.
   - `tests/venue-screen-review-fixes.test.ts`: new test "a late-starting intro is never cut by the CSS failsafe
     (CR1.2)" in "intro stinger fail-safes" (the plan suggested the intro-stinger contract file; this file already
     holds the failsafe tests). It failed before the fix.
   - Docs: plan status line, phase row, CR1.2 note; `docs/venue-display-hype-and-intro-stinger-plan.md` §8 standing
     rule on the failsafe.
5. **Facts and traps:**
   - The CSS failsafe class is on the server HTML, so its clock starts at first paint; the JS clock starts at
     hydration. A WAAPI animation without backwards fill doesn't apply during its delay, so the CSS one still drives
     opacity then, and WAAPI never touches `visibility`.
   - Setting `animation: none` while the CSS animation is still in its 6 s delay changes nothing on screen.
   - The 100 ms of "unmuted playback with cover gone" in every normal run below is the video's last frames under the
     finished reveal (old and new code alike), not a bug.
6. **Verified:** `npm run test` (10,269 passed, 13 skipped), `npm run lint`, `npx tsc --noEmit`: clean.
   Browser harness (not in the repo; scratchpad may be cleared):
   `node /private/tmp/claude-501/s/975182181136/scratchpad/late-intro/run.mjs "$PWD" [delays]`. It server-renders the
   real component (and the pre-fix copy from `f3958ea2`) with `renderToString`, serves the hydrating bundle after a
   delay (`?d=` ms), adds the failsafe CSS, and samples the cover's computed opacity/visibility and the video every
   50 ms in Google Chrome (autoplay with sound). Times are on the CSS clock (from the failsafe's start):

   | JS delay | Before: cut mid-intro? / sound under hidden cover | After |
   |---|---|---|
   | 0 | no / — ; done 4.54 s | no; playing 0.10 s, done 4.36 s |
   | 3.0 s | **yes at 6.05 s, video at 2.97 s** / 1.0 s | no; playing 3.04 s, done 7.34 s |
   | 5.5 s | **yes at 6.05 s, video 0.46 s** / 3.5 s | no; playing 5.60 s, done 9.87 s (full intro) |
   | 5.9 s / 5.95 s | **yes at 6.05 s** / 3.9 s | no; full intro, done ~10.3 s |
   | 6.2 s | **yes** (cover at 0.23) / 4.2 s | skipped "late start" at 6.25 s, video never played, done 6.56 s |
   | 7.0 s | **yes** (cover hidden) / 4.3 s | skipped "late start", video never played, done 7.37 s |

   Phase 4's harness (`/private/tmp/claude-501/s/823605846708/scratchpad/stinger-check/run.mjs`) re-run on the new
   code: sound allowed 4.55 s, sound blocked → muted 4.54 s, `tvsound=0` muted, video 404 → skipped 0.37 s, reduced
   motion 1.67 s, 2.5 s main-thread stall → done 4.55 s with 0 dropped frames, Playwright Chromium plays: same as
   Phase 4.
   **Not verified:** a real Fire TV stick or Vega / Silk WebView (Phase 11 after Ship); the real Next.js page (the
   harness hydrates the component alone, which is what the CSS/JS clock gap depends on).
7. **Open questions for Andrew:** none from this phase.
8. **First steps for CR1.3:** read the plan's "Phase CR1.3", then `components/venue-screen/VenueScreenClient.tsx`
   `load` (~line 583) and `lib/tvScreenPreload.ts`; write the fake-timer test that fails first.
