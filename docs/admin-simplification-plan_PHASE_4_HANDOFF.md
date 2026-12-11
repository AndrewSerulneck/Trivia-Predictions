# Admin simplification — Phase 4 handoff (Ads: one page)

## For Andrew
Manage Ads and Create Ad are now one **Ads** page. It opens on the ad list with a **New ad** button; Save returns to the
list with "Saved." Old bookmarks open Ads. Not pushed, not live. No API or data change.

## For the next agent (CR-A — code review of Phases 1–4, Opus 5.5 / high)
**Scope:** plan §6 "CR-A": `/code-review high` over the batch diff (`git diff origin/main...feat/admin-simplification`).
Check D1 on each changed page, that Players delete/God Mode paths are unchanged, no deleted route still has a caller,
and the seasonal helper's dates. Findings become remedial phases CR-A.1… in the plan (CLAUDE.md). Out of scope: Ship-A
(needs Andrew's OK for any CR-A fixes first).

**State:** branch `feat/admin-simplification`; Phase 4 is committed locally (see `git log`); nothing pushed or deployed;
no migration or data change.

**Changed**
- New `components/admin/sections/AdsSection.tsx`: toggles `AdsListSection` / `AdsCreateSection`.
- `AdsListSection`: optional `onNew` (New ad button) and `notice` props. `AdsCreateSection`: optional `onCreated`,
  `onCancel`; copy shortened ("New ad", "Save", "Saved."); the long intro line removed.
- `adminSectionMeta.ts`: ids `ads-list`/`ads-create` replaced by `ads`; both old slugs alias to `ads`.
  `adminSectionComponents.tsx`, `AdminShell.tsx`, `AdminConsole.tsx` (default section now `ads`) updated.
- `tests/admin-nav-contract.test.ts`: menu pin + alias test.

**Traps:** `app/globals.css` still has `.admin-console--ads-list` rules; nothing in the code emits that class now
(grep found no producer), so it is dead CSS: remove in CR-A if confirmed. Placement Builder and Ad Analytics untouched.

**Verified:** `npx tsc --noEmit` clean; `npm run lint` clean; `npm run test`: 687 files, 9,656 tests passed, 13 skipped.
**Unverified:** browser look at the Ads page.
