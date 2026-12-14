# Admin Simplification — Phase 10.1 handoff (F-D1 fuzzy-rule fix)

**For Andrew:** Live Trivia no longer gives points for a wrong number ("5 minutes" when the answer is "10 minutes") or
a one-letter-off 1–2 letter answer ("Sa" or "Tn" for "Sn"). Typos in words are still forgiven. Checked against all 326
Live answers since Sept 1: exactly the 3 wrong answers that had been paid would now be marked wrong, and no right
answer changes. Past points are not taken back (D15). **Not live yet:** committed on branch `feat/admin-grading-gate`,
unpushed; it ships with Batch D, or sooner if you ask. Nothing needs you.

## For the next agent

1. **Next phase:** Phase 11, answer-key audit (plan §6 "Phase 11"; Opus 5.5 / high). Out of scope here: the AI judge
   (Phase 12), re-scoring past answers (D15).
2. **Starting state:** branch `feat/admin-grading-gate`, local only. Commits on top of `main`: Phase 10 (`6df50651`,
   `f0f9049a`) and this phase's commit ("Admin simplification: Phase 10.1 …"). Nothing pushed, no deploy, no migration,
   no data change. The production check below was read-only.
3. **Decisions:** fix as written in plan Phase 10.1 (Andrew's OK, 2026-12-12). One addition: numbers "agree" when equal
   or when one is a four-digit year and the other its two-digit shorthand, because "72 Dolphins" for "1972 Dolphins"
   was already accepted (via fuzzy) and must stay right.
4. **Files:**
   - `lib/liveShowdownGrading.ts`: `numbersAgree()` next to `extractNumericPart()`; new rule **8c** in
     `evaluateWriteInAnswerAgainstTarget` (after the year rule 8b, before rules 9–10): if both sides hold a number
     (first number, `extractNumericPart`) and they don't agree → fail. `isSimilarShortAnswer`: `maxLen <= 2` → false
     unless equal (equal returns true earlier).
   - `tests/lib.live-showdown-acceptable-answers.test.ts`: three new tests (different number, 1–2 character answers,
     typos/shorthands still accepted incl. "72 Dolphins", "Oceans Eleven" for "Ocean's 11", "10 minuts").
   - Callers: only `lib/liveShowdownSubmission.ts` (live grading) and `lib/liveTriviaReview.ts` (admin review trace).
5. **Facts and traps:**
   - "1973 Dolphins" for "1972 Dolphins" was already rejected by rule 8b, so that one assertion passed before the fix
     (the plan said it would fail); the other new assertions failed first, as required.
   - Rule 8c compares only the **first** number in each side. An answer with two numbers where the player gives only
     the second (e.g. "2 inches" for "4 feet 2 inches") now fails; none such in real answers since Sep 1.
   - Scripts that import the grader need `node --conditions=react-server --import tsx`; from a scratchpad script,
     import `@supabase/supabase-js` by its absolute `node_modules/.../dist/index.mjs` path (package resolution is
     relative to the script's folder).
6. **Verified:** `npm run test` (692 files, 9,729 passed), `npm run lint`, `npx tsc --noEmit`. Production
   classification (handoff Phase 10 §6 method; old grader = `git show HEAD:lib/liveShowdownGrading.ts` copied to a
   temporary file, deleted after): 326 answers, 280 graded (46 forfeits / closest-guess / missing skipped), 13 old
   fuzzy-only accepts; old→new flips to wrong: "5 minutes"/"10 minutes", "Sa"/"Sn", "Tn"/"Sn"; flips to right: none.
   Unverified: behaviour on questions written after today (Phase 11's audit should look for keys with numbers).
7. **Open for Andrew:** none for this phase.
8. **First steps for Phase 11:** see `docs/admin-simplification-plan_PHASE_10_HANDOFF.md` §8.
