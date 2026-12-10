# Crowd Sourced: S4 handoff (survey admin and into rounds, 2026-12-05)

## For Andrew

The survey now has an admin page and a way to turn its answers into game rounds.

- **Admin → "Crowd Survey"** (desktop): how full each tranche is and when it should fill, how many rounds are ready
  ("Count rounds"), which link tags brought people, how far the link was passed on, and a button to drop (or restore) a
  junk answerer or a whole link tag. Nothing is ever deleted. When a tranche fills it says "Tranche N is full: add its
  rounds"; then ask an agent to add the survey rounds (it asks you before changing the game).
- **One default for you to check (D108):** only full tranches become rounds. Otherwise the next, part-answered tranche
  would turn into rounds from a handful of people. You can still ask for a tranche early.
- **Live?** The database part is on production (empty tables, nothing public). The admin page isn't: it ships with the
  rest of the survey (S5).
- **Needs you:** nothing now.

## For the next agent

**Update 2026-12-05:** the S4 branch is merged into `feat/crowd-sourced`, on top of S3. Work there; the merge steps in
section 2 are done.

### 1. Next phases and scope
- **S3** (survey page, Sonnet 5.5 / high) was being built in another session while S4 was.
- **Then merge this branch** (section 2), **then CR3** (review of S1–S4, Opus 5.5 / high), then S5.
- Not done in S4 and out of scope: the page (S3), turning the survey on (S5), "where people stop" and other S6 numbers.

### 2. Starting state
- Branch **`feat/crowd-sourced-survey-admin`** (worktree `.claude/worktrees/crowd-sourced-survey-admin`), cut from
  `feat/crowd-sourced` at `1569b340`. **Not merged back, not pushed**, because S3 had uncommitted work in
  `.claude/worktrees/crowd-sourced`.
- **To merge, once S3 is committed:** in that worktree, `git merge feat/crowd-sourced-survey-admin`. Expect to resolve
  `package.json`, `tests/crowd-sourced-originality-contract.test.ts`, `tests/crowd-survey-contract.test.ts` (both phases add
  lines: keep both) and perhaps `docs/crowd-sourced-plan.md` (status lines; if S3 also used **D108**, renumber one). Then
  `npm run test`, `npm run lint`, `npx tsc --noEmit`.
- Migration `supabase/migrations/20261205180000_crowd_survey_admin.sql` **applied to production 2026-12-05**
  (`supabase db push`; the dry run showed only it). Checked read-only: the server's new functions answer empty
  (overview all zero, grouped `{}`, no answers); the public key is refused on all four (42501). The export ran against
  production: 0 answers. No data changed, no env var added.
  Undo: a new migration that drops `crowd_survey_overview`, `crowd_survey_grouped`, `crowd_survey_question_answers`,
  `crowd_survey_set_status` and index `crowd_survey_answers_recent` (no table or row was changed).

### 3. Decisions
- **D108** only full tranches go into rounds; `--tranches=` overrides.
- The export writes a flagged answer as `?` (counted in `total_people`, never an answer) and strips leading `= + - @`
  (a spreadsheet would run them). Columns are packed from the top, so a row is not a person.
- Behaviour choices are listed in plan §13, "S4 as built".
- `build --write` without `--survey` refuses if it would remove or change a round that holds survey answers.

### 4. Files
- `supabase/migrations/20261205180000_crowd_survey_admin.sql`: the four functions and one index.
- `lib/crowdSourced/server/survey.ts`: still the only caller of `crowd_survey_*`; admin reads and the status write added.
- `lib/crowdSourced/server/surveyAdmin.ts`, `app/api/admin/crowd-survey/route.ts`,
  `components/admin/sections/CrowdSurveySection.tsx`; registered in `adminSectionMeta.ts`, `adminSectionComponents.tsx`,
  `AdminShell.tsx` (not on mobile).
- `lib/crowdSourced/server/admin.ts`: `countRoundsInGame`.
- `lib/crowdSourced/survey/progress.ts` (pace, tranche status, "rounds added"), `adminTypes.ts`.
- `lib/crowdSourced/content/survey.ts`, `lib/crowdSourced/server/surveyExport.ts`,
  `scripts/crowd-sourced-survey-export.cjs` (`npm run crowd-sourced:survey-export`),
  `scripts/crowd-sourced-build-boards.cjs` (`--survey`, `--tranches`, the guard).
- Tests: `tests/api.admin.crowd-survey.test.ts`, `tests/scripts.crowd-survey-rounds.test.ts`,
  `scripts/test-crowd-survey-sql.cjs` (now applies both migrations), two contract tests extended.
- Plan §6 has the routine for each full tranche.

### 5. Facts and traps
- Production still has `20261205130000_crowd_sourced_tv.sql` from `feat/crowd-sourced-tv`, not in this branch. Before
  `supabase db push`, bring that one file in with `git show feat/crowd-sourced-tv:<path>`, push, then delete the copy.
- Worktrees have no local env file, so `npm run crowd-sourced:survey-export` fails there. Run it from the main checkout,
  or give node the main checkout's env file with `--env-file`.
- This worktree needed `node_modules` (a link) and `supabase/.temp` (copied), as before.
- Both sessions browser-tested on spare ports; port 3217 was briefly taken. Check a port is free first.

### 6. Verified
- `npm run test`: 9,276 passed, 13 skipped, 1 failed: `tests/scripts.speed-trivia-approved-only.test.ts` timed out at 5 s
  under the full run; it passes alone (15/15) and nothing here touches it. Later edits were copy and one form element;
  the related files were rerun (221 passed). `npm run lint`, `npx tsc --noEmit`, `npm run build` clean.
- Mutation check: dropped people exported, flagged text in answers, a drop that leaves `people`, all tranches built, no
  lost-rounds guard, formulas kept, flagged left out of totals, sheet counts replaced: each fails a test.
- Browser (built app, no env file, every `/api` mocked): the panel loads, counts rounds, opens a tranche and a question,
  confirms and posts a drop; 1280 px and 800 px; no page errors.
- Unverified: the panel against the real routes in a running server with real answers (there are none until S5), and the
  admin queries' speed at 100,000 answers.

### 7. For CR3
- `crowd_survey_overview` walks every respondent (recursive) each time the panel opens: fine at 10,000, time it at 100,000.
- Link tags are public input: a flood of made-up tags is capped to the 100 busiest in the list.
- The admin POST relies on the admin cookie like the other admin routes.

### 8. Open questions for Andrew
- None blocking. D108 is his to change.

### 9. Model
- Sonnet 5.5 / high, as the plan names.
