# Snatchphrase rename — Phase 3 handoff (docs, memory, writer repo)

## For Andrew (plain English)
The rename is now finished in the docs, the instruction files, my memory notes and the private puzzle writer repo.
Nothing is pushed or deployed. The website still runs the Phase 2 code on the branch, which is not live yet. The
database rename (Phase 1) is already live on production. Nothing needs you right now. The next step is an automated
code review (CR1), which I can start.

## What changed
- **Docs:** the 15 `docs/catchphrase-plan*.md` files are now `docs/snatchphrase-plan*.md` (`git mv`). The game name
  is replaced in every other doc, `CLAUDE.md` (feature-rules row) and `AGENTS.md`.
  Exceptions, per D3 of the rename plan: `docs/snatchphrase-rename-plan*` (keeps the old name as history) and the
  trivia-question text in `docs/speed-trivia-backlog-and-quality-plan_PHASE_*` (5 hits in the JSON/MD files;
  `docs/speed-trivia-backlog-and-quality-plan_PHASE_4A2_FULL_LIST.md`), `docs/live-trivia-key-fixes-2026-12.md`,
  `docs/live-trivia-answer-audit-2026-12.md`. Those quote quiz questions where "catchphrase" is an ordinary word.
- **Standing rule rewritten** in `docs/snatchphrase-plan.md` (§Standing rules, ~L627): was "internal id `catchphrase`
  never changes"; now "renamed from Catchphrase 2026-12 for trademark reasons; never reintroduce the old name".
  A pointer line at the top of that plan also links to the rename plan.
- **`SYSTEM_CONTEXT.md`:** no old-name hits; nothing changed. (The plan's Phase 3 list named it, but it had no
  references.)
- **Tripwire test** `tests/snatchphrase-name-contract.test.ts`: `PHASE_3_PENDING` deleted. Added allowances: the trivia
  docs listed above (D3.3), and two lines in `docs/snatchphrase-plan.md` (the rename pointer and the O1 trademark
  note). The plan path in that allowance is written as a template literal so `build-skip-contract` doesn't treat it as
  a doc the tests read. `ci.yml` is unchanged.
- **Memory** (`~/.claude/projects/.../memory/`): `project_catchphrase.md` replaced by `project_snatchphrase.md`;
  `MEMORY.md` index line updated; two other memory notes now say Snatchphrase.
- **Writer repo** `~/Documents/hightop-question-writer` (its own git repo): `catchphrase/` → `snatchphrase/` (`git mv`);
  `validate.sh`, `generate.mjs`, `WRITING_RULES.md`, `REVIEW.md` updated (env var `SNATCHPHRASE_APP_REPO`, script
  `scripts/validate-snatchphrase-puzzles.cjs`, worktree path `.claude/worktrees/snatchphrase`). `puzzles.json` is
  byte-identical (only moved). Commit **61416a2 on that repo's main, not pushed**. The Wheel of Fortune rule in
  `WRITING_RULES.md` line 40 keeps the ordinary word "catchphrase".

## Verified
- `npx vitest run tests/snatchphrase-name-contract.test.ts tests/build-skip-contract.test.ts`: 33/33 pass.
- `npx vitest run snatchphrase`: 18 files, 219 tests pass.
- `git grep -i "catch.?phrase"` in docs / CLAUDE / AGENTS / SYSTEM_CONTEXT leaves only the allowed files.
- Not run: full `npm run test`, `npm run lint`, `npx tsc --noEmit`. Only test-file and docs changed; run them in CR1
  or the Ship batch.

## Branch state
Branch `feat/snatchphrase-rename`, worktree `.claude/worktrees/snatchphrase`. Commits 0a8dfd8b (Phase 2) and 50ccf134
(Phase 2 handoff) are below this one. Phase 3 is committed locally, unpushed. Writer repo: 61416a2, local only.

## Risks and open items
- Historical handoffs and plans now say `snatchphrase` where they once said `catchphrase`. That's per D2 and was agreed
  in the plan. The git history still has the old names.
- AGENTS.md § "Snatchphrase — in progress" still says branch `feat/snatchphrase`; the working branch is
  `feat/snatchphrase-rename`. Leave it or fix at Ship.
- The old Vercel setting `NEXT_PUBLIC_CATCHPHRASE_ENABLED` and the `.env.local` line are still Andrew's to remove after C1.

## Next phase
**CR1 — code review** (Opus 5.5 / high). Run `/code-review` on the branch diff against `main`, focused on the
migration (renames complete, wrappers exact, grants, RLS, SECURITY DEFINER `search_path`), any remaining old-name use,
the rewritten POST route, flag fallback and the tripwire allowlist. Findings become CR1.x remedial phases in this plan.
