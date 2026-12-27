# Pick 'Em TV channel, Phase 9 handoff (ship), 2026-12-26

## For Andrew

The new Pick 'Em TV screen and "Scan to pick" ship with this PR. Once it is merged and deployed, TVs and phones get it with no
store release. The live database now has the table that counts scans.

**Found on the live screen and fixed the same day:** a four-letter team name ("MRSH") was wider than its box.

**Needs you:** Phase 10, on a real TV and a phone (checklist in the plan).

**Still open, not urgent:** Apple only counts installs from the TV if the link carries our "provider ID" (the `pt=` number on
any campaign link in App Store Connect → Analytics). NFL playoff Pick 'Em and a prize suggestion on the dashboard are not planned yet.

## For the next agent

### 1. Next phase

**Phase 10, real TV and phones (Andrew + agent, Sonnet 5.6 / medium).** Follow its six steps in `docs/tv-pickem-channel-plan.md`.
Fix only what the check turns up. Out of scope: playoffs (P15), the dashboard prize suggestion (P16).
**Phase 11 (Haiku 5.5 / low)** is due two weeks after the merge.

### 2. State

- `origin/main` (`6c54a3f6`, PR #127) was merged into `feat/tv-pickem-channel` with no conflicts, then pushed once, one PR.
- `20261226150239_tv_scan_counts.sql` applied to production on 2026-12-26 from a scratch folder that also held
  `20261226144208_venue_brand.sql` (worktree `partner-posts`, already applied, not yet on `main`). Dry run listed only ours.
  Checked read-only: RLS on and forced; `anon` and `authenticated` can't read the table or call `count_tv_scan`; 0 rows.
  Undo is in the file's header. No other data change, no env var.

### Live check (2026-12-26, after the merge `3415d8d9`)

- Production deploy succeeded (`hightop-challenge`; the paused `trivia-predictions` status "blocked" is expected).
- `/venue/brunswick-grove/screen?view=pickem` at 1920×1080: live scores, "No picks yet. Be the first.", "10 points for every
  right pick", countdown, QR. No page errors. QR decodes to `https://play.hightopchallenge.com/go/pickem?v=brunswick-grove`.
- `/go/nfl-pickem` with a made-up bar id: iPhone and Android get the page with both buttons; desktop and "Play now" go to
  `/?v=…&go=nfl-pickem`; "Get the app" goes to Google Play with the TV tag; signed-out `/nfl-pickem` carries `go=`; an unknown
  game goes to `/`. `tv_scan_counts` still has 0 rows.
- **Fixed 2026-12-26** (branch `fix/tv-pickem-team-overflow`): `MRSH` overflowed its pick box, as did any four-letter
  code at full size and some three-letter codes beside a spread. `fitTeamCode` (`lib/tvPickEmBoard.ts`) now sizes a code
  from Nunito's letter widths, and puts the spread under it when beside it would be under 56 px. Checked in Chromium at
  1920×1080 and 1280×720 with wide codes, with and without spreads and counts. Not seen on a real TV (Phase 10).
- This section was written after the merge, so it ships with the overflow fix's PR.

### 3. Baseline for Phase 11 (production, read 2026-12-26)

| Measure | Value |
|---|---|
| Pick 'Em picks, last 4 weeks (2026-11-28 to 12-26) | 0 |
| Picks, last 8 weeks | 2 NFL, 1 player, 1 bar (both 2026-11-12) |
| Scans, "Get the app", "Play now" | none existed |
| `/api/venue-screen/state` in the last 23 h of runtime logs | none seen |

- The plan's "28 picks in 60 days" reaches back to late October; picking has since stopped. Compare Phase 11 against zero.
- State requests a day could not be measured: Vercel Pro keeps 1 day of runtime logs, and none showed this route (no TV on,
  or the route's requests aren't logged). Phase 11 should use the estimate in the plan's cost table.
- Scans: `select day, venue_id, game, step, count from tv_scan_counts order by day desc;` (`--read-only`).

### 4. Checks

`npm run test`, `npm run lint`, `npx tsc --noEmit`, `npm run test:god-mode-join`, after the merge of `main`.

- Lint, types and the join tests passed. The full test run had timeouts with the Mac's load average above 20 (4 files, then 9
  on a re-run). All those files passed with `--maxWorkers=2 --testTimeout=60000` (292 tests). CI is the clean full run.
- Not checked: a real TV, the app opening from the camera, a full sign-up from "Play now", the store pages.

### 5. Traps

- A stray file-sync ref, `.git/refs/heads/feat/victory-selfie 2`, broke `git fetch`. It was moved (not deleted) to the session
  scratchpad; its commit `1b243e1c` is inside `feat/victory-selfie` and `origin/main`. Similar `index 2` files under `.git`
  are harmless.
- `supabase db query` needs `--remote --read-only` for reads in an agent run.
