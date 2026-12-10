# Crowd Sourced: CR2.5 handoff (what a team must have played to win the Prize; done 2026-12-03)

## For Andrew

**Fixed: one walkout, a Wi-Fi drop or a late team could leave nobody at the bar with the Prize.** Game nights are still off, so nobody was
affected. This is your choice (a).

- **The winners' last opponents walk out:** the winners are paid now. Before, nobody was.
- **The bar's Wi-Fi drops in one game:** a game both teams lost doesn't count against anyone. The winners are paid.
- **The team in first can't collect** (it came late, or it walked out of a game): the next team that played the whole night is paid. Before,
  nobody was.
- **"Played the whole night"** = played all 3 of its games, finished at least 2, and walked out of none.
- The screens and Results still show the night's real winner. Only who gets the Prize changed.
- Guests' fine print now says "The team must finish 2 of its 3 games and leave none." `/rules` says the same.

**What it still can't stop:** friends who play badly on purpose. The minimum of 6 players (CR2.2) is the only defence.

**Database:** none. **Not live:** committed on the `feat/crowd-sourced-prize` branch only, not pushed. **Cost:** none.
**Batch B's fixes are all done.** Its PR goes up after batch A's, and batch A waits on your OK for CR1.5.
**Needs you:** OK or no for CR1.5 (a real forfeit takes up to one question longer to be called).

## For the next agent

### 1. Next phase
All of CR2.1–CR2.5 are done. CR2.6 is in `docs/CATEGORY_BLITZ_CONTINUOUS_DEFAULT_PLAN.md` (not this plan). What's left for Crowd Sourced:
- **CR1.5** on `feat/crowd-sourced-cr15` (`d239f38a`) waits for Andrew's OK. It's the last of batch A.
- **Batch A's PR** (`feat/crowd-sourced`: 0–11, 5.1, CR1, CR1.1–CR1.5), then **batch B's PR** (this branch: 13, 14, CR2, CR2.1–CR2.5), which holds
  batch A's commits. Batch B goes in only after batch A, and 13 never without 14. The two plan docs have to be merged by hand in batch B's PR: this
  branch's plan doesn't know about CR1.3 (`8d72e942` on `feat/crowd-sourced`) or CR1.5.
- Phase 12 (playtest and launch, Sonnet 5.5 / medium) after batch A.
Out of scope for all of these: the switches stay off; the TV (Phase 15); scoring and questions (D26, D27).

### 2. Starting state
- Worktree `.claude/worktrees/crowd-sourced-prize`, branch `feat/crowd-sourced-prize`. CR2.5 is one commit on top of CR2.2 (`79332d22`); see
  `git log --oneline -3`. Not pushed, no PR.
- No migration, env var, flag, deploy, paid call, store release or production data change. **No migrations pending.**
- `docs/crowd-sourced-plan_CR2_PROBES.md` is deleted, as it said to do once CR2.1–CR2.5 were done. To read it:
  `git show 79332d22:docs/crowd-sourced-plan_CR2_PROBES.md`. CR2.6's pointer to its probe O in the Category Blitz plan now says that.

### 3. Decisions
- Andrew, 2026-12-03: "Execute CR2.5." Choice (a) was given 2026-12-02 (D88). D78 is marked replaced.
- Choices where the spec was silent:
  - `decideNightPrize` no longer reads `night.winners`; `PrizeNight.winners` is removed. Who is paid comes only from `standings`
    (`place`, `games`, `finished`, `walkedOut`). The sweep passes the stored `NightResult`, which still has `winners` (structural typing).
  - "Three counted games" = `games >= PRIZE_TEAM_GAMES` (`CROWD_SOURCED_NIGHT.gamesPerTeam`, 3). A team that came late has `target < 3`, so it
    can't qualify.
  - `walkedOut` = counted games with `reason === "forfeit"` and `stayed !== team`. An abandoned game (both gone) isn't one; an extra game isn't
    counted at all.
  - A stored night without `walkedOut` reads it as 0, as the spec said. No such night exists: production has 0 game nights, and 13/14 were never
    deployed, so every real night will be stored with it.
  - Level teams: the best `place` among qualifying teams, every qualifying team at that place, paid in turns as before.
  - A member who left the night still needs to have answered in all 3 (`PRIZE_TEAM_GAMES`), unchanged. So a member who left, on a team with one
    game both teams lost, isn't paid; one who stayed is. Not raised with Andrew; it's rare and on the safe side.
  - Wording: fine print "…Answer in at least 2 of your team's 3 games. The team must finish 2 of its 3 games and leave none."; `/rules` gains
    "A team played the whole night if it played its 3 games, finished at least 2 of them, and left none.", "Each member of the highest team that
    played the whole night who answered…" and "No prize is awarded if no team played the whole night, …". The partner's terms
    ("Everyone on the winning team gets this prize…") are unchanged.

### 4. Files
- `lib/crowdSourced/nights/shapes.ts`: `NightStanding.walkedOut?`.
- `lib/crowdSourced/nights/standings.ts`: `standings()` counts `walkedOut`.
- `lib/crowdSourcedPrizes.ts`: `PRIZE_TEAM_GAMES` (3) and `PRIZE_TEAM_FINISHED` (2) replace `PRIZE_FINISHED_GAMES`; `qualifies`; `decideNightPrize`
  picks the best-placed qualifying teams; `PrizeNight` shape.
- `lib/rewardDescription.ts` (fine print), `app/rules/page.tsx` (three sentences).
- Tests: `tests/lib.crowd-sourced-prizes.test.ts` (helper `night()` now builds standings from the winners; new "pays the best-placed team…",
  "level teams…", and describe "what a team must have played (CR2.5, F20)" with T, R/R2, S/S2, a walkout, the Wi-Fi, on the real `standings()`);
  `tests/night-prize-awards.test.ts` (J and T on the real routes and sweep in the CR2.1 describe; its `endGames` takes summary overrides; the tie
  fixture now has both teams in place 1; the "not a contest" case is a walkout); `tests/lib.crowdSourced.night.test.ts` (`walkedOut`);
  `tests/night-prizes.test.ts` (wording).
- Docs: plan (status, D78, D88, table, §9, §10, F20 fixed, §11 CR2.5 as built, Standing rules), `docs/CATEGORY_BLITZ_CONTINUOUS_DEFAULT_PLAN.md`
  (probe O pointer), this handoff; probes doc deleted.

### 5. Facts and traps
- A test that builds a tie from `result.winners` alone now pays only the team at `place` 1: the standings must say the teams are level.
- The real-route `endGames` writes the `crowd_sourced_games.phase` column from the summary's `phase`; `phase: "abandoned"` makes the night read
  the game as abandoned (`server/nights.ts`).
- Still true from CR2.2: night tests must put `answers` in the seats, or nobody is paid.

### 6. How it was verified (2026-12-03)
- **Must fail first:** with the old code, T, R/R2, S/S2, the walkout and Wi-Fi cases, `walkedOut`, J, T (real routes) and the wording failed (19).
- **Broken on purpose**, 8 ways (abandoned counted as a walkout; `walkedOut` not output; walkouts ignored; an old night read as a walkout; one
  finished enough; a late team qualifies; first place only; every qualifying team paid). All 8 caught.
- `npm run test`: 649 files, **9,044 passed**, 13 skipped (was 9,035). `npm run lint` clean. `npx tsc --noEmit` clean.
- **Not verified:** a real game night on production (switches off).

### 7. Open questions
Andrew's OK for CR1.5 (batch A). Nothing new from CR2.5.

### 8. First steps for the next phase
If Andrew OKs CR1.5: do it on `feat/crowd-sourced-cr15` per plan §11 (Opus 5.5 / high), bring it into `feat/crowd-sourced`, then open batch A's
PR (one push, `gh pr checks <n> --watch`, merge when green). Then rebase or merge this branch on `main`, reconcile the plan doc with batch A's, and
open batch B's PR the same way. Model / effort for the PR work: Sonnet 5.5 / medium (no new code), Opus 5.5 / high if conflicts touch the
Prize path.
