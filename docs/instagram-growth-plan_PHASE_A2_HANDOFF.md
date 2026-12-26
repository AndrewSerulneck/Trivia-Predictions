# Instagram growth plan — Phase A2 handoff (selfie filters)

**For Andrew:** the three victory selfie looks (House Lights, Champion Card, Bar Print) now work for every game and prize. The
camera shows the picture live, as it will be saved. Today's screen uses House Lights only; choosing between the three comes in
A3. Snatchphrase winners get a "Share my win" button. Speed Trivia doesn't: you play it alone, so nobody wins a round. The old
box for typing your own words on the selfie is gone, because the new looks have no place for it. **Not live yet:** it ships with
the rest of part A. One small database change is written but not in production yet; it must go in before part A ships.

## For the next agent

### 1. Next phase: A3, "Selfie first" (plan §7)
In scope: camera-first button on every win screen, swipe or tap between filters, flip camera, timer, retake, photo picker,
splitting `StoryCaptureModal.tsx`, sending `picture_kind`. Out of scope: anything in B, the parked alcohol phases (L1, L2, M3),
new filters, and any change to the ready-made designs.

### 2. Starting state
- Branch `feat/victory-selfie` (worktree `.claude/worktrees/victory-selfie`), committed, **not pushed or deployed**.
- **Migration `20261226040000_story_share_events_snatchphrase_picture_kind.sql`: written, NOT applied to production** (the
  permission check stopped `supabase db push`). Apply it before A ships, or Snatchphrase share events are dropped; how: §5, last
  trap. The dry run on 2026-12-25 listed only this file. It adds `snatchphrase` to the game check and a nullable `picture_kind` column (`selfie`, `photo`, `design`). No rows change, and it
  works with the code that is live now. Undo: a new migration that drops `picture_kind` and restores the check from `20261130210500_story_share_events_crowd_sourced.sql`.
- Nothing writes `picture_kind` yet. A3 adds it to `lib/analytics.ts` and `app/api/analytics/events/route.ts`.

### 3. Decisions made here
- **Film grain became an even lift in brightness.** At phone size the dots can't be seen, and they tripled the file.
- **The typed caption and its editor were removed.** The plan allows four things on the picture; a caption would be a fifth.
- **Long address plus @name wraps to two lines** instead of shrinking below 34 px (12 px on a phone).
- **Champion Card and Bar Print use `selfie` colors in `shareGames.ts`,** picked by hand so white words read on them (3:1, tested).
- **The preview is mirrored, the saved picture isn't,** as before. Words are never mirrored.
- **Speed Trivia is left out;** `tests/share-win-button.test.ts` says why.
- Effects keep off a wide band across the photo, so they don't land on the outer faces of a group.

### 4. Files
| File | What |
|---|---|
| `lib/socialShare/selfieFilters.ts` | `SELFIE_FILTERS`, `SELFIE_FILTER_ORDER`, `DEFAULT_SELFIE_FILTER`, `buildSelfieLayout`. Never names a game |
| `lib/socialShare/pictureFonts.ts`, `public/fonts/picture/` | The four typefaces and licences, loaded when a picture is drawn; letter widths so layout is pure code. Abril Fatface and Fraunces are for B2 and are unused now |
| `lib/socialShare/livePicture.ts` | `startLivePicture({ video, canvas, spec, mirrored, onFirstFrame })` returns `stop()` |
| `lib/socialShare/storyCanvas.ts` | `prepareStoryPainter`: draws the live, saved and animated pictures |
| `lib/socialShare/shareDesigns.ts` | `buildShareDesignSpec`, `buildShareDesignAnimation` (option `filter`) and `shareDesignCelebrationStage` (4th argument) |
| `lib/socialShare/copyPresets.ts` | `shareWinWords`, `SHARE_FILTER_NAMES` |
| `components/social-share/CameraViewport.tsx` | Draws the live picture (`livePicture` prop) |
| `components/snatchphrase/MatchStandings.tsx`, `SnatchphraseGame.tsx` | The new button |
| Removed | `public/story-frames/`, `StoryOverlayEditor.tsx`, the `--story-*` and preview-card CSS, `faceSafeZoneHint` |

### 5. Traps
- **Blend layers belong in `photoLayers` only.** The live view and the animated Story draw words and frame on separate clear
  canvases, where a blend has nothing to blend with. A test pins this.
- **Snatchphrase starts its next match after 30 s.** `onOpenChange` on `ShareWinButton` lets the game hold the standings while the
  sheet is open. If A3 replaces the button, keep that, or the camera closes on the winner.
- **`/fonts/*` is cached for a year.** A changed font needs a new file name.
- To switch filter live, pass a new spec to `CameraViewport`. It starts again but keeps the last frame up meanwhile.
- "Retake" still captures at once, with the live view hidden behind the old picture. A3 should return to the live camera first.
- `supabase` commands need a linked folder; this worktree isn't one. Also, production has two migrations from
  `feat/partner-dashboard-cleanup` (`20261226030418`, `20261226033500`) that this branch lacks. To push a migration, copy this
  branch's `supabase/migrations`, those two files, `config.toml` and the main folder's `supabase/.temp` into a scratch folder and
  use `--workdir`. The dry run must list only yours.

### 6. Checks
- `for n in 1 2 3 4 5; do npx vitest run --shard=$n/5 --maxWorkers=2 & done; wait`: 10,929 pass. `npm run lint`,
  `npx tsc --noEmit`: clean.
- `tests/selfie-filters.test.ts` checks 990 pictures (game × result × bar × filter × size). Also `tests/picture-fonts-contract.test.ts`
  and `tests/lib.socialShare.livePicture.test.ts`.
- `node scripts/render-share-cards.cjs --selfies` (3 s) draws 90 selfies and five sheets `tmp/share-cards/selfies-*.png`;
  `--sheet` draws everything (40 s); `--video` makes the animated Stories, one per filter (15 s, needs Google Chrome). All pass,
  and the sheets were looked at.
- Browser, phone-sized Chromium with a stand-in camera and a mocked server: the live picture ran at 30 frames a second, 3 ms of
  drawing code each. Capture matched it, and the sheet stayed open when the next Snatchphrase match began. The fonts loaded only
  when the camera opened.
- A saved selfie is 2.8 MB (Story) or 2.1 MB (Post), as PNG.
- **Not checked:** a real iPhone or Android phone, above all live drawing speed on an old one and the first font download on bar
  Wi-Fi. If it is slow, lower `LIVE_PICTURE_WIDTH` (720).

### 7. Open questions for Andrew
None. His phone check comes at A-Ship.

### 8. First steps for A3 (Opus 5.6 / high)
1. Read plan §7 A3 and `docs/instagram-growth-plan_PHASE_A1_HANDOFF.md` item 6 (events).
2. Split `StoryCaptureModal.tsx` into camera, review and designs with no change in behavior, and run the share tests.
3. Then add the filter choice, and pass `filter` everywhere the modal builds a selfie (`selfieSpecFor`, `videoInput`, the live spec).
