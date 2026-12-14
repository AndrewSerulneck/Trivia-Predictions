# Admin simplification — CR-A handoff (code review of Phases 1–4)

## For Andrew
I reviewed the Batch A changes (menu cleanup, Players, Crowd Survey, Ads). They hold up, with one real bug and one older
gap:
- **Bug (new):** on Players, switching venue quickly can show the wrong list ("No players."). Fix: CR-A.1.
- **Older gap:** admin Delete removes the account but leaves some of the player's data behind (usernames in logs,
  events, score maps). The new Players page shows Delete on every row, so it matters more now. Fix: CR-A.3, which needs
  your answer to plan §8 Q3: use the same cleanup as when a player deletes their own account (it also removes their
  anonymous sign-in record, never a partner's)? Default yes.
- Six small tidy-ups: CR-A.2.

Nothing is pushed or live. **Needs you:** OK to do CR-A.1–CR-A.3, and an answer to §8 Q3.

## For the next agent
**Next phase:** CR-A.1 (Sonnet 5.5 / medium), then CR-A.2 (Sonnet 5.5 / low), then CR-A.3 (Opus 5.5 / high, only after
Andrew answers §8 Q3), then Ship-A. All three wait for Andrew's OK. Details, findings table (F1–F8) and the test that
must fail first are in `docs/admin-simplification-plan.md` §6 "CR-A". Out of scope: Batches B–D.

**State:** branch `feat/admin-simplification`, last code commit `81023967` (Phase 4); CR-A adds a docs-only commit
(plan + this note). Nothing pushed, no PR, no deploy, no migration, no data change.

**How the review ran:** `/code-review high` over `origin/main...feat/admin-simplification`, then hand checks:
- Players God Mode/Delete send the same `POST /api/admin` bodies as the old Accounts page; `deleteAdminAccount` and
  `setAccountGodMode` (`lib/admin.ts` ≈ 4728, 4745) are untouched by the branch.
- No caller left for removed routes (grepped `username-moderation-log`, `/api/admin/crowd-sourced`, the removed crowd
  survey branches).
- Seasonal menu windows (`isSeasonalAdminMenuOpen`, `lib/seasonalGames.ts:143`): Squares 2027-01-11 → 2027-03-01,
  Brackets 2027-02-08 → 2027-04-20 (Eastern). Matches D7.
- D1 holds on Players, Crowd Survey, Ads.

**Traps:**
- `delete_player_account(p_user_id)` takes a **venue player (`users`) id**, not an account id. CR-A.3 must check the
  newest redefinition of the function in `supabase/migrations/` to see whether one call removes the whole account, and
  handle accounts with no `users` row.
- `lib/crowdSourced/server/admin.ts` is still imported by `surveyQuestions.ts`, `surveyAdmin.ts` and
  `tests/crowd-sourced-server-contract.test.ts`: delete only the three dead exports (F3).
- `.admin-console--ads-list` in `app/globals.css` (≈ 1959) has no producer (grep confirmed): F8.

**Verify (each phase):** `npm run test`, `npm run lint`, `npx tsc --noEmit` (not alongside a build). The tests were last
run in Phase 4 (687 files, 9,656 passed). CR-A changed only docs, so they weren't run again.
