# Crowd Sourced: CR2 handoff (code review of Phases 13 and 14; done 2026-12-01)

## For Andrew

**The review found 14 things in game nights and their Prize; seven matter.** Game nights are off and their database changes aren't
applied, so nobody has been affected. Nothing was fixed yet: the fixes are written up as CR2.1–CR2.5 and wait for your OK.

**Players lose a Prize they should get:**
1. **A partner edits the night while it's being played** (moves it to next week, or makes it earlier from now on). The night is
   cancelled or cut short for everyone in the room, nobody is paid, and the partner gets no warning. (F14)
2. **One team has come to a one-time night, and the partner moves it a week.** The Prize is quietly ended, and next week's winners
   get nothing. (F15)
3. **The night starts at the very moment the partner changes it.** Same result; unlikely. (F16)
4. **Everyone's phone is away for two minutes between games** (drinks, Wi-Fi). The first phone back ends the night: no Prize. (F19)
5. **One opponent walks out, or the Wi-Fi drops for two minutes in one game.** Nobody at the bar can win that night. (F20)

**Prizes that shouldn't be given:**

6. **One person with two phones wins every week** if the Prize has no minimum, in under half an hour. A minimum of ten is met by two
   people and eight phones that sat down and were shut. (F18)
7. **A one-time Prize with one winner can be paid to two people**, if the payment job was down for a week and two nights are paid in
   the same run. Unlikely. (F17)

Small: who sat down first can be gamed (F21); a loser deleting their account can cost the winners (F22); one broken night blocks other
bars' nights (F23); a Prize can stay on screen after its night (F24); ending a Prize before it's paid takes it away (F25);
a night after 10:30 PM on the spring clock change (F26); a team whose phones were all locked sits out a round (F27).

**Dates and time zones are otherwise right**, nobody can be paid twice for one night, and I found no way to see hidden answers or
choose your opponents.

**Needs you:** say go for CR2.1–CR2.5, with two choices. The recommendation is used unless you say otherwise.
- **(a) A team wins two games, and the third team walks out on it. Does it get the Prize?** Recommended: yes, if it finished two
  games and never walked out. Today's "no" was meant to stop friends handing over a win, but friends can just play badly to the end, which
  already counts and scores more.
- **(b) Must a Crowd Sourced Prize have a minimum number of people?** Recommended: yes, 6 to start with (a partner can go down to 4), and
  only people who answered count.

## For the next agent

### 1. Next
**CR2.1** (Opus 5.5 / high) or **CR1.3** (Sonnet 5.5 / high), whichever Andrew OKs. Plan §11 holds the whole specification of each. CR2.1, CR2.3 and CR2.4
are independent; CR2.5 comes after CR2.2 (same function); CR2.4 and CR2.1 both touch `nightPrizeAwards.ts` and `nightPrizeCascade.ts`, so don't run
them at once. All before `NEXT_PUBLIC_CROWD_SOURCED_PRIZES_ENABLED`; none is needed for the game's own launch (batch A). CR2.6 (a nit, Sonnet
5.5 / medium) is in `docs/CATEGORY_BLITZ_CONTINUOUS_DEFAULT_PLAN.md`. Out of scope: turning anything on, TV (15), scoring, questions.

### 2. Starting state
- Worktree `.claude/worktrees/crowd-sourced-prize`, branch `feat/crowd-sourced-prize`: CR2 is one docs-only commit on `8ea1d483` (CR1.2's handoff). Not
  pushed, no PR. Batch B = 13, 14, CR2 and its fixes, after batch A. Never merge 13 without 14.
- **CR1.2 was done in this same worktree by another chat while CR2 ran**, so this branch holds batch A's `a8d317b7`; its handoff §2 says how to carry
  it over. CR2's probes ran with it in the tree. It does not change any finding; CR2.2 needs its `answers`.
- **Not applied:** `20261201150000_crowd_sourced_nights.sql`, then `20261201170000_crowd_sourced_night_prizes.sql`. Both still need Andrew's OK to be applied by another
  phase's agent. CR2.1's and CR2.2's migrations come after them. Existing files are read-only, applied or not.
- CR1.4 (`42981830`, `feat/crowd-sourced-cr14`) is not in this branch.
- No production data, migration, env var, flag, deploy or paid call.

### 3. Decisions
- No finding was fixed, by CLAUDE.md's rule. Two one-line fixes (F17, F19) were tried, measured and reverted; the plan says what they did.
- F20's fix and F18's minimum change what partners and players are promised, so they are Andrew's: §10, choices (a) and (b).
- F26 belongs to Category Blitz's plan by the same rule. F25 exists for every Prize; only the game-night Prize is fixed here, because for the others the
  code says it is on purpose ("Deleting mid-cycle voids the cycle").
- Playing badly on purpose can't be detected. The minimum is the only defence, and it only raises the number of phones needed.

### 4. Files
`docs/crowd-sourced-plan.md` (status, §3, §9, §10, §11 CR2 and CR2.1–CR2.5), `docs/crowd-sourced-plan_CR2_PROBES.md` (27 probes and how to run them),
`docs/CATEGORY_BLITZ_CONTINUOUS_DEFAULT_PLAN.md` (CR2.6), this file. No code.

### 5. Facts and traps
- `changeNight` guards only when the change would **end** a Prize. A Prize survives a new date as long as the weekday stays, which is how F14 and F15 get through.
- `followCalendar` follows `endsAt` too: an earlier time means "already past the end", and the night finishes as `played` with what it has.
- A night closed as `cancelled` still has `winners` in its result, and `members.won` set; nothing reads `won`.
- `isNightUnderWay` is true for a `break` or `playing` night that everybody has left, until the sweep ends it (30 minutes after the 90).
- On the finish screen the phone goes on ticking the night, so it normally ends without a tap.
- `summaryOf` in `service.ts` has `answers` since CR1.2. Harnesses that end a game by writing a summary use `g.state.seats`, so set `answers` there.
- A probe that ends a game by hand must also set `crowd_sourced_seats.live = false`, or the next round answers `in_another_game` until it gives up.
- Vitest here has no `basic` reporter; use `--disable-console-intercept` to see what a probe prints. Probe O takes 12 s.
- Another chat may be working in the same tree: `git log` and `git status` before writing, and copy a file aside instead of `git checkout` to undo a trial.

### 6. Verified / not verified
- 2026-12-01: every finding marked *proven* was made to happen. Control: a whole night pays its winner. `npm run test` (649 files, 8,959 passed, 13 skipped), `npm run lint` and
  `npx tsc --noEmit` pass on the tree this commits. The trial edits were restored and `git status` showed only docs.
- **Not verified:** two real database connections (two sweeps; a round starting while a player deletes their account) and the Results page's embedded read on
  a real PostgREST. Downloading PostgreSQL and PostgREST was refused to this session, and it wasn't worked around. By reading, all three are sound
  (plan §11 "Plausible, unverified"). Also not looked at again: phones, the dashboard with the switch on, the promo pictures.

### 7. Open questions
§10: the OK, (a) and (b). Also still waiting on Andrew: OK to apply 13's and 14's migrations; CR1.3 and CR1.5.

### 8. First steps
`cd .claude/worktrees/crowd-sourced-prize`, `git log --oneline -3`, read plan §11 for the phase, save its probes into `tests/_cr2/`, see them happen, then
turn them into tests that fail.
