# Admin simplification — Ship-A handoff (Batch A is live)

## For Andrew
Batch A is live: PR #89 merged 2026-12-11 23:35 UTC, all CI checks green, and production is serving the merge commit
(`dcacb4af`). That puts the trimmed admin menu, the combined **Players** page, the **Crowd Survey** question editor,
the one-page **Ads** and the new account-delete cleanup on the real site.

- **Checked (read-only):** production deployment is `dcacb4af`; accounts total is still 276; the new delete function
  answers the server (no rows changed). Nothing was deleted to test it.
- **Not checked by me:** the signed-in admin screens (menu, Players, Crowd Survey). `/admin` needs your login. Please
  open them once: menu matches the plan, Players → All venues shows ~276, Crowd Survey opens on the list.
- **Needs you:** that one look. Nothing else blocks Batch B.

## For the next agent

### 1. Next phase
**Phase 5** (Batch B, Sonnet 5.5 / medium): runway numbers, Inventory page, admin alert. Spec: `docs/admin-simplification-plan.md`
§6 "Phase 5". Out of scope: Phases 6–7 (engine repeat guard, writer pace), Batches C–D.

### 2. Starting state
- Batch A: branch `feat/admin-simplification` is merged and can be deleted. `main` = `dcacb4af`.
- Batch B branch: `feat/live-trivia-supply`, created from `main` (`dcacb4af`) on 2026-12-11. This note and the plan status
  line are its first commit; nothing is pushed.
- Migration `20261211231914_admin_account_deletion.sql` is applied to production (and now has its code live). Undo
  (only with the calling code reverted): new migration `drop function public.delete_player_account_by_account(uuid);`.
- No other data changed in Ship-A. Untracked `.claude/settings 2.json` is Andrew's; leave it.

### 3. Decisions
Unchanged from the plan §3 (D12: no auto-approve) and CR-A.3 (§8 Q3 = yes). Batches B–D are not yet approved to
ship; each ships at its own Ship phase.

### 4. Files
None changed by Ship-A besides docs: this note and the plan status line.

### 5. Facts and traps
- `npm run test:account-deletion-sql` is not in CI; run it by hand after touching either deletion function.
- Production queries: `node --env-file=.env.local <script>`; scratchpad scripts need
  `createRequire(process.cwd() + "/package.json")`.
- Docs-only changes skip Vercel and CI; Batch B's code PR will carry these docs.

### 6. Verification
CI on PR #89: test (1–3), lint, build, validate, Vercel all SUCCESS; CI on `main` after merge SUCCESS (8m55s).
Production deployment sha `dcacb4af`. Unverified: signed-in admin screens (needs Andrew's login).

### 7. Open questions
§8 of the plan (neither blocks Batch B).

### 8. First steps for Phase 5
Read CLAUDE.md, SYSTEM_CONTEXT.md, plan §3 and §6 Phase 5; check `venue_seen_questions.question_id` holds the slug;
write the runway-math tests first (zero use, hidden venue, 0 left); keep reads bounded (no per-venue queries).
