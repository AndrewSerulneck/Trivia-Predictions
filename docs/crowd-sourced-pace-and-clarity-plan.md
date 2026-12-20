# Crowd Sourced — pace, big clock, switched-off questions, and "Steal"

**Status (2026-12-20): planned, nothing built.** Branch `feat/crowd-sourced-pace-clarity` (from
`fix/crowd-survey-word-check`, which holds the unpushed D125–D127 lobby work). Next: Phase 1.

Owner plan: [crowd-sourced-plan.md](crowd-sourced-plan.md). Read its **Standing rules** (§ "Standing rules") and §4
(originality) before any phase. TV code also follows [crowd-sourced-tv-display-plan.md](crowd-sourced-tv-display-plan.md).

## For Andrew

Your four asks, and what was found:

1. **Pace.** Every answer clock goes to 60 s (Tip-Off, turns, Steal, Closing Time). The full answer list stays up 20 s at
   the end of each round and 15 s after each Closing Time question. A typical game grows from about 18 to about 27
   minutes; if everyone used every second, the worst case is about 80 minutes (today about 40). Phase 2 checks that a
   3-team game night still fits its 90-minute window and asks you before changing that window.
2. **Big clock.** A large countdown in the middle of the phone and the TV. You pick a look from mockups first (Phase 3),
   because on a phone the keyboard covers the lower half while someone types.
3. **Switched-off questions: not safe today.** The survey never asks them, but the game picks rounds from its own list,
   which nothing updates when a question is switched off. **8 of the 44 game rounds are questions switched off on
   Dec 18–19** (cs-112, cs-120, cs-123, cs-129, cs-137, cs-164, cs-184, cs-737). The game isn't public yet (its switch
   isn't on in production), so only rehearsal games could have shown them. Phase 1 fixes it so "off" means off in the
   survey and the game, and back on brings the round back.
4. **Clarity and "Steal".** "The Swing" becomes **"Steal"** on every screen (your call, D128, lifting that one word from
   the originality ban). Phase 5 writes one plain line for each moment of the game (who is answering, what is at stake,
   what happens next) for you to approve before it is built.

Nothing here needs you until Phase 3 (pick a clock look) and Phase 5a (approve the wording).

## Decisions (Andrew, 2026-12-20)

Numbered in the owner plan's series; Phase 1 copies these rows into its decision table.

| # | Decision |
|---|---|
| D128 | **"Steal" replaces "the Swing"** on every screen, tutorial card, TV and store text. "steal" leaves the §4 banned list; every other banned word stays. Internal ids (`swing`, `swing_result`, `swingResult`) keep their names, as Group Games did. Andrew chose this knowing it moves the game closer to the show; counsel may want to look before public launch |
| D129 | **Every answer clock is 60 s:** `tipOff`, `turn`, `swing`, `closing` |
| D130 | **Reveals stay up longer:** `boardReveal` 20 s, `closingReveal` 15 s |
| D131 | **A switched-off survey question is never a game round.** `crowd_survey_questions.ask = false` is the one switch, read when a game or night picks its rounds; switching it back on restores the round. A round whose question was deleted (D112) or never was a survey question still plays |
| D132 | **The clock is big and centred** on phone and TV (look chosen in Phase 3) |

## Phases

| Phase | What | Model / effort | Why |
|---|---|---|---|
| 1 | Switched-off questions never reach a game (migration, build script, tests) | Opus 5.5 / high | Migration that redefines two live SQL functions on production |
| 2 | 60 s clocks, longer reveals, night-window check | Sonnet 5.5 / medium | Numbers in `rules.ts` plus the tests and TV timings that follow them |
| 3 | Big-clock mockups, phone and TV, two looks each | Sonnet 5.5 / medium | Design-only HTML; Andrew picks |
| 4 | Build the chosen clock (phone + TV) | Sonnet 5.5 / medium | Well-specified UI once the look is chosen |
| 5a | Wording table: every moment, every screen, with "Steal" | Sonnet 5.5 / medium | Copy proposal for Andrew; doc only |
| 5b | Build the approved wording and the Steal rename; lift "steal" from §4 | Sonnet 5.5 / medium | Copy across `words.ts`, tutorial, TV; contract test edit |
| CR1 | Whole-plan code review | Opus 5.5 / high | Reviews a migration and shared engine timings |
| Ship | One PR, CI, merge; rehearsal game on a phone and a TV | Sonnet 5.5 / medium | Mechanical, with one real-device check |

Order: 1 → 2 → 3 (wait for Andrew) → 4; 5a can run any time after 1 (wait for Andrew) → 5b. All on one branch, one PR at
Ship (CLAUDE.md "Batch pushes"). Phase 1's migration is applied to production in Phase 1 (CLAUDE.md "Database changes");
it works with the live code because function signatures don't change.

**Cost.** No new cron, poll or paid call. Longer games mean more of the existing requests per game: the TV polls every 2 s
during a game (`CROWD_SOURCED_TV.pollMs`), so a typical game goes from ~540 to ~810 TV polls (+~50%); phones heartbeat
every 20 s (`HEARTBEAT_MS`), +~27 per phone per game. The game isn't public, so today's real cost change is near zero; at
launch it scales with games played. Phase 1 adds one indexed lookup per game start.

## Phase details

### Phase 1 — Switched-off questions never reach a game (D131)

Goal: `ask = false` keeps a question out of every new game and night, at once, without a rebuild. Out of scope: the
admin page's look; the survey path (already correct, see below).

Facts found in planning (2026-12-20, read-only on production):
- Survey path is already safe: the picker reads only `where q.ask` (`20261211163736_crowd_survey_questions.sql` ~line
  1086) and `crowd_survey_answer` refuses an off question (~line 1221).
- The game's pool is `crowd_sourced_boards where active`, read in two SQL functions, each defined once:
  `crowd_sourced_start_data(p_game_id uuid, p_days integer)` (`20261130132017_crowd_sourced_games.sql` line 326, pool at
  ~354) and `crowd_sourced_night_boards(p_night_id uuid, p_tables jsonb, p_days integer)`
  (`20261201150000_crowd_sourced_nights.sql` line 257, pool at ~285). Nothing links them to `crowd_survey_questions.ask`.
- 44 active boards; 193 questions off; 8 overlap (listed above). All 8 were switched off by "marc" on 2026-12-18/19 and
  have 11–15 survey answers each.
- `lib/crowdSourced/server/admin.ts:23` counts "rounds ready" from active boards: it must use the same rule.
- The build (`scripts/crowd-sourced-build-boards.cjs`, `buildBoards(sheet.rows, …)`) builds from every sheet row,
  `ask = no` included; only the survey answers it adds are limited to asked questions (`withSurvey`).
- `data/crowd-sourced/boards.json` is untracked in git on this machine. Don't commit or delete it; ask Andrew if it matters.

Steps:
1. Branch `feat/crowd-sourced-pace-clarity` exists with this plan. Copy D128–D132 into the owner plan's decision table.
2. Write the failing test first: a contract test that reads both functions' latest definitions and fails unless each pool
   excludes boards whose id has a `crowd_survey_questions` row with `ask = false`. Also a SQL test in the style of
   `scripts/test-crowd-survey-sql.cjs` if that harness can load both functions.
3. New migration (`supabase migration new crowd_sourced_rounds_skip_off_questions`): `create or replace` both functions
   copied exactly from their current definitions, with the pool's `where b.active` becoming
   `where b.active and not exists (select 1 from crowd_survey_questions q where q.id = b.id and not q.ask)`. Keep each
   function's grants/revokes as they are (`tests/security-definer-execute-contract.test.ts`). A view or helper function is
   fine if it's simpler, provided it's granted to `service_role` only.
4. `admin.ts` "rounds ready": exclude the same boards (one `.in()` read of off ids among the board ids, or an RPC).
5. Build script: leave `ask = no` rows out of `buildBoards` input so `boards.json` and the import agree with the game. Run
   `npm run crowd-sourced:build` before and after; the only differences must be the off ids. Never `--write` or
   `--import` without Andrew (the script's own rule).
6. Apply: `supabase migration list` and `supabase db push --dry-run` show only this file; `supabase db push`. Then, read
   only: call `crowd_sourced_start_data` logic's pool query by hand (or a dry select) and confirm 36 boards, none of the 8.
7. `npm run test`, `npm run lint`, `npx tsc --noEmit`. Commit. Handoff.

### Phase 2 — 60 s clocks and longer reveals (D129, D130)

Goal: the new times everywhere they are used. Out of scope: the clock's look (Phase 4), wording (Phase 5).

1. `lib/crowdSourced/rules.ts` `ms`: `tipOff`, `turn`, `swing`, `closing` → `seconds(60)`; `boardReveal` → `seconds(20)`;
   `closingReveal` → `seconds(15)`. Update the pinned numbers in `tests/crowd-sourced-originality-contract.test.ts`
   ("the rules are the plan's") and the owner plan's §5 to match.
2. Follow the numbers: `npx vitest run tests/*crowd* tests/venue-screen-crowd-sourced*`. Expect engine tests that wait a
   turn, TV plays timed inside a reveal (`lib/venueScreenCrowdSourcedRound.ts`, `lib/venueScreenCrowdSourcedFinale.ts`,
   `tests/venue-screen-crowd-sourced-finale.test.ts:151`), phone plays (`components/crowd-sourced/fx/plays.ts`) and
   `lib/venueScreenDebug.ts` fixtures. Lengthen a play only if it now ends far too early to read well; never past its phase.
3. Check the reveal shows the answers nobody found, distinct from the found ones, on phone and TV (that's why Andrew wants
   it longer). If it doesn't, stop and tell Andrew; that's new design, not this phase.
4. Presence: a player typing for 60 s still heartbeats every 20 s (`lib/crowdSourced/live.ts`), so `awayAfterMs` (45 s)
   is fine. Confirm with one engine test: a seat that heartbeats but submits at 55 s isn't marked away.
5. **Night window:** measure game length with the engine (typical: answers at ~25 s; worst: every clock runs out) and
   check a 3-team night still fits `CROWD_SOURCED_NIGHT.windowMinutes` (90) and `overdueMinutes`. If it doesn't, **stop
   and ask Andrew** (nights carry Prizes); don't change the window yourself.
6. Tutorial/how-to text that names seconds, if any: update from `rules.ts`, never a typed number.
7. Tests, lint, typecheck. Commit. Handoff.

### Phase 3 — Big-clock mockups (D132)

Goal: two looks for the phone and two for the TV; Andrew picks one of each. Design only, no app code.

1. Today: phone clock is 24 px between the scores (`components/crowd-sourced/ScoreBar.tsx`, `Countdown.tsx`); TV clock is
   a ring in the bottom bar (`TvCsBottom.tsx` → `TvCsClockRing.tsx`, at top 880 of 1080) plus a last-5-seconds overlay
   (`TvCsRound.tsx:93`); Closing Time uses the same ring (`TvCsClosing.tsx`).
2. Phone, at 390 px and 289 px wide, each shown on: a turn with the keyboard **up** (the hard case: the centre is the
   question and answers, the keyboard covers the bottom), a turn for someone not answering, Tip-Off, Closing Time.
   Suggested looks: (A) a large ring around a 48–64 px number, centred above the answer box, the score bar losing its
   clock; (B) a full-width draining bar under the question with a 48 px number, staying visible over the keyboard.
3. TV at 1920×1080: (A) a large ring centred over the stage between the dugouts; (B) the number in the header beside the
   question at question size. Both must not cover the found answers or the crowd's spotlights.
4. Follow the design system (one accent, few elements; `design-system/hightop-challenge-design-system/project/README.md`),
   the low-time colour (`THEME.clockLow`), and the 12 px text floor. HTML in `docs/crowd-sourced-mockups/`, published as a
   private artifact for Andrew. Record his pick as a decision. Commit. Handoff.

### Phase 4 — Build the chosen clock

1. Phone: per Phase 3's pick. Tailwind only, no inline styles (phone components aren't exempt). `Countdown` stays the
   only thing that redraws each tick. Check 350 px and 289 px, light and dark theme, keyboard up (iOS and Android sizes).
2. TV: per the pick, inside `TvDesignFrame` (inline styles allowed in `components/venue-screen/*`). No replays on a poll
   tick (D122). Keep the last-5-seconds overlay unless the pick replaces it.
3. Tests: update snapshot/contract tests that pin the clock's place; `tests/text-size-floor-contract.test.ts` must pass.
4. Browser check from a scratchpad clone with mocked routes (CLAUDE.md "Manual Testing"); screenshots in the handoff.
   Tests, lint, typecheck. Commit. Handoff.

### Phase 5a — Wording table (D128)

Goal: one plain line for every moment, so a newcomer knows what's happening. Doc only; Andrew approves before 5b.

1. List every phase (`board_intro`, `tip_off`, `tip_off_reveal`, `turn`, `turn_result`, `swing`, `swing_result`,
   `judging`, `board_reveal`, `halftime`, `closing_intro`, `closing`, `closing_reveal`, finish) × each viewer: the player
   answering, a teammate, the other team, the TV. Today's words come from `lib/crowdSourced/words.ts` (`boardWords`,
   `turnSaid`, `swingSaid`, …) and the TV's `lib/venueScreenCrowdSourcedRound.ts` (`swingBanner`, `bannerFor`).
2. Write today's line beside the proposed one. Rules: fewest words (CLAUDE.md product copy); say who acts and what's at
   stake; "round", never "board"; "in 100", never "people" for a share (D12). The Steal moment must say it's the chance to
   take the round's points, e.g. eyebrow "Steal" and "Walk-Ins: one answer steals all 48"; for the team being stolen from,
   "One miss and you keep 48". The lead-in during turns: "2 more misses and Walk-Ins can steal 48".
3. Same for tutorial card 5 (`lib/crowdSourced/howToPlay.ts`, e.g. "Then the other team can steal" / "One right answer
   takes every point your team found"), the first-time hint, the TV how-to (`TvCsHowTo.tsx:65`), the venue game card
   (`lib/venueGameCards.ts` via `CROWD_SOURCED_CARD_RULES`) and any Share-to-social text for this game.
4. Put the table in this doc under "Wording (Phase 5a)", publish it as a private artifact for Andrew, and wait.

### Phase 5b — Build the wording and the Steal rename

1. Owner plan §4: remove "steal" from the banned list and change the table row to **Steal** (D128). In
   `tests/crowd-sourced-originality-contract.test.ts` remove only `/\bsteal(s|ing)?\b/i` from `BANNED`; add a test that
   no player-visible string says "Swing" (case-sensitive "Swing"/"swing" in copy files: `words.ts`, `howToPlay.ts`, tutorial,
   TV banners and how-to).
2. Apply the approved table exactly. Internal ids stay. Tutorial cards keep the Category Blitz layout rules
   (`tests/tutorial-statement-layout-contract.test.ts`, 350 px and 289 px); `CardArt.tsx`'s `Swing` art can stay as art
   and may be renamed `Steal` in code.
3. TV sound id `"swing"` (`lib/venueScreenCrowdSourcedSound.ts`) is internal; leave it.
4. Tests, lint, typecheck. Commit. Handoff.

### CR1 — Whole-plan code review

`/code-review high` on the branch against `main`. Findings become CR1.x phases in this doc (CLAUDE.md "Code review
findings become remedial phases"). Special attention: both redefined SQL functions match their originals except the pool
line; no hidden answer leaves the server outside `view.ts`; nothing replays on a TV poll.

### Ship

Push once, open one PR (title "Crowd Sourced: 60 s clocks, big clock, Steal, off questions stay out"), `gh pr checks
<n> --watch`, merge when green. Then a rehearsal game (`CROWD_SOURCED_REHEARSAL_ENABLED` is set in production) on a phone
and a TV: clock visible at a glance, reveal readable for 20 s, Steal words clear, none of the 8 off questions appears.
No native release: no `native/` or `native-tv/` change.

## Open questions

- Phase 2 may need Andrew's OK to lengthen the game-night window.
- Phase 3: Andrew picks a clock look (phone and TV).
- Phase 5a: Andrew approves the wording table.
- Who is "marc" switching questions off in the admin? Not a blocker; Phase 1 makes their switch work as expected.
