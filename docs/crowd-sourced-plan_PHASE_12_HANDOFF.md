# Crowd Sourced: Phase 12 handoff (part done, 2026-12-03)

## For Andrew
**Done:** the game's code (Phases 0–11 and all CR1 fixes) is merged to the live site, switched off, so nobody sees it.
Testing is switched on for hidden venues only. There's a checklist for the phone testing and the store rating changes.

**Not done:** no rehearsal, playtest, measurements or launch. None of the 100 questions has answers yet, so a game can't start.

**Needs you:** survey answers (8 questions' worth to rehearse, 40 to launch; send them in any form), then real phones and a
playtest night.

## For the next agent

### 1. Next: finish Phase 12 (Sonnet 5.5 / medium)
Plan §11 "Phase 12". Out of scope: batch B (`feat/crowd-sourced-prize`), scoring (D27) and question changes (D26) unless
Andrew asks, TV (15). Never write survey answers (D9), and don't import made-up boards into production, even for rehearsal.

### 2. Starting state
- Batch A is on `main` (PR from `feat/crowd-sourced`; confirm with `gh pr list --state all`).
- Production env: `CROWD_SOURCED_REHEARSAL_ENABLED` added 2026-12-03 (`true`). `NEXT_PUBLIC_CROWD_SOURCED_ENABLED` is not
  set (off). Agents can't remove env vars.
- No boards imported, no `data/crowd-sourced/boards.json`. No migration or data change in this phase.
- Batch B's migrations are already applied to production, so `supabase migration list` on `main` shows four remote-only
  rows until batch B merges. Expected; don't "repair" them.
- The main checkout holds stale untracked copies of `docs/crowd-sourced-plan.md` and `data/crowd-sourced/`. They will
  block a checkout of `main` there. They are Andrew's to remove.

### 3. Decisions
Rehearsal was switched on before there are boards so that the merge's production build carries it.

### 4. Files
`docs/crowd-sourced-device-checklist.md` (new), this note, the plan's status line.

### 5. Facts
- Functions run in `iad1`, the database in `us-east-2` (read 2026-12-03). The round trip should be far under F3's 100 ms,
  but it hasn't been measured.
- With rehearsal on, the APIs are reachable and each checks that the player's venue is hidden
  (`lib/crowdSourced/flags.ts`).
- Store ratings: see the checklist. Whether Apple needs a new version or build is unresolved; look in App Store Connect.

### 6. Verified / not verified
- After merging `origin/main`: `npm run test` 8,889 passed, 13 skipped; lint, `tsc`, `test:crowd-sourced-sql`,
  `test:account-deletion-sql` pass.
- Not verified: everything on real phones, real channels from a phone, a payment on production, the hourly cleanup on the
  deployed site.

### 7. Open questions
Survey answers; who tests and at which hidden venue; one new player learning from the cards (§10).

### 8. First steps
1. When answers arrive: plan §6 "From answers to boards", then `npm run crowd-sourced:import` (shows a diff; running it on
   production needs Andrew's OK).
2. Run the checklist with him and fill its tables.
3. In batch B's worktree, merge `main` before its PR.
