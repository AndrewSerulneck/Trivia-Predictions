# Crowd Sourced: Phase 4 handoff (done 2026-11-30; migrations not applied)

**Update, 2026-11-30:** both migrations were applied and the channel check passed (Phase 5 handoff §2).

## For Andrew

The server half of the game is built: lobbies, join codes, teams, turns, scoring, live updates and reconnecting. A full
ten-player game plays from start to finish through it. Players see nothing: it's switched off, there's no page yet, and
nothing is pushed or live.

Needs you:
1. **OK to add the database tables.** Two migrations, both only add things; nothing existing changes. They can't run from
   here yet anyway: the Supabase command line is signed out, so you'd run `supabase login` once. Phases 5 and 6 can be
   built without them, but the last live test (channels) can't finish until they're applied.
2. **Cost, for your information:** phones must check in every 20 seconds so the game knows who left. That wasn't in the
   estimate. It roughly doubles the requests of a full game; at 100 ten-player games a day, all requests together are
   about 1.65 million a month (around $1 at Vercel's list price) plus 25–30 GB of Supabase traffic. A 30-second check-in
   would be cheaper, but one lost signal in a bar would show a player as gone. I kept 20.

## For the next agent

### 1. Next: Phase 5 (answer judge, Sonnet 5.5 / high) or Phase 6 (lobby, Sonnet 5.5 / medium)
Both need only Phase 4; Phase 7 needs both. Out of scope for both: survey answers (never, D9), questions and scoring
(D26, D27). Phase 5's paid gate run needs Andrew's OK first. Phase 5 has a migration (`crowd_sourced_verdicts`).

### 2. Starting state
Worktree `.claude/worktrees/crowd-sourced`, branch `feat/crowd-sourced`. Local commits, oldest first: `3b4be6e6` (0),
`8146107a` (3), `6d1a811a` (2), then this phase's. Not pushed; no PR (Batch A pushes once, after CR1). `origin/main` is
one commit ahead of where the branch was cut (`677ac64b`, PR #72, basketball labels; unrelated).
**Not applied:** `20261130132017_crowd_sourced_games.sql`, `20261130132019_crowd_sourced_realtime.sql`. No data, env var,
flag or deploy changed. Nothing was written to production. The main checkout's stale plan and sheet are still there; leave
them.

### 3. Decisions
Plan §2: D29 (channels), D30 (details). Nothing new from Andrew.

### 4. Files
- `supabase/migrations/20261130132017_crowd_sourced_games.sql`: `crowd_sourced_boards`, `_games`, `_seats` and 11 functions.
  `20261130132019_crowd_sourced_realtime.sql`: one listen-only policy on `realtime.messages`.
- `lib/crowdSourced/flags.ts` (the two switches), `live.ts` (channel names, payload types, `HEARTBEAT_MS`,
  `ADVANCE_STAGGER_MS`; the one module both phones and server import), `judge.ts` (local verdicts; Phase 5 extends it).
- `lib/crowdSourced/server/`: `store.ts` (the only database access), `service.ts` (everything else; every change goes
  through `apply`), `http.ts` (`handle`, the one door for every route), `boards.ts` (import).
- `app/api/crowd-sourced/`: `lobbies` (GET, POST), `lobbies/[code]/join`, `games/[id]` (GET), `games/[id]/action`,
  `/suggest`, `/advance`. Each file's comment gives its body.
- Changed: `lib/liveGameBroadcast.ts` (`broadcastPrivate` added), `lib/rateLimit.ts` (two buckets),
  `scripts/crowd-sourced-build-boards.cjs` (`--import`), `package.json` (`crowd-sourced:import`,
  `crowd-sourced:test-channels`, `test:crowd-sourced-sql`), the originality contract (two more files).
- Tests: `tests/api.crowd-sourced.test.ts` (real routes on the real SQL), `tests/crowd-sourced-server-contract.test.ts`
  (also runs the SQL script, so CI does), helpers `crowdSourcedServer.ts` and `crowdSourcedScan.ts`,
  `scripts/test-crowd-sourced-sql.cjs`, `scripts/test-crowd-sourced-channels.cjs`.

### 5. Facts and traps
**For Phase 7's client**
- Join both channels with `supabase.channel(name, { config: { private: true } })`, after `await supabase.realtime.setAuth()`.
  Use the names in `payload.channels`; `team` is null until Start.
- A game message is `{ view, people, serverNowMs }`. Ignore any whose `view.version` isn't higher than the last. It doesn't
  hold `me`: work out `canSubmit`, `isHost` from the view and your own seat id; suggestions come on the team channel.
- A successful answer is a `GamePayload`. `advance` usually answers with the small `TickPayload` instead; a higher
  `version` there means a message was missed, so GET the game. A refusal is `{ ok: false, code, game? }`; when `game` is
  there it's the truth to redraw from. Codes: `FailCode` in `service.ts`, presence codes from `lib/venuePresence.ts`, and
  `forbidden`, `signed_out`, `unavailable`.
- Send `advance` with the current `phaseKey` at the deadline (750 ms later in answering phases), staggered by seat, and
  with none after 20 quiet seconds. Any request that names the game counts as a heartbeat.
- After being gone 45 s, send `action: return`. Send the same suggestion id again on a retry; it counts once.
- `serverNowMs` is the database's clock. Offset it as `nextDieClockSample` does in `lib/categoryBlitzLetterDie.ts`.

**For Phase 5**
- Extend `judgeSubmissions`; `localVerdicts` is the crash fallback and must stay free of I/O. The judge runs inside the
  submitting request, alongside the "judging" broadcast; throwing is safe (any phone settles it after 6 s). Return
  `degraded: true` on a "none" the AI couldn't check.
- A game's boards are its own copy (`content`), so hash the board from there, not from the table.

**For Phase 10:** the game's `summary` (winners, scores, boardsFinished, seats with team and left) outlives its state, which
is erased a day after the end by the next lobby opened at that bar. Seats keep the `user_id` and the player's own venue.

**Account deletion:** the plan says seats "lose the person". The seat row cascades away instead of being blanked, because
the state holds no person at all and a SET NULL column would need `delete_player_account` changed
(`tests/account-deletion-contract.test.ts`). The seat stays in the game, nameless, and goes "away".

**Traps**
- Contention was a real bug, found only over HTTP: with six tries and no wait, most of ten simultaneous answers got
  "busy". `CAS_TRIES` and `backOff` in `service.ts` fix it; either alone passes the tests, both removed fails them.
- `.channel(name)` on the server keeps every name forever; `broadcastPrivate` removes it after each send.
- Broadcasting as an anon client over REST answers "accepted" even when nothing is delivered. Only a listener proves it.
- The migration uses `clock_timestamp()` everywhere so the tests can swap in a clock they move. Keep it that way.
- The originality contract counts 8 engine files by name: don't end a new file in `lib/crowdSourced` with `view.ts`,
  `rules.ts`, `engine.ts`, and so on.
- `.claude/hooks` refuses most commands that mention the env file. `node --env-file=…` works.
- The shell sometimes resets to the main checkout: check `pwd` and the branch. `node_modules/server-only` link: Phase 0
  handoff §6.

### 6. Verified / not verified
- Commands: `npm run test`, `npm run lint`, `npx tsc --noEmit`, `npm run test:crowd-sourced-sql`. On 2026-11-30: 628 files and 8,310 tests passed, 13 skipped; lint and tsc clean.
- SQL (PGlite): two commits from one version, double join, full team, late join, other bar, stale games, ended games,
  cascade on player and venue deletion, import, grants, RLS and the channel policy under `anon` and `authenticated`.
- API on that SQL: forged user, outsider, absent player, other bar, switch off, rehearsal, rate limits, missing migration,
  crashed judge, late answers, lost races, rushes, and a ten-phone game with every answer and message scanned for leaks.
- Broken on purpose 57 ways. All caught except the two contention guards singly (above).
- Over real HTTP (`next dev` in a scratch copy with no env file, real supabase-js, signed cookies): full games of 1, 3
  and 5 a side, rushes, switch off. A production build compiles.
- **Channels, on the live project without the policy** (`scripts/test-crowd-sourced-channels.cjs`, writes nothing): private
  channels refuse an anon listener; the server's private send is accepted; a public channel lets any visitor send.
- **Not verified, needs the migrations:** that a player can listen and receive, and that their sends and the other team's
  channel stay closed once listening is open. Run `npm run crowd-sourced:test-channels` from the main checkout, or
  `node --env-file=../../../.env.local scripts/test-crowd-sourced-channels.cjs` here: every line must say `ok`. It signs
  nobody in, so a signed-in (`authenticated`) listener is proven only in PGlite; Phase 7 sees it for real.
- Not verified: true overlap of two database connections (the row lock covers it), Supabase's own egress numbers, real
  phones, `--import --write` against Supabase (its SQL is tested; the dry run with no boards was run).

### 7. Waiting on Andrew
The two migrations. With his OK and `supabase login` done: `supabase link --project-ref pkmxupsayzshvpirkaav` here (this
worktree isn't linked), `supabase migration list` and check that **only** these two are pending, `supabase db push`, then
the channel test. If it fails, the fallback in D29's place is version-only messages and a refetch. Otherwise: §10.

### 8. First steps
Phase 5: read plan §11 Phase 5, `lib/crowdSourced/judge.ts`, `lib/liveShowdownGrading.ts` and
`lib/openai/responses.cjs`. Phase 6: read plan §11 Phase 6, §5 above, `lib/crowdSourced/live.ts` and the lobby mockups.
