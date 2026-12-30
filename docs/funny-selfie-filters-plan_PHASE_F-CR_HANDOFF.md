# Funny selfie filters: Phase F-CR handoff (2026-12-30)

## For Andrew

I reviewed all the funny filter code. **Nothing is live, and nothing in the filters changed in this phase.**

- **Good news:** photos and faces stay on the phone, nothing piles up when the camera is opened again and again, and other games keep the three looks they have.
- **11 things to fix.** The ones a player would notice:
  - Swiping just as the funny filters arrive can land on the wrong one, skipping Crown.
  - Flick to another filter under a finished photo, tap share quickly, and the old picture is sent. This one would affect every game.
  - Choose a wide photo where you stand to one side, and you get a plain picture with no explanation.
  - After sharing to Instagram and coming back, the crown could be missing from the next picture.
  - On weak Wi-Fi, one filter that doesn't load takes the others away.
  - Confetti can cover faces in a group of three or four.
- **They come before anyone gets the filters.** They are planned as two phases, F-CR.1 and F-CR.2.
- **Not known:** how much memory an iPhone has to spare for this. It is on the list for the test at your bar.

**Needed from you**
1. **A yes to the two fix phases.**
2. **Mad Genius:** a look at the [private page](https://claude.ai/artifact/5uFkdV75dxung5HD8f4fQS).
3. **Illinois (Q2),** before the filters go to every bar. Ask the lawyer about Texas and Washington too.

---

## For the next agent

### 1. Next phase: F-CR.1 (Opus 5.6 / high), only after Andrew's OK
What to do when the tracker, a drawing or the phone fails: R1, R2, R4, R5, R8, R9. Steps, fixes and tests are in the plan, §7 "F-CR.1"; the findings are in §10.
**Out of scope:** the row, effects and camera (F-CR.2), pushing, switching anything on.

### 2. Starting state
- Worktree `.claude/worktrees/funny-selfies`, branch `feat/funny-selfie-filters`, on `origin/main` `509073bf` (checked 2026-12-30, not moved). **Local only, not pushed.** The review covers up to `c5801ef7`.
- This phase added documents and one script, `tests/browser/funny-selfie-review.mjs`. No app code changed.
- Production has one unused column, `story_share_events.selfie_filter` (F4). `NEXT_PUBLIC_FUNNY_SELFIES` is set nowhere, which means off.
- `preview/funny-selfies-f1` still exists. Never merge it.

### 3. Decisions
Andrew's are in the plan, §3. The review's:

| Decision | Why |
|---|---|
| Two fix phases: failures first, then swiping, effects and camera | R7 needs the count of people that R1 produces |
| R5 and R9 go in F-CR.1 though minor | Same few lines as R2 and R4 |
| Canvases of a closed sheet aren't cleared by hand | `main` does the same, and Safari does free them. Look there first if an iPhone struggles |
| R4's and R5's causes are simulated | We don't know that phones do it. The fixes are small, and without R4's the player is stuck |

### 4. Files
| File | What |
|---|---|
| `docs/funny-selfie-filters-plan.md` | §2 two new rows, §7 their steps, §10 the findings and what was cleared, F-Ship two more checks |
| `tests/browser/funny-selfie-review.mjs` (new) | Shows R1 to R6 and R8 in the real share sheet, and measures memory. It prints and judges nothing. F-CR.2 deletes it |

### 5. Traps
- Script cases are `f1` to `f8`, for R1 to R8. R7, R9 and R10 have none: they were checked with throwaway unit tests, whose set-up is in the plan's test lines.
- R9: a fake tracker that answers after 900 ms and then every 45 ms; look at whether `showFrame` is called before the search ends (guessing) or after (in step).
- R10: `matchMedia` answering true, `play()` refused, then abort after 50 ms.
- When measuring memory, hold canvases and WebGL contexts by `WeakRef`. Holding them directly makes a leak that isn't there; it fooled this review once.
- `dispose()` loses the WebGL context on purpose, so R2's listener must ignore that.
- `facesInCrop` depends on the filter as well as the size: Crown and Mad Genius on a Post use a window higher up (`focusY` 0.25 in `shareDesigns.ts`).
- macOS has no `timeout` command.
- The F4 handoff's traps (§5) still hold.

### 6. Checks
```
npx vitest run tests/funny-selfie-sheet.test.ts tests/selfie-first.test.ts tests/lib.socialShare.livePicture.test.ts tests/api.funny-selfies.test.ts tests/face-filters.test.ts tests/selfie-filters.test.ts tests/lib.socialShare.cameraSession.test.ts
CASE=f1,f2 node tests/browser/funny-selfie-review.mjs [folder]      # ENGINE=safari for Safari's engine
CASE=memory,plain ROUNDS=10 node tests/browser/funny-selfie-review.mjs
node tests/browser/funny-selfie.mjs [folder]
node tests/browser/victory-selfie.mjs [folder]
node tests/browser/face-tracker-privacy.mjs                          # about 70 s, never skipped
```
**Results, 2026-12-30, on a Mac:** the seven test files pass (168 tests), and so do the last three browser checks. 27 to 30 pictures a second in both engines.
**Not run:** the full suite and `tsc` (no app code changed since F4's full run), and `npm run build`.
**Not checked:** any real phone, Android, a screen reader, a whole Live Trivia game with the switch on, and the headers as the live site sends them (F-Ship).

### 7. Waiting on Andrew
His OK for F-CR.1 and F-CR.2; his look at Mad Genius; Q2 before the switch goes to `all`.

### 8. First steps
1. Make sure Andrew has said yes. `git fetch`; rebase if `origin/main` moved.
2. Read the plan's §10 and §7 "F-CR.1".
3. Run `CASE=f1,f2,f4,f5,f8` to see the five problems, then start with R1.
