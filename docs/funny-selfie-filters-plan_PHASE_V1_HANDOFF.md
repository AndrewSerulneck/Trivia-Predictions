# Funny selfie filters: Phase V1 handoff (2026-12-31)

## For Andrew

Players who get a funny filter now have a **Clip** button beside Photo. It films about 4 silent seconds with the filter on, then shows it, ready to share.

- **Not live.** It is saved on this computer only. Next is V-Ship: a code review, then going live.
- **Never tried on a phone.** On the Mac it is smooth, in Chrome and in the iPhone's browser engine. A phone has less power, so your iPhone decides.
- It costs nothing to run. The phone makes the clip and nothing is sent to us. A clip is about 3 to 4 MB.
- It is offered in Live Trivia only, like the funny filters. Other games could have it later.

**From you:** nothing now. After V-Ship, film a few clips on your iPhone.

---

## For the next agent

### 1. Next phase: V-Ship (Opus 5.6 / medium)
Plan §7 "V-Ship": `/code-review` of this branch against `origin/main`, fix what it finds, one push, one PR, CI once, merge, then Andrew's phone check.
**Out of scope:** sound, longer clips, other games, new filters. E1 (numbers) is due about 2027-01-13.

### 2. Starting state
- Branch `feat/funny-selfie-clip`, worktree `.claude/worktrees/funny-selfies`, from `origin/main` `fbb1d8ba`. One local commit, **not pushed**.
- No migration, env var, deploy or production change.
- **It goes live to every bar when merged:** `NEXT_PUBLIC_FUNNY_SELFIES` is already `all`. To hold it back, make `canClip` false in `StoryCaptureModal.tsx`.
- `preview/funny-selfies-f1` still exists. Never merge it.

### 3. Decisions
Plan G41 to G45, all the planner's; Andrew hasn't been asked about them. The one he may want changed is G42 (Live Trivia only).
Earlier decisions stand: all states on (G38), no phone test needed before shipping (G39).

### 4. Files
| File | What |
|---|---|
| `lib/socialShare/selfieClip.ts` (new) | `recordSelfieClip(spec, onStarted)`: the encoder, timing, held ending, every way it can end. Gives a `take`, which the live picture feeds, and `finished` |
| `components/social-share/useSelfieClip.ts` (new) | One clip at a time: `phase`, `made`, `start`, `stop`, `cancel`, `drop`, `take` |
| `lib/socialShare/livePicture.ts` | `LiveView.clip`; `film` draws each picture again, full size and not mirrored; gives the clip up if it stops under a funny filter |
| `lib/faceFilters/facePainter.ts`, `liveFaces.ts`, `lib/socialShare/contracts.ts` | `pixels` (T13); `isBusy`: the phone isn't judged too slow while filming |
| `components/social-share/StoryCaptureModal.tsx` | `clipOn`, `canClip`, `canFilm`, `startClip`, `madeClip`; `size` is a Story while Clip is on |
| `components/social-share/SelfieCamera.tsx`, `FilterTray.tsx` | The Clip button; the red ring, which fills while filming |
| `lib/analytics.ts` | A clip's `story_capture_completed` has `resultReason: "clip"` (existing column `result_reason`) |
| `app/privacy/page.tsx` | "A selfie or clip is made on your phone and stays there unless you share it." |
| `tests/selfie-clip.test.ts` (new), `funny-selfie-sheet`, `funny-selfie-drawing`, `lib.socialShare.livePicture`, `tests/browser/funny-selfie.mjs` | Tests; the browser run has a `clip` case |

### 5. Facts and traps
- **A clip is burned in.** The bar's name and the filter can't be redrawn, so the ring waits for `venueReady` and the tracker (`canFilm`).
- The tracker arriving in the middle of a clip of a usual look restarts the live picture. The clip goes on; only one with a funny filter is given up.
- Pictures keep their own times (no fixed rate). While the encoder is busy, a picture is left out.
- Leaving the page ends the clip quietly; the phone stops the camera then.
- **Shares** of clips aren't marked, only captures. Counting shared clips means joining on `story_share_id`.
- `ninth` in `funny-selfie.mjs` still skips the Animated Story in Safari, for a reason that no longer holds (T14).
- `node_modules` here is a link to the main checkout and lacks `@napi-rs/canvas`: `promo-server-picture.test.ts` and two `tsc` errors fail for that alone. CI installs it.
- Don't read `.env.local`; even `ls` of it is blocked and fails the whole command.

### 6. Checks, 2026-12-31, on a Mac
- `npx vitest run` (as two halves: `--shard=1/2 --maxWorkers=5`): 12,064 pass, only the file above fails. `npm run lint` and `npx tsc --noEmit` clean but for it.
- `node tests/browser/funny-selfie.mjs [folder]` passes in both engines (`CASE=clip` for clips alone, `SLOW=4` for a slower processor). It reads the MP4 back: 1080 × 1920, H.264, no sound, 4.2 to 4.8 s, the filter there at the start, middle and end, nothing but our own site contacted.
- `node tests/browser/victory-selfie.mjs` and `node tests/browser/face-tracker-privacy.mjs`: both pass (other games' selfies; only our own site contacted)

| Clip, pictures a second | Chrome | Safari's engine |
|---|---|---|
| All looks tried | 27 to 30 | 27 to 28 |
| Processor 6 times slower: Mad Genius / Brainiac / Crown | 23 / 27 / 27 | not possible to slow |

Slowing the processor doesn't slow the graphics chip, so this is not a phone's figure.

**Not checked:** any real phone, Android, heat, iPhone memory, Instagram taking the clip (it goes the same way as the Animated Story), a screen reader. `npm run build` was left to CI.

### 7. Waiting on Andrew
Nothing before V-Ship. After it, his iPhone.

### 8. First steps
1. `/code-review` of `origin/main...feat/funny-selfie-clip`. Look hardest at: ways a clip can come out without its filter or with the wrong name on it, canvas memory, and anything changed for other games.
2. Write the findings into the plan (§10), fix them, then push once.
3. Phone check, per the plan. If clips are choppy there, §7 "V-Ship" says what to try, in order.
