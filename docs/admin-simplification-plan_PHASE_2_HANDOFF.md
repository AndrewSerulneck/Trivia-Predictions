# Admin simplification — Phase 2 handoff (Players page)

## For Andrew
Accounts and Venue Users are now one **Players** page. It opens on **All venues**: every account (276 today), with the
venues each one plays at, God Mode and Delete. Pick a venue to see its players with points, edit a username or points,
and reset points for several at once. Old links to Accounts or Venue Users open Players. Not pushed, not live. Nothing
needs you.

## For the next agent (Phase 3 — Crowd Survey question editor, Sonnet 5.5 / medium)
**Scope:** plan §6 Phase 3 only. Out of scope: Ads merge (4), anything outside Batch A.

**State:** branch `feat/admin-simplification`, three local commits (plan, Phase 1, Phase 2), nothing pushed or deployed.
No migration, no data change. Production was only read (embed probes, see below).

**Decisions made this phase**
- All venues rows: Username · Venues · Joined · God Mode · Delete. **No Edit there**: the only username/points write is
  per venue profile (`PUT /api/admin/users/[id]` updates `users`), and the plan says reuse writes unchanged, so an
  account-level edit would be a new write. Edit lives in the venue view. Plan §9 records this.
- Venue rows: checkbox · Username (+ "Admin" tag) · Points · Joined · God Mode · Edit · Delete. God Mode and Delete act on
  the **account** (`users.account_id`). 54 production `users` rows have no `account_id` (legacy); those rows show "—"
  for God Mode and no Delete.
- Delete confirm reads "Delete account" because deleting an account cascades to all its venue profiles
  (`users.account_id … on delete cascade`). The delete path itself is unchanged (`deleteAdminAccount`).
- Bulk reset uses its own small bar ("Reset points"), not `BulkActionBar` (whose button says "Delete").

**Changed**
- `components/admin/sections/PlayersSection.tsx` (new). Deleted `AccountsSection.tsx`, `UsersSection.tsx`.
- `components/admin/adminSectionMeta.ts`: id `players` replaces `accounts` + `venue-users`; `SLUG_ALIASES` in
  `getAdminSectionBySlug` maps the old slugs. `adminSectionComponents.tsx`, `AdminShell.tsx` (default section now `players`).
- `app/api/admin/users/route.ts`: no `venueId` → `listAdminAccounts` (page ≤ 50, `search`); with `venueId` →
  `listAdminUsersByVenue(venueId, { page, pageSize, search })`.
- `lib/admin.ts`: `AdminVenuePlayer` type (adds `accountId`, `godMode`); `listAdminUsersByVenue` embeds
  `account:accounts(god_mode)` and searches; `listAdminAccounts` embeds `users(venues!users_venue_id_fkey(name))`,
  returns `PaginatedResult` with `venues: string[]`; `likePattern` escapes `% _ \` in searches.
- `app/api/admin/route.ts`: removed the `resource=accounts` **GET** branch (only AccountsSection used it). The POST
  `accounts` writes (set-god-mode, delete) are untouched.
- Tests: `tests/api.admin.users-list.test.ts` (all venues, no-venue account, search, page cap, error),
  new `tests/components.admin-players-section.test.ts`, `tests/admin-nav-contract.test.ts` (menu + slug aliases).
  `tests/admin.update-user.test.ts` unchanged and green.
- Docs: plan status line + §9, `SYSTEM_CONTEXT.md` §9.

**Traps**
- `users` ↔ `venues` has several relationships in PostgREST (analytics/pickem tables); an embed must name
  `venues!users_venue_id_fkey` or it fails with PGRST201. Verified on production (read-only).
- `listVenues()` hides hidden venues, so venue names come from the server embed, not the client venue list. The venue
  dropdown still only lists visible venues (same as the old Venue Users page).

**Verified:** `npx tsc --noEmit` clean; `npm run lint` clean; `npm run test` 688 files / 9,664 tests pass. Production
read-only: the accounts embed returns count 276 with venue names.
**Unverified:** visual check in a browser (not run).

**Open questions:** none new (§8 Q1/Q2 still open, non-blocking).
**First steps for Phase 3:** read plan §6 Phase 3 and D6; read `components/admin/sections/CrowdSurveySection.tsx`,
`app/api/admin/crowd-survey/` and `docs/crowd-survey-question-admin-plan.md` Standing rules.
