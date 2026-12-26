# Pick 'Em TV channel, Phase 4 handoff (the scan), 2026-12-26

## For Andrew

The scan now works from start to finish. **Nothing is live, and no TV shows the new code yet**: that comes with the new screen (Phase 5).

- **With the app:** the scan opens Pick 'Em at that bar.
- **Without the app:** a small page with the bar's name, the game, **Get the app**, and **Play now** under it, as in the mockup you approved.
- **Play now** goes to sign-in, then straight into Pick 'Em. The player doesn't have to find the game.
- **Signed in at another bar:** the player is moved to this bar first, with the usual location check.
- **Counts:** scans, "Get the app" taps and "Play now" taps, per bar per day. Nothing about who scanned.
- **Installs:** Google Play can show installs that came from the TV. Apple's link isn't tagged yet (see the question below).

**One step is left for the ship phase:** adding the counts table to the live database. It was tested on a private copy, but the
safety check stopped me from applying it. Nothing needs it until the website ships.

**Question, not urgent:** Apple only counts TV installs if the link carries our "provider ID". In App Store Connect it is the `pt=` number
in any campaign link made under Analytics. If you send it, the link can be tagged. "Get the app" taps are counted either way.

## For the next agent

### 1. Next phase

- **Phase 5, the new screen (Sonnet 5.6 / high).** Everything it waited for is done: mockups approved (P17, P18), data (Phase 3), the link (this
  phase). Build the approved frames in `components/venue-screen/TvPickEmBoard.tsx`, words in `lib/tvPickEmBoard.ts`.
- **Phase 7 (Sonnet 5.6 / medium)** can go first or alongside.
- Out of scope for 5: the countdown (6), and the app offer after a pick (7).

### 2. Starting state

- Branch `feat/tv-pickem-channel`, worktree `.claude/worktrees/tv-pickem`, from `origin/main` `21c6d6e2`. This phase is the newest commit
  (`git log -1`). **Nothing is pushed.** One push for the whole plan, in Phase 9.
- **`supabase/migrations/20261226150239_tv_scan_counts.sql` is NOT applied.** Auto mode denied the push. The dry run listed only this file.
  Until it is applied, a scan works and logs `[TvScan] count-failed`. It only adds a table and a function; undo is in its header.
- **How to apply it (Phase 9, before the merge).** Production already holds two migrations from unmerged branches (`20261226040000`,
  `20261226144208`, both files in worktree `partner-posts`), so a plain push stops with `DbPushMissingLocalError`. **Do not run the
  `migration repair` it suggests**: that rewrites the history. If those branches have merged by then, merge `main` and push normally. Otherwise
  use a scratch folder:
  ```
  mkdir -p <dir>/supabase/migrations <dir>/supabase/.temp
  cp supabase/config.toml <dir>/supabase/ ; cp supabase/.temp/* <dir>/supabase/.temp/
  cp supabase/migrations/*.sql ../partner-posts/supabase/migrations/{20261226040000,20261226144208}_*.sql <dir>/supabase/migrations/
  supabase db push --remote --dry-run --workdir <dir>     # must list only 20261226150239
  supabase db push --remote --workdir <dir> --yes
  ```
  Then check with reads only: RLS on and forced; `anon` and `authenticated` can neither read the table nor call the function.
- The worktree is linked to Supabase now (`supabase/.temp`, ignored by git). No env var, no deploy, no data changed.

### 3. What Phase 5 needs

- **The QR:** `gameScanUrl(pickEm.pickGame, state.venue.id)` from `lib/gameScan.ts`. Never build the link anywhere else.
- **When `pickGame` is null** (nothing to pick) the QR stays, under "Scan to play" (P18). `gameScanUrl` needs a game: use the league of the
  board's first game (`NFL` → `nfl-pickem`, else `pickem`), as `tvPickGameOf` does on the server.
- `pickGame`'s type is now `GameScanGame`.

### 4. Files

| File | What |
|---|---|
| `lib/gameScan.ts` (new) | The two games, the link, reading it back, where a scan leads (`gameScanDestination`), the Google Play tag. Pure |
| `app/go/[game]/route.ts` (new) | The route. `?to=app` and `?to=play` are the page's two buttons coming back, so they can be counted |
| `lib/scanReturn.ts` (new) | `cs=` (Crowd Sourced) or `go=` (Pick 'Em) through sign-in: read, add, and where it leads |
| `components/venue/ScanReturnFromUrl.tsx` | Was `CrowdSourcedReturnFromUrl`. Venue Home opens the game for either |
| `components/join/JoinFlow.tsx`, `app/page.tsx`, `lib/pushLanding.ts`, `lib/crowdSourced/survey/invite.ts` | Use `scanReturn` instead of Crowd Sourced's own functions |
| `proxy.ts` | `/go/` is public. A signed-out visit to `/nfl-pickem` or `/pickem` carries `go=` and a clean `v=`. The gate is unchanged |
| `lib/appDownloadPage.ts` | `buildGameScanPage`, sharing its frame with the `/app` page |
| `lib/nativeQrScan.ts`, `components/join/ScanQrButton.tsx` | The app's own scanner takes these links: picks the bar, then opens the game |
| `lib/tvScanCounts.ts`, `lib/tvScanVenue.ts` (new) | The count; the bar's name, given up on after 1.5 s |
| `lib/rateLimit.ts` | `tvScanIp`: 300 an hour per address. It limits the count only |

### 5. Decisions, and why

- **The route decides about another bar, from the cookies,** the same two the gate reads. So the Pick 'Em pages needed no change and ignore `v`.
  Crowd Sourced's own check (`crowdSourcedVenueHop`) is untouched.
- **A signed-in browser never sees the page,** even on a phone without the app. Phase 7 offers them the app after a pick.
- **The buttons go through the route** because a plain store link can't be counted.
- **A count's day is New York's,** so one evening is one day.
- **`cs=` wins if both are there:** it can name a lobby.

### 6. Facts and traps

- **A bar id that doesn't exist** still goes to the sign-in page, which says the bar was not found (as any `/?v=` link does). The TV only ever
  sends its own id.
- **The app's own scanner isn't counted:** it never touches the route. The phone's camera is, with or without the app.
- **An iPad may say it is a Mac.** Mac Safari gets the page with a one-line check that sends a real Mac straight to the game.
- **Apple's `ct` needs `pt`** (our provider id). It isn't in the repo.
- The limiter keeps a scrambled address in `signup_attempts` for a short time, as every other limited route does. `tv_scan_counts` holds none.
- `tests/crowd-sourced-wiring-contract.test.ts` pins what `scanReturn.ts` and `gameScan.ts` may import: Venue Home and `proxy.ts` load them.

### 7. Checks

```
npm run test
npm run lint
npx tsc --noEmit
npm run test:god-mode-join
npx vitest run tests/game-scan.test.ts tests/tv-scan-counts-sql.test.ts
```

- All green 2026-12-26: 11,136 tests passed, 13 skipped, before a last spacing change to the phone page; the related tests, lint and types again after it.
- `tests/game-scan.test.ts`: each device, signed in or out, right, other or no bar; no way off the site; `cs=` unchanged.
- `tests/tv-scan-counts-sql.test.ts`: the migration on a private in-memory database, including who may call it.
- **In a real browser** (WebKit as an iPhone, throwaway copy, no secrets, server answers faked): the page at 390, 350 and 289 px and with a long
  bar name; Play now → sign-in; signed in at this bar → the game; at another bar → list, location, Venue Home, NFL Pick 'Em.
- **Not checked:** the real app opening from the camera; a full sign-up from "Play now"; the store pages; the count on production; a production
  build. Phases 9 and 10 cover these.

### 8. Reading the counts (Phase 11)

```sql
select day, venue_id, game, step, count from tv_scan_counts order by day desc, venue_id, step;
```

### 9. Open questions for Andrew

Apple's provider id (above). Nothing waits on it.

### 10. First steps for Phase 5

1. Read P1–P18, the Phase 5 section, and the "What the mockups propose" part of `_PHASE_1_HANDOFF.md`.
2. Open the frames with `debugPickEmFrame` (`lib/venueScreenCarouselShared.ts`) and wire them to `?mode=`.
3. Build one frame (`sunday`) fully, then the rest.
