# Crowd Sourced — S7.2 handoff (2026-12-13)

**For Andrew:** the database behind `/ask` no longer counts how many people gave the same answer, so no count can reach
the page again by accident, and each answer does two fewer reads. It is a database change written and tested on this
computer, **not applied and not pushed**: S7.3 ships the page and this change together, then applies it. Nothing needed
from you until S7.3, when you try `/ask` on your phone.

## For the next agent (S7.3)

**Goal:** ship S7.1 + S7.2. Steps: `docs/crowd-sourced-plan.md` §13 "S7.3". Model / effort: Sonnet 5.5 / low.

**State:** branch `feat/ask-no-counts` (from `main` at `524a7fa8`), three local commits (plan, S7.1, S7.2), **not pushed**.
Migration `supabase/migrations/20261213200512_crowd_survey_answer_no_counts.sql` is **not applied**: on 2026-12-13
`supabase migration list` showed it as the only local-only migration and `supabase db push --dry-run` would push only it.
No data, env or deploy change.

**Order matters:** merge and wait for Vercel's production deploy to be Ready, then `supabase db push`. (Either order is
safe: today's live route would just show a quoted answer with no count for a few minutes if the migration went first.)

**What the migration does:** `create or replace function public.crowd_survey_answer(...)`, identical 9-argument signature,
body copied from `20261211163736_crowd_survey_questions.sql`; only change: a saved answer returns `{status: "saved"}`, a
repeat `{status: "repeat"}` (no `same` / `total`, no `count(*)`), and the unused `v_normalized` is gone. Skips, limits,
`too_fast`, `unknown`, `unknown_question`, locks and `crowd_survey_progress.people` are unchanged. Same `revoke all …
from public, anon, authenticated` / `grant execute … to service_role`. No table, row or index change. **Undo:** re-run
`crowd_survey_answer` and its revoke / grant from `20261211163736_crowd_survey_questions.sql`.

**Changed files:**
- `supabase/migrations/20261213200512_crowd_survey_answer_no_counts.sql` (new).
- `scripts/test-crowd-survey-sql.cjs`: applies the new migration in `setup`; expects `{ status: "saved" }` /
  `{ status: "repeat" }`; every `answer(...)` reply is asserted to carry no `same` / `total`; the "two at once" check
  now counts `crowd_survey_answers` rows for `cs-206` (2) plus `people`. `tests/api.ask.test.ts` and
  `tests/lib.crowdSourced.survey-status.test.ts` reuse `setup`, so they run on the new function too.
- `tests/crowd-survey-contract.test.ts`: new test — the latest migration defining `crowd_survey_answer` has no
  `'same'` / `'total'` / `count(*)::integer` in its body and keeps the revoke / grant; the new migration joins the
  "nothing for the browser" scan.
- `lib/crowdSourced/server/survey.ts`: `SavedAnswer` drops `same` / `total`.
- `docs/crowd-sourced-plan.md`: status line, S7.2 row, "S7.2 as built".

**Verified:** the changed SQL test failed before the migration had a body (`[ 'same', 'total' ]` in a reply) and passes
after; the new contract check matches the old body and not the new one. `npm run test:crowd-survey-sql` passes; the six
related Vitest files pass (183 tests); full `npm run test`: 700 files, 9,834 passed, 13 skipped, 0 failed; `npm run lint`
and `npx tsc --noEmit` clean. Diff of the
function body against `20261211163736` is only the lines described above.

**Unverified:** production's live `crowd_survey_answer` was not read (no write-free SQL path from here); nothing after
`20261211163736` redefines it in the repo, and `migration list` shows every earlier migration applied.

**S7.3 check after `db push` (no writes):** `select pg_get_functiondef('public.crowd_survey_answer(text,text,text,text,boolean,boolean,integer,integer,integer)'::regprocedure)`
has no `count(*)::integer`, and `has_function_privilege('anon', '<same signature>', 'execute')` is false.

**Traps:** run the long `npm run test` in the background (it was OOM-killed once in the foreground in S7.1). The Supabase
CLI prints an update notice (v3.6.0 available; v2.116.0 installed) — harmless.

**Next steps:** S7.3 step 1, push `feat/ask-no-counts` and open one PR.
