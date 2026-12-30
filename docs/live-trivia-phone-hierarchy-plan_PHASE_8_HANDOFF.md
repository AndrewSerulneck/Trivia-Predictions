# Live Trivia on the phone: Phase 8 (code review) handoff

## For Andrew

**First: someone could cheat at Live Trivia on the live site today.** This isn't from the redesign; it was there before.

- **The game sends the correct answer to every phone while the question is still open.** Players don't see it on screen, but someone technical can look. Any browser can also read the whole question list with its answers, Speed Trivia's included.
- **Someone technical could also answer, or forfeit, in another player's name.**

I didn't look for signs that anyone has done either. The fix (CR1.1 and CR1.2) is small, costs nothing, and can go live by itself before the redesign. That's what I recommend.

**The redesign itself** has 25 findings in all, those included. The ones players would notice:

- A badly wrong number can win. For "How many House seats?" (435), a guess of "4" beats 434. This came in with the new closest-guess rule and isn't live.
- After you win, a black "Round 3 over" covers "You won!" for 2 seconds.
- Before a game, a closed sponsor ad opens again every 15 seconds. This one is live today.
- On bad Wi-Fi, the question's clock stops, and an answer sent late can count for the next question. Also live today.
- Sponsor pop-ups in Live Trivia have never been counted in the ad report.

Nothing was fixed or deployed in this phase. The TV is untouched.

**Waiting on you:** an OK for CR1.1 and CR1.2 now, and for CR1.3 to CR1.5 before the redesign ships. CR-LT1 (prize progress, every game) is separate and can come later.

## For the next agent

### 1. Next phase

**CR1.1 and CR1.2 together** (Opus 5.6 / high), once Andrew says yes: stop sending the answer, bind the submit route to the signed session, and close `trivia_questions` to the public key. The plan has a section for each. Out of scope: everything else in this branch.
Then CR1.3, CR1.4 (Opus 5.6 / high) and CR1.5 (Sonnet 5.6 / medium) on this branch, then Phase 9.

### 2. Starting state

- Branch `feat/live-trivia-phone-hierarchy`, worktree `.claude/worktrees/lt-phone-hierarchy`. This phase is one local, docs-only commit on top of `bf702d4c`. `origin/main` is `509073bf`, with nothing newer to merge on 2026-12-30.
- **Nothing is pushed or deployed. Don't push this branch until CR1.1 and CR1.2 are live:** the repository is public, and the plan and this note describe the hole.
- CR1.1 and CR1.2 go on a new branch, `fix/live-trivia-answers`, from `origin/main`. Its PR and commits must not explain the hole.
- No data was changed. Production was only read.

### 3. Decisions made here (the planner's)

- The live hole ships on its own, though H11 says one release: `CLAUDE.md` allows it for a security hole.
- CR1.3 makes "100" wrong for the 120-yard field, which departs from H33. The plan says why.
- C24 went to `docs/rewards-system-plan.md` as CR-LT1, because every game uses that code.
- C25 (picture file names) has no phase: the fix costs bandwidth.

### 4. Files changed

`docs/live-trivia-phone-hierarchy-plan.md` (findings C1–C25, phases CR1.1–CR1.5), `docs/rewards-system-plan.md` (CR-LT1), `docs/supabase-data-api-grants-plan.md` (a pointer), this note. No code.

### 5. Facts and traps

- `question_pool` is `live_showdown` for Live Trivia. The database stops at 1,000 rows per request.
- The biggest Live Trivia game so far had 83 answers from 4 players.
- `lib/serverSession.ts` checks nothing when `SESSION_SECRET` is missing: tests must set it.
- `tests/lib.live-showdown-submission.test.ts:69` and "10k" in `tests/lib.live-trivia-number-answers.test.ts` pin behaviour that CR1.3 changes.
- `main`'s `page.tsx` is the old 2,000-line page. When `main` comes back into this branch, keep this branch's version.

### 6. Testing

| Check, 2026-12-30 | Result |
|---|---|
| The Live Trivia tests (41 files, 711 tests) | Pass |
| TV files against `origin/main` | None changed |
| C3, C9's limit, C25 | Read from production |
| C5, C10, C11, and C5's fix | Run on the 187 real number questions, in throwaway tests |
| C15 | Reproduced on the page in a throwaway test: 4 ads in 47 seconds |
| C12, C13, C14, C19, C22 | Reproduced on the page by the review; then read in the code |
| C1, C2, C4, C6–C8, C16–C18, C20, C21, C23, C24 | Read in the code, not run |

Not run in this phase, which changed no code: the whole test suite, lint, typecheck and the screen checks. Phase 7 passed them on the same code.
**Not checked:** a real phone, the Android app, a production build, a real game.

### 7. Waiting on Andrew

His OK for CR1.1 and CR1.2, for CR1.3 to CR1.5, and for CR-LT1.

### 8. First steps

Read CR1.1 and CR1.2 in the plan. `git fetch`, then a new worktree from `origin/main` with the branch `fix/live-trivia-answers`. Write the failing tests first.
