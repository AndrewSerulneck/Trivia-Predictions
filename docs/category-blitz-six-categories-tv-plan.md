# Category Blitz — 6 categories, 1 minute, big on the TV

**Status (2026-12-06):** Phases 1–3, CR1, CR1.1, CR1.2, CR1.3 and **CR1.4 done** — committed locally on `feat/category-blitz-six-tv`
(not pushed; migration written, not applied). CR1 found 8 issues (F1–F8, §CR1 findings); CR1.1 fixed F1 (Andrew OK'd
the CR1 fixes 2026-12-06). Handoffs: `docs/category-blitz-six-categories-tv-plan_PHASE_1_HANDOFF.md`, `…_PHASE_2_HANDOFF.md`,
`…_PHASE_3_HANDOFF.md`, `…_PHASE_CR1_HANDOFF.md`, `docs/category-blitz-six-categories-tv-plan_PHASE_CR1.1_HANDOFF.md`,
`docs/category-blitz-six-categories-tv-plan_PHASE_CR1.2_HANDOFF.md`, `docs/category-blitz-six-categories-tv-plan_PHASE_CR1.3_HANDOFF.md`, `docs/category-blitz-six-categories-tv-plan_PHASE_CR1.4_HANDOFF.md`.
**Next: Phase 4** ships the batch.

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
| CR1 | Code review of Phases 1–3 (`/code-review high`) — **done 2026-12-06** | **Opus 5.5 / high** | Timing + data change; findings become remedial phases |
| CR1.1 | F1: reject answers for a category not on the round's board; scoring skips them — **done 2026-12-06** | **Opus 5.5 / high** | Points path and a cheat route; must keep 12-category rounds in progress working |
| CR1.2 | F2, F3, F6, F8: TV board rows grow instead of overlapping; results rows keep a fixed height; tutorial art; tagline size — **done 2026-12-06** | **Sonnet 5.5 / medium** | Well-specified UI with a screenshot check |
| CR1.3 | F5: migration guard matches its comment (unapplied file) — **done 2026-12-06** | **Opus 5.5 / low** | Data change → top model (CLAUDE.md); a one-line SQL edit, so low effort |
| CR1.4 | F4: editing a saved schedule keeps its length unless rounds change — **done 2026-12-06** | **Sonnet 5.5 / medium** | Small form logic in two places, with tests |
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

**2027-01-01 (`docs/tv-live-game-polish-plan.md` Phase 6):** the categories are now on the left; the letter and clock are
in a column on the right, over the corner QR. Sizes here still hold (glyph 420, digits 180, categories 80 px).

### Phase 3 — TV results / break screen (Sonnet 5.5 / medium)

File: `components/venue-screen/TvBlitzResults.tsx` (row names 32 px, scores 25 px, countdown 108 px).
Show **top 5** only (**top 4 since 2026-12-10**: the TV's "Get the app" corner QR now sits bottom-right on this screen,
`docs/fire-tv-app-plan.md` D44, R2a); names and scores **≥ 64 px**; countdown to next round **≥ 180 px**; drop secondary labels
that a viewer can't read at distance. Same screenshot stop condition as Phase 2, with 5 long usernames.

### CR1 — Code review (Opus 5.5 / high)

`/code-review high` on the branch. Focus: a round in progress across the deploy, reveal time vs 60 s, the
continuous engine's next-round timing with the new interval, TV fit. Each finding becomes a remedial phase here
(CR1.1, …) per CLAUDE.md; doing them waits for Andrew's OK unless it's a live-harm finding.

#### CR1 findings (2026-12-06, `/code-review high` on `origin/main..0d3b4e5d`, each checked by hand)

Nothing here is live: the branch isn't pushed, so no finding is causing harm today. The focus items came out clean:
a round in progress across the deploy keeps its stored `ends_at`; the next round starts `scoredAt + intermission`
(`lib/categoryBlitzShared.ts:150`), so the migration landing mid-round gives that round its old length and then a
120 s break; the reveal gap is Phase 1's (≈1.1 s cascade + the die).

| # | Finding | File:line | Introduced / pre-existing / nit | Severity | Failure scenario | Fix | Phase |
|---|---|---|---|---|---|---|---|
| F1 | Answers for a category that isn't on the board are saved and scored. The route allows `categoryIndex` 0–11; a round now has 6 (0–5). `scoreRound` scores every submission, labelling a missing category `Category N`. | `app/api/category-blitz/rounds/[id]/submit/route.ts:27`, `lib/categoryBlitz.ts:1237`, `:1485`, `:1543`, `:1569` | Introduced (Phase 1: indices 6–11 were real categories before) | **High** (wrong points, needs a crafted request) | In a Majority Rules (reverse) round a player POSTs answers for indices 6–11; each safe answer on the letter earns `reverseRoundPoints` plus alliteration, into the session total and challenge points. In standard rounds a missing judge verdict defaults to valid (`verdict?.valid ?? true`). | `submitAnswer` selects `categories` and throws "This category isn't on the board." when `categoryIndex >= round.categories.length` (route maps it to 400); `scoreRound` gives 0 points and `is_valid=false` to any submission whose index has no category. The route's 0–11 check stays as a cheap outer bound. | CR1.1 |
| F2 | TV board rows are a fixed `minmax(0,1fr)` share of the height, so a row that wraps to 3 lines overlaps the next row, and `AutoScaleToFit` never sees an overflow to shrink. | `components/venue-screen/TvLetterReveal.tsx:242` | Introduced (Phase 2) | Low (no pool name is that long today: longest is 40 chars → 2 lines, ~10 px spare per Phase 2) | A future category over ~60 chars, or a Fire TV webview rendering Nunito wider (fallback font), wraps a 40-char name to 3 lines; the text spills over the row below. | Rows `minmax(min-content, 1fr)` (or `auto` with the ol `flex-1`) so a tall row makes the grid taller and `AutoScaleToFit` shrinks the whole board; add a pool contract test that no `category-pool.json` text exceeds 45 chars. | CR1.2 |
| F3 | With fewer than 5 players the results rows stretch to fill the panel (`flex-1` on each row). | `components/venue-screen/TvBlitzResults.tsx:256` | Introduced (Phase 3) | Medium (small bars are the common case: ≈2.3 rounds a day) | 1 player → one card ~1100 canvas px tall; 2 players → two ~550 px cards. | Each row `flex: 0 0 auto` with `height: (panel − 4 × rowGap) / 5` from `RESULTS_BOARD` (export a `rowHeight`), so 1–5 rows keep the 5-row size, top-aligned. | CR1.2 |
| F4 | Editing a saved Category Blitz schedule prefills rounds from the stored window under the new 1 + 2 min timing, and saving rewrites the window. The owner flow has no confirm (admin has one). | `lib/categoryBlitzShared.ts:268`, `lib/ownerScheduleForm.ts:215`, `components/admin/sections/CategoryBlitzSection.tsx:326`, `:397` (stale `rounds*3+(rounds-1)*7` comment) | Introduced (Phase 1 timing) | Low (production, 2026-12-06: all 31 `category_blitz_schedules` rows are `is_active=false`) | A partner reopens a saved 3-round, 15-minute schedule: the form shows 6 rounds; saving untouched writes 16 minutes. | Keep the stored `windowMinutes` when the rounds field is unchanged from its prefill (owner `scheduleFormStateFromSchedule` carries `originalRounds` + `originalWindowMinutes`; save uses the original window when `rounds === originalRounds`); same in admin `handleUpdate`; fix the stale comment. | CR1.4 |
| F5 | The migration says hand-set values are left alone, but its guard checks only `round_duration_seconds = 180`, so a hand-set `intermission_seconds` would be overwritten. | `supabase/migrations/20261207022212_category_blitz_six_categories_one_minute.sql:25` | Introduced (Phase 1) | Nit (production row is 180 / 180 today, the only row in the table) | Someone sets the global room's break to 300 s before Phase 4; the migration silently resets it to 120. | Add `and intermission_seconds = 180` to the `where`. The file is unapplied and unpushed, so edit it in place. | CR1.3 |
| F6 | Tutorial answering art still shows "Musician: Adele"; the board art beside it now ends in Sport. | `components/venue/CategoryBlitzTutorialArt.tsx:29` | Introduced (Phase 1) | Nit | How-to-play card 2 shows Sport, card 3 shows Musician. | Last `CB_ANSWERS` entry → `{ cat: "Sport", val: "Archery", … }`. | CR1.2 |
| F7 | The letter slam's centre uses a hard-coded `PANEL_HEIGHT = 1188` (header assumed 108 canvas px). | `components/venue-screen/TvLetterReveal.tsx:79` | Introduced (Phase 2, by design) | Nit — **plausible, unverified** | If the compact header renders taller/shorter on a Fire TV webview, the slam starts off-centre from its rings. | No phase: add "letter slam lands centred" to Phase 5's real-TV checklist; fix only if seen. | — (Phase 5) |
| F8 | The tagline lines this branch edited keep `text-sm`, which CLAUDE.md bans inside a venue game. | `components/category-blitz/CategoryBlitzGame.tsx:696`, `:818` | Pre-existing class on lines this branch edited | Nit | Tagline renders larger than intended in the venue game. | `text-sm` → `text-footnote` on both lines. | CR1.2 |

#### Phase details — CR1.1 (Opus 5.5 / high): answers only for categories on the board

**Test first (must fail before the fix):** in `tests/lib.category-blitz-score-round.test.ts`, seed a 6-category
reverse round with a submission at `category_index: 8` (safe, on the letter) and one at index 2; after `scoreRound`
the index-8 row has `points_awarded: 0` and adds nothing to the session total, index 2 scores as today. Same for a
standard round (index 8 → 0, not sent to the judge). Add a `submitAnswer` test (fake builder needs `upsert`, or a
route test in `tests/api.category-blitz-*`): 6-category round + index 6 → rejected 400; a **12-category round** (one
started before the deploy) + index 11 → accepted.
1. `lib/categoryBlitz.ts` `submitAnswer` (~1249): add `categories` to the round select; after the status checks,
   `if (!Array.isArray(round.categories) || categoryIndex >= round.categories.length) throw new Error("This category isn't on the board.");`
2. `app/api/category-blitz/rounds/[id]/submit/route.ts`: map that message to 400 (the status ladder at ~73). Keep the
   0–11 check.
3. `scoreRound` (~1425): drop submissions with no `categories[sub.category_index]` from `byCategory`, moderation and
   validation, and write them `is_unique=false, is_valid=false, invalid_reason='not_on_board', points_awarded=0`.
   Check `submissionReason` / the results reader handle that reason (or reuse an existing reason).
4. `npm run test`, `npm run lint`, `npx tsc --noEmit`; commit "CR1.1 (F1)". Handoff `…_PHASE_CR1.1_HANDOFF.md`.

#### Phase details — CR1.2 (Sonnet 5.5 / medium): TV fit and small copy fixes

**Tests first:** `tests/venue-screen-category-blitz-results-contract.test.ts` pins that rows don't use `flex-1`
and `RESULTS_BOARD` exports a fixed row height (fails today); a new `tests/category-blitz-pool-length-contract.test.ts`
pins every `category-pool.json` `text` ≤ 45 chars; `tests/venue-screen-category-blitz-board-contract.test.ts` pins
that the rows template isn't `minmax(0, 1fr)`; the six-categories contract test pins the tutorial answers' categories
are a subset of `CB_CATEGORIES` and no `text-sm` on the tagline lines.
1. F3 `TvBlitzResults.tsx`: fixed-height rows (see table), board top-aligned.
2. F2 `TvLetterReveal.tsx`: `gridTemplateRows` → `repeat(n, minmax(min-content, 1fr))`; confirm a forced
   3-line row (a 70-char fixture) now shrinks the board via `AutoScaleToFit` instead of overlapping.
3. F6 tutorial art; F8 `text-footnote`.
4. Screenshot loop from a scratchpad clone with mocked routes (Phase 2 handoff §6 / Phase 3 handoff §6 describe the
   scripts): results with 1, 2 and 5 players; board with the six longest names and with a 70-char fixture; 1920×1080
   and 1280×720. Pass: rows don't stretch; nothing overlaps; fit = 1 for real names. Never Andrew's :3000, never the
   shared DB.
5. Tests, lint, tsc; commit "CR1.2 (F2, F3, F6, F8)"; handoff.

#### Phase details — CR1.3 (Opus 5.5 / low): migration guard

**Test first:** extend `tests/category-blitz-six-categories-contract.test.ts` to read the migration file and require
`intermission_seconds = 180` in the update's `where` (fails today). Then add `and intermission_seconds = 180` to
`supabase/migrations/20261207022212_category_blitz_six_categories_one_minute.sql` and make the undo SQL's guard
match (`… and round_duration_seconds = 60 and intermission_seconds = 120`). It is unapplied: confirm with
`supabase migration list` that it is still local-only before editing; if it has been applied, write a new migration
instead. Do not apply it (Phase 4 does). Commit "CR1.3 (F5)".

#### Phase details — CR1.4 (Sonnet 5.5 / medium): schedule edit keeps its length

**Test first:** in `tests/lib.category-blitz-schedules.test.ts` (or a new `tests/lib.owner-schedule-form.test.ts`),
a Category Blitz schedule with `windowMinutes: 15` → `scheduleFormStateFromSchedule` then the save payload with
rounds untouched keeps `windowMinutes: 15` (fails today: 16). Changing rounds to 2 → `gameDurationMinutes(2)` = 4.
1. `lib/ownerScheduleForm.ts`: carry `originalRounds` and `originalWindowMinutes` in the edit state; the save path
   (find where `durationMinutesFor` / `gameDurationMinutes` builds the window) uses the original window when
   `rounds === originalRounds`.
2. `components/admin/sections/CategoryBlitzSection.tsx` `handleUpdate` (~393): same rule (skip the confirm when
   rounds are unchanged); fix the stale comment at ~397.
3. Tests, lint, tsc; commit "CR1.4 (F4)"; handoff.

CR1.1–CR1.4 are one batch with Phases 1–3: push once after them (Phase 4).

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
results screen. Pass = every category and the timer readable without squinting, and the letter slam lands centred
on its rings (CR1 F7). Anything unreadable becomes a
Phase 5.x fix with the measured distance.

### Phase 6 — Close-out (Haiku 5.5 / low)

Update `docs/CATEGORY_BLITZ_CONTINUOUS_DEFAULT_PLAN.md` §Standing rules ("draws 12 categories" → 6; 60 s; D2)
and the CLAUDE.md Category Blitz line if it says 12. One week after Phase 4, compare rounds/day and grading cost
with Phase 1's baseline and report.

## Open questions for Andrew

- None open for Phase 2. Optional (Phase 1 step 4): trim the letter die's hold (`DIE_HOLD_MS` 700 → 350) to open
  the board ~0.35 s sooner in a 60 s round. Not done; the die timing is Andrew's 2026-10-30 choice.
