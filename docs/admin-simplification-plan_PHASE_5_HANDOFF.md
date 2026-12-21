# Admin simplification — Phase 5 handoff (runway numbers, Inventory page, alert)

## For Andrew
**Question Inventory** now answers "will any bar see repeats soon?" It shows, per category, how many Live questions we
published in the last 30 days against a target (1.5 × the busiest bar's monthly use), and per bar, per category: questions
left, used per month, and months left, fewest first. The red banner on every admin page now appears only when a bar has
under 2 months left in a category, or a category is behind its target.

- **Live?** No. Local only (branch `feat/live-trivia-supply`, unpushed). It goes live with Ship-B.
- **What it shows today** (read-only production run): **four** categories are behind target: Geography (25 vs 69),
  History & Government (29 vs 52), Movies (22 vs 52), Science & Tech (12 vs 61). Garden State Bar has Science & Tech at
  34 left, about 2 months. So the banner would show. Phase 7 (writer pace 24 → 40 a night, Science & Tech first) is the fix.
- **Cost:** no new recurring cost. About 10 small database reads (~7,000 rows) the first time an admin page opens, then
  cached 10 minutes. Admin only. The old banner made one count query per venue per page; this replaces it.
- **Needs you:** nothing. No database change.

## For the next agent

### 1. Next phase
**Phase 6** (Batch B, Opus 5.5 / high): repeat guard in the Live engine. Spec: `docs/admin-simplification-plan.md` §6
Phase 6. Read `lib/liveShowdownEngine.ts` (~1804–1880) first. Phase 6 adds columns/log for resets inside 730 days; the
Inventory page's "repeats in 90 days" line currently sums `venue_category_resets.freed_count` — update it if you change
what a reset row means. Out of scope: Phase 7, Batches C–D.

### 2. Starting state
Branch `feat/live-trivia-supply` (from `main` `dcacb4af`). Commits: Ship-A handoff (`bc1825f9`), then Phase 5. Nothing
pushed, no PR. No migration, no data change. Untracked `.claude/settings 2.json` is Andrew's; leave it.

### 3. Decisions
- **Active venue** = not `hidden` AND at least one question seen in the last 90 days. No "test venue" flag exists
  (production has "Hightop Test Bar" and "Category Blitz Simulation" unhidden), so idle use excludes them. A brand-new
  venue appears once it has played.
- **Pace** = active Live bank questions with `created_at` in the last 30 days (matches the plan's Nov 347 / Dec 121
  figures; 468 in 30 days on 2026-12-11).
- **Months left** = left ÷ (seen in 90 days ÷ 3); `null` (shown "—") when the venue uses none of a category.
- **Alert** = any months-left < 2 at an active venue OR any category pace < target.
- "Repeats in 90 days" = sum of `freed_count` from `venue_category_resets` in the last 90 days (an upper bound on
  questions served again).
- Replaced both old routes (`question-inventory`, `question-inventory-by-category`) and the page; they had no other users.

### 4. Files
- `lib/liveTriviaRunway.ts` — server-only. `computeLiveTriviaRunway` (pure) and `loadLiveTriviaRunway` (5 paged reads:
  venues, `venue_live_trivia_inventory_summary`, 90-day `venue_seen_questions`, active Live `trivia_questions`,
  `venue_category_resets`; 10-minute per-instance cache).
- `app/api/admin/venues/live-trivia-runway/route.ts` — admin-auth GET.
- `components/admin/sections/LiveTriviaInventorySection.tsx` (rewritten) and `QuestionInventoryAlert.tsx` (rewritten;
  links to `/admin/live-trivia-inventory`).
- `tests/lib.live-trivia-runway.test.ts` — 5 cases: math, zero use, hidden/idle venue, 0 left, 90-day repeats.
- Deleted: `app/api/admin/venues/question-inventory/`, `.../question-inventory-by-category/`.

### 5. Facts and traps
- The 117-row summary table lacks a row for a category a venue hasn't touched; the code then uses the category total as
  "left". It normalises categories like `live_trivia_inventory_category` (trim, empty → "Uncategorized").
- Seen slugs not in the active Live bank (retired questions) are ignored.
- `npx tsc --noEmit` shows errors only under stale `.next/types` and `.next/dev/types` (deleted routes). They are
  generated; CI's fresh clone doesn't have them. Don't touch `.next/dev` (Andrew's dev server). Filter with
  `| grep -v '^\.next/'`.
- Running the lib against production: `node --env-file=.env.local --conditions=react-server --import tsx file.ts`
  (copy the file into the repo root first so `@/` resolves, then delete it).

### 6. Verification
Test file passed (5). `npm run lint` clean. `npx tsc --noEmit` clean outside `.next/`. Full `npm run test`: 9,687 passed, 9 failed in 5 contract files
(snatchphrase, crowd-sourced x3, prize-sweep). Cause: ~60 untracked macOS-style duplicates (`lib/snatchphrase 2.ts`,
`app/ask/page 2.tsx`, `.claude/settings 2.json`, ...) appeared in the working tree during the session; the contract
tests scan files and see them. Not from this phase; untracked so CI never sees them. Andrew should delete them
(`find . -name '* 2.*' -not -path './node_modules/*' -not -path './.next/*'`); I did not. Production, read-only: the loader ran and returned the numbers above. Not browser-tested (admin needs a login).

### 7. Open questions
None new. Plan §8 as before.

### 8. First steps for Phase 6
Read CLAUDE.md, SYSTEM_CONTEXT.md §4, the Live Trivia standing rules; read the engine seeding code; write the three
failing tests first (thin category drawn less, reset inside 730 days recorded, rounds stay single-category). Check
whether schedules fix the categories — if so, skip item 1 and say so.
