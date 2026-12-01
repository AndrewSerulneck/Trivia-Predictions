# Crowd Sourced: Phase 14 handoff (Prize and Share to social; PART-WAY, 2026-12-01)

## For Andrew

Phase 14 is **started, not finished**. It needs Phase 13 (game nights), which another session is building now.

- **Done:** the Share to social design (Post, Story and Reel), and the rules for who a game night pays, with tests.
- **Live?** No. Nothing is pushed or applied, and nothing in the app uses either piece yet.
- **Left:** creating a Prize, paying it, Results, and the official rules. All wait for Phase 13's code.
- **Needs you:** nothing now. Before the prize switch goes on, please check the four rules in §3.

## For the next agent

### 1. Goal and scope
Plan §9 and §11 "Phase 14" (Opus 5.5 / high), behind `NEXT_PUBLIC_CROWD_SOURCED_PRIZES_ENABLED`, off. Out of scope: game
nights themselves (13), TV (15), CR1.x. Never merge 13 without 14.

### 2. Starting state
- Worktree `.claude/worktrees/crowd-sourced-prize`, branch `feat/crowd-sourced-prize`, from `6b9f2bc1`. `2b5c137d` is the
  design; the commit holding this note is the rules. Not pushed, no PR.
- Phase 13: worktree `.claude/worktrees/crowd-sourced-nights`, branch `feat/crowd-sourced-nights`, **uncommitted** when
  this was written. CR1.1: worktree `.claude/worktrees/crowd-sourced`. Other sessions own both trees: read, don't edit.
- No migration, production data, env var, flag, deploy or paid call. `node_modules/server-only` here is a symlink to the
  main checkout's (untracked), as in the sibling worktrees; without it most tests fail to import.
- **One test fails on purpose** until 13 is in: `promo-coverage-contract`, "a design without a schedule engine has a
  standing 'when' line". 8,710 pass, 13 skipped (2026-12-01).

### 3. Decisions (this phase's; not yet in plan §2, add them as D69 and up after merging 13, checking its numbers)
Andrew can change any of these. They are in `lib/crowdSourcedPrizes.ts`.
1. A winning team needs three games **played to the end**. Forfeits don't count, so nobody can be handed a Prize. The
   cost: a losing team that quits can void the winners' Prize. **Ask Andrew**; this is the plan's literal wording.
2. A member collects with at least 2 of their team's games, and if they left the night, only with all 3.
3. Minimum players counts everyone with a seat in any game that counted.
4. Over the partner's maximum: earliest seats first, two tied teams in turn.
Also: only a scheduled night is promoted, so the design has no standing line.

### 4. Files
- `lib/promo/themes/crowdSourced.ts`; entries in `promoThemes.ts`, `promoTemplates.ts` (`scheduleGameType: null` and
  `prizeGameTypes: []` for now), `scripts/preview-promo-themes.cjs`.
- `lib/crowdSourcedPrizes.ts`: `decideNightPrize(night, members, {maxWinners, minPlayers})`, the definition id
  `crowd_sourced_challenge`. `tests/lib.crowd-sourced-prizes.test.ts`.
- `tests/crowd-sourced-server-contract.test.ts`: the table-name scan skips that id, as it does `crowd_sourced_judge`.

### 5. Facts and traps
From Phase 13's session, by message:
- `crowd_sourced_nights.result` (`NightResult`, `lib/crowdSourced/nights/shapes.ts`): reason, winners (team ids),
  standings with `games` and `finished`. Members: `games` counts only games that count for their own team; `won`.
- Call its `settleDueNights()` (`lib/crowdSourced/server/nights.ts`) before paying. Never add up totals here.
- Key: (`schedule_id`, `occurrence_date` in the schedule's time zone). `starts_at` never changes once the first round
  starts: use it as the prize cycle key.
- Schedules are in `crowd_sourced_schedules`, not `trivia_schedules`, so reward pins, the schedule lookup in
  `lib/rewards.ts` and `rewardGameSlotCascade` need a second path.
- Flags: `isCrowdSourcedPrizesEnabled`, `canScheduleCrowdSourced` (partner entries), `areNightsOpenAt(venue)`.
- It pins the missing design in `promo-coverage-contract`: after rebasing, set `scheduleGameType: "crowd_sourced"` and
  delete that pin. It didn't cherry-pick `2b5c137d`.

From reading:
- `awardCycleWinner` raises a quota of 0 to 1 (`lib/challengeCampaigns.ts:2679`): never call it with no winners to pay.
- `isLiveTriviaGameWinnerCampaign` already keeps this Prize out of the Live Trivia sweep. The new paying file must be
  added to `tests/prize-sweep-ownership-contract.test.ts` with its own id check.
- `/api/cron/resolve-live-trivia-winners` (every 5 minutes) can host the sweep; `vercel.json` is off-limits. Return before
  any read when the flag is off, so off costs nothing.
- `VALID_GAME_TYPES` / `ALL_GAMES_DEFAULT` (`lib/challengeCampaigns.ts:332`): exclude this game from the default, as
  `squares` and `bracket` are.
- Phase 10's contract test says nothing feeds prize progress. Keep it true: this is `game_winner` only.
- The worktree guard refuses shell commands it can't parse (multi-line `sed`, heredocs, `git` inside a compound command).
  Use Edit/Write, or a script in the scratchpad, and one plain `git` command at a time.

### 6. Verified / not verified
- `npx vitest run`, `npm run lint`, `npx tsc --noEmit` (2026-12-01): all clean but the one test above.
- The pictures and the Reel sheet, with Nunito, in Chromium and WebKit:
  `NUNITO_WOFF2=<main checkout>/.next/static/media/ee40bb094c99a29a-s.p.woff2 node scripts/preview-promo-themes.cjs [webkit]`,
  written to `tmp/promo-previews/`. Looked at by eye; Andrew hasn't seen them.
- `/verify` was read; its game pages don't reach this code, and it seeds the shared production database, so the checks
  above stood in for it. No migration, sweep or wizard exists to test yet.

### 7. Open questions
§3.1 for Andrew. Nothing else blocks.

### 8. First steps
1. When Phase 13 is committed, rebase this branch onto `feat/crowd-sourced-nights`; run the tests.
2. `ChallengeGameType` + `REWARD_DEFINITIONS` entry (offered only with `canScheduleCrowdSourced()`), descriptions, the
   schedule lookup and pins, the wizard's maximum winners shown before saving, and the risqué-questions line.
3. Migration: a prize-checked stamp on nights and its partial index. The sweep, its SQL and ownership tests.
4. Results competition and adapter, promo prize types, `/rules`, plan status, decisions, Standing rules, this note.
