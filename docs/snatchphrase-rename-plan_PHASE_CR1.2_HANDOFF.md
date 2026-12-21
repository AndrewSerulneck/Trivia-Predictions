# Snatchphrase rename — CR1.2 handoff

**For Andrew:** Old docs no longer cite migration files and a branch that don't exist. Docs only; nothing live changes.

**Changed:** the game plan, its 14 phase handoffs and `AGENTS.md` now cite the 2026-12-07 migrations by timestamp (`20261207144209_….sql`, `20261207150621_…_engine.sql`) and call the old branch "the original game branch (PR #82)"; `docs/snatchphrase-plan.md` gains a line in "As built (Phase 2)" and in Standing rules pointing at `supabase/migrations/20261221200551_snatchphrase_rename.sql` as the live home; `AGENTS.md:53` drops the branch. **Verified:** the step 1 grep returns nothing outside the rename plan; name tripwire and build-skip tests pass. Branch `feat/snatchphrase-rename`, local, not pushed.
**Next:** Ship (Sonnet 5.5 / medium), after O1.
