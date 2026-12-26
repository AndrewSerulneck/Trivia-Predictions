# Instagram growth plan — Phase 2 handoff (the looks are chosen)

**For Andrew:** we keep all three selfie filters and all three bar post styles. Every bar can use every style: if it has no photos we
supply ready-made ones, and if it has no logo we use its name. Bars are told that adding their own makes better posts. Only the plan
changed in this phase; nothing is live.

## For the next agent (A2, selfie filters: Opus 5.6 / high)
1. **Goal:** plan §7 A2. Out of scope: the new share flow (A3), anything for bars (B), and the parked alcohol phases (L1, L2, M3).
2. **State:** work in the existing worktree `.claude/worktrees/victory-selfie`, branch `feat/victory-selfie`, from `a8989756`. Not
   pushed. Commits: `529b9583` (plan, mockups), `009de3f2` (A1), then this docs commit. No migration or data change so far. An
   untracked `docs/instagram-growth-plan.md` in the **main folder is out of date**; use the worktree's copy.
3. **Decisions:** I24–I29 in plan §3. Don't re-ask them. New phase **B1b** (ready-made photos) sits between B1 and B2.
4. **Source for A2:** `docs/instagram-growth-plan-mockups/selfies.js` and `lib.js` (sizes at 1080 wide), `fonts/` (four OFL fonts;
   the licence texts are not there yet). `node docs/instagram-growth-plan-mockups/render.js selfies` draws them into `out/`.
5. **Traps:** the drawing lessons are in the Phase 1 handoff (no `ctx.filter`, keep faces near neutral, titles below faces, fit prize
   text). The migration A2 needs (`snatchphrase` in `story_share_events_game_type_valid`, nullable `picture_kind`) is in the A1
   handoff, item 6. The project rule "Nunito only" and its tests cover website text; I28 allows other fonts inside pictures only.
6. **Checks:** this phase changed docs only, so no tests were run. Suite: `npx vitest run --shard=n/4 --maxWorkers=3`, shards side
   by side, plus `npm run lint` and `npx tsc --noEmit`. The worktree has `node_modules` and no `.env.local`.
7. **Waiting on Andrew:** M1 (Meta's comment-to-DM tool), and before C-Ship, whether automatic posts mention alcohol prizes.
8. **First steps:** read plan §3, §5 and §7 A2, then `lib/socialShare/shareGames.ts` and `shareDesigns.ts`; render the mockups and look.
