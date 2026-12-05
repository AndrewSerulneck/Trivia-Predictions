# Crowd Sourced: S1 handoff (survey back end, 2026-12-05)

## For Andrew

The survey page's back end is built: it serves questions from your sheet (only the open tranche, in a different order for
each person), saves each answer, and tells the person only how many gave the same answer. Nobody can reach it yet: it sits
behind its own switch, `CROWD_SURVEY_ENABLED`, which isn't set anywhere. The database tables it needs are **live on
production** (empty; the public can't read them). Your sheet has the new `ask` column (all blank = ask every question);
put `no` in it to stop asking one. Nothing needs you for S1. Still waiting on you: your read of the questions (S0) and your
keep/change/cut on the S2 mockups.

## For the next agent

### 1. Next phases and scope
- **S3** (page, Sonnet 5.5 / high) needs S2 approved by Andrew. **S4** (admin and into rounds, Sonnet 5.5 / high) needs
  only S1 and can start now. S0 step 2 (Sonnet 5.5 / low) waits on Andrew's "questions are final".
- Out of scope for S1 and not done: the page itself (`app/ask/page.tsx`, S3), admin, export and `--survey` build (S4),
  turning the switch on (S5).

### 2. Starting state
- Branch `feat/crowd-sourced-survey`, worktree `.claude/worktrees/crowd-sourced-survey`. It was cut from
  `feat/crowd-sourced` at `1309391b` and has `feat/crowd-sourced` merged in (S0 step 0 `d948e39d`, S2 `cec596ac`). Two
  commits of mine on top: the S1 code, then the `ask` column + republished question file + docs. **Not pushed.** Merge it
  into `feat/crowd-sourced` (fast-forward is possible if nothing new landed there) before S3/S4 start, or branch from it.
- Migration `supabase/migrations/20261205160000_crowd_survey.sql` **applied to production 2026-12-05** with
  `supabase db push`. Checked read-only after: three tables exist with 0 rows; the server's `crowd_survey_counts()` returns
  `{}`; the anon key is refused on all three tables and on `crowd_survey_counts` and `crowd_survey_start` (42501).
  Undo (only if nothing has been collected): a new migration that drops the three functions and three tables, as the file's
  header says.
- No data changed. No env var added. `CROWD_SURVEY_ENABLED` is not in Vercel (S5 adds it).

### 3. Decisions (recorded in the plan as D101–D104)
- **D101** rate limits by address: new people 10/min and 150/day, "10 more" 20/min; **no address limit on answers** (one
  person: 1.5 s gap, 30/min, 200/day, enforced inside `crowd_survey_answer`). Looser than the plan's draft (5 starts and 30
  answers a minute) because a bar's guests share one Wi-Fi address. Buckets live in `lib/rateLimit.ts`
  (`crowdSurveyStartIp`, `crowdSurveyStartIpDay`, `crowdSurveyNextIp`), like every other public route's.
- **D102** a refused answer (too soon, or honeypot) gets `{ ok: true }` without counts; counts only ever come with a saved
  answer, and a repeat returns the first answer's counts, so nobody can probe what others said.
- **D103** the served questions are a signed `sitting` token (HMAC with `SESSION_SECRET`, bound to the person, 24 h), not
  a database row.
- **D104** with two tranches open, the lower one takes up to 5 places per sitting, first; a sitting is chosen then ordered
  (standard first), so a tranche ending in spicy questions still fills. Without this the simulation showed tranche 1 stuck
  at 99 on its spicy questions.
- Kept from the plan: weight `(100 − people)²` (a cube was barely tighter: spread 17 vs 20 at half full).
- **BotID not added.** I didn't check its current price; the defences are the honeypot, the timing checks and the limits.
  CR3 should decide whether it's needed, reading the current price first.

### 4. Files
- `lib/crowdSourced/survey/rules.ts` — every survey number. `pick.ts` — `openTranches`, `pickSitting` (pure, seeded).
  `questions.ts` — `surveyQuestionsFromSheet` (reads `ask`/`tranche` by name; blank tranche = the highest used; leaves out
  `ask = no`, retired ids and the practice question), `serializeSurveyQuestions`.
- `scripts/crowd-sourced-survey-questions.cjs` → `npm run crowd-sourced:survey-questions` (`--check` to verify only). Writes
  `data/crowd-sourced/survey-questions.json` (id, question, style, tranche; 972 now, tranches 1–11).
- `lib/crowdSourced/server/survey.ts` — the only DB access (`findRespondent`, `saveAnswer`, `readSurveyCounts` with a 60 s
  per-instance cache) and the only importer of the JSON. `surveyHttp.ts` — cookie `tp_ask`, `respondentHash` (HMAC of the
  cookie), `signSitting`/`readSitting`, input cleaners, `handleSurvey` (switch, JSON only, 503 on store failure; fails
  closed without `SESSION_SECRET` in production). `surveyService.ts` — `startSurvey`, `answerSurvey`, `nextSurvey`.
- `app/api/ask/{start,answer,next}/route.ts` — thin. `app/ask/layout.tsx` — `noindex`, `notFound()` while off.
- `lib/crowdSourced/flags.ts` — `isCrowdSurveyEnabled()`. `proxy.ts` (`/ask` public), `lib/domainSplit.ts` (`/ask`
  neutral: served on either host, never bounced), `lib/playerRuntimePaths.ts` (`/ask` gets no ads or player runtime).
- `app/privacy/page.tsx` — "Survey page" section, shown only while the switch is on; `LEGAL_LAST_UPDATED` → December 5, 2026.
- Sheet: `ask` column added right after `tranche`, all blank (`npm run crowd-sourced:build` output byte-identical before
  and after).
- API shapes for S3: plan §13, "S1 as built".

### 5. Facts and traps
- **Production has `20261205130000_crowd_sourced_tv.sql` from `feat/crowd-sourced-tv`** (another agent, applied today), not
  in this branch. `supabase db push` refuses until that file is present locally. I copied it in from that branch
  (`git show feat/crowd-sourced-tv:supabase/migrations/20261205130000_crowd_sourced_tv.sql`), pushed, and deleted the copy.
  Never `migration repair` it.
- The worktree needs `node_modules` (a link to the main checkout's, as other worktrees have) and `supabase/.temp` (copied
  from the main checkout; gitignored) for the CLI. Both are in place here.
- `signup_attempts` rows are pruned after 24 h by the hourly sweep, so the 150/day bucket works.
- The content contract now allows exactly one importer under `data/crowd-sourced/`: `lib/crowdSourced/server/survey.ts`.
- The engine-purity contract (originality test) now includes `survey/rules.ts` and `survey/pick.ts`.
- A spicy share above 30% in a tranche fills its spicy questions slower (3 per sitting cap); the D104 ordering and the
  weights catch them up. Tranche 1 is 15 of 50.
- The picker's counts may be up to a minute old per server instance, so a question can pass 100 by a few. Harmless.

### 6. How to build, run and test
- `npx vitest run tests/api.ask.test.ts tests/crowd-survey-contract.test.ts tests/lib.crowdSourced.survey-*.ts` (50 tests;
  real routes on the real SQL in PGlite). `npm run test:crowd-survey-sql` (the migration alone).
- Full suite: 9,255 passed, 13 skipped. `npx tsc --noEmit` clean. `npm run lint` clean.
- Mutation check: removing the served-time check, the honeypot, the served-id check, the flag, the spicy reordering, the
  straggler slots, the counts cache or the start limit each fails a test.
- Unverified: the routes in a running Next server and on Vercel (the switch is off; S5 opens the live URL). The `Secure`
  cookie flag only applies in production builds.

### 7. Open questions for Andrew
- None for S1. The defaults in D101 are his to change.

### 8. Recommended first steps
- S4 (can start now, Sonnet 5.5 / high): merge this branch into `feat/crowd-sourced` first; read plan §13 S4 and "S1 as
  built"; add its own migration for paged admin reads (never a whole-table read).
- S3 (after Andrew approves S2, Sonnet 5.5 / high): build `app/ask/page.tsx` under the existing `app/ask/layout.tsx`, using
  the API shapes in "S1 as built"; send the page's `?s=`/`?r=` as `s`/`r` to `start`.
