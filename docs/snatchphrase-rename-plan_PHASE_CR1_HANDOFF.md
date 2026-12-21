# Snatchphrase rename — CR1 handoff (code review)

## For Andrew (plain English)
I reviewed the whole rename: the database change that is already live, the code, the old-address redirects, the
on/off switch and the old-name tripwire test. Nothing is broken or unsafe, and no points, puzzles or prizes are at
risk. I found two small things, written up as two short fix phases that wait for your OK:
- **CR1.1:** a bar TV that someone set to show this game would quietly go back to the normal rotation after the update.
  The fix makes the TV remember the choice under the new name.
- **CR1.2:** some notes now point at file names that don't exist. Docs only.
Nothing is pushed or live. Shipping still needs your trademark check on "Snatchphrase" (O1).

## For the next agent

1. **Next phases:** CR1.1 (Sonnet 5.5 / low) and CR1.2 (Haiku 5.5 / low), both "Awaiting Andrew's OK"; then Ship
   (Sonnet 5.5 / medium, blocked on O1). Steps, including the test that must fail first, are in
   `docs/snatchphrase-rename-plan.md` § "CR1 findings", "CR1.1", "CR1.2". Out of scope: C1 and R.
2. **Starting state:** branch `feat/snatchphrase-rename`, worktree `.claude/worktrees/snatchphrase`, off `main`
   2f7b3e58 (`origin/main` hasn't moved). CR1 adds one local commit (plan + this note) on top of b10c86f6. Nothing
   pushed. Production DB: only Phase 1's migration (no change in CR1). Writer repo commit 61416a2 still local.
3. **Decisions:** no finding is a live hole, so nothing was reported early. TV deploy skew, the renamed Realtime
   channel / log names / tutorial key, and `story_share_events` (pre-existing) are accepted with no phase (reasons in
   the plan).
4. **How the review was done:** a script compared each changed file with its `main` version after substituting
   catchphrase→snatchphrase in all three casings. Only `lib/snatchphraseShared.ts` (flag fallback), `next.config.ts`
   (redirect/rewrite), `components/game-themes/gameTileThemes.tsx` (title size), `package.json` and the SQL/race test
   scripts differ; everything else is a pure rename. Then: every place the game id is stored (DB, localStorage, URLs,
   `social_posts.template_id`, app links) was traced; F1 is the only stored value that stops matching. The migration
   was read in full against the 12-07 originals.
5. **Traps:** writing the old word anywhere new trips `tests/snatchphrase-name-contract.test.ts`; CR1.1 needs two
   `LINE_ALLOWED` entries, CR1.2 must cite the old migrations by timestamp prefix, not by name.
6. **Verified in CR1** (worktree, no `.env.local`): `npm run test` 730 files / 10,379 tests pass (1 file skipped as
   before), `npm run lint` 0, `npx tsc --noEmit` 0, `npm run test:snatchphrase-sql` passes. Still never run: the real
   25-connection race (`npm run test:snatchphrase-race`, needs a local Postgres) and a live match through the wrappers.
7. **Open for Andrew:** OK for CR1.1 and CR1.2; O1 trademark check (blocks Ship); O2 outside-repo materials.
8. **First steps:** once Andrew OKs, CR1.1 then CR1.2 on this branch (one local commit each), then Ship.
