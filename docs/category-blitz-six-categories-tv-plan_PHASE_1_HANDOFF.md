# Category Blitz six categories — Phase 1 handoff (2026-12-06)

## For Andrew

- **What changed:** the game's rules now say each round is **6 categories in 1 minute, then a 2-minute break**
  (your D2 answer). The phone game sizes its board from the round, and every line of copy that said
  "12 categories / 3 minutes" now says "6 categories / 1 minute" (tutorial cards, rules, lobby line, game card
  subtitle, tutorial art, /info, /faqs, the Share to social card's timer, the category-writing guide).
- **Live?** No. It's committed on the branch `feat/category-blitz-six-tv` on this Mac only. Nothing pushed,
  nothing deployed, the database is unchanged.
- **Cost:** checked. In the last 30 days there were 21 rounds and grading cost 1.5¢ in total. Twice as many rounds
  per hour would still be under 1¢ a week at today's use.
- **Left:** Phase 2 (the TV board, bigger text), Phase 3 (TV results screen), a code review, then Phase 4 ships it
  and only then switches the live room to 60 s / 120 s.
- **Needs you:** nothing now. One optional idea below (trim the letter die's hold by a third of a second).

---

## For the next agent (Phase 2 — TV round board)

### 1. Goal and scope

Phase 2 per `docs/category-blitz-six-categories-tv-plan.md` §"Phase 2 — TV round board": rework
`components/venue-screen/TvLetterReveal.tsx` for 6 categories (≥ 80 design px, one column, letter ≥ 420 px,
timer ≥ 180 px, remove the "Twelve categories. One letter." headline, quiet the shared chrome during a round),
staying tolerant of a 12-category round (two columns only when > 6). Screenshot-loop stop condition at
1920×1080 and 1280×720 from a scratchpad clone with mocked routes.

**Out of scope for Phase 2:** the results/break screen (Phase 3), game rules/timing (done here), the migration
(Phase 4 applies it), any phone redesign.

### 2. Starting state

- **Worktree:** `/Users/andrewserulneck/Documents/Trivia-Predictions/.claude/worktrees/cbz-six-tv`, branch
  `feat/category-blitz-six-tv`, created from `origin/main` at `789fbe07`. One local commit on top (Phase 1),
  **not pushed**. The main checkout (`/Users/andrewserulneck/Documents/Trivia-Predictions`) is on another
  agent's branch (`feat/fire-tv-vega`) with uncommitted work — don't touch it.
- The worktree has its **own `node_modules`** (`npm ci` run 2026-12-06). It started as a symlink to the main
  checkout's, but that copy lacks `botid` (main's dependency), so `tsc` failed there; don't re-link it.
- **Database:** unchanged. Migration `supabase/migrations/20261207022212_category_blitz_six_categories_one_minute.sql`
  is written, **not applied**. Phase 4 applies it after the code is live.
- The plan file is also lying **untracked** in the main checkout (`docs/category-blitz-six-categories-tv-plan.md`,
  the pre-Phase-1 version). The branch has the current copy. Whoever next checks out `main` in the main checkout
  after this merges will need to delete or move that untracked copy first.

### 3. Decisions (don't re-ask)

- D1 6 categories, 60 s (Andrew). **D2 120 s break (Andrew, 2026-12-06, picked the recommended option).**
- D3 a letter is usable only with ≥ 12 vetted categories (`setSize` / `bSetSize` stay 12); a round draws 6.
- D4 one change for every venue, no flag. D5 the scheduled engine uses the same constants.
- Phone urgency thresholds scaled to the 60 s round (my call, small): the progress bar turns rose at ≤ 10 s (was
  ≤ 30 s, which would be half the round); `TimerUrgency` "alert" at ≤ 20 s (was ≤ 30 s); "panic" < 10 s unchanged.
- The letter die's timing is unchanged (see §5).

### 4. Files changed

- `lib/categoryBlitzShared.ts` — new `ROUND_CATEGORY_COUNT = 6` (client-safe); `ROUND_DURATION_SECONDS = 60`;
  `ROUND_INTERVAL_SECONDS = 180` → `INTERMISSION_SECONDS` = 120.
- `lib/categoryBlitzPool.ts` — draws `ROUND_CATEGORY_COUNT`; usable-letter checks use `LETTER_SET_SIZE`
  (`setSize`) or `B_LETTER_SET_SIZE` (`bSetSize`); `randomBoardFrom` takes `minSetSize`;
  `CONTINUOUS_DEFAULT_ROUND_DURATION_SECONDS = 60`, `CONTINUOUS_DEFAULT_INTERMISSION_SECONDS = 120`.
- `lib/categoryBlitz.ts` (scheduled engine) — `assembleBoardForLetter` draws the shared `ROUND_CATEGORY_COUNT`.
- `components/category-blitz/CategoryBlitzGame.tsx` — `AnsweringScreen` answer/autosave arrays sized from
  `categories.length`; `<AnsweringScreen key={round.id}>` so a new round remounts the board with the right size;
  lobby lines use `CATEGORY_BLITZ_TAGLINE`; urgency ≤ 10 s.
- `components/category-blitz/SubmitLockAnimation.tsx` — new required `maxRows` prop (clamp was a fixed 12);
  callers: `CategoryBlitzGame.tsx` (`categories.length`), `DevAnimationPanel.tsx` (6).
- `components/category-blitz/TimerUrgency.tsx` — alert at ≤ 20 s.
- `components/category-blitz/CategoryBlitzContinuousSettings.tsx` — admin form defaults from the shared constants
  (was 180 / 300).
- Copy: `lib/categoryBlitzHowToPlay.ts` (new `ROUND_LENGTH_LABEL` = "1 minute" and `CATEGORY_BLITZ_TAGLINE` =
  "One letter · 6 categories · 1 minute", both derived from the constants; card 4 and rules line 3 use them),
  `components/venue/GameIdentityPanel.tsx`, `components/venue/CategoryBlitzTutorialArt.tsx` (6 sample tiles,
  "1:00 to fill all 6", "1:00"; the 12 clock ticks are a clock face, left alone), `app/info/page.tsx`,
  `app/faqs/page.tsx`, `lib/promo/themes/categoryBlitz.ts` ("1:00"), `components/admin/sections/CategoryBlitzSection.tsx`
  (per-round note now from constants; it said "7 min between rounds", already wrong),
  `data/category-blitz/CATEGORY_TEST.md`.
- Migration (above). Undo SQL is in its header and in §6.
- Tests: new `tests/category-blitz-six-categories-contract.test.ts` (6 / 60 / 120, D3, D5, no `Array(12)` or
  `, 12)` in `components/category-blitz/*.tsx`, copy, migration). Updated for the new numbers:
  `tests/lib.category-blitz-shared.test.ts`, `tests/lib.category-blitz-pool.test.ts` (+ a D3 test),
  `tests/lib.category-blitz-engine.test.ts`, `tests/lib.category-blitz-continuous-engine.test.ts`,
  `tests/lib.category-blitz-how-to-play.test.ts`, `tests/promo-themes-contract.test.ts`,
  `tests/components.category-blitz-letter-die-wiring.test.ts` (fixture now uses the constants, + a 12 → 6 board
  render test). `tests/lib.category-blitz-score-round.test.ts` gained "a 12-category round from before the
  deploy scores its 12th category".
- Plan doc status, D2, baseline and open question updated.

### 5. Facts and traps

- **Round in progress across the deploy is safe:** `ends_at` is written when a round starts, the client counts
  down from it, the board sizes from `round.categories`, and scoring loops over the round's own categories. Tests
  prove render and scoring with 12.
- **Before the migration is applied, rounds in the shared room stay 180 s / 180 s** (the `hc-cbz-live` override
  row wins over code defaults), now with 6 categories. Harmless, and the reason Phase 4 applies the row after the
  code. Venues with no row get 60 / 120 as soon as the code is live.
- **Reveal vs the minute (step 4), computed from the timing constants, not timed in a browser:**
  - Letter-die path (normal): from the letter's arrival, the die waits 0–520 ms for a bounce, lands
    (760 + 340 ms) and holds 700 ms; the board mounts as it flies. Row *i* is usable at +0.15 + 0.06·*i* + 0.3 s
    after that. **First input ≈ 2.25–2.77 s, last of 6 ≈ 2.55–3.07 s** after arrival (12 rows: last ≈ 2.9–3.4 s).
  - No-die path (`RoundStartReveal`, e.g. die skipped): 0.5 + 5 × 0.06 + 0.3 = **1.1 s** (12 rows: 1.46 s).
  - The cascade already scales with the row count. What's left is the die itself, Andrew's 2026-10-30 timing, so
    I left it. Optional: `DIE_HOLD_MS` 700 → 350 in `lib/categoryBlitzLetterDie.ts` gives back ~0.35 s. That's
    his call (listed in the plan's open questions).
- The plan said the old column default for intermission was 300; it's **180** since
  `20260716120000_category_blitz_intermission_180.sql`. Undo SQL uses 180 / 180.
- `lib/llmCostTracker.ts:22` says grading "is not emitted anywhere yet". That's stale: `lib/categoryBlitz.ts:226`
  does log `category_blitz_grading`. The baseline came from those rows.
- Scheduled schedules: `roundsFromWindowMinutes` now infers more rounds from an existing window (3-min cycles
  instead of 6). Only the legacy scheduled engine (continuous flag off, or a venue opted out) reads it.
- The `grep` in this shell is a wrapper function. Use `/usr/bin/grep` for reliable results.
- Two tests flaked once under full-suite load and pass alone: `tests/api.crowd-sourced-nights.test.ts`,
  `tests/lib.sportsBingo.win-rate-calibration.test.ts`. Both are unrelated.

### 6. Build / test / verify

From the worktree: `npm run test` (662 files pass), `npm run lint` (clean), `npx tsc --noEmit` (clean; on a fresh
clone run `npx next typegen` first). Not done: browser check of the phone game (rules-only phase), production
data change.

Baseline query (read-only): `/private/tmp/claude-501/s/371753593687/scratchpad/cbz-baseline.cjs`, run from the
main checkout with `node --env-file=.env.local <script>`. Result for the 30 days to 2026-12-07: 21 rounds,
9 active days, every round 12 categories / 180 s; 10 grading calls, 5,187 in / 2,724 out tokens, 1.50¢;
3 moderation calls, 0.45¢; config row `hc-cbz-live` 180 / 180, `min_categories_per_letter` 12. The scratchpad
can be cleared on a reboot. Phase 6 can re-create the script from this description.

Undo for Phase 4's migration:

```sql
alter table public.category_blitz_continuous_config
  alter column round_duration_seconds set default 180,
  alter column intermission_seconds set default 180;
update public.category_blitz_continuous_config
  set round_duration_seconds = 180, intermission_seconds = 180, updated_at = now()
  where venue_id = 'hc-cbz-live' and round_duration_seconds = 60;
```

### 7. Open questions for Andrew

- Optional: trim the die hold (above). Nothing blocks Phase 2.

### 8. Recommended first steps (Phase 2 — Sonnet 5.5 / high)

1. Work in the same worktree and branch. Read the plan's Phase 2 section and the Standing rules in
   `docs/venue-display-hype-and-intro-stinger-plan.md`, `docs/live-trivia-pregame-and-display-cleanup-plan.md`
   and `docs/venue-tv-display-content-fit-plan.md`.
2. `components/venue-screen/TvLetterReveal.tsx`: headline at ~line 186, `categories.slice(0, 12)` at ~line 115.
   The TV's seconds-left comes from the round's `endsAt` (`lib/venueScreen.ts` ~581–598), so 60 s needs no
   change there.
3. Build the screenshot loop from a scratchpad clone with mocked routes (never Andrew's :3000, never the shared
   DB). Commit locally. Don't push (the batch pushes after CR1).
