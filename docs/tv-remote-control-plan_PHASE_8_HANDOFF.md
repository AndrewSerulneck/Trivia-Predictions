# TV remote control: Phase 8 handoff (nearby venues on the TV, for anyone who scans)

**Date:** 2026-12-14 · **Model:** Claude Opus 5.5, as the plan names (Opus 5.5 / high).

## For Andrew

- **What changed:** anyone can scan the TV's QR now, with no sign-in. The phone asks for its location and sends it,
  then says "Pick your venue on the TV." The TV lists the Hightop Challenge venues players can see within 100 m of
  that phone, and you pick with the remote:
  - **one venue** (the usual case): the TV goes straight to "Connect to <bar>?"; the middle button connects.
  - **several:** a list, nearest first (up to 10), then the same question.
  - **none, or the phone said no to location:** the TV says "No venues found nearby" under the code boxes, and the
    phone says "Type your code on the TV."
- **Where:** the Change venue screen in the TV's menu, and the first-time Connect screen.
- **Venues added with `/admin` → Venues → Add Venue are listed** right away. Hidden venues never are.
- **Database:** one small change, **already applied to production**: three new columns on the TV connect-code table
  (the list, when it was sent, and a scan count). Nothing else changed in the database, and nothing existing was
  touched.
- **Is it live?** The database part is. The website part isn't: it's on the branch only and ships in Phase 10. Until
  then, TVs and phones behave as before. The new columns sit unused.
- **Cost:** per scan, one small venue read, one rate-limit check and one update. The TV reads the list on the check it
  already does every 3 seconds, so there are no extra requests per TV. No cron.
- **Needs you:** nothing.

## For the next agent

### 1. Next phase

**Phase 9: code review of Phases 3–8** (`/code-review high`), Opus 5.5 / high. Findings become remedial phases 9.1, 9.2…
in `docs/tv-remote-control-plan.md` (CLAUDE.md "Code review findings become remedial phases"), awaiting Andrew's OK.
Out of scope: shipping (Phase 10), removing the old claim route (Phase 13), any shell change.

### 2. Starting state

- Branch `feat/tv-remote-control`, local only, not pushed. This phase is one commit on top of `b857ae44`.
- **Migration `supabase/migrations/20261214133740_tv_pairing_nearby.sql` is applied to production** (2026-12-14). It
  adds `nearby jsonb null`, `nearby_at timestamptz null` and `nearby_scans smallint not null default 0` (plus two check
  constraints) to `public.tv_device_pairings`. Checked after: service_role reads the new columns; anon is still denied
  (42501). Undo: `alter table public.tv_device_pairings drop column nearby, drop column nearby_at, drop column
  nearby_scans;` (as a new migration). The live site never selects these columns, so it is unaffected.
- `docs/crowd-sourced-tv-display-plan.md` is untracked and belongs to another plan. Leave it alone.
- No env var, cron, deploy or native change.

### 3. Decisions made in this phase (planner calls within D22–D25)

- **A third column, `nearby_scans`.** The plan's "capped per pairing (about 5)" needs a counter. 5 scans per code
  (`TV_NEARBY_SCANS_MAX`, `lib/tvNearby.ts`), taken by an update conditional on the count read.
- **No location still tells the TV.** The phone posts `{ code }` alone, which writes an empty list, so the TV shows
  "No venues found nearby" (D22's "location refused" case). Half or bad coordinates are a 400 with no read.
- **Its own rate-limit bucket** `tvPairNearby` (30 an hour per IP, `lib/rateLimit.ts`), not the typed code's, so a
  bar's guests scanning don't use up the TV's typed-code budget. The limiter writes one `signup_attempts` row per call,
  like every bucket.
- **The phone's words:** "Pick your venue on the TV." only when the TV got at least one venue; "Type your code on the
  TV." for none, no location or a code out of scans; "Scan the TV again." for an expired or missing code; "Something
  went wrong." with **Try again** otherwise. No links at all (AZ1).
- **Re-scans:** the status answer carries `nearby_at` as `at`. A new `at` resets what the TV shows, even when the list
  is the same, so a second scan after Back shows the confirm again.
- **List layout:** one column up to 5 venues, two columns of 5 beyond. Up/Down move one, Left/Right move five.
- **The panel's typed-code confirm now goes through the same picker** (`useTvVenuePicker.confirm`). Cancel / Back from
  it returns to empty code boxes, as before.
- **Phase 7's expiry rule stays:** a code running out closes the panel even while the list is up (pinned by a test).
- **The first-time Connect screen** registers `window.HightopTvRemote` (Back steps out of the list / confirm; ☰
  stays the shell's) and installs the keyboard test keys. On 1.0.x shells Back there still leaves the app, as before;
  the list has no Cancel row (the confirm has Cancel).
- **The old claim path stays, unused** (D25): `POST /api/owner/tv-app/connect`, `claimTvPairing`, the `connected`
  branch of the status read, and the sign-in pages' "TV mode" (`isTvConnectReturn`). **Phase 13 removes the route and
  function after Phase 10 has been live a day.** The panel's test "an old phone page claims the code" pins that an old
  page still works meanwhile.

### 4. Files

- `supabase/migrations/20261214133740_tv_pairing_nearby.sql` (new).
- `lib/tvNearby.ts` (new, server-only): `parseScanLocation`, `findTvNearbyVenues` (box read with
  `hidden.is.null,hidden.eq.false`, exact distance ≤ 100 m via `calculateDistanceMeters`, skips no-pin rows and the
  (0, 0) rooms via `isPlaceholderVenueRow`, name = `display_name` else `name`, nearest first, max 10),
  `recordTvPairingNearby` (pairing checks → venue read once → conditional update; 3 attempts on a race),
  `parseStoredNearby` (used by the status read), `TV_NEARBY_SCANS_MAX`, `TV_NEARBY_COPY`.
- `app/api/tv-app/pairings/nearby/route.ts` (new): `POST { code, latitude?, longitude? }`, public, `no-store`, 512-byte
  body cap, malformed → 400 before the limiter; answers `{ ok: true, count }` or `{ ok: false, code, error }`
  (expired 410, too_many 429, rate_limited 429, invalid 400, unavailable 503).
- `lib/tvConnect.ts`: `readTvPairingStatus` selects `nearby, nearby_at` in the same read and answers
  `nearby: { at, venues } | null` while waiting. Header comment lists the new step.
- `lib/tvConnectShared.ts`: `TV_NEARBY_RADIUS_METERS` (100), `TV_NEARBY_MAX` (10), `TvNearbyVenue`, `TvNearbyList`,
  `TvNearbyResult`; `TvPairingStatus` waiting gained optional `nearby`.
- `lib/rateLimit.ts`: bucket `tvPairNearby`.
- `app/owner/display/connect/page.tsx`: rewritten. No sign-in, no venue picker, no owner API calls, no router.
- `components/venue-screen/useTvPairing.ts`: returns `nearby` (kept as the same object until `at` changes; cleared by a
  new code).
- `components/venue-screen/TvNearbyPicker.tsx` (new): `useTvVenuePicker({ nearby, onConnect })` →
  `{ pick, empty, confirm, choose, back, key }` (state follows `nearby` by the adjust-during-render pattern, no effect);
  views `TvVenueList`, `TvVenueConfirm` (frame 3C, moved here from the panel, test id now `tv-venue-confirm`),
  `TvVenuePickerView`; `TV_NEARBY_NONE_COPY`.
- `components/venue-screen/TvChangeVenue.tsx`: steps are now `entry | checking | connected`; the picker's `pick` drives
  the list / confirm. `data-step` shows `list` / `confirm` from the picker. Controls: `key` and `back` ask the picker
  first.
- `components/venue-screen/TvConnectScreen.tsx`: uses the picker; a capture-phase window keydown listener while it's up;
  blurs the code input when the list opens and re-focuses the boxes after; "No venues found nearby" replaces the grey
  "On your dashboard under Display" hint.
- Tests: `tests/lib.tvNearby.test.ts` (new, 16), `tests/api.tv-app.test.ts` (+5 for the route),
  `tests/venue-screen-tv-change-venue.test.ts` (+6), `tests/components.tvConnectScreen.test.ts` (+4; the `tvApp` mock
  gained `registerTvRemote` / `installTvTestKeys`), `tests/tv-connect-signin-only-contract.test.ts` (Connect-page part
  rewritten: signed out, location refused, none found, expired / no code, Try again; no links, no router calls; the
  login and forgot-password TV-mode tests stay), `tests/tv-app-contract.test.ts` (the focus-effect regex follows the
  new effect).

### 5. Facts and traps

- **`supabase db push` from this checkout is blocked** while production holds migrations from the unmerged
  `feat/crowd-sourced-tv-display` branch (`20261214011217`, `20261214011219`, `20261214130753`, and
  `20261214132910_crowd_sourced_tv_sound.sql`, which was only in the `.claude/worktrees/cs-tv-display` working tree,
  uncommitted, when this ran). Workaround used (as the Snatchphrase and Crowd Sourced handoffs): copy those files into
  `supabase/migrations/` temporarily (`git show feat/crowd-sourced-tv-display:<path>`, `cp` for the uncommitted one),
  dry-run, push, delete the copies. **Never `migration repair`, never `--include-all`.**
- **A new migration must sort after the newest remote one**, or the CLI asks for `--include-all`. This phase's file
  was first `20261214132811…` (earlier than the other branch's `132910`) and was renamed to `20261214133740…` before
  pushing. The file name in git is the applied one.
- `claimableDistanceMeters` (`lib/venueClaim.ts`) is fixed at the signup's 150 m, so it isn't used here.
- The box uses 111,320 m a degree but `calculateDistanceMeters` uses a 6,371 km Earth (111,195 m a degree); a box of
  exactly 100 m would miss a pin at 99.9 m due north. The box is 110 m (`BOX_METERS`); a test pins 99.9 m.
- Running a `cd` into a worktree path in Bash moves the session's working directory there; use absolute paths.

### 6. Build, run, test: verified

- `npm run test`: 10,068 passed, 13 skipped (707 files). `npm run lint` and `npx tsc --noEmit` clean.
- Production after the push (read-only script, service role and anon keys): new columns readable by service_role;
  anon denied. 10 visible venues have a pin today, so a scan's venue read is tiny.
- **Not verified:** the list and confirm in a real browser or on a Fire TV / Vega (layout at 1920×1080 by arithmetic:
  5 rows of 132 px + header fit with about 80 px to spare; long names end in "…"), the phone page on a real phone
  (the location prompt, iOS Safari and Android Chrome), and indoor GPS accuracy against the 100 m radius. Phase 11
  covers all three. Try it on the Mac: `npm run dev`, open `localhost:3000/venue/<venue id>/screen?tvtest=1`, menu →
  Change venue, then open the QR's URL (`/owner/display/connect?c=<code>`) in another tab, which uses the Mac's
  location.

### 7. Open questions

None blocking. Andrew may want a Cancel row on the TV list for 1.0.x shells, whose Back leaves the app (§3); they
update themselves to 1.1.0 once Amazon approves it.

### 8. Recommended first steps for Phase 9

1. `git log --oneline 374950ce~1..HEAD` lists the Phases 4–8 commits (Phase 3's shell work is `ea8e64a1`, `d4b113c7`,
   `390b0710`); run `/code-review high` over the branch diff against `main`.
2. Look hard at the new public endpoint (`app/api/tv-app/pairings/nearby/route.ts`, `lib/tvNearby.ts`): what a faked
   location can reveal (names only, players' venues only, D23), the scan cap race, and that the status answer carries
   ids and names only.
3. Model / effort: Opus 5.5 / high.
