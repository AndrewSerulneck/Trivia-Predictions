# Funny selfie filters: Phase V-Ship handoff (2026-12-31)

## For Andrew

The **Clip** button goes live at every bar when this phase's pull request is merged. After a Live Trivia game, a player with a funny filter can film about 4 silent seconds with it on, and share that.

The review found four faults, all fixed before anyone could meet them. The worst could have shared a clip without its filter, or a clip in place of a photo the player had just chosen.

**No real phone has made a clip yet.** When you have your iPhone, and an Android if you can:
1. Film a few clips. Are they smooth?
2. Share one to an Instagram Story. Does it play, about 4 to 5 seconds long?
3. Film one with a group.
4. Film five in a row. The phone shouldn't get hot, and the page must not reload itself.

If clips are choppy, there are two known ways to improve them.

---

## For the next agent

### 1. Next phase: E1, the numbers (Haiku 5.5 / low), about 2027-01-13
Plan §7 "E1": selfies shared by filter, shares per Live Trivia game before and after 2026-12-30, bandwidth for `/face/`, and which filters to keep. Count clips as well: `story_capture_completed` with `result_reason = 'clip'`. Shares of clips aren't marked; join on `story_share_id`.
**Out of scope:** new filters, sound, longer clips, clips in other games.
If Andrew reports choppy clips first, that comes first: plan §7 "V-Ship" says what to try, in order (Opus 5.6 / high, as V1).

### 2. Starting state
- Branch `feat/funny-selfie-clip`, worktree `.claude/worktrees/funny-selfies`, rebased on `origin/main` `55fba015`; one PR into `main` holding V1 and V-Ship. Check with `gh pr list --state merged --head feat/funny-selfie-clip`.
- No migration, env var or data change. `NEXT_PUBLIC_FUNNY_SELFIES` was already `all`, so merging puts it live.
- `preview/funny-selfies-f1` still exists. Never merge it.

### 3. Decisions
None new. G41 to G45 are still the planner's own; Andrew may want to change G42 (Live Trivia only). G39 (no phone test before shipping) was applied to the clip too.

### 4. Files changed after V1
| File | What |
|---|---|
| `lib/faceFilters/liveFaces.ts` | `hasLooked()`: the first search is over |
| `lib/socialShare/livePicture.ts` | `film` waits for it, and gives a funny clip up when there is no tracker (VR1, VR2) |
| `lib/socialShare/selfieClip.ts` | `FINISH_MS`: 10 s to finish the file, time behind another app not counted (VR4) |
| `components/social-share/StoryCaptureModal.tsx` | `prepareClip` checks the tracker is still the same one (VR2); a clip ends with the camera, and a chosen photo drops it (VR3) |
| `tests/` `selfie-clip`, `funny-selfie-sheet`, `funny-selfie-drawing`, `lib.socialShare.livePicture` | A test for each finding |

### 5. Traps
- **To switch clips off alone:** make `canClip` false in `StoryCaptureModal.tsx` and deploy. `NEXT_PUBLIC_FUNNY_SELFIES=off` and a redeploy turns off clips and funny filters together.
- While the first search runs, the ring already says "Stop recording"; the clip's time starts at its first picture. With no picture in 8 s it fails and says so.
- `node_modules` here is a link without `@napi-rs/canvas`: `promo-server-picture.test.ts` and two `tsc` errors fail for that alone. CI installs it.
- Copies named `… 2.ts` can appear in this worktree by themselves. Look at `git status` before `git add -A`.
- The traps in the V1 handoff (§5) still hold.

### 6. Checks, 2026-12-31, on a Mac
- `npx vitest run --shard=1/2 --maxWorkers=3` and `2/2`, side by side: 12,077 pass; only the file above fails. `npm run lint` clean, `npx tsc --noEmit` clean but for it.
- `node tests/browser/funny-selfie.mjs`, `victory-selfie.mjs` and `face-tracker-privacy.mjs` pass in Chrome and Safari's engine. Clips: 28 to 30 pictures a second in Chrome, 27 to 28 in Safari's engine, 2.8 to 3.8 MB.

**Not checked:** any real phone, Android, heat, iPhone memory, Instagram taking the clip, a screen reader.

### 7. Waiting on Andrew
The phone check above. It doesn't block E1.

### 8. First steps
1. Ask whether he has tried clips on his phone.
2. On or after 2027-01-13, run E1 with bounded, read-only queries on `story_share_events`.
