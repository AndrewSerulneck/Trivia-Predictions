# Crowd Sourced — Phase CR3.4 handoff (privacy words and survey key, F31 + F32)

## For the developer
Done. The privacy page no longer says "Nobody else sees what you typed" (that was untrue: Hightop's admin reads every
answer). The survey now has its own key setting, `CROWD_SURVEY_SECRET`, which falls back to today's key, so nothing
changes until you choose to set it. Not live: the survey is still switched off (`CROWD_SURVEY_ENABLED` unset). Nothing
needed from you for this phase. Next is S5 (sharing kit and go live), which needs your OK.

## For the next agent
**Goal of this phase:** F31 wording on `app/privacy/page.tsx`; F32 key fallback in `lib/crowdSourced/server/surveyHttp.ts`.
**Out of scope:** S5 (going live), adding `CROWD_SURVEY_SECRET` to Vercel (deliberately not done: the fallback keeps
hashes unchanged).

**Starting state:** worktree `.claude/worktrees/crowd-sourced`, branch `feat/crowd-sourced`. Committed locally, not pushed
(batch C ships with S5). No migration.

**Decisions:** privacy copy per plan §CR3.4 (wording: "Other visitors never see what you typed…"). Key order:
`CROWD_SURVEY_SECRET` first, then `SESSION_SECRET`. A blank `CROWD_SURVEY_SECRET` counts as unset.

**Files:**
- `app/privacy/page.tsx` (~line 78): sentence reworded.
- `lib/crowdSourced/server/surveyHttp.ts`: `secret()` renamed to exported `surveySecret(env = process.env)`; the 503 log
  line names both variables. The dev fallback key is unchanged.
- `tests/crowd-survey-secret.test.ts` (new): checks the order and the blank-value fallback.
- `docs/crowd-sourced-plan.md`: status lines and CR3.4 row marked done.

**Verified:** `npx tsc --noEmit` clean; `npx eslint` clean on changed files; `npm run test` 661 files / 9326 tests passed,
13 skipped, exit 0 (log: `/private/tmp/claude-501/cr34-test.log`).

**Open for the developer:** before S5, add a rule to the S5 runbook (§6 of the plan): never change the survey key while
the survey runs. Still to do in S5, not here: the privacy text is in the page but `LEGAL_LAST_UPDATED` stays as is (not
yet live).

**Next step:** S5 once Andrew OKs it. Model/effort per plan: Sonnet 5.5 / medium.
