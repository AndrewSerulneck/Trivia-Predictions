# Snatchphrase — Phase 6 handoff (edge cases and test suite)

Written 2026-12-07 by Claude Sonnet 5.5 (high), the model the plan names for Phase 6. No work was handed to Haiku.

## Summary for Andrew

The awkward cases now have tests: joining late, coming back after being knocked out, losing signal, a player deleting
their account mid-match, 30 phones at once, and the phone keyboard. They found **one real bug, now fixed**: on a phone
held sideways with the keyboard open, the puzzle board disappeared. **Nothing is live:** it's saved on this computer
only, and the database changes are still unapplied (Phase 7).

**One check is written but has not been run:** 25 players answering in the same instant on a real database. This
computer has no database program of that kind, and my safety settings refused to run a downloaded one. To get it run,
either say yes to installing Postgres (`brew install postgresql@17`), or leave it for Phase 7.

**Running cost is higher than the plan said:** a simulated bar (8 phones and a TV) makes about **2,800 requests an
hour**, not 1,900. At 50 bars × 2 hours a night that's about 8.5 million a month instead of 5.7 million, likely a few
dollars to $10 more a month (prices not checked). Having phones double-check every 40 seconds instead of every 20 would
bring it to about 2,100. I didn't change it.

**Still waiting on you:** review of the 400 puzzles (`~/Documents/hightop-question-writer/snatchphrase/REVIEW.md`).

---

## For the next agent

### 1. Next phase, scope

**CR1: code review of Phases 1–6** (Opus 5.5 / high). `/code-review high` over `origin/main...the original game branch`;
verified findings become CR1.1, CR1.2, … in `docs/snatchphrase-plan.md` (CLAUDE.md §Code review findings), each awaiting
Andrew's OK. **Out of scope:** shipping (7), applying migrations.

### 2. Starting state

- Worktree `/Users/andrewserulneck/Documents/Trivia-Predictions/.claude/worktrees/snatchphrase`, branch
  the original game branch (PR #82), on top of `origin/main` `cf781eea`: Phase 1 `9cee9e56`, Phase 2 `40be7007`, C1 `b05a9c92`,
  Phase 3 `7803188d`, 4.1 `25f537d5`, 4.2 `275e1498`, 5 `51700d25`, Phase 6 (the commit "Snatchphrase Phase 6: …").
  **Not pushed**, no PR (push once, in Phase 7).
- Database: nothing applied or written. No env var added. No migration changed. No new package.
- The root checkout has other people's uncommitted edits. Don't touch it.

### 3. Decisions made (don't re-ask)

- Short frame (under 300 px of visible height): Back, category and ring share one row; the title and "1 / 5" are hidden;
  tiles shrink. CSS container queries on the game's frame, because an iPhone's keyboard doesn't shrink the page.
- The race script takes no connection string and starts its own throwaway server, so it can't reach Supabase. `pg` was
  not added to `package.json`.
- The safety-poll and kick-jitter timings are unchanged (see cost above).

### 4. Files

| File | What |
|---|---|
| `tests/snatchphrase-contract.test.ts` (new) | Standing rules read off the source: who touches answers, who calls each database function, only state/kick drive, no table writes, no cron, one on-screen name, no real puzzles in the repo. |
| `tests/snatchphrase-edge-cases.test.ts` (new) | Real routes on real SQL: late joiner, out after reload / second device / second tab, winner deleted mid-match and before payment. |
| `tests/snatchphrase-simulation.test.ts` (new) | 30 phones: one broadcast per step. 8 phones: under 3,200 requests per venue-hour. |
| `tests/components.snatchphrase-game.test.ts` | + after hidden / dropped, one read brings the full letter list; typed letters elsewhere stay. |
| `scripts/test-snatchphrase-race.cjs` (new) | `npm run test:snatchphrase-race`. Exit 0 pass, 1 fail, **2 not run**. |
| `scripts/simulate-snatchphrase.cjs` (new) | `npm run snatchphrase:simulate [-- --phones N --matches N --json]`. |
| `scripts/test-snatchphrase-keyboard.mjs` (new) | `npm run test:snatchphrase-keyboard`, against a running build (below). |
| `components/snatchphrase/SnatchphraseGame.tsx`, `SnatchphraseBoard.tsx` | The sideways-with-keyboard fix. |
| `scripts/test-snatchphrase-sql.cjs` | Exports `SCHEMA`; stale comment fixed. |
| `lib/snatchphrasePublic.ts` | Comment only. |

Where each row of the plan's Phase 6 table is tested:

| Edge case | Test |
|---|---|
| Late joiner | `snatchphrase-edge-cases` |
| Network drop / backgrounded | `components.snatchphrase-game` "staying in step" |
| Missed / out-of-order broadcast | `lib.snatchphrase-live` "broadcasts" |
| Simultaneous correct guesses | `test-snatchphrase-sql.cjs` (one after another); race script (**not run**) |
| Guess as the last letter lands, retry, incomplete board | `test-snatchphrase-sql.cjs`, `api.snatchphrase`, `components.snatchphrase-game` |
| Old puzzle id, room idle, credit repair, bank exhausted | `api.snatchphrase` |
| Eliminated reload / second device | `snatchphrase-edge-cases` |
| Typing over revealed tiles | `lib.snatchphrase-board` |
| Keyboard resize / rotation | `test-snatchphrase-keyboard.mjs` (not part of `npm run test`); real device in Phase 7 |
| Kick storm | `snatchphrase-simulation` |
| Nobody on the page | `api.snatchphrase`, `lib.venueScreen-snatchphrase` |
| Flag off | `api.snatchphrase`, `snatchphrase-wiring-contract`, `snatchphrase-phone-contract` |
| Player deleted mid-match | `snatchphrase-edge-cases`, `test-snatchphrase-sql.cjs` |

### 5. Facts and traps

- **For CR1, plausible and unverified:** `serverNowMs` (`lib/snatchphrase.ts`) is used both as the phone's clock sample
  and to drop older replies (`mergeSnatchphraseState`, `lib/snatchphraseLive.ts`). A kick's reply is stamped after its
  broadcasts are sent, so an older snapshot can carry a later stamp. If a guess reply that left earlier arrives after
  it, it is dropped (the player doesn't see "Out this round." until the next read). Needs the network to reorder two
  replies; it is also what made the Phase 3 phone-server test flaky.
- **Auto mode denied running downloaded Postgres binaries** (`@embedded-postgres/darwin-arm64` installed into the
  session scratchpad). Don't work around it; ask Andrew.
- The race script's SQL and assertions were run once on single-connection PGlite with `runRaces({ gate: false })`. That
  checks the script, **not the race**.
- Simulation results (seed 1, 3 matches, one-way latency 40–200 ms, 60 ms server time):

  | Phones | Broadcasts per step | Kicks per boundary | Letter arrives (median / 95%) | Requests / venue-hour | Realtime messages / venue-hour |
  |---|---|---|---|---|---|
  | 2 | 1 | 1.29 | 594 / 1275 ms | 1,192 | 1,095 |
  | 8 | 1 | 2.59 | 422 / 747 ms | 2,820 | 3,375 |
  | 30 | 1 | 6.87 | 315 / 455 ms | 8,251 | 11,567 |

  The plan's own parts add up to about 2,400, not the 1,900 it states; the rest of the gap is kicks (2.6, not 1.3).
- The simulation copies the phone hook's kick scheduling. If `lib/snatchphraseRealtime.ts` changes how it kicks or polls,
  change `reschedule` / `scheduleKick` / `poll` in the script too.
- `test-snatchphrase-keyboard.mjs` ignores WebSocket page errors (there is no Realtime server in that setup).

### 6. How to run, and verification (2026-12-07)

- `npm run test`: 682 files passed, 1 skipped; 9,608 tests passed, 13 skipped. The 17 Snatchphrase files also passed six
  runs in a row (210 tests). `npm run lint`, `npx tsc --noEmit`, `npm run test:snatchphrase-sql`, `npm run build`
  (switch on): pass.
- Keyboard check (worktree has no `.env.local`):
  `NEXT_PUBLIC_SNATCHPHRASE_ENABLED=true NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:9 NEXT_PUBLIC_SUPABASE_ANON_KEY=fake SUPABASE_SERVICE_ROLE_KEY=fake npm run build`,
  the same variables with `npx next start -p 3217`, then `npm run test:snatchphrase-keyboard`. All four passed (iPhone 13
  WebKit and Pixel 7 Chromium, own width and 289 px).
- Mutation-checked: removing the step de-duplication fails the 30-phone test (38 broadcasts); a hard-coded name and a
  `reveal_order` read in a component each fail the contract test.
- `/verify`: database seeding skipped on purpose (writes to production; tables not applied).
- **Unverified:** the 25-connection race; a real iPhone / Android keyboard and both native apps; real Realtime delivery;
  a real TV. All but the race are Phase 7.

### 7. Open questions for Andrew

- Install Postgres to run the race test?
- Safety poll 20 s → 40 s to save requests?
- O1 (name trademark check), C1's puzzle review, and from Phase 5: solo players earning Prizes, FAQ / rules / privacy
  mentions.

### 8. Recommended first steps for CR1

1. `git log --oneline -9` in the worktree; review `git diff origin/main...HEAD`.
2. Start with the two migrations, `lib/snatchphrasePublic.ts`, `lib/snatchphraseGuess.ts` and §5's first item.
3. Model / effort: **Opus 5.5 / high**.
