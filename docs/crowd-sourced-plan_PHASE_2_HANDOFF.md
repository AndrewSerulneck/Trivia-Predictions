# Crowd Sourced: Phase 2 handoff (done, 2026-11-30)

## For Andrew

Your survey answers can now be turned into playable boards. There are no boards yet because there are no answers: 0 of
the 40 needed to launch. Nothing is live or pushed, no database or setting changed, and no AI was called.

- **When you have answers:** type counts into `data/crowd-sourced/starter-questions.csv`, or send raw answers in any
  form. Plan §6 "From answers to boards" has the steps. An agent can run them; you read the boards before publishing.
- **The word list** removes only unmistakable words. Everything else is yours to judge when you read the boards.
- **Questions and scoring** are unchanged, as you asked (D26, D27). I read "keep these for now" as: the current 100
  stay, none of the 40 new ones are added yet. If you meant add the 40, say so; it's a few minutes.

Needs you now: nothing. Phase 4 will ask before touching the live database.

## For the next agent

### 1. Next: Phase 4, database, live sync, API (plan §11; Opus 5.5 / high)
Needs 2 and 3, both done. It has a migration: `supabase db push` always asks Andrew first. Out of scope: the judge
(Phase 5), any UI (6 onward), writing survey answers (never, D9), question or scoring changes (D26, D27).

### 2. Starting state
Worktree `.claude/worktrees/crowd-sourced`, branch `feat/crowd-sourced`. Local commits, oldest first: Phase 0
`3b4be6e6`, Phase 3 `8146107a`, then this phase's commit. None pushed; no PR (Batch A pushes once, after CR1). No
migration, env var, flag, deploy or data change. The main checkout still holds stale untracked copies of the plan and
sheet (Phase 0 handoff §2). Leave them.

### 3. Decisions
Plan §2: D26 (questions later), D27 (scoring stays until testing), D28 (pipeline details).

### 4. Files
- `scripts/crowd-sourced-build-boards.cjs`: file reading and writing only; header lists flags. npm scripts
  `crowd-sourced:build`, `:status`, `:suggest`. Runs with `--import tsx`.
- `lib/crowdSourced/content/` (pure except `suggest.ts`):
  - `normalize.ts`: `normalizeAnswer` (comparison key), `tidyAnswer`.
  - `contentLine.ts`: `checkContent(text)` → `ok` / `review` / `blocked`.
  - `csv.ts`: `parseCsv`, `formatCsv`.
  - `boards.ts`: `readSheet`, `buildBoards`, `serializeBoards`, `boardChanges`, `statusText`, `PublishedBoard`.
  - `groupings.ts`: `parseGroupings`, `groupAnswers`, the AI prompt, schema, `proposalsFrom`, `addProposals`.
  - `raw.ts`: `readRawList`, `readRawTable`, `mergeRaw`, `proposeSheet`.
  - `suggest.ts`: `suggestPlan`, `runSuggestions` (`gpt-6-luna` through `lib/openai/responses.cjs`).
- Tests: `tests/scripts.crowd-sourced-boards.test.ts`, `tests/crowd-sourced-content-contract.test.ts`, fixtures in
  `tests/fixtures/crowd-sourced/` (all made up).
- Changed: `tests/crowd-sourced-originality-contract.test.ts` now reads only the question and topic in data files,
  because a collected answer may use any word; `.gitignore` (raw folder, proposed sheet); `package.json`.

### 5. Facts and traps
- `data/crowd-sourced/boards.json` and `groupings.json` **don't exist yet**. Phase 4's `--import` must treat a missing or
  empty file as "nothing to do", never as "deactivate every board". Test it with fixture boards.
- `boards.json` is an array of `Board` plus `sources` (a string). `collected_on` stays in the sheet.
- Answer ids are ranks (`a1` is the most popular), so a rebuild can move an id to another answer. Key anything stored
  about a board's answers on the board's hash (plan Phase 5 step 4), and keep each game's own copy of its boards (the
  engine state already does).
- Ids are in rank order: never send an unrevealed answer's id to a phone (`view.ts` is still the only builder).
- Phase 5: match with `normalizeAnswer` on labels and aliases first. It folds only simple plurals and a leading article;
  misses like "taxis"/"taxi" or "hotdog"/"hot dog" are left to aliases, typo matching and the AI.
- Phase 5: only `blocked` hides player text. `review` words are innocent often enough that they must not. The list
  doesn't catch disguised spellings.
- A raw cell holding two answers ("pizza, wings") counts as one answer from one person.
- `npm run crowd-sourced:suggest` needs `.env.local`, which this worktree doesn't have. From here:
  `node --env-file=../../../.env.local --import tsx scripts/crowd-sourced-build-boards.cjs --suggest …`.
- Suggestion spend is printed, not logged to `llm_usage_logs` (cents per run, run by hand; no database write).
- Worktree `node_modules/server-only` link: Phase 0 handoff §6.

### 6. Verified / not verified
- `npm run test`: 626 files passed, 1 skipped; 8,253 tests passed, 13 skipped. `npm run lint` and `npx tsc --noEmit` pass.
- End to end on a scratch copy of the real sheet with fake answers: raw export → proposed sheet → publish 12 boards →
  `selectBoards` dealt a game and the engine started it. The repo's sheet was unchanged.
- Cost: nothing recurring. Suggestions for all 100 questions are estimated well under $0.25 (the default cap).
- Not done: **no live `--suggest` call** (paid; tested with a fake reply), no real survey answers, no browser check (no
  page yet; `/verify`'s browser steps don't apply), and the sheet hasn't been saved from Excel or Numbers and re-read
  (the reader handles byte-order marks, CRLF and quotes, tested with made-up files).

### 7. Open for Andrew
Plan §10: game nights, counsel (optional). Later: scoring and questions.

### 8. First steps for Phase 4
Read `SYSTEM_CONTEXT.md`, plan §7 and §11 Phase 4, the Phase 3 handoff §5 "contract with the engine", this note, and
`supabase/SECURE_TABLE_MIGRATION_CHECKLIST.md`.
