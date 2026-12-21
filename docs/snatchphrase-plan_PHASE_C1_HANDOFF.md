# Snatchphrase — Phase C1 handoff (puzzle content)

Written 2026-12-07 by Claude Sonnet 5.5; puzzles written and graded by Codex (`gpt-6-astra`, effort medium).

## Summary for Andrew

400 puzzles are written, checked and saved in your private `hightop-question-writer` repo (36 per category, 40 for
Phrase). **Nothing is live** and nothing was loaded into the database. **Your part:** read
`~/Documents/hightop-question-writer/snatchphrase/REVIEW.md` (also on GitHub) and name any to remove.

## For the next agent

### 1. Scope

C1 is done except Andrew's review. Syncing to production is Phase 7, not now. Never copy real phrases into this public
repo (including docs, tests and handoffs).

### 2. State

- Private repo: clone at `/Users/andrewserulneck/Documents/hightop-question-writer`, `main`, commit `4613ac3`, **pushed**.
  Its nightly "Write questions" workflow is schedule/manual only and doesn't read `snatchphrase/`.
- This repo: only this note and the plan's status line (branch the original game branch (PR #82), not pushed).
- Database: untouched.

### 3. Files (private repo, `snatchphrase/`)

- `puzzles.json`: bare array of `{slug, category, phrase, status}`. Canonical.
- `WRITING_RULES.md`: the recall bar, one-spelling rule, don'ts, categories.
- `generate.mjs`: the Codex writing and grading prompts live in it (no separate prompt file). Writes per category, drops
  validator failures, grades in a separate Codex session, merges keepers. `node snatchphrase/generate.mjs --per 40` tops
  each category up to 40 (44 for Phrase). Reuses `runCodex` from `../grade.mjs`.
- `validate.sh`: runs this repo's validator (no copy of the rules). Set `SNATCHPHRASE_APP_REPO` after the worktree is
  removed; its default is `.claude/worktrees/snatchphrase`, and `generate.mjs` has the same default.
- `REVIEW.md`: one-time readable list. Regenerate or delete after review; it is not synced.

### 4. Applying Andrew's review

Not yet synced anywhere, so **delete** the flagged rows from `puzzles.json` (after Phase 7's sync, set
`"status": "retired"` instead; sync never deletes). Top back up with `generate.mjs` if wanted, run
`bash snatchphrase/validate.sh`, commit and push the private repo. `generate.mjs` could rewrite a deleted phrase, so
check the new additions against what he removed.

### 5. Facts and traps

- Board layout shows word lengths and punctuation, which settles most "The …" and singular/plural variants.
- `tools/question-writer/*` in this repo is copied into the private repo; copy files, never mirror with delete, or
  `snatchphrase/` is lost.

### 6. Verification

`bash snatchphrase/validate.sh`: 400 valid, 400 active. Codex grading rejected 32 candidates. I skimmed the full list;
no human review yet. Facts and spellings were not web-checked.

### 7. Open

Andrew's review (and O2: 400 is the default he can change).

### 8. Next

Phase 7 step 2: `npm run snatchphrase:sync -- --file …/hightop-question-writer/snatchphrase/puzzles.json --dry-run`
(env note in `snatchphrase-plan_PHASE_1_HANDOFF.md` §5). Phases 3–6 don't depend on C1.
