# Crowd Sourced TV display — Phase 3 handoff (lobbies on the TV, TV channel, poll pace)

## For Andrew

The bar's TV can now show a Crowd Sourced **lobby** while people are joining, with its join code for the QR, but only when
nothing else is being played there: a game in play (Crowd Sourced, Category Blitz, Snatchphrase) always keeps the TV (D8).
Every move in a game on TV is also sent straight to that TV, so it no longer waits for its next check. While that link is up
the TV checks only every 10 seconds (was every 2). That cuts its requests by about 5×.

What's live: the database change that lets the TV find a lobby is on production (2026-12-14). Nothing calls it yet; the
code is committed on the local branch, not pushed, and ships with the rest of this plan in one PR.

**Needs you (one yes/no):** the live link is a *private* channel, which means one more database rule: anyone may listen
to a bar's TV channel (it only carries what the bar's TV already shows), and only our server may send. The plan said
"public channel", but on a public channel anyone could put their own words on a bar's TV. The rule is written and not
applied, because it adds a database read permission and the project rules say to ask first. Until it is applied the TV
still works, on its 2-second check. **May I apply it?** It is needed before Ship, not before Phase 4.

Phase 4 (the TV screens) still waits on your answers to the mockups.

## For the next agent

### 1. Next phase
**Phase 4** (Sonnet 5.5 / high): TV screens A (lobby, round intro, Tip-Off, turns, hits, misses and rails, Swing, round
reveal, pot paid). **Blocked on Andrew's answers to the Phase 1 mockups** (record them as D13+). Out of scope here and still
to do: any screen that draws a lobby (Phase 4; **today a lobby on the TV renders a blank stage**, because `wordsFor` returns
null in the lobby and `GameScreen` draws nothing; do not ship before Phase 4); the rematch-follow (Phase 5); sound (6).
Phase 7 is done (another session, same branch). After Phase 6: CR1.

### 2. Starting state
- Worktree `.claude/worktrees/cs-tv-display`, branch **`feat/crowd-sourced-tv-display`**. Phase 3 is one local commit on top
  of Phase 7's `75c561ac`. Nothing pushed.
- **Production database:** `20261214011217_crowd_sourced_tv_lobby.sql` **applied 2026-12-14** (dry run listed only it; the
  channel file was moved aside for the push and put back). Undo: re-run the `crowd_sourced_tv` body from
  `20261205130000_crowd_sourced_tv.sql` as a new migration (it is the same function without `lobby`). No data written.
- **Not applied:** `20261214011219_crowd_sourced_tv_channel.sql` (policy `crowd_sourced_tv_listen` on `realtime.messages`),
  awaiting Andrew (plan §8 question 0, D3a). `supabase db push --dry-run` lists only it. Undo once applied:
  `drop policy "crowd_sourced_tv_listen" on realtime.messages;`.
- Verified on production without writing (service role, a real venue): the read answers `game, hidden, lobby, night,
  now_ms`; anon is refused (42501); an unknown venue answers null.
- The untracked plan copy in the main checkout (`docs/crowd-sourced-tv-display-plan.md`, branch `feat/tv-remote-control`) is
  stale; nothing in it to merge.

### 3. Decisions made here (recorded in the plan as D3a, D3b, D8a; not D13+, which are kept for Andrew's mockup answers)
- **D3a — private, listen-only TV channel** instead of the plan's public one (forgery). Policy as above.
- **D3b — one TV channel per game**, `crowd-sourced:tv:` + first 24 chars of base64url(sha256(`crowd-sourced:tv:<gameId>`)).
  The game id is already in the TV's public read, so the name needs no secret; it is never derived from `channel_key` or the
  team keys. The TV read carries the name (`channel`), so the TV computes nothing.
- **D8a — "open lobby"** = a live seat heard from in the last 45 s (`CROWD_SOURCED_TV.seenWithinMs`), oldest by
  `created_at`; looked for only when no game is in play; a finished game's 60 s result comes first. The row returns
  `lobby` beside a finished game so Phase 5 can follow a rematch earlier by changing only the pick in `tvFrom`.
- **"Show on TV" turned off** sends `{ kind: "off", gameId }`; an `off` or an `abandoned` view makes the TV poll at once.
- Nights' games still get TV sends nobody hears (knowing a game is a night's would cost a read per commit). Nights are off.
- Poll pace: game with channel up 10 s (`CROWD_SOURCED_TV.channelPollMs`); without, as before (2 s; 4 s on halftime /
  result); nights 4 s regardless.
- The D8 question in the Phase 1 mockups ("wait its turn or take the TV?") is built as "wait its turn" (recommended). If
  Andrew picks "take the TV", move `if (crowdLobby)` up in `selectVenueScreenState` and update
  `tests/lib.venueScreen-crowd-sourced.test.ts` (both the order test and the D8 test).

### 4. Files
- Migrations: `supabase/migrations/20261214011217_crowd_sourced_tv_lobby.sql` (applied),
  `supabase/migrations/20261214011219_crowd_sourced_tv_channel.sql` (not applied).
- `lib/crowdSourced/live.ts`: `tvChannel(key)`, `TV_EVENT`. No runtime imports (Phase 7's `joinReturn.ts` imports this file
  into Venue Home; keep it import-free).
- `lib/crowdSourced/rules.ts`: `CROWD_SOURCED_TV.channelPollMs`.
- `lib/crowdSourced/tv.ts`: `CrowdSourcedTvGame.channel`, `.joinCode`; `tvPollMs(tv, listening)`.
- `lib/crowdSourced/server/store.ts`: `TvGameRow`, `TvRow.lobby`.
- `lib/crowdSourced/server/tv.ts`: `tvChannelOf`, `tvGame` (the one builder), `gameFrom`, `tvFrom` (game, else lobby),
  `tellTv`, `tellTvOff`. Phase 7's `readCrowdSourcedTv` / `openHere` untouched.
- `lib/crowdSourced/server/service.ts`: `tellEveryone(gameId, game, state)` sends to phones and TV together; `showOnTv`
  calls `tellTvOff`.
- `lib/venueScreen.ts`: `crowdGame` / `crowdLobby`, `crowdSourcedState`; lobby placed per D8.
- `lib/venueScreenTiming.ts`: crowd-sourced pace passes `realtimeConnected`.
- `lib/venueScreenCrowdSourced.ts` (new, pure): `readCrowdSourcedTvMessage`, `venueScreenCrowdSourcedChannel`,
  `applyVenueScreenCrowdSourcedMessage`, `crowdSourcedTvMessageAsksAgain`, `mergeCrowdSourcedPoll`.
- `components/venue-screen/useCrowdSourcedTvChannel.ts` (new): wraps `usePrivateChannel`, returns a `connected` ref.
- `components/venue-screen/VenueScreenClient.tsx`: listens, merges polls, `pollNow` ref, combined `realtimeConnected`.
- `lib/venueScreenDebug.ts`: fixture gets `channel` / `joinCode` (a fixture never listens).
- Tests: `tests/crowd-sourced-tv.test.ts` (lobby block, 5 tests; channel block, 4 tests; first test reworded),
  `tests/lib.venueScreenCrowdSourced.test.ts` (new, 5), `tests/lib.venueScreen-crowd-sourced.test.ts` (D8 order, 10 s pace,
  order contract), `tests/crowd-sourced-server-contract.test.ts` (`tv.ts` may send; `tellTv(` only from the service; TV
  policy shape), `tests/helpers/crowdSourcedServer.ts` (TV sends go to `world.tvSent`, so `world.sent` stays the phones'),
  `scripts/test-crowd-sourced-sql.cjs` (both migrations in setup; TV topics in the policy check).

### 5. Traps
- The Phase 7 session worked in this worktree at the same time; we split shared files by commit order. Always
  `git add <paths>`, never `-A`.
- `crowd_sourced_tv` returns `content: null` for a lobby; `gameFrom` accepts that only when `state.phase === "lobby"`.
- Older API tests count every send in `world.sent`; that is why TV sends are recorded apart.
- `containing("tellTv(")` in the contract test matches calls only (the definition is `tellTv = (`).
- To push one migration while another is pending, move the other out of `supabase/migrations/` for the push and back.

### 6. Verified
- `npx tsc --noEmit` clean; `npm run lint` clean; `npm run test`: 705 files passed, 1 skipped (9,910 tests);
  `npm run test:crowd-sourced-sql` passes.
- Mutations caught: lobby order reversed (1 test fails); join code kept after start + sends with "Show on TV" off (3 fail).
- Order: tests were written before the code, except the TV message tests, written right after `lib/venueScreenCrowdSourced.ts`.
- **Not verified:** a real browser or TV; a real Realtime round trip on the TV channel (needs the policy applied; then run
  `node --env-file=.env.local scripts/test-crowd-sourced-channels.cjs` after adding a `crowd-sourced:tv:` case to it).

### 7. Open questions
- Plan §8 question 0 (D3a policy). The Phase 1 mockup answers (13 screens Keep/Change, plus the D8 question).

### 8. First steps for Phase 4
Record Andrew's mockup answers as D13+. Read the Phase 1 handoff's "What the frames propose" and the mockup source
`docs/crowd-sourced-tv-display-plan_PHASE_1_MOCKUPS.src.html`. Add fixtures to `lib/venueScreenDebug.ts` for each screen,
starting with a lobby (`joinCode` set, `view.phase: "lobby"`, no board); the QR is `lobbyJoinUrl(joinCode)`
(`lib/crowdSourced/lobby.ts`). Model / effort used for Phase 3: Opus 5.5 / high, as planned.
