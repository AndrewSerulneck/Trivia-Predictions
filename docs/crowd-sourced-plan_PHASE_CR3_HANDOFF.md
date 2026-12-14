# Crowd Sourced — CR3 handoff (review of the survey website, S1–S4)

## For Andrew
I reviewed the survey website's back end, page and admin (S1–S4). Nothing is live and nothing was changed except the plan.
It's sound on privacy: nobody sees anyone else's answer, nothing names a person, and only `/ask` was opened. Before the
link goes out (S5), four small fixes, each waiting for your OK:
- **CR3.1** — today one computer could fill the first 50 questions with junk in about 20 minutes. Cap answers per
  internet address at 2,000 a day and new people per address at 60 a day (a busy bar's Wi-Fi still fits). Costs cents.
  Also checks whether Vercel's bot check (BotID) is free; it won't be added without your yes.
- **CR3.2** — if junk does get in, drop everyone who arrived in a time window in one go (today it's one at a time), and
  see arrivals per hour so you can spot it. Needs a database change.
- **CR3.3** — dropping a few spammers could quietly take a finished tranche's rounds out of the game on the next build.
  Fix: rounds already in the game stay unless you say otherwise.
- **CR3.4** — the privacy page says "Nobody else sees what you typed", which isn't quite true (you see answers in admin,
  and popular answers appear in the game). New wording is in the plan. Plus a safety setting for the survey's key.

## For the next agent

### 1. Goal and scope
Do CR3.1–CR3.4 (plan §13, "CR3.1" to "CR3.4"), each only after Andrew's OK. Out of scope: S5 (go live), any change to
the game itself, adding `CROWD_SURVEY_ENABLED` or `CROWD_SURVEY_SECRET` to Vercel.

### 2. Starting state
- Worktree `.claude/worktrees/crowd-sourced`, branch `feat/crowd-sourced`. Reviewed range `d948e39d..c49fca5d`. CR3 adds
  one docs commit (plan + this note). Nothing pushed; batch C ships at the end of S5.
- No data or migrations changed by CR3. Production has S1's and S4's migrations (`20261205160000_crowd_survey.sql`,
  `20261205180000_crowd_survey_admin.sql`); all three survey tables are empty.
- The main checkout (`/Users/andrewserulneck/Documents/Trivia-Predictions`, on `feat/fire-tv-vega`) has untracked copies
  of `docs/crowd-sourced-plan.md`, `docs/crowd-sourced-questions.md` and `data/crowd-sourced/`; they're not the real
  ones. Work in the worktree.

### 3. Decisions
- No new decisions from Andrew yet. CR3.1 changes D101's numbers; record what he accepts as D109.
- Findings F28–F33 (table in plan §13 under CR3). F28–F30 important, F31–F32 nits, F33 unverified.

### 4. Files the fixes touch
- CR3.1: `lib/rateLimit.ts` (`SIGNUP_RATE_LIMITS`, the `crowdSurvey*` buckets), `lib/crowdSourced/server/surveyService.ts`
  (`answerSurvey`, `limited`), `tests/api.ask.test.ts`.
- CR3.2: new migration; `lib/crowdSourced/server/survey.ts` (`writeSurveyStatus` beside a new window call),
  `lib/crowdSourced/server/surveyAdmin.ts`, `app/api/admin/crowd-survey/route.ts`,
  `components/admin/sections/CrowdSurveySection.tsx`, `lib/crowdSourced/survey/adminTypes.ts`,
  `scripts/test-crowd-survey-sql.cjs`, `tests/api.admin.crowd-survey.test.ts`.
- CR3.3: `scripts/crowd-sourced-build-boards.cjs` (`withSurvey`, the `lost` guard), `lib/crowdSourced/content/survey.ts`
  (`fromSurvey`), `tests/scripts.crowd-survey-rounds.test.ts`.
- CR3.4: `app/privacy/page.tsx`, `lib/crowdSourced/server/surveyHttp.ts` (`secret()`).

### 5. Facts and traps
- `answerSurvey` deliberately had no address limit (D101): the S1 agent wanted to avoid a limiter row per answer. That
  row costs cents at this scale; the per-person database limits don't stop new people.
- Every real person arriving by a friend's link has no `source` (the share link carries only `r`), so "drop no tag" is
  not a safe flood tool.
- The limiter (`lib/rateLimit.ts`) fails closed and stores salted address hashes in `signup_attempts`, pruned after 24 h
  by `app/api/cron/signup-sweep`.
- `node_modules` in the worktree is a link to the main checkout's; `supabase/.temp` is copied there for the CLI.
- If `supabase db push` refuses over `20261205130000_crowd_sourced_tv.sql` (another branch's, already on production),
  copy it in from `feat/crowd-sourced-tv` for the push and delete it after, as S1 did. Never `migration repair`.

### 6. Build and test
- Survey tests: `npx vitest run tests/api.ask.test.ts tests/crowd-survey-contract.test.ts
  tests/lib.crowdSourced.survey-pick.test.ts tests/lib.crowdSourced.survey-questions.test.ts
  tests/api.admin.crowd-survey.test.ts tests/scripts.crowd-survey-rounds.test.ts tests/components.ask.test.ts
  tests/proxy.behavior.test.ts` — 128 passed on 2026-12-05. SQL: `npm run test:crowd-survey-sql`.
- Full proof per phase: `npm run test`, `npm run lint`, `npx tsc --noEmit` (not at the same time as a build).
- Verified by reading code: F28's numbers (no limiter in `answerSurvey`; 150 starts/day × 200 answers/person), F30
  (`used` keeps only full tranches; `lost` is skipped with `--survey`). Not run as a live attack.

### 7. Open questions for Andrew
- OK for CR3.1–CR3.4? Are 2,000 answers and 60 new people per address per day right for a bar's Wi-Fi?
- After CR3.1 reports BotID's price: add its free check to `start`, or not?

### 8. First steps
CR3.1 (Sonnet 5.5 / high) once he says OK: read plan §13 CR3.1, write the three failing tests, then the two edits.
CR3.2 (Opus 5.5 / high), CR3.3 (Opus 5.5 / medium), CR3.4 (Haiku 5.5 / low) are independent and can follow in any order
on the same branch. Then S5.
