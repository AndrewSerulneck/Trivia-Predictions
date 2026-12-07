# Category Blitz — 6 categories, 1 minute, big on the TV

**Status (2026-12-06):** Phases 1–3 done — committed locally on `feat/category-blitz-six-tv` (not pushed; migration
written, not applied). Handoffs: `docs/category-blitz-six-categories-tv-plan_PHASE_1_HANDOFF.md`,
`docs/category-blitz-six-categories-tv-plan_PHASE_2_HANDOFF.md`, `docs/category-blitz-six-categories-tv-plan_PHASE_3_HANDOFF.md`.
**Next: CR1** (code review of Phases 1–3).

## Summary for Andrew

Each round becomes **6 categories in 1 minute** (today: 12 in **3 minutes**, checked on production: the live
override row for the shared room `hc-cbz-live` has `round_duration_seconds = 180`, and the last rounds had 12
categories). With half the categories, the TV board can use roughly **twice the text size**, so it reads from
across a bar. The phone game changes count and copy only; it is not redesigned. The Fire TV apps load the TV page
from the website, so **no store release** is needed.

D2 decided: a 2-minute break (Andrew, 2026-12-06).

## Decisions

| # | Decision | Status |
|---|---|---|
| D1 | 6 categories, 60 s per round (10 s per category; today is 15 s per category). | Andrew, 2026-12-06 |
| D2 | Break between rounds: **120 s** (results ~60 s + "next round" countdown). Options and cost below. | Andrew, 2026-12-06 |
| D3 | A letter stays usable only with ≥ 12 vetted categories (the index's `setSize` stays 12); a round draws 6 of them. More freshness, no index rebuild, $0. | Recommended default |
| D4 | One change for every venue (the global room), no feature flag. Undo = put the constants and the row back. | Recommended default |
| D5 | Scheduled (non-continuous) engine gets the same 60 s / 6 via the shared constants, so the two never differ. | Recommended default |

### D2 — break length and cost

Cost scales with rounds per hour while someone has the game open (the game sleeps otherwise). Per round: one
Haiku grading call (`lib/categoryBlitz.ts`, tracked as `category_blitz_grading` in `llm_usage_logs`), one score
request, realtime broadcasts, and one results read per open phone and TV. Grading tokens scale with answers, which
halve per round.

| Break | Cycle | Rounds/hour | Round-count cost vs today | Grading tokens vs today |
|---|---|---|---|---|
| Today (180 s round + 180 s) | 6 min | 10 | — | — |
| 180 s | 4 min | 15 | +50% | ≈ −25% |
| **120 s (recommended)** | 3 min | 20 | +100% | ≈ same |
| 90 s | 2.5 min | 24 | +140% | ≈ +20% |

Baseline (Phase 1, last 30 days to 2026-12-07): 21 rounds on 9 active days (≈ 2.3/day, max 6), 10 grading calls
costing 1.5¢ in all (0.15¢ each). Doubling the round rate is under 1¢ a week at today's use.

## Phases

| Phase | What | Model / effort | Why |
|---|---|---|---|
| 1 | Game rules: 6 categories, 60 s, D2 break; phone count + copy; migration (not applied yet) | **Opus 5.5 / high** | Shared engine, timing, scoring, live data row; must not break a round in progress |
| 2 | TV round board: 6 categories, ~2× larger, quiet chrome — **done 2026-12-06** | **Sonnet 5.5 / high** | Well-specified UI, but visual judgment, animation and fit rules on a shared screen |
| 3 | TV results / break screen: larger, top 5 only | **Sonnet 5.5 / medium** | Well-specified UI in one component |
| CR1 | Code review of Phases 1–3 (`/code-review high`) | **Opus 5.5 / high** | Timing + data change; findings become remedial phases |
| 4 | Ship: one PR, merge, then apply the data change, check production | **Opus 5.5 / medium** | Production data change whose order matters |
| 5 | Real-TV legibility check (Andrew at a bar TV; agent prepares and records) | **Sonnet 5.5 / low** | Checklist work; the judgment is Andrew's eyes |
| 6 | Close-out: standing rules, CLAUDE.md row text, memory | **Haiku 5.5 / low** | Docs only |

Work on one new branch from `main`: **`feat/category-blitz-six-tv`**. Commit per phase locally; push once after
CR1's fixes (CLAUDE.md "Batch pushes"). Read first: `docs/CATEGORY_BLITZ_CONTINUOUS_DEFAULT_PLAN.md`
§Standing rules, `docs/live-trivia-pregame-and-display-cleanup-plan.md` §Standing rules,
`docs/venue-display-hype-and-intro-stinger-plan.md` §Standing rules, `docs/venue-tv-display-content-fit-plan.md`.

## Phase details

### Phase 1 — Game rules (Opus 5.5 / high)

**Stop condition:** `npm run test`, `npm run lint`, `npx tsc --noEmit` green; new contract test pins 6 and 60;
a test proves a 12-category round started before the deploy still renders and scores.

1. **Baseline cost first.** Read-only query of `llm_usage_logs` (feature `category_blitz_grading`) and
   `category_blitz_rounds` for the last 30 days: rounds per day, grading tokens and cost per round. Record it in
   the handoff. Use `node --env-file=.env.local` with a script in the scratchpad; never print `.env.local`.
2. **One constant for the count.** `lib/categoryBlitzPool.ts:12` sets `ROUND_CATEGORY_COUNT = letterIndexData.setSize`
   (12). Split it: add `export const ROUND_CATEGORY_COUNT = 6` in `lib/categoryBlitzShared.ts` (client-safe) and use
   it for the draw (`slice(0, …)` at lines ~292 and ~316); keep `setSize` (12) as the usable-letter bar (D3),
   including the `>= ROUND_CATEGORY_COUNT` checks at ~243, ~287, ~312 — those become `>= setSize`. Same for the
   Blend-In (`bSetSize`) draw.
3. **Timing.** `lib/categoryBlitzShared.ts`: `ROUND_DURATION_SECONDS = 60`, `ROUND_INTERVAL_SECONDS = 60 + D2`.
   `lib/categoryBlitzPool.ts`: `CONTINUOUS_DEFAULT_ROUND_DURATION_SECONDS = 60`,
   `CONTINUOUS_DEFAULT_INTERMISSION_SECONDS = D2`. `CategoryBlitzContinuousSettings.tsx:42` initial state 180 → 60.
   Leave `TEST_MODE_ROUND_DURATION_SECONDS` (30) alone.
4. **The reveal must not eat the minute.** Check how long the letter die (`lib/categoryBlitzLetterDie.ts`,
   `DIE_ARRIVAL_TO_BADGE_MAX_MS` ≈ 2.4 s) and the category cascade (`RoundStartReveal.tsx`, `RevealSequence.tsx`)
   take after `started_at`. If inputs open more than ~2 s after `started_at`, shorten the cascade for 6 rows (it
   already scales with count). Report the measured gap.
5. **Phone game reads the round, never a fixed 12.** `CategoryBlitzGame.tsx:1633,1645,1646` (`Array(12)`) →
   size from the round's `categories.length`, re-sized when the round changes. `SubmitLockAnimation.tsx:43` clamp
   → `categories.length`. A round started before the deploy has 12 categories and 180 s: it must still work.
6. **Copy (minimal, one source each):** `lib/categoryBlitzHowToPlay.ts:32,54` ("1 minute");
   `CategoryBlitzGame.tsx:695,817` ("One letter · 6 categories · 1 minute");
   `components/venue/GameIdentityPanel.tsx:56`; `components/venue/CategoryBlitzTutorialArt.tsx:67,153`
   ("1:00 to fill all 6", "1:00", and its 12-tick clock at :123 if it means categories);
   `app/info/page.tsx:77,85`; `lib/promo/themes/categoryBlitz.ts:231` ("1:00"). Grep again for
   `12 categories|twelve|3 minutes|3:00|all 12` before finishing. The TV headline is Phase 2's.
7. **Migration (write it, don't apply it — Phase 4 applies it after the code is live).**
   `supabase migration new category_blitz_six_categories_one_minute`:
   `alter column round_duration_seconds set default 60`, `alter column intermission_seconds set default <D2>`, and
   `update category_blitz_continuous_config set round_duration_seconds = 60, intermission_seconds = <D2>,
   updated_at = now() where venue_id = 'hc-cbz-live' and round_duration_seconds = 180;`. Undo SQL goes in the
   handoff (180 / 180, defaults 180 / 180 — the intermission default became 180 in `20260716120000`). No grants
   needed (no new table).
8. **Tests.** Update `tests/lib.category-blitz-*.test.ts` that assume 12 / 180. Add
   `tests/category-blitz-six-categories-contract.test.ts`: count is 6, duration 60, intermission = D2, no
   `Array(12)` in `components/category-blitz/`, copy says 6 / 1 minute.
9. Scoring needs no change (points are per answer); a perfect round is now 6 (+ alliteration bonus). Grep
   `components/animations/CategoryBlitz*` and `lib/socialShare/` for any "perfect = 12" assumption.

**Out of scope:** redesigning the phone board, category pool or index rebuild, global-room flag, scoring rules.

### Phase 2 — TV round board (Sonnet 5.5 / high)

File: `components/venue-screen/TvLetterReveal.tsx` (authored on a 1920×1080 design space inside
`AutoScaleToFit`; the whole screen is a 2304×1296 canvas scaled to the TV by `ViewportFitCanvas` in
`VenueScreenClient.tsx`). Today: categories 36 px in a 2×6 grid, letter 340 px, timer 118 px, headline
"Twelve categories. One letter." 76 px.

**Targets (design px, at the canvas's 1:1 scale):**
- Categories **≥ 80 px**, weight 800–900, one column of 6 numbered rows beside the letter, high-contrast (no
  tinted text on tinted card). Long names wrap to 2 lines; never shrink a row below 64 px. Rule of thumb: about
  1 inch of letter height per 10 ft of reading distance; 80 px on a 55" TV is roughly 1.5 inches.
- Letter tile **≥ 420 px** glyph; timer **≥ 180 px** digits; last 10 s turns the accent colour (one accent only).
- **Remove the headline** (minimal copy: the letter and six categories explain themselves).
- During an active round, quiet the shared chrome in `VenueScreenClient.tsx` (header venue name, `TvAppCorner`,
  any rail/ticker) to the smallest it can be, so the board gets the space. Don't remove the join QR if it's the
  only way in; shrink it.
- `list = categories.slice(0, 12)` (line 115) stays tolerant of a 12-category round in progress, laid out in two
  columns only when there are more than 6.

Keep the stinger, `useFx` / `useFxMoment` keys and "nothing replays on a poll tick" rules
(`docs/venue-display-hype-and-intro-stinger-plan.md`). Inline `style` is allowed in `components/venue-screen/*`;
tokens from `lib/venueScreenBrand.ts`.

**Stop condition (screenshot loop):** from a scratchpad clone with mocked routes (never the shared DB, never
Andrew's :3000), render `/venue/<id>/screen` in an active round at **1920×1080 and 1280×720** with the longest
category names in `data/category-blitz/category-pool.json`. Measure, in TV pixels: smallest category font ≥ 60 px
at 1080p (≥ 40 px at 720p), `AutoScaleToFit` scale = 1 (no shrink), nothing clipped. Iterate until all pass; save
the screenshots' paths in the handoff. Update `tests/` TV contract tests that pin the old layout.

### Phase 3 — TV results / break screen (Sonnet 5.5 / medium)

File: `components/venue-screen/TvBlitzResults.tsx` (row names 32 px, scores 25 px, countdown 108 px).
Show **top 5** only; names and scores **≥ 64 px**; countdown to next round **≥ 180 px**; drop secondary labels
that a viewer can't read at distance. Same screenshot stop condition as Phase 2, with 5 long usernames.

### CR1 — Code review (Opus 5.5 / high)

`/code-review high` on the branch. Focus: a round in progress across the deploy, reveal time vs 60 s, the
continuous engine's next-round timing with the new interval, TV fit. Each finding becomes a remedial phase here
(CR1.1, …) per CLAUDE.md; doing them waits for Andrew's OK unless it's a live-harm finding.

### Phase 4 — Ship (Opus 5.5 / medium)

1. Push `feat/category-blitz-six-tv`, open one PR, `gh pr checks <n> --watch`, merge when green.
2. After the production deploy is live: `supabase migration list` and `supabase db push --dry-run` show only this
   plan's migration → `supabase db push`. **Order matters:** code first, then the row; otherwise a round could get
   60 s with 12 categories.
3. Check without writing: the `hc-cbz-live` row reads 60 / D2; the next round created has 6 categories and
   `ends_at − started_at ≈ 60 s`. Record undo SQL and results in the handoff.

### Phase 5 — Real-TV check (Sonnet 5.5 / low; Andrew does the looking)

Use `docs/tv-display-physical-device-checklist.md`. Devices: Fire TV app on Fire OS and on Vega, and the Display
URL in a TV browser. Andrew reads the board from the back of the room (~20–25 ft) during a live round and the
results screen. Pass = every category and the timer readable without squinting. Anything unreadable becomes a
Phase 5.x fix with the measured distance.

### Phase 6 — Close-out (Haiku 5.5 / low)

Update `docs/CATEGORY_BLITZ_CONTINUOUS_DEFAULT_PLAN.md` §Standing rules ("draws 12 categories" → 6; 60 s; D2)
and the CLAUDE.md Category Blitz line if it says 12. One week after Phase 4, compare rounds/day and grading cost
with Phase 1's baseline and report.

## Open questions for Andrew

- None open for Phase 2. Optional (Phase 1 step 4): trim the letter die's hold (`DIE_HOLD_MS` 700 → 350) to open
  the board ~0.35 s sooner in a 60 s round. Not done; the die timing is Andrew's 2026-10-30 choice.
