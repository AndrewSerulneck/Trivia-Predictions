# Crowd Sourced: CR2.4 handoff (the Prize sweep; done 2026-12-02)

## For Andrew

**Fixed: three ways the game-night Prize sweep could go wrong.** Game nights are still switched off, so nobody was ever affected.

- **Paid twice** (F17): if one sweep saw two nights of a single night's Prize (say the first night's payment had been held up and the
  night was moved a week on), both nights' winners were paid. Now only the first night is paid.
- **Stuck** (F23): one broken night anywhere stopped every other bar's nights from ending, and stopped partners at other bars from changing
  their own nights. Now a broken night is logged and skipped; only a partner at that same bar is asked to wait.
- **Old Prizes never ended** (F24): a single night's Prize stayed on Venue Home and the TV for good if nobody opened that night, or if it was
  made after the night had begun. Now, once an hour, such a Prize is switched off an hour after its night ends, as long as nothing from that
  night is still owed. The Prize screen also no longer offers a single night that has already begun.

**Cost:** one extra small database read an hour (about 720 a month), plus one more only when a single night's Prize exists. Nothing at all
while game nights are off.

**Not live:** committed on the `feat/crowd-sourced-prize` branch only, not pushed. No database change.
**Needs you:** OK for CR2.2 and CR2.5, with choices (b) and (a) (plan §10).

## For the next agent

### 1. Next phase
**CR2.2** (only people who answer count; a minimum is required: F18, F21, F22), Opus 5.5 / high, once Andrew OKs it with choice (b). Then
**CR2.5** (choice (a), after CR2.2: same function). Both specified in plan §11. Out of scope: switches, the TV (Phase 15), scoring, questions.
CR2.2 has a migration (replaces `crowd_sourced_nights_unpaid`); follow CLAUDE.md §Database changes.

### 2. Starting state
- Worktree `.claude/worktrees/crowd-sourced-prize`, branch `feat/crowd-sourced-prize`. CR2.4 is one commit on top of CR2.3 (`0d9a9160`); see
  `git log --oneline -3`. Not pushed, no PR. Batch B = 13, 14, CR2 and its fixes: one PR at the end of the batch.
- **Migrations: none pending.** CR2.4 has none. 13's, 14's and CR2.1's were applied 2026-12-02 (CR2.3 handoff §2).
- No env var, flag, deploy, paid call, store release or production data changed. Production was only read (§6).
- The plan here still doesn't know about CR1.3 (`8d72e942` on `feat/crowd-sourced`) or CR1.5 (`d239f38a` on `feat/crowd-sourced-cr15`).
  Merging batch A and B's plan docs is the batch PR's job.

### 3. Decisions
- Andrew's "Execute CR2.4" (2026-12-02) is the OK. Recorded as D86. CR2.2 and CR2.5 still wait (choices (b) and (a)).
- Choices where the spec was silent:
  - **`hourly` option** on `payNightPrizes` (default `now.getUTCMinutes() < 5`), so tests aren't at the mercy of the clock; the hourly look
    never runs for a partner's scoped call (`venueId` set). The cron route is unchanged; its JSON gains `nightPrizes.retired` on the hourly run.
  - A single night is **spent in the `spent` set only by a night that spends it** (`played` / `no_show`), so a cancelled night before a moved
    one doesn't block it (keeps F15's fix). A later night skipped this way is stamped checked: the Prize belongs to the earlier night.
  - **Settle failures carry the bar** (`venueId`, found by one more `loadNight` only for a failed night). A failure whose bar can't be read
    (`venueId` null, e.g. the whole due-list read failing) still holds up every partner's change: it may be theirs. Settle answers that are
    not ok (other than `no_night`) count as failures too.
  - **Retire rule** (`retirePassedPrizes`): a single night's Prize (`recurringType` none or null, active, unresolved, this definition) is
    retired when every schedule it is pinned to is gone, or has no unfinished/unchecked night and is either cancelled or single with
    `endTime + overdueMinutes + 30 min` (60 min) passed. A schedule that now repeats is left to `changeNight`. A Prize pinned to nothing is
    retired (it could never pay).
  - "Starts" for the wizard: a single night is left out from its start time (`>`), and one whose start can't be read is left out.

### 4. Files
- `lib/nightPrizeAwards.ts`: `spent` set (F17); settle failures into `errors` with `venueId` (F23); `NightPrizeError` / `retired` on the
  report; `retirePassedPrizes` and the `hourly` option (F24); `isSingle` shared.
- `lib/crowdSourced/server/nights.ts`: `settleDueNights` catches per night, answers `failed: UnsettledNight[]`, logs `settle-failed` /
  `settle-stuck`; `venueOf`.
- `lib/nightPrizeCascade.ts`: `payFirst` refuses only for errors of its bar or of an unknown bar.
- `lib/nightPrizeSlots.ts`: `hasBegun` leaves out a single night from its start.
- `lib/crowdSourced/server/schedules.ts`: `readPrizeSchedules(ids)` / `PrizeSchedule` (schedules incl. cancelled, with
  `crowd_sourced_nights(id)` embedded and filtered to `ended_at is null or prize_checked_at is null`).
- `lib/challengeCampaigns.ts`: `listActiveCampaignsForDefinition(definitionId)` (one read; not `listChallengeCampaigns`, which caps at 200).
- Tests: `tests/night-prize-awards.test.ts` — new describes "one sweep that sees two nights of a single night's Prize (CR2.4, F17)",
  "a night that can't be ended (CR2.4, F23)", "the wizard's nights (CR2.4, F24)", and, nested in the CR2.1 describe (to reuse its real-route
  helpers), "the hourly look … (CR2.4, F24)". The file's old tests call a wrapper `payNightPrizes` = `sweep({ hourly: false, … })`.
  `tests/helpers/crowdSourcedServer.ts`: `fakeAdmin.from("crowd_sourced_schedules")` answers exactly `readPrizeSchedules`' query from PGlite
  (and refuses any other shape). `tests/api.crowd-sourced-nights.test.ts`: `settleDueNights` assertions gain `failed: []`.
- Docs: plan (status, D86, table, findings F17/F23/F24 fixed, §10, §11 CR2.4 as built, Standing rules); `docs/crowd-sourced-plan_CR2_PROBES.md`
  (V, I, L, M, Q now real tests).

### 5. Facts and traps
- The test DB clock (`serverNow`, `advanceClock`) is not `Date.now()`; the hourly look compares the schedule's end with the `now` passed in,
  so tests pass `now: new Date(await serverNow())`.
- In the probes, `broken` nights need distinct `occurrence_date`s (unique per schedule and date).
- `changeNight` retires the Prize after a successful change, so a second change in the same test finds no Prize and skips `payFirst`; reset
  `isActive` for a control.
- The fake `from()` is a thenable chain; if `readPrizeSchedules`' query changes, update `prizeSchedules()` in the helper too, and re-check
  on production (§6).

### 6. How it was verified (2026-12-02)
- **Must fail first:** with the old `nightPrizeAwards.ts`, `nightPrizeCascade.ts`, `nights.ts` and `nightPrizeSlots.ts`, 15 of the new tests
  fail, including V, both halves of I, L, M and Q.
- **Broken on purpose**, 17 ways (no spent skip; a cancelled night spends; no open-night check; no hour's grace; cancelled not retired; gone
  not retired; partner runs hourly; every run hourly; repeating retired; unknown bar ignored; other bars block; no per-night catch; stuck never
  logged; begun night offered; offered at its start; schedules read always): 16 caught; "schedules read always" survived because the line was
  redundant (`readPrizeSchedules([])` reads nothing), so it was removed.
- `npm run test`: 649 files, **9,022 passed**, 13 skipped (was 9,001). `npm run lint` clean. `npx tsc --noEmit` clean.
- **Production, read-only:** `readPrizeSchedules`' exact query and `listActiveCampaignsForDefinition`'s filters answer without error (0 rows);
  the same query with a wrong embedded column is refused, so the embedded filter is really parsed.
- **Not verified:** a real hourly cron run with game nights on (switch off).

### 7. Open questions
Plan §10: OK for CR2.2 and CR2.5, choices (a) and (b). Nothing new from CR2.4.

### 8. First steps for the next phase
`cd .claude/worktrees/crowd-sourced-prize && git log --oneline -3 && git status --short`. Read plan §11 CR2.2, save probes E, F, G, H and Y from
`docs/crowd-sourced-plan_CR2_PROBES.md` into `tests/_cr2/` (delete the folder after), see them happen, then turn them into failing tests.
Model / effort: Opus 5.5 / high.
