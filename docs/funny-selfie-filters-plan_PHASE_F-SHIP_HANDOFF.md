# Funny selfie filters: Phase F-Ship handoff (2026-12-30)

## For Andrew

The funny filters go live **at every bar, Illinois included,** when this phase's pull request is merged with the switch on. After a Live Trivia game:
- 1st place opens on Crown; 2nd and 3rd open on Brainiac. The top three also get Nerd and Mad Genius.
- 4th and below get Dunce and Empty Head.
- The three usual looks are a swipe away.

Every game's selfies also get the new swipe row and the camera fixes. The privacy page now says the phone finds the face by itself and nothing about it is saved or sent.

**No real phone has tried this version yet.** You chose to test later. When you do, at your own bar with your iPhone and a second phone that finishes 4th or lower:
1. The camera isn't zoomed in too far.
2. The filter appears soon enough the first time, and the phone doesn't get hot.
3. Swipe the picture and the row; take one alone, one in a group, and one from your photos.
4. Share to Instagram and come back, twice. The filter should still be there.
5. Open and close the camera ten times. The page must not reload itself.

If something is badly wrong, the filters can be switched off with one setting and a redeploy.

---

## For the next agent

### 1. Next phase: V1, the moving clip (Opus 5.6 / high)
Plan §7 "V1": about 4 silent seconds with the filter on, made on the phone. **Out of scope:** sound, longer clips, new filters. New branch from `origin/main`.
V1 leans hard on phone speed. Andrew found the older F1 page smooth, but gave no numbers and hasn't tried this version, so his phone test is best done first.
E1 (which filters get shared, bandwidth) is due about 2027-01-13.

### 2. Starting state
- Branch `feat/funny-selfie-filters`, worktree `.claude/worktrees/funny-selfies`: one PR into `main`, holding F1 to F-Ship.
- The switch is `NEXT_PUBLIC_FUNNY_SELFIES=all` in Vercel production, to be added before the merge. It is inlined at build time. Check it is there with `vercel env ls production`.
- No migration in this phase. `story_share_events.selfie_filter` was already in production (F4).
- `preview/funny-selfies-f1` still exists, local and remote. Never merge it.

### 3. Decisions (Andrew, 2026-12-30; plan G38 to G40)
| Decision | His words |
|---|---|
| Ship without the phone test | "I'll do this later. We can move forward without testing at this point." Read as skipping the `own` stage too |
| Illinois stays on | "Similar companies operate legally in Illinois with similar features. Let's keep the photo filters." |
| Mad Genius approved | "I love Mad Genius." |

Venues with no state on file are on too: they were off only because they might have been in Illinois.

### 4. Files
| File | What |
|---|---|
| `lib/faceFilters/faceLaw.ts` | `FACE_LAW_STATES` is empty. Add a code to turn a state off; venues with an unknown state are then off too |
| `app/api/funny-selfies/route.ts` | Reads the venue's state only when that list has an entry |
| `tests/api.funny-selfies.test.ts` | Both cases: no state off, and Illinois off |
| `CLAUDE.md` | A row in "Feature rules" |

### 5. Traps
- **To switch off:** set `NEXT_PUBLIC_FUNNY_SELFIES` to `off` in the Vercel dashboard and redeploy (agents may not remove Vercel settings). That covers only the funny filters; undoing the row, camera and privacy wording means reverting the PR.
- `/api/funny-selfies` answers are kept by the CDN for ten minutes, so a state turned off takes that long to reach everyone.
- The traps in the F-CR.2 handoff (§5) still hold.

### 6. Checks, 2026-12-30, on a Mac
- Unit suite: 12,020 pass; `promo-server-picture.test.ts` can't load here (no `@napi-rs/canvas` in the linked `node_modules`), and `tsc` gives its two errors for the same reason. CI installs it. Lint clean.
- `victory-selfie.mjs`, `face-tracker-privacy.mjs` and `funny-selfie.mjs` pass in Chrome and Safari's engine. With the tracker's blocks on, only our own site was contacted.
- Speed: Chrome 30 pictures a second; Safari's engine 18 (Brainiac) to 25. F-CR.2 recorded 27 to 30. The cause wasn't looked into; this phase changed no drawing code.
- `npm run build` was left to CI.

**Not checked:** any real phone, Android, a screen reader, iPhone memory, and a whole Live Trivia game with the switch on.

### 7. Waiting on Andrew
The phone test above.

### 8. First steps
1. Ask how the phone test went; fix what it found before V1.
2. Then V1's first step in the plan: try encoding the live canvas as it is drawn.
