# Pick 'Em on the TV: show who the bar is picking, and get people to scan and play

**Status (2026-12-26):** Phases 1–7 done, committed locally, nothing live. **Next: Phase 8**, the code review.
Phase 4's migration is **not applied yet** (Phase 9 step 2). Latest note: `docs/tv-pickem-channel-plan_PHASE_7_HANDOFF.md`.
Branch `feat/tv-pickem-channel`, worktree `.claude/worktrees/tv-pickem`, from `origin/main` (`21c6d6e2`).

Builds on `docs/fire-tv-app-plan.md` (the Pick 'Em board, D15–D20) and `docs/tv-channels-plan.md`. Read the **Standing
rules** of both, and of `docs/pickem-college-football-and-prize-plan.md`, before any phase.

## Summary for Andrew

**The problem.** Before kickoff the board gives its biggest space to a dash where a score will go. Pick numbers exist but are
small, and with no picks the bar is just empty. The prize isn't on the screen, and the QR says "Get the app" and leads to a
page that knows nothing about Pick 'Em or your bar.

**After this plan, the Pick 'Em screen answers four things at a glance:**

1. **Who is the bar picking?** Before kickoff, big pick numbers replace the empty scores: "2 picked KC, 1 picked SEA". With
   none: "No picks yet. Be the first." Once a game starts, the score takes over and the names appear: "Maya and Dre
   picked KC".
2. **What can I win?** The bar's real Pick 'Em prize and how to win it.
3. **How do I play?** One large QR, "Scan to pick". With the app it opens Pick 'Em at this bar. Without it, a small page offers
   **Get the app** or **Play now**.
4. **How long do I have?** "Picks lock in 12:40".

**It also shows the coming NFL games all week.** Today the TV only knows today's games, but at the bar with the most picks,
half were made 40 hours or more before kickoff. On a Wednesday the TV should be selling Sunday.

- **Where:** the Pick 'Em channel, and the same screen when Auto rotates to it.
- **Cost:** no new scheduled jobs and no paid services. Details below.
- **No store release.** TVs and phones get it when the website updates.

**Needs you:** try it on a real TV (Phase 10).

**Timing: NFL Pick 'Em stops after Week 18 (Jan 7–11, 2027).** The app has no playoff weeks today. Shipping before Jan 7 gets
one big NFL week out of this. Playoffs are approved as a separate plan (P15).

## What we know today (production, read 2026-12-26)

| Fact | Number | What it means here |
|---|---|---|
| Picks in the last 60 days, all bars | 28, from 3 player entries at 2 bars | The screen must look good with 0, 1 or 2 picks. That is the normal case, not the exception. |
| Most picks on one game at one bar | 2 | Percentages would read "100%" or "50%". Show counts. |
| Which sport | All 28 are NFL | NFL leads whenever it has games to pick. |
| Half of the picks were made at least | 40 h before kickoff (busier bar), 86 h (other bar) | Showing only today's games misses most picking time. |
| Active Pick 'Em prizes | 1 (NFL, weekly, most picks right) | Most bars need a good "no prize" version. |

## Decisions

| # | Decision | Source |
|---|---|---|
| P1 | **Before kickoff, a tile shows picks, not scores.** Never a dash or an empty score. | Andrew, 2026-12-26 |
| P2 | **Real counts, always.** None: "No picks yet. Be the first." Percentages only at 10 or more picks on that game. Never invented, rounded up or padded numbers. | Andrew, 2026-12-26 |
| P3 | **Names only after kickoff.** Before that, only how many picked each team. This matches the app, which hides others' picks until kickoff (`toLeaderboardPickEntry` in `lib/nflPickEm.ts`). | Andrew, 2026-12-26 |
| P4 | **The scan page offers both:** "Get the app" (big), "Play now" (under it). Players with the app skip the page. A browser player is offered the app after their first pick. | Andrew, 2026-12-26 |
| P5 | **A kickoff countdown is included.** | Andrew, 2026-12-26 |
| P6 | **Not included:** a prize-race table with gaps, big-moment callouts (upsets, streaks, new leader), crowning the winner. Offered 2026-12-26, not chosen. Don't build them; the data in Phase 3 would support them later. | Andrew, 2026-12-26 |
| P7 | **The prize for the games on screen is always shown,** with how to win. No prize: "10 points for every right pick". Never show a prize nobody can still win. | Andrew asked for the prize; the rest is Planner |
| P8 | **One QR, large, "Scan to pick",** in place of the "Get the app" corner on this screen only. Still one QR per screen; it never moves, animates or is covered. Amends fire-tv D16. | Planner, from Andrew's request |
| P9 | **The board also shows this NFL week's coming games.** Other sports stay today-only. | Planner. Reason: the 40-hour figure above. |
| P10 | **There is always something to pick on the board when anything can be picked:** at least 2 of the 4 tiles. The prize's sport is ranked higher. | Planner. Reason: a QR beside four games in play leads to nothing to do. |
| P11 | **Never invite a pick the app would refuse:** started games, a closed pick window, an NFL week that isn't open, an NFL playoff game. | Planner |
| P12 | **Show the spread where the bar plays with spreads** ("KC −3.5"). One of the two bars with saved settings does for NFL, and college football is spread by default. | Planner. Reason: "2 picked KC" means something different with a spread. |
| P13 | **"Top 5 here" stays, smaller, and only once someone has a result today.** Before that its space goes to the prize and QR. Label it "Today", because the NFL prize counts the whole week. | Planner; Phase 1 draws it |
| P14 | **Auto and the channel show the same screen.** Auto's order and 15 s timing don't change. | Planner |
| P15 | **NFL playoff Pick 'Em is wanted, soon, as its own plan.** Not part of this plan. It has to be live before the first playoff games (the weekend after Week 18). | Andrew, 2026-12-26 |
| P16 | **The Partner Dashboard should suggest adding a Pick 'Em prize.** Separate work, not part of this plan. | Andrew, 2026-12-26 |
| P17 | **The mockups are approved as drawn** (`_PHASE_1_MOCKUPS.src.html`), with the recommended layout: four equal games. | Andrew, 2026-12-26 ("I approve the mockups"). He named no layout; the recommended one is the planner's reading |
| P18 | **As drawn, where the mockups differ from P8 and P13:** today's top **three** in a strip under the games; "Scan to play" over the QR when nothing can be picked; long names cut at about 11 characters so "and 3 more" stays. | Follows from P17 |

## Phases, model and effort

| Phase | What | Who | Model / effort | Reason | Status |
|---|---|---|---|---|---|
| 1 | Mockups of every state | Agent | Sonnet 5.6 / high | Design judged from across a room, but on an existing look | Done 2026-12-26 |
| 2 | Mockup review | Andrew | none | His call | Done 2026-12-26 (P17) |
| 3 | Data: counts, names after kickoff, prize, spreads, coming NFL games, what can be picked | Agent | Opus 5.6 / high | Shared display engine, a public endpoint, and a privacy rule | Done 2026-12-26 |
| 4 | Scan: QR link, "Get the app / Play now" page, carried through sign-in, scan counts (migration) | Agent | Opus 5.6 / high | Touches the sign-in gate and a migration | Done 2026-12-26; migration not applied |
| 5 | The new screen | Agent | Sonnet 5.6 / high | Well specified by 1–3, but many states | Done 2026-12-26 |
| 6 | Kickoff countdown | Agent | Sonnet 5.6 / medium | Small, one component and its rules | Done 2026-12-26 |
| 7 | Offer the app after a browser player's first pick | Agent | Sonnet 5.6 / medium | Reuses the Crowd Sourced offer | Done 2026-12-26 |
| 8 | Code review of 3–7 (`/code-review high`); findings become 8.x | Agent | Opus 5.6 / high | One review per plan; sign-in and privacy are in it | **Next** |
| 9 | Ship: baseline, docs, push, one PR, CI, merge, live check | Agent | Sonnet 5.6 / medium | Scripted, but the live check needs care | Waits on 8.x |
| 10 | Real TV and phone check | Andrew + agent | Sonnet 5.6 / medium | Checklist and small fixes | Waits on 9 |
| 11 | Results and cost, two weeks after 9 | Agent | Haiku 5.5 / low | Read counts, compare, report | 9 + 14 days |

**One batch, one branch, one push** (Phase 9). Each phase commits locally with `npm run test`, `npm run lint` and
`npx tsc --noEmit` green, and writes `docs/tv-pickem-channel-plan_PHASE_<N>_HANDOFF.md`. Phase 4's migration only adds a
table and a function, so it can go to production before the merge.

## Cost estimate

A TV on this screen asks for its state every 20 s (about 1,800 times in a 10-hour day). The answer is shared for 15 s by all
TVs at that bar.

| | Added |
|---|---|
| Requests from TVs | None |
| Database reads per answer | Up to about 6 small ones a minute per bar per server instance (settings, prizes, winners, spreads where used), kept 60 s in memory. NFL weeks once in 10 minutes |
| Size of each answer | About 0.5 KB, measured in Phase 3. Per TV about 0.9 MB a day; 100 TVs, about 2.7 GB a month |
| Sports feed | Flat subscription. The NFL's 8 days take 1 request per refresh; it was 2 or 3 for today alone (Phase 3, checked live) |
| Scan counts | Two small writes per scan (the hourly limit, then the count), after the answer is sent. The phone page reads the bar's name, kept 10 minutes |
| Scheduled jobs, paid APIs | None |

Estimates from the code's timings, not measured. Phase 9 records a baseline; Phase 11 compares.

## How it works today

- **State:** `getVenueScreenState` (`lib/venueScreen.ts`) → `getVenueScreenCarousel` (`lib/venueScreenCarousel.ts`):
  `readTvSportsGames`, `readVenuePicks`, `readPrizes`. Served by `app/api/venue-screen/state/route.ts`, public.
- **Ranking and shapes:** `lib/tvSportsRelevance.ts` (`rankTvSportsGames`, `classifyTvGame`, `TvPickEmGame`). Only place games
  are ranked.
- **Games copy:** `lib/tvSportsSnapshot.ts` fills `tv_sports_games` (12 h back, 30 h ahead) only while a TV is on.
- **Screen:** `components/venue-screen/TvPickEmBoard.tsx`, words in `lib/tvPickEmBoard.ts`, held by `TvCarousel.tsx`, QR corner
  `TvAppDock.tsx`, rules in `lib/tvCarousel.ts`. Score flash: `usePickEmScoreFlash.ts`.
- **A QR that opens a game at a bar already exists:** `crowdSourcedStartUrl` (`lib/crowdSourced/lobby.ts`), carried through
  sign-in by `lib/crowdSourced/joinReturn.ts`, `proxy.ts`, `components/join/JoinFlow.tsx` (four places) and
  `components/venue/CrowdSourcedReturnFromUrl.tsx`. Phase 4 follows it.

## Phase details (for the agents)

### Phase 1 — Mockups (Sonnet 5.6 / high)

`docs/tv-pickem-channel-plan_PHASE_1_MOCKUPS.src.html`, 1920×1080 frames, `lib/venueScreenBrand.ts` tokens, the look of the
current board. Publish as a private artifact and give Andrew the link. Keep the bottom 150 px clear (dots and ticker).

Layout to draw first: the four games on the left; a fixed right column with prize on top and QR under it.

| Frame | Shows |
|---|---|
| 1 | Sunday morning, NFL, prize on, picks of 0, 1, 2 and 14 on the four tiles (the 14 one in percentages) |
| 2 | Wednesday: only coming NFL games, day and time on each |
| 3 | Mid-game: 2 live with scores and names, 2 still open; "Today" top 5 or top 3 in the column |
| 4 | Every tile with no picks and no prize. The most common case, so it must look inviting, not empty |
| 5 | Spread bar, long prize name, long player names |
| 6 | Nothing left to pick: games in play, "Picks open Tuesday" |
| 7 | The phone page: "Get the app" and "Play now" |

Two versions of frame 1: (A) as above, (B) one featured game large and three small. Recommend one. Words to start from, fewest
possible: title "NFL Pick 'Em · Week 17"; "Win a Free Pizza" / "Most picks right this week"; "Scan to pick"; "Picks lock in
12:40"; "2 picked KC". Never "Reward". The QR side is at least 300 px.

### Phase 2 — Review (Andrew)

Mockups: https://claude.ai/artifact/FNNLfwxUs7Eyzz9bhkWehh (private). Approved 2026-12-26: P17, P18.

### Phase 3 — Data (Opus 5.6 / high)

No visual change except that new fields arrive. Old open pages must keep working: only add fields.

1. **Coming NFL games (P9).** Widen the snapshot window for `americanfootball_nfl` only, to 8 days ahead. First check how many
   feed requests that takes and record it. In `readTvSportsGames`, keep `until` for other leagues and extend it for NFL to the
   end of the open NFL week (`nflWeekSpanMs`, `isNFLWeekOpenForPicks`); keep the 300-row limit from cutting NFL rows. New
   `classifyTvGame` bucket `upcoming`, ranked below today's games. The refresh pace must not rise: a league with games only days
   away stays on 6 h.
2. **What can be picked (P11).** Each game gets `pickable: boolean` and `locksAt: string | null` (kickoff, or the bar's pick
   window closing if sooner: `pickWindowViewForGame`). NFL also needs an open row in `nfl_pickem_weeks`; **playoff games have
   none** (`syncNFLWeeks` asks for `postseason: "false"`), yet the TV feed lists them. When nothing is pickable, `opensAt` says
   when the next picks open, if known.
3. **Board choice (P10):** at least 2 pickable games of 4 when they exist; a boost for the prize's sport. In
   `lib/tvSportsRelevance.ts` only. The ticker stays today's games only.
4. **Counts and names (P2, P3).** Add `homePicks` and `awayPicks`. Add `homeNames` / `awayNames` (at most 2 a side) **only for
   started games on the board**. Decide "started" on the server; an unreadable start time counts as not started. A failed read
   is null, never 0.
5. **Prize (P7).** `pickEm.prize: { headline, how } | null`. Match `nfl_pickem_challenge` to NFL games and `pickem_challenge` by
   `pickemScopeCovers` and its window. Reuse `tvPrizeHeadline` and the existing sentences (`lib/pickemPrizeLine.ts`,
   `lib/rewardDescription.ts`); don't write a third set. Skip a prize whose winners for this period are all taken. Read only:
   never `listChallengeCampaigns`, which also closes finished periods.
6. **Spread (P12):** `homeSpread` where the bar's mode is spread, from `nfl_pickem_game_lines` / `pickem_game_lines`. Read only;
   the TV never fetches or writes lines.
7. **`pickGame: "nfl-pickem" | "pickem" | null`:** where the QR leads. The prize's game if it has one to pick, else the first
   pickable game's.
8. Cache settings, spreads and prizes-left 60 s per bar per server instance.
9. Fixtures in `lib/venueScreenCarouselShared.ts` for every Phase 1 frame.

**Tests, privacy first:** a scheduled game with picks returns no name anywhere in the JSON; the same game one second after
kickoff does. Also: another bar's picks never counted; pick window closed; NFL week not open; playoff game not pickable;
board mix; sold-out prize hidden; failed reads null. `tests/fixtures/venue-screen/auto-golden.json` must still pass unedited.

### Phase 4 — Scan (Opus 5.6 / high)

1. **Link:** `https://play.hightopchallenge.com/go/nfl-pickem?v=<bar>` or `/go/pickem?v=<bar>`, built in one new module
   `lib/gameScan.ts` (allowlist of games, `cleanVenueId`). It must be on `play.`: only that host opens the installed app
   (`lib/nativeAppLinks.ts`), and `/app` can't be used because it stops people who already have it.
2. **Route `app/go/[game]/route.ts`:** in the app, or a browser already signed in → the game at that bar. A phone with a store
   listing → the page of P4, built on `lib/appDownloadPage.ts`. Anything else → the game. An unknown game → `/`. Make `/go`
   public in `proxy.ts` and check `decideDomainSplit`. No other change to the gate.
3. **Through sign-in:** a signed-out visit to either game carries a new `go=` value (allowlist only, never echoed text), next to
   Crowd Sourced's `cs=`, which stays as it is. Share the code rather than copy it. A player saved at another bar goes through
   the existing bar switch with its location check (`crowdSourcedVenueHop`).
4. **The in-app scanner** (`lib/nativeQrScan.ts`) accepts these links. It is website code, so no release.
5. **Store links** from this page carry a campaign tag so the store consoles show installs from the TV: Google Play `referrer`,
   Apple `ct` (Apple also needs our provider id; without it, leave Apple untagged and say so in the handoff).
6. **Scan counts:** table `tv_scan_counts (day, venue_id, game, step, count)`, with `step` one of `scan`, `get_app`, `play_now`.
   One service-only function adds 1. No player, device or address stored. A failed count never blocks a scan; only real bars
   count, and rate-limit it (public route). Follow `supabase/SECURE_TABLE_MIGRATION_CHECKLIST.md`. No admin page.

**Tests:** each device × signed in or out × right bar, other bar, unknown bar; no open redirect; `cs=` unchanged; run
`npm run test:god-mode-join`.

### Phase 5 — The screen (Sonnet 5.6 / high)

Build the approved mockup in `TvPickEmBoard.tsx`; words in `lib/tvPickEmBoard.ts`.

| A game that is… | Main thing on the tile | Under it |
|---|---|---|
| Open to pick | Pick counts | Day and time, spread if used |
| Closed, not started | Pick counts | "Picks closed" |
| Live | Score | Names, then "and 3 more" |
| Final | Score, winner marked | Who picked it right |

- Unknown count: say nothing about picks. Zero: "No picks yet. Be the first." only if it is still open.
- The score-flash caption follows P2: "5 here picked KC" under 10 picks, not a percentage.
- QR: `carouselHasOwnQr` includes `pick-em`, so the corner QR waits its turn as it does for Crowd Sourced. When nothing can be
  picked, keep the QR and show when picks open.
- Prize colours, type sizes and motion as approved. Counts may animate once per change through `useFxMoment`; never on a poll.
- Update Try demo and `?mode=carousel` fixtures, and D16's wording in `docs/fire-tv-app-plan.md`.
- **Check in a browser** from a scratchpad clone with no `.env.local` and mocked routes, at 1920×1080 and 1280×720: every
  frame, in the channel and in Auto. Read the QR with a decoder in each.

### Phase 6 — Countdown (Sonnet 5.6 / medium)

Uses `locksAt` and the screen's own clock (`nowMs`); no timer or request of its own.

| Next game locks in | Shows |
|---|---|
| More than 24 h | "Picks lock Thu 8:15 PM" |
| 1 to 24 h | "Picks lock in 5h 20m" |
| Under 1 h | "Picks lock in 12:40", stronger colour in the last 10 minutes |
| Now | Moves to the next game that can be picked |

If games lock at different times, name the game: "KC at SEA locks in 12:40". Times appear only after hydration, as on the rest of
the display. At zero the tile stops inviting picks at once, without waiting for the next answer.

### Phase 7 — Offer the app after the first pick (Sonnet 5.6 / medium)

Browser players only, once a pick is saved: one line and the store badge, dismissible, using `appOfferStore` and the Crowd
Sourced `PlayerAppOffer`. Never before a pick, in the app, over a game list, or again once dismissed. Both Pick 'Em screens. If
today's general banner also shows there, only one may appear.

### Phase 8 — Code review (Opus 5.6 / high)

`/code-review high` on the branch. Look hardest at: a name leaving the server before kickoff; an open redirect or an unclean
value in `/go`; a prize that can't be won; an invitation to a pick the app refuses. Findings become 8.x under CLAUDE.md.

### Phase 9 — Ship (Sonnet 5.6 / medium)

1. Baseline, read only: picks, players and bars per week for the last 4 weeks; state requests a day.
2. Dry-run and apply the migration, **before the merge**: Phase 4 did not (its handoff §2 has the commands). Add a CLAUDE.md "Feature rules" row pointing here.
3. Push, one PR, CI once, merge. Check live with a read: the screen, `/go` for iPhone, Android and desktop.

### Phase 10 — Real TV and phones (Andrew + agent)

1. Set a TV to Pick 'Em. From the farthest seat, can you read the picks, prize and countdown?
2. Scan with a phone that has the app. It should open Pick 'Em at your bar.
3. Scan with a phone that doesn't. Try "Play now": sign up, and check you land in Pick 'Em.
4. Make a pick. The TV should show it within about 40 seconds.
5. After kickoff, check the names appear.

### Phase 11 — Results (Haiku 5.5 / low)

Two weeks after the merge, compare with the baseline: scans, "Get the app" and "Play now" taps, picks and players per bar, and
cost. NFL Pick 'Em ends in between, so compare per available game too. Report what worked in plain words.

## Follow-ups outside this plan

Both approved by Andrew 2026-12-26; neither is planned yet.

1. **NFL playoff Pick 'Em** (P15): weeks, prizes, tiebreakers, and the TV's playoff games becoming pickable (P11).
2. **Prize suggestion on the Partner Dashboard** (P16).

## Standing rules (from Phase 3 on)

- Neither Pick 'Em screen shows the app banner; the app is offered under the games, only after a saved pick, never once
  dismissed (`PickEmAppOffer`).
- No player's name appears next to a pick before that game starts, and the server never sends it.
- Pick numbers are real counts at that bar; unknown is never shown as zero; percentages only at 10 or more.
- The TV never invites a pick the app would refuse, and never shows a prize nobody can still win.
- One QR on the screen. Links to a game are built only in `lib/gameScan.ts`, on `play.`, from an allowlist.
- A scan's return rides sign-in only as `?cs=` or `?go=`, through `lib/scanReturn.ts`; each value comes from its own list.
- A scan always opens something: the count, its limit and the bar's name can each fail without stopping it.
- Reading for the TV never writes picks, lines, prizes or periods.
- A name leaves the server only through `startedBoardNames` (`lib/tvSportsRelevance.ts`), and "can be picked" is decided only in
  `lib/tvPickEmPickable.ts`. Both are pinned by `tests/lib.tvPickEm-data.test.ts`.
