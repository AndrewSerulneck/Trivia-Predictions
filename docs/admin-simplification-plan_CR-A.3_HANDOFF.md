# Admin simplification — CR-A.3 handoff (admin Delete uses the player self-delete cleanup)

## For Andrew
Deleting a player on the admin **Players** page now removes the same data as a player deleting their own account
(usernames in logs, events, score maps, passkeys), not just the account row. Their anonymous sign-in record goes too,
but never one with an email (a partner's). This is your §8 Q3 default ("yes"); I took "Execute CR-A.3" as keeping it.
Say if you want "no" instead.

- **Database:** one new function, already added to production (it changes no data by itself, and nothing calls it yet).
  Checked on production: it answers the server, refuses the public key, and no rows changed.
- **Live?** Not yet. The page starts using it when Batch A ships (Ship-A, next).
- **Needs you:** nothing.

## For the next agent

### 1. Next phase
**Ship-A** (Sonnet 5.5 / medium): push `feat/admin-simplification`, open one PR, `gh pr checks <n> --watch`, merge,
then the read-only production check in `docs/admin-simplification-plan.md` §6 "Ship-A". Add to that check: nothing; the
new function is already verified on production (see §6 below). Do **not** delete a real account to test it.
Out of scope: Batches B–D.

### 2. Starting state
- Branch `feat/admin-simplification`, unpushed. Commits ahead of `main`: Phases 1–4, CR-A (`ee7297f0`), CR-A.1
  (`8a3936fc`), CR-A.2 (`24c7d5cd`), CR-A.3 (this commit). No PR, no deploy.
- **Migration `20261211231914_admin_account_deletion.sql` is applied to production** (`supabase db push`,
  2026-12-11). `supabase migration list` before it showed nothing else pending; the dry run listed only this file.
  Additive: one new function, no data change on apply. **Undo** (only if ever needed, and only after the code calling
  it is reverted): a new migration with `drop function public.delete_player_account_by_account(uuid);`.
- No data was changed. The only production calls were the read-only check in §6.

### 3. Decisions
- §8 Q3 = **yes** (the documented default): the admin path deletes the player's anonymous `auth.users` rows that the
  RPC reports unreferenced, re-checked by `authUserIsUnreferenced`, and only if they have no email. To switch to "no":
  in `lib/playerAccountDeletion.ts` make `runAccountDeletion` skip the auth loop for
  `delete_player_account_by_account` (the RPC itself never touches `auth.users`).
- `delete_player_account` (the live player self-delete RPC) was **not** changed. The new function calls it for any
  account that has a venue profile, so the two paths can't drift for those accounts.
- Accounts with **no venue profile** (80 of 276 on 2026-12-11: signed up, never joined a venue) are handled by the new
  function itself, since `delete_player_account` starts from a `users` row and returns `not_found` for them.
- Deleting an already-gone account counts as success (as the old plain delete did). `rpc-missing` shows
  "Account delete isn't available yet."; any other failure "Failed to delete account.".

### 4. Files
- `supabase/migrations/20261211231914_admin_account_deletion.sql` — `delete_player_account_by_account(p_account_id)`,
  SECURITY DEFINER, service_role only. Locks the account `FOR UPDATE` (blocks a concurrent venue join, since a `users`
  insert takes `FOR KEY SHARE` on the account), then either `return public.delete_player_account(<a profile id>)` or,
  for a bare account: deletes `user_passkeys` / `webauthn_challenges` by `account_id`, `username_change_attempts` by
  the account's `auth_id`, `llm_usage_logs` username-moderation rows for its username (case-insensitive, first 50
  chars, as the original), the account, then reports its auth id if none of the seven consumers reference it.
  Returns the same JSON shape as `delete_player_account`.
- `lib/playerAccountDeletion.ts` — the body became `runAccountDeletion(rpc, id)`; `deletePlayerAccount(userId)` (player
  self-delete, unchanged behaviour) and new `deletePlayerAccountByAccount(accountId)` both call it. The `[AccountDelete]`
  log lines now carry `fn`.
- `lib/admin.ts` — `deleteAdminAccount` is now an arrow function calling `deletePlayerAccountByAccount`; no more
  `from("accounts").delete()`. Caller: `POST /api/admin` `{ resource: "accounts", action: "delete" }`
  (`app/api/admin/route.ts` ≈ 821), used by `components/admin/sections/PlayersSection.tsx`.
- Tests: new `tests/admin.delete-account.test.ts` (RPC called, no plain delete, emailed auth user kept, not_found ok,
  failure throws); `tests/lib.player-account-deletion.test.ts` (+2 by-account cases);
  `tests/account-deletion-contract.test.ts` (+5: hands off to `delete_player_account`, seven auth consumers checked,
  no `auth.users` delete + service-role grants, every FK into `accounts` is CASCADE or deleted explicitly, admin delete
  never a plain accounts delete); `scripts/test-player-account-deletion.cjs` (`npm run test:account-deletion-sql`,
  PGlite) now also loads the new migration and checks grants, not_found, rollback, bare-account cleanup, partner-shared
  auth id kept, hand-off for an account with a profile, bystander untouched.
- Docs: plan status, CR-A.3, §8 Q3, §9 Players rule; `docs/native-app-store-plan.md` and
  `docs/partner-self-serve-signup-plan.md` standing rules mention the admin path.

### 5. Facts and traps
- Every FK into `accounts(id)` is ON DELETE CASCADE today (`users`, `user_passkeys`, `webauthn_challenges`,
  `push_devices`). A new non-cascade one fails the contract test until the function deletes it.
- `push_devices.user_id` is NOT NULL, so a bare account has none.
- `npm run test:account-deletion-sql` is **not** in CI (`.github/workflows/ci.yml` doesn't run it); run it by hand
  after touching either deletion function.
- Production queries: `node --env-file=.env.local <script>` from the repo root; a scratchpad script needs
  `createRequire(process.cwd() + "/package.json")`.

### 6. Verification
- Tests failed before the code (5 failing), passed after.
- `npm run test`: 688 files, 9,669 passed (13 skipped). `npm run lint`: clean. `npx tsc --noEmit`: clean.
  `npm run test:account-deletion-sql`: passed.
- Production, read-only (2026-12-11): `delete_player_account_by_account` with an unused id via the service role →
  `{"outcome":"not_found"}`; via the anon key → refused (42501); `accounts` count 276 before and after.
- Not verified: a real delete through the admin page (would delete a real player). The SQL paths are proven on PGlite.

### 7. Open questions
None. Andrew can still switch Q3 to "no" (§3).

### 8. Next steps
Ship-A as in §1. Model / effort: Sonnet 5.5 / medium.
