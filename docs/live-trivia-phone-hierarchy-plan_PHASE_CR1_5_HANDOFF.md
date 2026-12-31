# Live Trivia on the phone: CR1.5 handoff

## For Andrew

**The ad and animation faults are fixed. Not live yet:** it ships with the new phone screens in Phase 9.

- A closed sponsor ad stays closed until the next game.
- "Round 3 over" now plays before "You won!", not over it. A called-off game has no "Round over".
- A second win on an open page is celebrated, and the "+10" is corrected if it was wrong.
- Sponsor banners are only counted once they can be seen. **Sponsor pop-ups are now counted (views and clicks); their numbers start at 0 the day this ships.**
- On 0 points the button says "Take a selfie", not "Take a victory selfie", in every game.

**One older thing needs you:** a second, site-wide pop-up can show a Live Trivia sponsor ad as the page opens, even over a question. It only happens if you have a Live Trivia pop-up set to show on entry. It is CR1.11, waiting for your OK.

## For the next agent

### Next phase

**Phase 9, Ship** (Sonnet 5.6 / medium): steps in the plan. CR1.10 needs Andrew's yes or no and CR1.11 his OK; neither blocks shipping.

### Starting state

Branch `feat/live-trivia-phone-hierarchy`, worktree `.claude/worktrees/lt-phone-hierarchy`. CR1.5 is one local commit on top of `cd2fe678`. Nothing pushed or deployed. No migration, data change or environment variable.

### Files

| File | What |
|---|---|
| `app/trivia/live/page.tsx` | Pre-game ad once per `nextOccasion` (C15). One effect plays round break, then champion (C16, C22); `celebratedRef` is per game (C19); `reactedRef` updates the points (C21) |
| `components/ui/AdBanner.tsx` | New `useAdTracking(adId)`: the view and the counted link |
| `components/live-trivia/SponsorAd.tsx` | Uses it (C18) |
| `components/ui/MobileAdhesionAd.tsx` | A new ad isn't mounted while `data-live-question` is set; a `MutationObserver` watches it (C17) |
| `components/social-share/StoryShareLauncher.tsx` | No "victory" on 0 points (C23) |
| `tests/components.live-trivia-ads.test.ts`, `…-animations.test.ts`, `components.story-share-victory.test.ts` | New. `…-arriving.test.ts` now waits 47 s for C15 |

### Decisions, facts and traps

- Andrew asked for CR1.5 on 2026-12-31, which is its OK.
- A test that mocks `useAnimationTrigger` for this page needs `updateAnimationPayload` if it changes the points mid-answer.
- The pop-up's link is now `/api/ads/click?…` (relative), as the banner's is. **Not tried in the native app**: tap a sponsor pop-up there in Phase 9.
- `PopupAds` asks for `popup-on-entry` with `clientCounter` on this page too (C36).
- **Cost:** one small request and row per pop-up shown.

### Testing, 2026-12-31

- The new checks failed before the fix, at least one for each of C15–C19 and C21–C23.
- `npx vitest run --maxWorkers=3`: 12,532 passed, 13 skipped. `npm run lint` and `npx tsc --noEmit`: clean.
- `npm run live-trivia:screens`: 546 of 546.
- A throwaway Playwright run with a made-up server (no database): 12 of 12 for C15–C18 and the victory buttons.
- **Not checked:** a real phone, a real game, the native app. `live-trivia:iphone` was not rerun (the question screen did not change).
