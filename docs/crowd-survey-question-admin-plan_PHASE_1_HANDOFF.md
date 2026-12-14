# Phase 1 handoff — Andrew's question edits (2026-12-11)

**For Andrew:** your question edits are on the live survey: 25 reworded, 29 switched off, 943 asked. You approved four
extra fixes: "steal" → "take" (cs-117, cs-144), two typos (cs-120, cs-182), and cs-142 moved to the first batch (now 45).

**For the next agent (Phase 2):** start `feat/crowd-survey-question-admin` from `origin/main` once this PR is merged.
Changed: `data/crowd-sourced/starter-questions.csv`, `survey-questions.json`, `docs/crowd-sourced-questions.md` (now lists
switched-off questions last), both plan docs (D110–D115). Verified: `npm run test`, `npm run lint`, `npx tsc --noEmit`,
`npm run crowd-sourced:build`. No rows were deleted, so Phase 2's orphan step (2.3) should find nothing; 29 rows are
`ask = no`, and some of them have answers, which the seed must keep. Production at 2026-12-11 (read-only): 3 respondents,
102 answers, no published game rounds in `data/` (no `boards.json`). "steal" is banned in question text by
`tests/crowd-sourced-originality-contract.test.ts`; Phase 3's shared validator needs the same list.
