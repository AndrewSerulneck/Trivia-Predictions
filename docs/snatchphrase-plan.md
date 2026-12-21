# Snatchphrase — race-to-solve phrase game (plan)

**Renamed from Catchphrase in 2026-12 for trademark reasons: see `docs/snatchphrase-rename-plan.md`.**

**Status (2026-12-07):** **LIVE for everyone** (PR #82 merged, Production switch on). **Phases 1–7, C1, CR1–CR1.4
done.** Phase 7 closed by Andrew ("wrap this up") with the phone/app/TV play check waived and no first-evening usage
yet (0 matches played at close); both fold into **Phase 8 (~2026-12-14)**. Handoff:
`docs/snatchphrase-plan_PHASE_CR1.4_HANDOFF.md`. More 3–5 word puzzles in the writer repo await Andrew's review, then a
second sync.
Open question O1 (name trademark check) does not block building. Handoffs: `docs/snatchphrase-plan_PHASE_<N>_HANDOFF.md`.

## Summary for Andrew

A new group game for phones and venue TVs. Each puzzle shows a category and blank tiles (one per letter; spaces and
punctuation already shown). **Every 10 seconds one random letter appears**, on every phone and the TV at once. Players
type straight into the tiles with their phone keyboard. **First correct answer wins the puzzle.** A wrong answer knocks
that player out of that puzzle only; they can still watch. A match is **5 puzzles**; the winner of each puzzle gets
**10 points + 1 per letter still hidden**. Points count toward the venue leaderboard and partner Prizes.

It runs on its own like Category Blitz. No partner setup is needed, and it sleeps when nobody is playing. It shows on
venue TVs at launch (Live Trivia still takes priority). It ships behind an on/off switch, so it can be turned off in
one step. No app store release is needed unless Phase 3 finds the phone apps' keyboard setting must change.

**One change to your answer:** puzzles are kept in a JSON file as you chose, but in the **private** writer repo
(`hightop-question-writer`), not this one. This repo is **public** on GitHub, so anyone could look up every answer.

## Decisions (do not re-ask)

| # | Decision | Source |
|---|---|---|
| D1 | **Continuous**, like Category Blitz: a match starts only when a player's open game page drives it; it sleeps when idle. The TV and venue home only *peek* and never start anything. | Andrew, 2026-12-07 |
| D2 | **Race-to-submit, no freeze.** Letters keep revealing for everyone; no buzz-in, no pauses. | Andrew (spec) |
| D3 | **One strike per puzzle.** A wrong guess locks that player out until the puzzle ends; they keep watching. Next puzzle they play again. | Andrew (spec) |
| D4 | **Exact letters.** The guess must match every letter after normalizing (upper-case, accents stripped, non-letters ignored). No typo tolerance. | Andrew, 2026-12-07 |
| D5 | **Scoring: 10 + 1 per hidden letter** at the moment of the solve, measured on the **database's clock** inside the solve RPC. Constants in `lib/snatchphraseScoring.ts`. | Andrew, 2026-12-07 |
| D6 | **Points always awarded, solo too.** Andrew accepted that a lone player can farm by waiting. | Andrew, 2026-12-07 |
| D7 | **5 puzzles per match**, ~8 s winner/answer card between puzzles, ~30 s standings after puzzle 5, then a new match only if a game page drives one. | Andrew, 2026-12-07 |
| D8 | **Puzzles: canonical JSON written by ChatGPT/Codex**, checked by a validator, synced to a server-only table. **The JSON lives in the private writer repo**, never in this public repo (test fixtures use made-up phrases). | Andrew, 2026-12-07 + this plan (repo is public) |
| D9 | **On venue TVs at launch**, with its own switch (not `VENUE_SCREEN_RESERVED_GAMES_ENABLED`, which keeps Category Blitz off). Precedence: Live Trivia game > Live Trivia pre-game's last 15 min > Snatchphrase puzzle in play > rest of pre-game > idle carousel. | Andrew, 2026-12-07 |
| D10 | **On-screen name "Snatchphrase"**, from one constant `SNATCHPHRASE_NAME` (`lib/snatchphraseShared.ts`). Internal id `snatchphrase` everywhere (tables, routes, game keys), and it stays if the name changes. | Andrew, 2026-12-07 |
| D11 | **Original look and words.** No Wheel of Fortune name, art, sounds, layout or terms ("Toss-Up", "Puzzle Board", etc.). | Plan |
| D12 | **Feature flag `NEXT_PUBLIC_SNATCHPHRASE_ENABLED`** (default off = fully inert: no venue tile, no TV mode, API returns 404). Same convention as `NEXT_PUBLIC_DOMAIN_SPLIT_ENABLED`. Launch = flip on. | Plan |
| D13 | **Per-venue rooms** at launch (no global pooled room). | Plan |
| D14 | **Prize-eligible:** new `ChallengeGameType` `"snatchphrase"`, so partner Prizes can count its points. That makes it a prize challenge, so it needs a Share to social design (`docs/partner-social-promo-plan.md` rule). | Spec ("rewards flow") |
| D15 | **No cron, no server timer.** Reveal state is *derived* from the server clock on every read; 10 s pushes come from jittered client "kicks" that the server de-duplicates (the Category Blitz round-boundary pattern). Vercel cron can't run every 10 s anyway. | Plan (cost) |
| D16 | **TV listens on Realtime** plus a slow safety poll during a puzzle, instead of the 1 s poll Live Trivia uses (≈ 360 vs 3,600 requests per TV-hour). | Plan (cost) |
| D17 | **Snatchphrase sits after Category Blitz** on the TV. D9 didn't place Category Blitz (off on every display, D21); a round already in play keeps the screen, as the older rule. Revisit only at reserved phase R2. | Phase 4.1 |
| D18 | **"Every game" Prizes do not count Snatchphrase points.** Only a Prize that names it does. Name stays "Snatchphrase" (O1 open); 400 puzzles (O2). | Andrew, 2026-12-07 ("go with default answers") |

## Open questions for Andrew

- **O1 — name.** "Catch Phrase" is a Hasbro party-game trademark, and "Snatchphrase" is a long-running TV game show
  (ITV, and a US version). A different game with no shared look is probably fine, but get a quick trademark check
  before the name goes on store listings, merch or ads. Renaming costs one constant plus the tile and promo art.
  Doesn't block building.
- **O2 — content volume (Phase C1).** Default: **400 puzzles** for launch (≈ 80 matches before a venue sees a repeat
  under the 30-day no-repeat rule). Say if you want more or fewer.

## How it works (architecture)

### Timeline (all server clock; `lib/snatchphraseClock.ts`, pure)

For a puzzle with `L` letters, started at `t0`:
- `revealedCount(now) = clamp(floor((now − t0) / 10 000), 0, L)`. Positions revealed = `reveal_order[0 .. count−1]`.
- **First letter appears at `t0 + 10 s`**; the board starts fully blank.
- **Ends unsolved at `endsAt = t0 + L × 10 s`** (the moment the last letter appears). A solve is accepted only while
  `db now() < endsAt` and the puzzle is still open.
- After a solve or end: winner/answer card for `SOLVED_HOLD_MS = 8 000`; then the next puzzle's `t0`. After puzzle 5:
  `MATCH_STANDINGS_MS = 30 000`, then a new match **only when a game page drives** (D1).
- Content limits keep a puzzle ≤ 200 s: 8–20 letters, ≤ 5 words, longest word ≤ 11 letters (fits 289 px phones).

Puzzle lifecycle is advanced lazily by `driveSnatchphrase(roomId, now)`. It is called from the game page's GET and the
kick POST, never from peeks. Each step is a conditional insert/update (unique `(match_id, puzzle_index)`), so
concurrent drivers can't double-create. If nothing has driven a room for 10 minutes, the next drive marks the match
`abandoned` and starts fresh.

### What never leaves the server

- `phrase`, `answer_normalized` and `reveal_order` live in **`snatchphrase_puzzle_secrets`** (and the bank table). Both
  are service-role only, with no `anon`/`authenticated` grants. They are split from the public puzzle row, so a
  careless `select *` can't leak them.
- **Only `lib/snatchphrasePublic.ts`** builds client payloads (phone, TV, broadcast). It emits the board layout (word
  lengths, punctuation) plus only the positions already due by the clock. The full phrase goes out only once the
  puzzle is solved or ended. A contract test enforces this.
- The Realtime channel is public but carries only already-due letters. Its name is hashed like Category Blitz's
  (`snatchphraseChannelName`).

### Kick → broadcast protocol (D15)

1. Each phone knows `t0` and the server clock offset (from `serverNowMs`, as `nextDieClockSample` does for Category
   Blitz). At each boundary `t0 + k·10 s` it waits a random 0–1 500 ms. If `letters_revealed` with `step ≥ k` has
   arrived by then, it does nothing; otherwise it sends `POST /api/snatchphrase/kick`.
2. The server drives the room, computes `due = revealedCount(now)`, and runs
   `update snatchphrase_puzzles set broadcast_step = due where id = … and broadcast_step < due returning id`. Only the
   request that wins that update broadcasts.
3. The broadcast carries the **full list of revealed positions** (≤ 20 entries), not a delta, so a missed or
   out-of-order message can't corrupt a board.

Events on `snatchphrase:<hash>`:

| Event | Payload |
|---|---|
| `puzzle_started` | matchId, puzzleId, index (1–5), category, layout, startedAt, endsAt, revealIntervalMs, serverNowMs |
| `letters_revealed` | puzzleId, step, revealed: `[{position, letter}]` |
| `puzzle_solved` | puzzleId, winner display name, phrase, points, hiddenAtSolve |
| `puzzle_ended` | puzzleId, phrase (unsolved) |
| `match_complete` | matchId, standings (top 10: name, solves, points) |

Eliminations are private (never broadcast). The player's own state comes from their GET.

### API routes (all behind the D12 flag; session-bound user via `readSession` / `isSessionEnforced`, as the Category Blitz sessions route does)

- `GET /api/snatchphrase/state?venueId=&userId=[&peek=1]`. Without `peek`, and with live venue presence
  (`isVenuePresenceLive`): drives, then returns public state + `viewer` (`eliminated`, `isWinner`, match points) +
  `serverReceivedAtMs`/`serverNowMs` + `realtimeChannel`. With `peek=1`, or not at the bar: look-only, never drives.
  `Cache-Control: no-store` while a puzzle is open.
- `POST /api/snatchphrase/kick {venueId}`: needs a session cookie and drives. It returns nothing a GET wouldn't.
- `POST /api/snatchphrase/guess {venueId, puzzleId, guess}`: needs session + `maybeRequireActiveVenuePresence`, and
  calls the solve RPC. Results: `solved` (points) · `wrong` (eliminated) · `already_solved` (winner name) · `closed` ·
  `eliminated` · `stale` (with fresh state). Sending the same guess twice returns the stored outcome.

### Database (Phase 1 migration; follow `supabase/SECURE_TABLE_MIGRATION_CHECKLIST.md`)

- `snatchphrase_bank`: `id, slug unique, category, phrase, answer_normalized, letter_count, word_count, status
  ('active'|'retired'), source, created_at, updated_at`.
- `snatchphrase_matches`: `id, venue_id → venues, status ('active'|'complete'|'abandoned'), started_at,
  last_driven_at, completed_at`. Partial unique index: one `active` per venue.
- `snatchphrase_puzzles` (public-safe columns): `id, match_id, venue_id, puzzle_index 1..5, bank_id, category,
  layout jsonb, letter_count, started_at, ends_at, broadcast_step, status ('open'|'solved'|'unsolved'),
  winner_user_id → users ON DELETE SET NULL, solved_at, hidden_at_solve, base_points, points_awarded,
  points_credited_at`. Unique `(match_id, puzzle_index)`.
- `snatchphrase_puzzle_secrets`: `puzzle_id PK → snatchphrase_puzzles ON DELETE CASCADE, phrase,
  answer_normalized, reveal_order int[]`.
- `snatchphrase_attempts`: `id, puzzle_id, user_id → users ON DELETE CASCADE, venue_id, guess_normalized,
  is_correct, created_at`. **Unique `(puzzle_id, user_id)`**: one attempt per player per puzzle, which makes the
  one-strike rule hold.
- RPC **`snatchphrase_submit_guess(p_puzzle_id, p_user_id, p_venue_id, p_guess_normalized)`**: SECURITY DEFINER;
  `revoke all … from public, anon, authenticated; grant execute … to service_role`. In one transaction:
  `select … for update` the puzzle row (this serializes simultaneous submissions), then return the existing
  attempt's outcome if there is one. Otherwise: `status <> 'open'` → `already_solved`/`closed`; `now() >= ends_at`
  → `closed` (and mark the puzzle `unsolved`); wrong → insert attempt → `wrong`; right → insert attempt, set
  `status='solved'`, `winner_user_id`, `solved_at = now()`,
  `hidden_at_solve = L − revealedCount(now())`, `base_points = 10 + hidden_at_solve` → `solved`.
- RPC **`snatchphrase_credit_points(p_puzzle_id, p_final_points)`**: same grants. Idempotent: credits only when
  `points_credited_at is null`, sets `points_awarded`, and runs `update users set points = points + p_final_points`
  in the **same** statement batch. It is atomic, unlike Live Trivia's read-then-write. Flow: submit → (TS)
  `applyChallengeCampaignPoints({gameType:'snatchphrase', basePoints})` → credit(finalPoints). A drive repairs any
  solved puzzle whose credit is > 30 s overdue by crediting `base_points` (campaign multiplier skipped on that rare
  path; log it).
- Add `'snatchphrase'` to the `game_sessions_type_valid` and `challenge_campaigns_game_types_valid` checks (find
  the latest migration that redefines each and copy its full list).
- **As built (Phase 1):** the solve RPC also returns `not_started` (clock before `started_at`), `invalid` (not A–Z or
  wrong length; no strike) and `not_found` (puzzle or player not at this venue; the player's `users.venue_id` must equal
  `p_venue_id`). A player's later call gets their stored `solved`/`wrong` with `"repeat": true`; **only the call
  without `repeat` may apply campaign points** (not idempotent). The credit RPC returns `credited` /
  `already_credited` / `no_winner` (winner deleted → paid 0, repair stops) / `not_solved` / `not_found`, and raises on
  points outside 0–1000. `ends_at` is held to `started_at + letter_count × 10 s` by a CHECK.

## Phases

| Phase | What | Model | Effort | Reason |
|---|---|---|---|---|
| **1** | Schema, grants, RPCs, bank sync script, flag, standing rules | Opus 5.5 | high | Security boundary (what leaks), atomic race RPCs, points: costly to get wrong |
| **C1** | Puzzle content: writer-repo prompt + validator + 400 puzzles | Sonnet 5.5 (prompt, validator, sync run) · writing runs in **Codex / ChatGPT** in the writer repo (model: Codex's current default; exact version unknown) | medium | Well-specified content task; trivia AI must be OpenAI (CLAUDE.md) |
| **2** | Engine: clock, lifecycle driver, kick/broadcast, API routes, points + campaigns | Opus 5.5 | high | Shared engine spanning many files, concurrency, money-like points |
| **3** | Phone game: tile board, native keyboard, eliminated/solved/standings states | Sonnet 5.5 | high | Well-specified UI, but mobile keyboard/IME/viewport handling is fiddly |
| **4.1** | TV: new screen mode, precedence in `selectVenueScreenState`, Realtime on the TV, poll pacing | Opus 5.5 | medium | Shared TV selector and display rules; small but high blast radius |
| **4.2** | TV visuals: board, tile flips, next-letter countdown, winner callout, standings | Sonnet 5.5 | medium | Well-specified UI inside existing TV primitives |
| **5** | Venue integration: game tile + theme, tutorial cards, Prizes game type in wizards, Share to social design, analytics, ads suppression | Sonnet 5.5 | high | Many registries, each with a contract test; mechanical but wide |
| **6** | Edge cases + test suite: SQL tests, race test, simulation, Playwright | Sonnet 5.5 | high | Test design needs judgment; fixtures/boilerplate can go to Haiku 5.5 / medium |
| **CR1** | Code review of Phases 1–6 → remedial phases | Opus 5.5 | high | Review of security + concurrency code |
| **CR1.1** | SQL fixes in the unapplied migrations: late guess keeps the puzzle open (F1); only a player of this venue drives it (F3); leaderboard index (F2) | Opus 5.5 | high | Migration + who may drive a room (security); race-sensitive RPCs |
| **CR1.2** | Snatchphrase points on the today / week / month / year leaderboards (F2) | Sonnet 5.5 | medium | One well-specified source in an existing pattern, plus a test |
| **CR1.3** | Order phone replies by database read time, not reply-leave time (F7) | Sonnet 5.5 | medium | Small pure merge rule shared by phone and TV; test-first |
| **CR1.4** | Nits: sync answer-collision check (F4), arrow functions (F5), Tailwind comment (F6) | Haiku 5.5 | low | Mechanical edits plus one pure-function test |
| **7** | Ship: apply migration, preview device check, PR/CI/merge, sync puzzles, flag on, real-TV + phone check, usage counter baseline | Sonnet 5.5 | medium | Runbook steps; migration is additive and already reviewed |
| **8** | Usage/cost compare ~7 days after launch | Haiku 5.5 | low | Read counters, compare to the estimate, report |

**Branch and batching:** one branch the original game branch (PR #82) off `main`. Use a separate worktree so the root checkout's
unrelated uncommitted work stays put: a separate worktree on a new branch off `main`,
then `npm ci` there. Commit locally after every phase; **push once, in Phase 7** (one PR for 1–6 + CR1 fixes). Phase
C1's content commits go to the private writer repo.

---

## Phase 1 — Schema, security, RPCs, bank sync (Opus 5.5 / high)

**Goal:** tables, grants and the two RPCs exactly as in "Database" above, proven in PGlite; the flag; the sync
script; standing rules recorded. **Out of scope:** the engine (Phase 2), UI, real content (C1). **Do not apply the
migration to production in this phase**: it goes out in Phase 7 so CR1 fixes can fold into the same file. If a
later phase needs it live early, it's additive and safe to apply per §Database changes.

Files:
- `supabase/migrations/<ts>_snatchphrase.sql`: everything in "Database". RLS enabled on every table, with no policies
  for `anon`/`authenticated` (the browser never reads these tables). `grant … to service_role` on each table.
- `lib/snatchphraseShared.ts`: `SNATCHPHRASE_NAME`, timing constants, `snatchphraseChannelName(roomId)` (hashed, as
  `categoryBlitzChannelName`), `isSnatchphraseEnabled()` reading `NEXT_PUBLIC_SNATCHPHRASE_ENABLED`.
- `lib/snatchphraseNormalize.ts`: `normalizeGuess` (NFD, strip diacritics, upper-case, keep A–Z only) and
  `buildLayout(phrase)` → `[{word:[{kind:'letter',i}|{kind:'punct',ch}]}]`. Pure; shared by sync, engine and UI.
- `lib/snatchphraseScoring.ts`: `BASE_POINTS = 10`, `POINTS_PER_HIDDEN = 1`, `basePointsFor(hidden)`. The SQL mirrors
  it; a test pins both.
- `scripts/validate-snatchphrase-puzzles.cjs`: limits (8–20 letters, ≤ 5 words, word ≤ 11, ASCII letters plus
  `' - & . , ! ? :` only, no digits), duplicate `answer_normalized`, allowed categories, unique slugs.
- `scripts/sync-snatchphrase-puzzles.cjs` (`npm run snatchphrase:sync -- --file <path>`, `node --env-file=.env.local`).
  It reads the private repo's JSON, validates, and upserts the bank by slug. It **never deletes**: a puzzle missing
  from the file is left alone, and `status:"retired"` retires it. `--dry-run` prints counts.
- `tests/fixtures/snatchphrase-puzzles.json`: ~30 **made-up** puzzles marked `"fixture": true`. The sync script refuses
  any row marked `fixture`.
- `scripts/test-snatchphrase-sql.cjs` + `npm run test:snatchphrase-sql` (PGlite, the pattern of
  `scripts/test-pickem-points-sql.cjs`). It covers: first correct solve wins; a later correct guess →
  `already_solved`; wrong → `wrong` and a retry → `eliminated`; a guess at/after `ends_at` → `closed`; a repeated
  identical guess returns the stored outcome; credit pays once; `hidden_at_solve` is computed from `now()`;
  `anon`/`authenticated` can't execute either RPC or read any table.
- Add a **Feature rules** row to `CLAUDE.md` and `AGENTS.md`: `Snatchphrase | docs/snatchphrase-plan.md | Hidden
  letters leave the server only via lib/snatchphrasePublic.ts; solves only via snatchphrase_submit_guess`. CLAUDE.md is
  currently dirty in the root checkout with someone else's edits, so edit it in the worktree only.
- Read first: `supabase/SECURE_TABLE_MIGRATION_CHECKLIST.md`, `tests/supabase-migration-grants-contract.test.ts`,
  `tests/security-definer-execute-contract.test.ts`, `tests/lib.venue-fk-cascade-guard.test.ts`,
  `tests/lib.auth-users-fk-guard.test.ts`, and the player account deletion SQL (`npm run test:account-deletion-sql`).
  New FKs to `users`/`venues` must satisfy those guards (decide cascade vs set-null per the guard's rules and record
  why).

Verify: `npm run test`, `npm run test:snatchphrase-sql`, `npm run lint`, `npx tsc --noEmit`, validator green on
fixtures, and `supabase migration list` shows only this migration as new (not applied).

## Phase C1 — Puzzle content (Sonnet 5.5 / medium; writing in Codex / ChatGPT)

**Goal:** 400 validated puzzles in the private writer repo, reviewed by Andrew. **Out of scope:** syncing to
production (Phase 7). Can run in parallel with Phases 2–6.

- In `AndrewSerulneck/hightop-question-writer`: add `snatchphrase/puzzles.json` (`{slug, category, phrase, status}`),
  `snatchphrase/WRITING_RULES.md` and a Codex prompt.
- **Bar:** the Live Trivia *recall* bar (`lib/question-variety/factRules.cjs`). Players must produce the exact phrase,
  so it must be **widely known to the average American**: common sayings, famous titles, well-known places and people,
  everyday things. No niche references, nothing offensive, and no answers that are Wheel of Fortune trademarks or
  snatchphrases.
- **Starting categories** (Andrew may edit): Phrase, Thing, Place, Person, Food & Drink, Movie, TV Show, Song, Sports,
  Around the House, Bar Talk. Aim for an even spread; 8–20 letters; mostly 2–4 words.
- Copy the validator from Phase 1 (or call it via a path) and run it in the writer repo; zero errors before review.
- Andrew reviews the list (Google Sheet or the JSON); remove what he flags. Record counts in the handoff.

## Phase 2 — Engine, API, Realtime, points (Opus 5.5 / high)

**Goal:** a working server game, phone-agnostic. **Out of scope:** UI; TV mode (4.1).

Files:
- `lib/snatchphraseClock.ts` (pure): `revealedCount`, `endsAt`, `nextBoundaryMs`, `hiddenAt`, and phase derivation
  (`open` / `hold` / `standings` / `idle`).
- `lib/snatchphrase.ts` (`server-only`): `driveSnatchphrase(roomId, now)`, `peekSnatchphrase(roomId, now)`,
  `pickBankPuzzle(venueId)` (exclude bank ids shown at this venue in the last 30 days with one bounded indexed read;
  else least-recently-used), `createPuzzle` (crypto-random `reveal_order` via `crypto.getRandomValues`), stale-match
  abandon, credit repair.
- `lib/snatchphrasePublic.ts`: the only payload builder (D-rule). `toPublicPuzzle(puzzle, secrets, now)` emits revealed
  letters for due positions only, and the phrase only when `status <> 'open'`.
- `lib/snatchphraseBroadcast.ts`: `broadcastSnatchphrase(roomId, event, payload)` via `broadcastOnChannel` (await it).
- `lib/snatchphraseGuess.ts`: normalize → RPC → campaign points → credit → broadcast `puzzle_solved`.
- `app/api/snatchphrase/state/route.ts`, `kick/route.ts`, `guess/route.ts` (contracts above). Every route returns
  404 when the flag is off.
- `types/index.ts`: `SnatchphrasePublicState`, `SnatchphrasePuzzlePublic`, `SnatchphraseLayout`,
  `SnatchphraseGuessResult`, and `ChallengeGameType` += `"snatchphrase"` (the DB check was added in Phase 1).
- Usage counter `lib/snatchphraseUsageCounter.ts` (pattern: `lib/venueScreenUsageCounter.ts`): log counts of
  state/kick/guess requests and broadcasts per room-hour, so Phase 8 has a baseline. Log only; no paid metrics
  (no Observability Plus).

Key rules: server time only (`Date.now()` in routes; `now()` in SQL). The client's clock never decides anything.
`hidden_at_solve` comes from SQL. A kick or GET for a room with no active match and no driver doesn't create anything
unless it's a non-peek game-page call.

Verify: unit tests for clock/public builder (property test: for every fixture puzzle and every second in
`[t0−5s, endsAt+5s]`, the public payload never contains a letter whose position isn't due), route tests with mocked
`supabaseAdmin` (pattern: existing `tests/api.*` files), plus lint and typecheck.

Since 2026-12-21 the live function bodies are in `supabase/migrations/20261221200551_snatchphrase_rename.sql`.

**As built (Phase 2):** the lifecycle runs in SQL, not TypeScript: `snatchphrase_drive(venue, user, shuffle)` (migration
`20261207150621_…_engine.sql`) does one step per call on the database's clock under a per-venue advisory lock,
picks the bank puzzle (`snatchphrase_pick_bank`: 30-day no-repeat, else least recently shown), writes the puzzle and its
secrets in one transaction, bumps `broadcast_step`, and returns a snapshot plus the events this call won and overdue
credits. `snatchphrase_peek` is the read-only snapshot. So `pickBankPuzzle`/`createPuzzle` live in SQL; TypeScript only
supplies the crypto-random shuffle (`randomShuffle`), broadcasts, and repairs credits. One RPC per kick or GET. The bank
gained a `layout` column (written by the sync script). `puzzle_ended` comes from bumping `broadcast_step` to the letter
count; the row is marked `unsolved` only when its card ends, so a guess that reached the database before `ends_at` is
still judged by its own `now()`. Broadcast payloads carry a whole public puzzle (`{ puzzle }`), not separate fields; the
state reply has `serverNowMs` (database-aligned) and no `serverReceivedAtMs`. `"snatchphrase"` counts only toward a Prize
that names it; whether "every game" Prizes include it is a Phase 5 question for Andrew.

## Phase 3 — Phone game UI and keyboard (Sonnet 5.5 / high)

**Goal:** `/snatchphrase` playable on phones (Safari iOS, Chrome Android, both native app WebViews). **Out of scope:**
venue tile (Phase 5).

Files:
- `app/snatchphrase/page.tsx`: inside `GameLandingExperience`, with tutorial cards via `TutorialStatementPanel`. Add
  the game to `STATEMENT_LAYOUT_GAMES` in `components/venue/GameIdentityPanel.tsx`; copy has one home,
  `lib/snatchphraseHowToPlay.ts`. Check at 350 px and 289 px (`tests/tutorial-statement-layout-contract.test.ts`).
- `lib/snatchphraseRealtime.ts` (client hook, modelled on `lib/categoryBlitzRealtime.ts` but much smaller): load
  state, subscribe to the channel, server clock offset, jittered kicks, re-fetch on `visibilitychange`/`online`/
  channel re-subscribe, 20 s safety poll (3 s while the channel is down).
- `lib/snatchphraseBoard.ts` (pure, unit-tested): cell model, `nextEditable`, `prevEditable`, `applyReveal` (a revealed
  letter **replaces** whatever the player typed there; if the cursor sat there it moves to the next editable cell),
  `isComplete`, `toGuess`.
- `components/snatchphrase/`: `SnatchphraseGame.tsx`, `SnatchphraseBoard.tsx`, `TileKeyboardInput.tsx`,
  `NextLetterRing.tsx`, `EliminatedBanner.tsx` ("Out this round."), `SolvedCard.tsx`, `MatchStandings.tsx`.

Keyboard mechanics (`TileKeyboardInput`):
- **One visually hidden `<input>`** stays focused while the board is tapped (no per-tile inputs). Attributes:
  `autocomplete="off" autocorrect="off" autocapitalize="characters" spellcheck={false} inputMode="text"
  enterKeyHint="go"`, and 16 px+ computed font size so iOS doesn't zoom (visually hidden still counts).
- Read **`input` events and diff the value** rather than `keydown`. Android Gboard sends keyCode 229 and composition
  events, so handle `compositionend` and ignore mid-composition values. Non-letters are dropped. Backspace on an
  empty value (`deleteContentBackward`) clears the previous editable cell. Paste fills cells in order.
- Tapping a tile moves the cursor there (only editable tiles; revealed tiles and punctuation are skipped).
- **Submit** is enabled only when every editable tile is filled. An incomplete board is never sent and never costs a
  strike. Enter/Go submits. A confirm step is not needed (one strike is the stakes; keep copy minimal).
- Viewport: reuse Category Blitz's `visualViewport` resize/scroll handling in `CategoryBlitzGame.tsx` (frame geometry
  helpers). Keep board + Submit above the keyboard on iOS and Android, with no layout jump on each reveal. Board
  wraps by whole words; tile size steps down for long words to fit 289 px.
- States: playing · eliminated (board keeps updating, input disabled, banner) · solved-by-me · solved-by-other ·
  ended-unsolved · standings · waiting-for-next. Reduce Motion: no tile flips, instant fills.
- Rules: Tailwind tokens only (light + dark), no text < 12 px, Nunito, `HightopLoader` only, `ExitBackButton` via the
  shell, minimal copy (product copy rule).
- **Native app:** read `docs/native-app-store-plan.md` §Standing rules. If keyboard resize needs a Capacitor
  Keyboard plugin config change under `native/`, that is a shell change → automatic store release (CLAUDE.md). Prefer
  a pure web fix and record which it was.
- Dev-only fixture driver (`NODE_ENV !== "production"`) that fakes reveals for Playwright and local feel testing.
  Never shipped in production bundles; pinned by a test.

Verify: unit tests for the board model; Playwright from a scratchpad clone with mocked routes (CLAUDE.md §Manual
testing) at 390×844 and 289 px, with WebKit iPhone emulation, typing, backspace across revealed tiles, a reveal landing
on the cursor, and paste.

**As built (Phase 3):** as above, with these differences. The hidden field's value is diffed **during** composition too
(only the reset waits), because ignoring it would leave the tiles empty while an Android keyboard composes a word. The
keyboard frame is `components/crowd-sourced/useGameFrame.ts` (the compact form of Category Blitz's handling). The screen
is dark only (only four screens have a light theme). Merge rules for replies and broadcasts are pure, in
`lib/snatchphraseLive.ts` (Phase 4.1 can reuse them); requests are in `lib/snatchphraseTransport.ts`. Pulled forward from
Phase 5 because the page needs them: the `snatchphrase` game key, card and a **placeholder** tile theme (not on Venue
Home), the play-session type, the auth guard and app shell entries, and no bottom banner ad. No `native/` change, so no
store release.

## Phase 4.1 — TV mode, precedence, Realtime (Opus 5.5 / medium)

**Goal:** `VenueScreenState` gains `mode: "snatchphrase"` and the TV follows a puzzle within ~1 s.

- Read first: §Standing rules of `docs/live-trivia-pregame-and-display-cleanup-plan.md` (precedence lives only in
  `selectVenueScreenState`; no player runtime on display paths) and of
  `docs/venue-display-hype-and-intro-stinger-plan.md` (game moments only via `useFx`/`useFxMoment` keys; nothing
  replays on a poll tick).
- `lib/venueScreen.ts`: `getVenueScreenState` adds one `peekSnatchphrase` read when the flag is on; the selector
  applies the D9 precedence. A Snatchphrase payload uses `lib/snatchphrasePublic.ts`.
- `lib/venueScreenTiming.ts`: poll 10 s while the TV's Realtime channel is subscribed, 2 s if it isn't (fallback),
  20 s idle as today. `isGoLiveTransition` includes `snatchphrase`. Add `snatchphrase` debug fixtures to `?mode=`.
- `components/venue-screen/VenueScreenClient.tsx`: subscribe to the room's channel only in `snatchphrase` mode and
  merge events into state. The TV **never kicks**: it only peeks (sleep rule). Clock-derived reveals still show on
  its polls if no phone kicks.
- Check that the Fire TV apps (Fire OS WebView and Vega) hold a Supabase Realtime websocket. If one can't, it falls
  back to the 2 s poll automatically. Record which.
- Tests: selector precedence table test, debug-fixture test, contract that display paths still load no player runtime.

**As built (Phase 4.1):** `VenueScreenState` mode `"snatchphrase"` carries a `SnatchphrasePublicState` built by
`toPublicState` with no viewer. Precedence (D17): Live Trivia > pre-game's last 15 min > Category Blitz (off, D21)
> Snatchphrase > pre-game 60→15 min > Squares > Bracket > idle. The peek runs only with the switch on and when Snatchphrase
could win (`snatchphraseCouldShow`: no Live Trivia game, not the pre-game's last 15 minutes), chained after the Live
Trivia read, so a 1 s Live Trivia poll never pays for it; a failed peek falls back to the screen it would otherwise show.
Poll pace in Snatchphrase mode: 10 s with the channel up, 2 s without. The TV merges polls and broadcasts with the
phone's pure rules (`lib/venueScreenSnatchphrase.ts` over `lib/snatchphraseLive.ts`) and listens via
`subscribeSnatchphraseChannel` (extracted from the phone transport). It never listens on a `?mode=` fixture or the Try
demo. Fixtures: `?mode=snatchphrase`, `snatchphrase-solved`, `snatchphrase-standings`. The go-live takeover fires on idle /
pre-game → Snatchphrase. `components/venue-screen/SnatchphraseScreen.tsx` is a **plain placeholder** for 4.2.
Fire TV websocket: **unverified** (no device run in 4.1); the 2 s fallback covers a TV that can't connect. Check in
Phase 7.

## Phase 4.2 — TV visuals (Sonnet 5.5 / medium)

- `components/venue-screen/SnatchphraseScreen.tsx` + `TvSnatchphraseBoard.tsx` inside `TvSlideCanvas` /
  `AutoScaleToFit`; brand tokens `lib/venueScreenBrand.ts`. Category banner; big tile board (readable across a bar);
  tile flip on reveal (keyed `useFx` moment per step); thin 10 s next-letter ring; winner callout ("<name> got it" +
  phrase + points); unsolved answer card; 30 s match standings; join QR (`AppDownloadQr` / join QR per existing TV
  slides). Inline styles allowed only here (CLAUDE.md exception). Reduce motion respected. Run
  `npm run test:venue-screen-overflow` on long phrases.

**As built (Phase 4.2):** `SnatchphraseScreen.tsx` + `TvSnatchphraseBoard.tsx`, drawn at the stage's own size with
`AutoScaleToFit` (no `TvSlideCanvas`). The full board is the answer, so the winner card says only "<name> got it +N" and
an unsolved one "No one got it". The "Get the app" QR (`TvAppCorner`) is on every Snatchphrase screen (puzzle, card,
standings), twinkles off; the D16 list in the display plan says so. Tile flips are the phone's CSS keyframe, gated by
`useFxMoment("snatchphrase:<puzzle>:<letters>")`: a framer entrance is cancelled by `ScreenTransition`'s
`initial={false}`. The winner confetti ends above the QR.

## Phase 5 — Venue integration (Sonnet 5.5 / high)

- `lib/venueGameCards.ts`: entry `snatchphrase` (path `/snatchphrase`, `VENUE_HOME_GAME_KEYS`, path detection), shown
  only when the flag is on; "LIVE" badge via one `peek=1` read on venue home load (no polling).
- `components/game-themes/gameTileThemes.ts`: one `GAME_TILE_THEMES` entry, vector art, no logos, original look
  (D11). Read `docs/game-themes-plan.md` §Standing rules.
- `lib/promo/promoTemplates.ts` + `PROMO_THEMES`: `PromoGameId` `"snatchphrase"` and a Share to social design (rule in
  `docs/partner-social-promo-plan.md`); `promoGameForPrizeGameType` maps it.
- Prizes: offer `snatchphrase` wherever a Prize picks a game type (`lib/rewardDefinitions.ts`, `lib/rewardGameSlots.ts`
  / wizard steps). Read `docs/rewards-system-plan.md` §Standing rules first. Screens say **Prize**, never "Reward".
- Analytics: `startGameSession` game type `snatchphrase` (constraint added in Phase 1); `lib/pageNames.ts`.
- Ads: no popup ad may open while a puzzle is open on `/snatchphrase` (check `lib/adPlacements.ts` /
  `lib/adSlotRegistry.ts`; mirror how Category Blitz rounds are protected, or add the rule).
- Native app: `/snatchphrase` is a player path, so it opens in the app; nothing to add beyond confirming
  `tests/native-app-contract.test.ts` passes.
- Not in scope (ask Andrew later): `/info` marketing copy, partner Results page entry, career stats.

**As built (Phase 5):** as above. The Prize is `snatchphrase_challenge` (`lib/snatchphrasePrizes.ts`): a points target only
(100 / 250 / 500 / 1,000, default 250, steps of 10), every day, week (from Monday), month or year; no one-time form, no
game winner, no places. It takes the ordinary points-target path in `createReward`, judged as a game played every day,
so no migration was needed. New description shape `calendar: "any_time"`. A daily win is never pinned to another game on
Results. Venue Home: button after Category Blitz and Crowd Sourced, LIVE from one `peek=1` read per visit. Share to
social: its own design, offered while the switch is on. Popup ads already couldn't open on `/snatchphrase`
(`resolvePageKey`), now pinned. `lib/rewardGameSlots.ts` needed nothing. Pinned by
`tests/snatchphrase-wiring-contract.test.ts`.

## Phase 6 — Edge cases and test suite (Sonnet 5.5 / high)

Add or extend tests so each edge case below has one:

| Edge case | Expected behaviour | Test |
|---|---|---|
| Late joiner mid-puzzle | GET returns current layout + all due letters; can guess at once | route test |
| Network drop / app backgrounded | On re-subscribe, `visibilitychange` or `online` → GET; full revealed list replaces local | hook test (fake timers) |
| Missed or out-of-order broadcast | Full-list payload; `step` lower than local ignored | board/hook test |
| Simultaneous correct guesses | Row lock: first committed wins; others `already_solved` + winner | PGlite sequential + **real-Postgres race** (below) |
| Correct guess as last letter lands | Accepted iff DB `now() < ends_at` | SQL test with fixed clock |
| Guess for an old puzzle id | `stale` + fresh state | route test |
| Retry after timeout (same guess) | Stored outcome returned, no second strike | SQL test |
| Eliminated player reloads / second device / second tab | `viewer.eliminated` from the attempts row | route test |
| Typing over revealed tiles | Not editable; cursor skips; reveal overwrites a typed letter | board test |
| Incomplete board | Submit disabled; never sent | component test |
| Keyboard resize / rotation | Board + Submit visible; no jump on reveal | Playwright (iPhone + Pixel emulation) + device check in Phase 7 |
| Kick storm (30 phones) | ≤ ~2 server broadcasts per step | simulation |
| Nobody on the page | Nothing created; TV shows idle once match is stale | peek contract test |
| Room idle > 10 min | Next drive abandons and starts fresh | engine test |
| Credit crashed mid-way | Repair credits base points once | engine + SQL test |
| Bank nearly exhausted at a venue | Falls back to least-recently-used | engine test |
| Flag off | No tile, no TV mode, routes 404 | contract test |
| Player deleted mid-match | FK set-null / cascade per guard; match continues | SQL test |

- `scripts/test-snatchphrase-race.cjs` (`npm run test:snatchphrase-race`): 25 concurrent `pg` connections each call
  `snatchphrase_submit_guess` with the right answer against a **throwaway local Postgres** (`initdb` in the
  scratchpad, or Docker), never Supabase. Exactly one `solved`. If no local Postgres is available, say so in the
  handoff and mark this "unverified"; PGlite is single-connection and can't race.
- `scripts/simulate-snatchphrase.cjs` (`npm run snatchphrase:simulate`): fake clock, N fake clients, kicks with jitter;
  prints broadcasts per step and requests per match (feeds the cost check).
- `tests/snatchphrase-contract.test.ts`: only `lib/snatchphrasePublic.ts` reads `snatchphrase_puzzle_secrets`
  columns; no route imports secrets directly; no `vercel.json` cron for snatchphrase; on-screen name only via
  `SNATCHPHRASE_NAME`; peeks never call `driveSnatchphrase`; fixtures never synced.
- Fixture/boilerplate generation may be handed to Haiku 5.5 / medium; record it in the handoff.

**As built (Phase 6):** every row above has a test (the map is in the Phase 6 handoff). New:
`snatchphrase-contract`, `snatchphrase-edge-cases`, `snatchphrase-simulation`, and the scripts `test:snatchphrase-race`,
`snatchphrase:simulate` and `test:snatchphrase-keyboard`. The kick storm gives exactly one broadcast per step. The keyboard
check found one bug, fixed: sideways with the keyboard up, the board was hidden (a short-frame layout under 300 px).
**The real-Postgres race is unverified:** no local Postgres, and auto mode refused to run downloaded binaries.

## CR1 — Code review (Opus 5.5 / high)

`/code-review high` over the branch diff. Findings become remedial phases CR1.1, CR1.2, … in this plan (CLAUDE.md
§Code review findings), each awaiting Andrew's OK, except a live security hole (none possible pre-launch).

**Done 2026-12-07** (Opus 5.5 / high) over `origin/main...the original game branch` at `6846e568` (123 files). Every finding
below was checked against the code by hand. All were introduced on this branch. **Nothing is live** (switch off,
migrations unapplied), so none is a live hole. Handoff: `docs/snatchphrase-plan_PHASE_CR1_HANDOFF.md`.
**CR1.1 and CR1.2 done 2026-12-07** (handoffs `docs/snatchphrase-plan_PHASE_CR1.1_HANDOFF.md`, `…CR1.2…`).
**CR1.3 done 2026-12-07.** **CR1.4 done 2026-12-07** (Andrew's OK, with Phase 7's close).

### CR1 findings

| # | Finding | file:line | Introduced / pre-existing / nit | Severity | Failure scenario | Fix | Phase |
|---|---|---|---|---|---|---|---|
| F1 | A guess at or after `ends_at` marks the puzzle `unsolved`, so the driver never sends `puzzle_ended` (it requires `status = 'open'`) | `supabase/migrations/20261207144209_….sql:296-298`; `…150621_snatchphrase_engine.sql:312` | Introduced | Medium | Someone guesses half a second after the last letter's moment, before any kick. The guess returns `closed` and marks the row unsolved. The next drive skips `puzzle_ended`, so nothing is broadcast; the TV waits for its 10 s poll and can miss most or all of the 8 s "No one got it" card. Phones catch up only through kicks. | In `snatchphrase_submit_guess`, return `closed` **without** the `update … set status = 'unsolved'`. The driver already marks it unsolved when the card ends (engine line 318), which is what the plan's "As built (Phase 2)" says. | CR1.1 |
| F2 | Snatchphrase points count on the all-time board only, not on today / week / month / year | `lib/leaderboard.ts:157-385` (`getSourceLeaderboardForVenue`) | Introduced | Medium | A player wins 3 puzzles tonight for 60 points. Their all-time rank rises, but "Today" and "This week" show no Snatchphrase points and may leave them off. The plan says points count toward the venue leaderboard. Prize progress is separate and unaffected. | Add a Snatchphrase source, "all" only like Crowd Sourced, read only while the switch is on: `snatchphrase_puzzles` `winner_user_id, points_awarded` for the venue, `status = 'solved'`, credited, time-filtered on `solved_at`. Partial index in CR1.1. | CR1.1 (index), CR1.2 |
| F3 | Any signed-in player can drive any venue's room, not just their own | `lib/snatchphraseRoute.ts:47-51`; `…150621_snatchphrase_engine.sql:253-262` (`snatchphrase_drive`) | Introduced | Medium-high | With `VENUE_PRESENCE_ENFORCEMENT` off (the code default), a player of venue A calls `GET /api/snatchphrase/state?venueId=B` every 20 s. Venue B's room runs matches no one there plays; B's TV gets the go-live takeover, holds the screen ahead of the 60→15-minute Live Trivia pre-game, and never sleeps (against D1). The variable is set on Vercel for all three environments; its value was not read, so whether this is reachable in production is unknown. The fix is cheap either way. | In `snatchphrase_drive`, before the advisory lock: if `p_user_id` is null or `users.venue_id` is not `p_venue_id`, return the read-only snapshot without driving (the same check the solve RPC makes). No extra round trip. | CR1.1 |
| F4 | The puzzle sync can stop halfway: it upserts in 200-row chunks with no transaction, and the planner never checks answers against the partial unique index `snatchphrase_bank_active_answer_key` | `scripts/sync-snatchphrase-puzzles.cjs:94-98`; `lib/snatchphrasePuzzleRules.ts:187-221` | Nit | Low | The bank has active `old-x` (HAPPYHOUR), no longer in the file; the file adds active `happy-hour` with the same answer. Validation passes, chunk 1 commits, chunk 2 fails on the unique index; the bank is half-synced. Swapping answers between two slugs in one file fails the same way. | In `planSnatchphraseSync`, refuse (before any write) when a file row's active answer equals the active answer of a **different** slug in the bank. Message: retire the old slug in one sync, add the new one in the next. | CR1.4 |
| F5 | New code uses `function` declarations; CLAUDE.md asks for arrow functions | `components/venue-screen/useSnatchphraseTvChannel.ts:12`; `components/venue-screen/SnatchphraseScreen.tsx:149`; `lib/venueScreen.ts:512,522` | Nit | Low | Style rule only. (`lib/venueScreen.ts` already uses `function` throughout, so convert only the two new ones.) | Rewrite as `export const … = (…) => …`. | CR1.4 |
| F6 | The new `snatchphrase-flip` keyframe was inserted between the stinger fail-safe's comment and its keyframe | `tailwind.config.ts:215-223` | Nit | Low | Someone editing the stinger fail-safe reads the comment as describing `snatchphrase-flip`. | Move `snatchphrase-flip` above the comment. | CR1.4 |
| F7 | A guess reply can be dropped by the phone as "older" because the stamp used to order replies (`serverNowMs`) is taken as a reply **leaves**, after its broadcasts, not when its data was read | `lib/snatchphraseLive.ts:33`; `lib/snatchphrase.ts:29-30`; `lib/snatchphraseRealtime.ts:143-144` | Introduced (flagged in the Phase 6 handoff) | Low; verified in code, rare in practice | A kick reads the room just before a wrong guess commits, then spends ~300 ms broadcasting, so its reply's stamp is later than the guess reply's. If the network delivers the kick's reply first, the guess reply is dropped as older; the player doesn't see "Out this round." until the next read (≤ ~10 s), and a second Submit returns `eliminated`. Needs two replies to arrive out of order. Also the likely cause of the flaky Phase 3 phone-server test. | Add `snapshotAtMs` (the database's `now()` when the snapshot was read, i.e. `snapshot.nowMs`) to `SnatchphrasePublicState`; order replies by it in `mergeSnatchphraseState`; keep `serverNowMs` only as the clock sample. | CR1.3 |

### CR1 remedial phase details

All on branch the original game branch (PR #82), worktree `.claude/worktrees/snatchphrase`. Commit locally after each; **don't push**
(one PR in Phase 7). The two migrations are **not applied**, so CR1.1 edits them in place, as Phase 1 planned ("CR1
fixes can fold into the same file"). Before editing, run `supabase migration list` from the worktree and confirm
`20261207144209` and `20261207150621` are still local-only; if either shows as applied on production, stop and write a
new migration instead. Proof for every phase: `npm run test`, `npm run lint`, `npx tsc --noEmit`, plus the commands
named below.

#### CR1.1 — SQL fixes (Opus 5.5 / high). **Done 2026-12-07.**

**As built:** F1 — `snatchphrase_submit_guess` returns `closed` past `ends_at` without writing; the driver alone marks
the puzzle unsolved. F3 — `snatchphrase_drive` returns `snatchphrase_snapshot_at` (no `events`, no `repair`, nothing
written) unless `p_user_id` is a `users` row with `venue_id = p_venue_id`; the check sits after the venue and shuffle
checks and before the advisory lock. F2 — partial index `snatchphrase_puzzles_venue_solved_idx (venue_id, solved_at)
where status = 'solved'`. Tests: `scripts/test-snatchphrase-sql.cjs` (late guess keeps `open`; outsider and null
drives equal a peek and move nothing; the next local drive broadcasts `puzzle_ended`; a fresh venue stays empty for
outsiders and starts for its own player). The engine test and the 25-connection race script now drive as a player of
the venue. Simulation unchanged (8 phones: 2.59 kicks per boundary, 2,820 requests per venue-hour).


1. **F1.** `scripts/test-snatchphrase-sql.cjs:270-271` currently pins the bug (`"and a late guess closes it"`). Change
   that test first so it **fails**: after a late guess returns `{ outcome: "closed" }`, the row's status is still
   `open`, and the next `snatchphrase_drive` for that venue returns a `puzzle_ended` event for that puzzle. Run
   `npm run test:snatchphrase-sql` and see it fail. Then in `20261207144209_….sql`, in
   `snatchphrase_submit_guess`, delete the `update snatchphrase_puzzles set status = 'unsolved' …` line in the
   `v_now >= v_puzzle.ends_at` branch (keep the `return … 'closed'`). Fix the comment above the function if it
   mentions marking unsolved. Check the engine's other `status <> 'open'` / `status = 'open'` checks still make sense.
2. **F3.** Add an SQL test: a user whose `users.venue_id` is `v2` calls `snatchphrase_drive('v1', user, shuffle)` → no
   `snatchphrase_matches` row is created for `v1`, and the reply is a snapshot like `snatchphrase_peek`'s. Also: a null
   user drives nothing. See both fail. Then in `20261207150621_…_engine.sql`, in `snatchphrase_drive`, after
   the venue/shuffle checks and **before** `pg_advisory_xact_lock`, add: if `p_user_id is null or not exists (select 1
   from users u where u.id = p_user_id and u.venue_id = p_venue_id)` then `return
   public.snatchphrase_snapshot_at(p_venue_id, p_user_id, now())` (check that `lib/snatchphrase.ts` `driveSnatchphrase`
   parses a reply with no `events` as zero events; `parseEvents(raw.events)`). Update `mayDrive`'s comment in
   `lib/snatchphraseRoute.ts` to say the database also checks the player's venue. Add a route test in
   `tests/api.snatchphrase.test.ts` if the mock makes it cheap; the SQL test is the one that matters.
3. **F2 index.** In `20261207144209_….sql`, add
   `create index snatchphrase_puzzles_venue_solved_idx on public.snatchphrase_puzzles (venue_id, solved_at) where
   status = 'solved';` (an index needs no grant).
4. Run `npm run test:snatchphrase-sql`, `npm run test`, lint, typecheck. Run `npm run snatchphrase:simulate` once and
   confirm the 8-phone numbers in the Phase 6 handoff haven't moved (the venue check adds no request).

#### CR1.2 — Snatchphrase on the timed leaderboards (Sonnet 5.5 / medium). **Done 2026-12-07.**

**As built:** `snatchphrasePromise` in `lib/leaderboard.ts`, as written below. The Phase 6 contract test "no code reads a
Snatchphrase table directly" now allows exactly that one read (no answer columns). No game-filter entry.

1. In `tests/lib.leaderboard.test.ts` (it already covers the Crowd Sourced source), add a case: switch on, a solved, credited Snatchphrase puzzle
   today with `points_awarded: 12` for user X at the venue → X has 12 points on the `today` board. And: switch off →
   `snatchphrase_puzzles` is never read. See it fail.
2. In `lib/leaderboard.ts`, next to `crowdSourcedPromise`: `snatchphrasePromise = game === "all" &&
   isSnatchphraseEnabled() ? withTimedLeaderboardQuery(…from("snatchphrase_puzzles").select("winner_user_id,
   points_awarded").eq("venue_id", venueId).eq("status", "solved").not("points_credited_at", "is", null)
   .gt("points_awarded", 0).limit(MAX_POINT_ROWS_PER_SOURCE)…applyTimeRange(query, "solved_at")) : null`. Add it to
   the `Promise.all` and add `winner_user_id`'s points with `addPoints`. Cost: one bounded indexed read per timed
   leaderboard load, only with the switch on.
3. Out of scope: a "Snatchphrase" entry in the game filter (ask Andrew if he wants one).

#### CR1.3 — Order replies by read time (Sonnet 5.5 / medium). **Done 2026-12-07.**

**As built:** as written below, plus: the `puzzle_started` broadcast carries `snapshotAtMs`, and a reply showing an
earlier puzzle than the one on screen is ignored (a read that overlaps a new puzzle being saved can carry a later
stamp). Handoff: `docs/snatchphrase-plan_PHASE_CR1.3_HANDOFF.md`.

1. In `tests/lib.snatchphrase-live.test.ts`, add: `prev` = a kick reply (`snapshotAtMs: 1000, serverNowMs: 1400`, not
   eliminated); `next` = a guess reply for the same puzzle (`snapshotAtMs: 1200, serverNowMs: 1300`,
   `viewer.eliminated: true`) → merged state is eliminated. And the reverse (next read earlier than prev) → prev kept.
   See the first fail.
2. Add `snapshotAtMs: number` to `SnatchphrasePublicState` (`types/index.ts`), set from `snapshot.nowMs` in
   `lib/snatchphrasePublic.ts` `toPublicState`. In `mergeSnatchphraseState`, compare `snapshotAtMs` (treat a missing
   value as 0 for old payloads) instead of `serverNowMs`. Keep `serverNowMs` as the clock sample everywhere else.
   Check the broadcast merge path in `lib/snatchphraseLive.ts` (line ~121) and the TV's `lib/venueScreenSnatchphrase.ts`
   use the same rule.
3. Run the Snatchphrase test files six times in a row (`npx vitest run tests/*snatchphrase* --repeat`-style loop) to see
   if the Phase 3 phone-server flake is gone; record the result.

#### CR1.4 — Nits (Haiku 5.5 / low). Done 2026-12-07.

1. **F4.** Test first in `tests/lib.snatchphrase-shared.test.ts` (it already tests `planSnatchphraseSync`): bank has active `old-x`
   with answer `HAPPYHOUR`; the file adds active `happy-hour` with the same answer → the plan is refused, with a
   message naming both slugs. Then add that check to `planSnatchphraseSync` (return a refusal the script prints before
   any write; the script exits 1 with "Nothing synced.").
2. **F5.** Rewrite `useSnatchphraseTvChannel` (`components/venue-screen/useSnatchphraseTvChannel.ts`),
   `SnatchphraseScreen` (`components/venue-screen/SnatchphraseScreen.tsx`), and `snatchphraseCouldShow` /
   `getSnatchphraseScreenInput` (`lib/venueScreen.ts`) as `export const … = (…) => …`. Watch for hoisting: an arrow
   const used before its definition in the same file breaks.
3. **F6.** In `tailwind.config.ts`, move the `snatchphrase-flip` keyframe above the `// TvIntroStinger's no-JS fail-safe`
   comment.

## Phase 7 — Ship (Sonnet 5.5 / medium)

1. `supabase migration list` + `supabase db push --dry-run` show **only** the Snatchphrase migration(s); push; check
   on production without writing (tables exist, grants: `anon` can't select; RPC execute denied to `authenticated`).
2. `npm run snatchphrase:sync -- --file ../hightop-question-writer/snatchphrase/puzzles.json --dry-run`, then for real.
   Record counts.
3. Set `NEXT_PUBLIC_SNATCHPHRASE_ENABLED=true` for **Preview** only (`vercel env add`). Push with `[preview]` in the
   commit message (preview builds are opt-in). Device check on the preview with a God Mode account at a test venue:
   iPhone Safari, Android Chrome, both native apps (keyboard!), and a Fire TV on the Display URL. **Preview shares
   the production database**, so this writes real rows/points at the test venue only.
4. PR → `gh pr checks <n> --watch` once → merge (auto-merge when green and verified).
5. Set the flag for **Production** and redeploy (a `NEXT_PUBLIC_*` var needs a build). Real-TV check at one venue.
6. Record the usage-counter baseline for the first evening. Handoff + plan status. Tell Andrew it's live.

## Phase 8 — Usage and cost compare (Haiku 5.5 / low), ~7 days after launch

Read the Snatchphrase usage counters and Supabase Realtime message usage, compare with the estimate below, and report
material differences to Andrew. **Also carries Phase 7's waived items:** first-evening usage (compare
(state+peek+kick+guess) ÷ rooms ÷ hours with 2,800; row counts in `snatchphrase_matches` / `snatchphrase_puzzles` as the
durable fallback) and, if Andrew wants it, the phone/app/TV play check. If still 0 matches, say so and stop.

---

## Cost estimate (D15, D16; measure in Phase 7, compare in Phase 8)

Assumptions per active venue-hour: 8 players + 1 TV, ~8.5 matches/hour, ~7 reveals before a solve, so ~46 broadcast
events per match.
- **Realtime messages:** 46 × 9 recipients × 8.5 ≈ **3,500 / venue-hour**.
- **Vercel requests:** kicks ~1.3/step (~50/match) + guesses (~20/match) + phone safety polls (8 × 3/min) + TV polls
  (6/min) ≈ **1,900 / venue-hour**. Polling every second, as Live Trivia's TV does, would be 3,600/hour for the TV
  alone.
- **Database:** each state/kick = 2–3 single-row indexed reads; each kick at most one conditional update; each guess
  one RPC. No whole-table reads; the 30-day no-repeat check is one indexed read per puzzle created.
- **At 50 venues × 2 h/night × 30 nights (3,000 venue-hours/month):** ≈ 10.5 M Realtime messages and ≈ 5.7 M
  function requests. Check the Supabase plan's included Realtime messages before launch (overage list price was
  about $2.50 per million; **verify current pricing**). Rough order: **$10–30/month** at that volume, near zero today.
  Unknown until measured; Phase 7 records the baseline.
- **Simulated in Phase 6** (`npm run snatchphrase:simulate`, 8 phones + TV): **≈ 2,800 requests / venue-hour** (kicks
  run 2.6 per boundary, not 1.3, and the parts above add to more than 1,900) and ≈ 3,400 Realtime messages. At 3,000
  venue-hours/month that is ≈ 8.5 M requests. A 40 s safety poll instead of 20 s would give ≈ 2,100 (not changed).
  Phases 7 and 8 compare real usage with 2,800.
- No cron, no paid AI at runtime (content is written offline in Codex). Puzzle writing cost is on Andrew's ChatGPT
  plan.

## Standing rules (Snatchphrase)

- Since 2026-12-21 the live function bodies are in `supabase/migrations/20261221200551_snatchphrase_rename.sql`.
- Hidden letters, the phrase and `reveal_order` reach a client only via `lib/snatchphrasePublic.ts`, only once due by
  the server clock (phrase: only after the puzzle closes). Secrets live in `snatchphrase_puzzle_secrets` /
  `snatchphrase_bank`, service-role only. (`tests/snatchphrase-contract.test.ts`)
- Snatchphrase tables are read through the database functions. The one exception: `lib/leaderboard.ts` reads
  `winner_user_id, points_awarded` from `snatchphrase_puzzles`.
- Reveal timing is derived from the server clock (`lib/snatchphraseClock.ts`). Never a client clock, never a cron, never
  a stored per-step timer.
- A solve happens only via `snatchphrase_submit_guess`; points move only via `snatchphrase_credit_points`. Never a plain
  `users.points` update.
- Only the open game page drives (`GET /api/snatchphrase/state` without `peek`, and `kick`). Venue home and the TV
  only peek.
- Puzzle content is canonical in the **private** writer repo (`snatchphrase/puzzles.json`). Never commit real phrases
  to this public repo. Sync only adds or retires; it never deletes.
- On-screen name only via `SNATCHPHRASE_NAME`; renamed from Catchphrase 2026-12 for trademark reasons; never reintroduce the old name (`docs/snatchphrase-rename-plan.md`). Original look; no Wheel of
  Fortune names, terms, art or sounds.
