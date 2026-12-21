# TV app smoothness — Phase 6 handoff

## For Andrew
The TV's remote menu now responds about three times faster. A press redraws only the menu (two tiles), not the whole
screen behind it, and the moving background and sparkles hold still while the menu is up. Measured on a computer slowed
to a sixth of its speed: a press used to take 33–41 ms to show (worst 41–47 ms), now 12–13 ms (worst 15–19 ms). The
menu looks the same, with one small difference: when the highlighted tile is also the one already picked, its gold
tint now shows faintly under the blue highlight. **Not live yet:** it ships with the rest of the branch, after the code
review.

**Your change to the plan (D11):** no more store submissions until a code review of the whole plan is done. The order
is now: Phase 7 → Phase 8 → code review (CR1) → its fixes → Ship (website) → **Release** (store builds).
- Fire OS 1.1.1 (vc6) was already submitted before this, so it stays in Amazon's review. If the review finds a problem
  in that app, the fix goes out as a new version in Release.
- **Vega 1.1.2 (build 4): please don't upload it yet.** It waits for Release (rebuilt as build 5 if the review changes
  the Vega app).
- Nothing needed from you for Phase 7.

## For the next agent
1. **Next phase:** Phase 7, quick screen switching (Opus 5.5 / high): preload the tile the focus rests on, fast
   cross-fade for a picked screen. Out of scope: any store submission (D11), Phase 2 (needs Andrew at the TV).
2. **Starting state:** branch `feat/tv-smoothness`, local only. Unpushed commits: Phase 3, 4, 5 code, Fire TV 1.1.1
   (vc6) bump, Vega 1.1.2 bump, and this phase's commit ("TV smoothness Phase 6: …"). No data, migration, env var or
   deploy. Fire OS vc6 is in Amazon review (submitted 2026-12-18); Vega b4 `.vpkg` is built, not uploaded.
3. **Decisions:** D11 (Andrew, 2026-12-18): CR1 reviews the whole plan (`git diff 0fc8a4c0..HEAD`, from Phase 1 on,
   including both shells) after Phase 8; store builds only in the new **Release** phase after CR1.x and Ship. Phase 6
   departures (recorded in the plan under Phase 6): the 1 s clock stays at the display root and still re-renders the
   game screen once a second; `BrandStage` pauses in place (no glide home) so closing the menu never jumps; the
   effects canvas keeps its last frame while paused.
4. **Files:**
   - `components/venue-screen/useTvMenu.ts`: `createTvMenuFocusStore` / `TvMenuFocusStore` / `useTvMenuFocus`. The hook
     returns `menuOpen` (boolean React state) and `focusStore` instead of `menu`. The 20 s idle close is a timer reset in
     `show()` (no effect on `menu`). Held arrows: `moveFrame` drops `repeat` presses until the next animation frame.
   - `components/venue-screen/TvMenu.tsx`: `TvMenu` is `memo`, reads focus from the store; `MenuTile` is `memo`;
     `FocusRing` is a span (`-z-10`, inside an `isolate` button, `inset: -4`) carrying `SCREEN_FOCUS_RING`, toggled by
     opacity. Buttons no longer get the ring's `boxShadow`.
   - `components/venue-screen/VenueScreenClient.tsx`: `ScreenBody` (memo) holds the twinkles and the game screens;
     `VenueTitle` is `memo`; `useVenueScreenTheme` (memoized theme) and `venueScreenShowsCornerQr` are shared helpers;
     `coveredByMenu = tvMenu.menuOpen || tvMenu.changeVenueOpen` pauses `BrandStage` and `FxProvider`.
   - `components/venue-screen/fx/BrandStage.tsx`: `memo`; each wash is a `Wash` driven by motion values and
     `animate()` controls, so `paused` calls `pause()` / `play()`.
   - `components/venue-screen/fx/fxEngine.ts` (`pause`), `fx/FxCanvas.tsx` (`paused` prop).
   - Tests: new `tests/tv-menu-smoothness.test.ts` (render count, ring by opacity, held arrow, idle close, engine
     pause); updated `tests/venue-screen-brand-stage-tier-contract.test.ts` and
     `tests/components.venue-screen-snatchphrase.test.ts` (source pins of the moved code).
   - Docs: plan (status, D11, phase table, Phase 6 note, CR1 / Release details), standing rules lines in
     `docs/tv-remote-control-plan.md` and `docs/venue-display-hype-and-intro-stinger-plan.md` §8.
5. **Traps:**
   - `ScreenBody`'s props must stay primitives or the polled `state` object; passing a new object or inline callback
     breaks the memo and brings back the per-press re-render (the render-count test catches it).
   - The display's dev harness needs the player cookies (`tp_user_id`, `tp_venue_id`) or `proxy.ts` redirects to `/`.
   - A pre-existing hydration warning (not from this phase): an SVG `y1` in the Live Trivia countdown ring differs in
     the last float digit between server and client. Seen before and after the change; harmless.
   - The dev server on :3000 wasn't running; never start a second one in the repo. Use a scratchpad clone (below).
6. **How it was verified:** `npm run test` (all pass after the two pin updates; 10,244 pass, 13 skipped), `npm run lint`,
   `npx tsc --noEmit` clean. Browser: scratchpad clone (rsync without `.env.local`, `cp -Rc node_modules`, dummy
   `NEXT_PUBLIC_SUPABASE_*` in `.env.development.local`), a throwaway page `app/venue/[venueId]/screen/check/page.tsx`
   rendering `VenueScreenClient` from `tests/fixtures/venue-screen/auto-golden.json`, `next dev --webpack -p 3101`,
   Playwright Chromium with the TV user-agent, `/api/venue-screen/state` mocked, CDP `Emulation.setCPUThrottlingRate`
   6, 24 menu presses per fixture, keydown → second animation frame. Before (old files swapped in) → after, median /
   p95 ms: idle carousel 41/45 → 13/15; Live Trivia question 37/47 → 12/19; Category Blitz round 33/41 → 13/16. No long
   tasks during presses in either. Screenshots compared: same ring. **Unverified:** a real stick (Phase 2/11);
   Silk/Vega WebViews; that pausing the drift looks right on a TV.
7. **Open for Andrew:** Phase 2 session (Fire OS stick), watch the intro video, hold Vega b4 until Release.
8. **First steps for Phase 7:** read the plan's Phase 7 and D8; the pick path is `useTvMenu.select` → `setView` →
   `useTvReminders.view` → the poll effect in `VenueScreenClient` (`pollMemory`, `picked`). Focus changes are in
   `focusStore` (subscribe to it for the 250 ms rest timer; don't move focus back into React state). Model: Opus 5.5 /
   high.
