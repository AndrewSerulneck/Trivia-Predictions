# TV games: Phase 9 handoff, ship (2027-01-02)

## For Andrew

Everything in this plan ships with this PR: smoother TV games, the QR code during play, breaks in minutes and seconds, "nothing on"
screens, and scheduled games showing at once. No app store release. A TV that is already on keeps the old version until you choose
**Reload** in its menu.

**Needs you:** Phase 10, about 20 minutes at a TV.

## For the next agent

### 1. Next: Phase 10 (real-TV check, with Andrew)

Goal and steps: "Phase 10 — Real-TV check" and the "Targets" table in `docs/tv-live-game-polish-plan.md`. Out of scope: the cost compare
(Phase 11, 7 or more days after the merge) and anything under `native/`, `native-tv/` or `native-tv-vega/`.

### 2. Starting state

- Branch `feat/tv-game-polish`, worktree `.claude/worktrees/tv-game-polish`, shipped as one PR into `main` (from `b29468f9`, which `main`
  had not moved past). Confirm with `gh pr list --state merged --head feat/tv-game-polish`.
- Production database: `20261231204700_tv_sports_answered_at.sql` was applied before the merge (undo in the CR1.3 handoff). Nothing else.
- `feat/game-timing-and-graders` is still unmerged. It must merge `main` in (it changes `LiveTriviaRevealScreen.tsx`,
  `lib/liveTriviaShared.ts` and the engine's timing) and re-run everything. Its `20261231204928` goes in only after it deploys.

### 3. Supabase connections (plan step 3)

Read 2027-01-02 on the organization's usage page, previous billing cycle: **peak 5 of 500** concurrent Realtime connections, 1,835
messages. Each TV that is on adds one, so about 495 TVs fit before overage. Compare again in Phase 11.

### 4. Verified before the push

- Vitest in three shards: 12,711 passed, 13 skipped. Lint, typecheck and build pass.
- `node --import tsx scripts/verify-tv-first-screen-entrances.mjs` passes all six cases.
- Not verified: a real TV (Phase 10).

### 5. Traps and open items

- After the deploy, an empty Pick 'Em channel shows Auto until each league has been asked once (up to 6 h). Not a bug.
- Open, blocking nothing: the lost-connection notice covers part of the sixth Category Blitz category and the QR card's edge; a start date
  on Venue Home for games a week or more away; about 70 older maps without a neighbouring country; decisions G4 and G11.

### 6. First steps for Phase 10 (model and effort: the plan's phase table)

Ask Andrew for the Fire TV model and system, have them choose Reload, then follow the plan's steps in order.
