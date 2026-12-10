Done: if bots flood the survey, you can now drop everyone who arrived in a time window in one go, and see arrivals per
hour to spot when the flood began. One database change, applied to production and checked; it changed no data. The
code is committed on `feat/crowd-sourced`, not pushed or live (the survey is still switched off). Needs you: OK for
CR3.3 and CR3.4. The BotID question from CR3.1 is still open.

## For Andrew
- **Where:** admin → "Crowd Survey" → **Arrivals per hour** (last 48 hours, newest first). A flood shows as a long bar.
  Tap that hour: From and To fill with it. Widen them if the flood ran longer, pick **Tag** (Any, No tag, or one tag),
  press **Drop**. It says how many people arrived then and asks before changing anything ("28 people arrived then.
  Drop them?"). **Restore** undoes it the same way. Nothing is ever deleted.
- At most 7 days at once. The start time is included, the end time is not.
- **Cost:** none to speak of. Only you trigger it from admin; the overview makes one more small read, limited to the last 48
  hours' arrivals.

## For the next agent

### 1. Next
CR3.3 (plan §13, Opus 5.5 / medium, needs Andrew's OK): a tranche already in the game stays in the build (F30), in
`scripts/crowd-sourced-build-boards.cjs`, no migration. CR3.4 (Haiku 5.5 / low): privacy words and the survey key.
Both are independent of CR3.2. Out of scope: S5 (go live), adding `CROWD_SURVEY_ENABLED` or `CROWD_SURVEY_SECRET` to
Vercel, BotID (waiting on Andrew).

### 2. State
- Worktree `.claude/worktrees/crowd-sourced`, branch `feat/crowd-sourced`. CR3.2 is one commit on top of `69f5557d`
  (CR3.1). Nothing pushed or deployed; batch C ships at the end of S5.
- **Production database:** `20261205200000_crowd_survey_window.sql` applied 2026-12-05. It adds the index
  `crowd_survey_respondents_created_at` and two functions. No row changed. Undo (only if ever needed): `drop function
  public.crowd_survey_set_status_window(text, timestamptz, timestamptz, text, boolean, boolean); drop function
  public.crowd_survey_arrivals(integer); drop index public.crowd_survey_respondents_created_at;` as a new migration.
- No env change, no data change.

### 3. Decisions
- Built on Andrew's "Execute Phase CR3.2 … You have my OK." (2026-12-05). No new D-number: everything below follows
  the plan's CR3.2 steps.
- Choices made here: `matched` is a count, not a boolean; the window is `[from, to)`; leaving `source` out means any
  tag (the panel's default "Any"); arrivals are whole UTC hours, oldest first from the database, newest first on screen,
  and empty hours are left out; `crowd_survey_arrivals` clamps `p_hours` to 1–168.
- Safety: `parseStatusChange` now refuses any body with `from`, `to` or `preview`, and `parseWindowChange` refuses one
  with `code`. Before this, `{ status: "dropped", source: "bar", preview: true }` would really have dropped the whole tag
  (a test pins it).

### 4. Files
- `supabase/migrations/20261205200000_crowd_survey_window.sql`: `crowd_survey_set_status_window` (copy of
  `crowd_survey_set_status`'s row lock and `people` difference; dry run counts only; refuses a bad status, a missing or
  backwards window, or more than 7 days) and `crowd_survey_arrivals`. Both SECURITY DEFINER, `service_role` only.
  `crowd_survey_set_status` and `crowd_survey_overview` are unchanged.
- `lib/crowdSourced/server/survey.ts`: `writeSurveyWindowStatus`, `readSurveyArrivals` (still the only file naming
  `crowd_survey_*`).
- `lib/crowdSourced/server/surveyAdmin.ts`: `parseWindowChange`, `changeSurveyWindow` (logs real changes, not
  previews), overview gains `arrivals`.
- `app/api/admin/crowd-survey/route.ts`: POST tries a window first, then one person / one tag.
- `lib/crowdSourced/survey/adminTypes.ts`: `SurveyArrivalHour`, `SurveyWindowChange`, `SurveyWindowResult`,
  `SurveyOverview.arrivals`. `lib/crowdSourced/survey/rules.ts`: `windowMaxDays: 7`, `arrivalsHours: 48`.
- `components/admin/sections/CrowdSurveySection.tsx`: Arrivals per hour (bars quantised to 12 static width classes,
  Tailwind only), the From/To/Tag group (`aria-label="By arrival time"`), Drop/Restore with count first, a status line
  ("Dropped 28."). The old one-person/tag reload logic moved into `refresh()`.
- Tests: `scripts/test-crowd-survey-sql.cjs` (`windowChecks`), `tests/api.admin.crowd-survey.test.ts` (4 new),
  `tests/components.crowd-survey-section.test.ts` (new), `tests/crowd-survey-contract.test.ts` (covers the new
  migration).

### 5. Facts and traps
- **Production has a migration this branch lacks:** `20261205130000_crowd_sourced_tv.sql` (branch
  `feat/crowd-sourced-tv`, worktree `.claude/worktrees/crowd-sourced-tv`, already applied). `supabase db push` refuses
  until it's present locally. I copied it in for the push and removed it afterwards; do the same, never `migration
  repair`.
- PGlite is one connection, so "an answer landing during the drop" is tested only in sequence (before, racing via
  `Promise.all`, after). The real guarantee is the respondent row lock plus counting in a later statement, exactly as
  in `crowd_survey_set_status` (which CR3 reviewed).
- The SQL test pins its clock to ten past a whole hour before the window checks, so hour buckets can't split on the
  wall clock. Keep that if you add checks there.
- `.env.local` reads through `node --env-file=/Users/andrewserulneck/Documents/Trivia-Predictions/.env.local`, with
  `NODE_PATH` set to the worktree's `node_modules` for scripts outside the repo. Listing its names is denied by a hook.

### 6. Verified
- Each new test failed before the code: the SQL checks (function missing), 3 of the 4 route tests (including the
  preview-as-tag-drop hazard). Then `npm run test` 9,322 passed, 13 skipped; `npm run lint` and `npx tsc --noEmit`
  clean.
- `supabase migration list` and `db push --dry-run` showed only this file (with the TV file copied in). Applied.
- Production, read-only (service role and anon key): `crowd_survey_arrivals(48)` → 0 hours; a 7-day dry run →
  `{ matched: 0, changed: 0 }`; an 8-day window refused; anon gets 42501 on both functions; 0 people in the survey.
- Not verified: the panel in a real browser (jsdom only: list, tap-to-fill, preview → confirm → act); the drop at
  large volume (expected fine: one statement over at most a week of arrivals, by index).

### 7. Open for Andrew
OK for CR3.3 and CR3.4? BotID Basic (free): yes or no? (from CR3.1)

### 8. First steps for CR3.3
Read plan §13 "CR3.3" and F30, then `scripts/crowd-sourced-build-boards.cjs` around `withSurvey` / `used` and the
`lost` guard. Write the failing test in `tests/scripts.crowd-survey-rounds.test.ts` first. Model: Opus 5.5 / medium.
