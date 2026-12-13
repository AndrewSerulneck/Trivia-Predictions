# Admin simplification: Phase 11 handoff (answer-key audit), with 11.1 and the Crowd Survey fix

## Reported at once (CLAUDE.md: wrong points)

- **F-D2 / F-D3: the Live grader gave points for wrong answers.** "Iraq" scored for "Syria" through the region alias
  table, "Mount Etna" for "Mount Vesuvius", and a bare "New" for "New York" through the word-subset rule. **Fixed in
  Phase 11.1** (commit `b61d38f3`), **not live** until Batch D merges. A re-grade of all 300 real answers since
  2026-09-01 with the old grader and the new one: 0 changed.
- **Crowd Survey admin was broken in production.** Add, Edit and Delete all failed with "Couldn't reach the database."
  Production refuses an UPDATE with no WHERE (code 21000), and the three functions updated the one-row meta table
  without one. **Fixed LIVE 2026-12-12** with migration `supabase/migrations/20261212145846_crowd_survey_meta_where.sql`
  (commit `ea2b24be`), checked read-only on production afterwards. Undo: re-apply the previous definitions from
  `supabase/migrations/` (not wanted, because they are the broken ones).

## Summary for Andrew

- 509 extra correct forms were added to 459 Live questions, for example "MJ" for Michael Jackson, state codes on the
  map questions and "CO2" for carbon dioxide. Each one was proposed by one AI call and agreed by a second. Cost $1.99.
  They reach the game when Batch D ships.
- **Needs you:** `docs/live-trivia-answer-audit-2026-12.md`.
  - 114 questions where the AI thinks the stored answer is wrong. Example: "Nobel Prize-winning James Joyce" (Joyce
    never won a Nobel).
  - 193 more where it's unsure.
  - 172 that may have two right answers.
  - 29 near-duplicate pairs: retiring one needs your OK (§8 Q2).
  - Nothing was changed for any of these.
- Not live yet: the keys, the grader fix and the audit script. All are on `feat/admin-grading-gate`, unpushed. The
  Crowd Survey fix is live.

## For the next agent (Phase 12: AI judge in Live grading, flag off)

1. **Scope:** plan `docs/admin-simplification-plan.md` §6 "Phase 12". Step 2 now also sends `word_subset`-only
   matches to the judge (added in 11.1). Out of scope: changing any key that the report flags. That needs Andrew.
2. **Starting state:**
   - Branch `feat/admin-grading-gate`. Unpushed commits: Phases 10, 10.1, the Crowd Survey fix `ea2b24be`, 11.1
     `b61d38f3`, and the Phase 11 commit, which follows this note.
   - Migration `20261212145846` is **applied to production but exists only on this branch**. `supabase migration list`
     on other branches shows it as remote-only until Batch D merges. That is expected; don't repair it.
   - JSON keys changed in 8 files under `data/live-trivia/categories/`. They reach `trivia_questions.options` through
     `.github/workflows/sync-live-trivia.yml` on merge to main, which upserts `options` on existing slugs (checked).
     No database change was made for Phase 11.
3. **Decisions:**
   - D14: a form is added only when both checks agree.
   - A form is held, never added, if the word-subset rule would then credit a shorter answer. 871 were held, and the
     judge covers them.
   - Picture questions are skipped for twin detection.
   - Andrew, 2026-12-12: "Fix both now" (F-D2, F-D3).
4. **Files:**
   - `lib/liveTriviaAnswerAudit.ts`: config `ANSWER_AUDIT`, `screenForm`, `wideningForms`, prompts and schemas,
     `findTwins`, and `appendAcceptableAnswers`, a text insert that is then checked with a deep-equal.
   - `scripts/live-trivia-answer-audit.cjs`: free dry run, `--run`, which resumes from the ledger
     `data/live-trivia/answer-audit-2026-12.jsonl`, and `--apply`. `--apply` can be re-run safely and rewrites the
     report from the ledger.
   - `tests/lib.liveTriviaAnswerAudit.test.ts`.
   - Feature `live_answer_audit` is registered in `lib/openai/ledger.cjs` and `lib/llmCostTracker.ts`.
   - 11.1 changes: `lib/liveShowdownGrading.ts` (`aliasForm`, `isWholeAlias`, the generic-only subset guard and
     extra `GENERIC_TOKENS`) and `tests/lib.live-showdown-acceptable-answers.test.ts`.
   - `tests/migration-update-where-contract.test.ts`: from `20261212145846` on, every UPDATE and DELETE needs a WHERE.
   - Plan §9 has a new standing rule: Live keys change only through the audit or by Andrew.
5. **Traps:**
   - Production's safeupdate also applies inside rpc functions.
   - `screenForm` returns `invalid` for a form already exactly in the key.
   - Vercel runtime logs only go back about 24 hours on Pro.
   - The near-duplicate count fell from 38 to 29 after the apply, because both keys now match.
6. **Checks:** `npm run test` (9,750 pass), `npm run lint` clean, `npx tsc --noEmit` clean, and
   `npm run live-trivia:check` passes. The audit tests pass (14).
7. **Open:** the report sections above, and §8 Q6 (five borderline answers).
8. **First steps:**
   - Read plan Phase 12 and `lib/liveShowdownGrading.ts`.
   - Wire the judge behind the flag, defaulting off.
   - Use Opus 5.5 / high.
