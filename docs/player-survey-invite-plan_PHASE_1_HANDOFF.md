# Player Survey Invite: Phase 1 handoff (2026-12-22)

## For Andrew
The rules behind the pop up are built: who is asked, how often, and waiting for the ad to close. **Players see nothing yet**, and
nothing is live. The pop-up ads work as before. Phase 2 builds the pop up itself. Nothing needs you.

## For the next agent (Phase 2: the pop up)

### 1. Goal and scope
Build `components/ask/PlayerSurveyInvite.tsx`, mount it in `components/venue/VenueHubClient.tsx`, pass the switch from
`app/venue/[venueId]/page.tsx`, update the privacy words, and check it in browsers. Follow "Phase 2: the pop up", "When it shows" and
"Words" in `docs/player-survey-invite-plan.md`. Out of scope: Vercel's variable, pushing, the apps (Phases 3 and 4), points (R1).

### 2. Starting state
Branch `feat/player-survey-invite`, from `main` at `673bf236`. Phase 1 is the commit that adds this file. Nothing is pushed or
deployed. No migration, no data change, no Vercel variable. `PLAYER_SURVEY_INVITE` is set nowhere, so the switch reads `off`.

### 3. Decisions already made
P1 to P12 in the plan. Made while building:
- **The ad's state comes from two places.** `PopupAds` reports only "this landing's arrival ad has opened, or won't"
  (`settleVenueHomeAd`). Whether an ad is up or on its way is read from the existing `components/ui/popupBlocking.ts`, which already
  stays true until the slide-down has ended. This also covers the scroll ad, which the plan's wording missed.
- **The state is kept per path**, and is also reset on leaving, so one bar's landing can't read another's.
- **A scroll ad isn't used up behind the survey:** the next scroll after it closes can still show it.
- `useSurvey` with a `source` ignores the URL entirely (`s` and `r`).

### 4. Files
| File | What |
|---|---|
| `lib/crowdSourced/flags.ts` | `playerSurveyInvite()`: `off`, `web` or `all`. The only reader of `PLAYER_SURVEY_INVITE`. Server only |
| `lib/crowdSourced/survey/invite.ts` (new) | `SURVEY_INVITE` (numbers), `isInviteDue(now)`, `recordInvite(outcome, now)`, `mayInvite(input)`, `waitForVenueHomeAd(path, onReady)`, `inviteSource(isApp)` |
| `lib/venueHomeAdGate.ts` (new) | `venueHomeAdPhase(path)`, `subscribeVenueHomeAd`, `setSurveyInviteOpen(open)`; `settleVenueHomeAd`, `resetVenueHomeAd` and `isSurveyInviteOpen` are for `PopupAds` |
| `components/ui/PopupAds.tsx` | Reports in a `finally`, so no way out can be missed; opens nothing while the survey is open |
| `components/ask/useSurvey.ts` | `useSurvey({ run, source, onFinished })`. No options = `/ask`, unchanged |
| `lib/crowdSourced/survey/rules.ts` | `inviteRun: 10` |
| Tests | `tests/lib.surveyInvite.test.ts`, `tests/components.popupAds.surveyInvite.test.ts`, `tests/components.useSurvey.options.test.ts` (new); `tests/crowd-survey-contract.test.ts` (the pinned list gained `flags.ts`, plus one reader for the new switch) |

**How to use them.** Once `contentReady` is true and `mayInvite` passes, call `waitForVenueHomeAd(path, onReady)` and keep the function
it returns for cleanup. In `onReady`: check `mayInvite` again with fresh values, and that no other dialog or menu is open; call
`recordInvite("shown", now)` and **stop if it returns false**; then `setSurveyInviteOpen(true)` and open. Set it back to false on close
and on unmount. The 600 ms and 8 s waits are inside `waitForVenueHomeAd`; don't add your own.

### 5. Traps
- **Read the query string on the first render** (`landingSearch`, in a `useState` initialiser). Venue Home removes `panel`, `cs` and
  `message` from the URL as it handles them, so reading it later finds nothing and the survey would cover a partner's message or a
  game that is opening.
- **"No Live Trivia scheduled" carries `failureReason: "missing_next_start"`.** It isn't a failure; `mayInvite` allows it. Before the first
  reply, `label` is `""`, which `mayInvite` refuses. Pass `liveTriviaStatus` as it is.
- **`mayInvite` can't tell "no round in play" from "not known yet"** for Category Blitz and Snatchphrase: both start as `false` in
  `VenueHubClient`, and a failed look leaves them unchanged. Hold the survey until both looks have come back (a small
  "has looked" flag for each; Snatchphrase only when `isSnatchphraseEnabled()`).
- **An empty question list has two meanings.** `onFinished("done", answered)`: with `answered` 0 it is what a suspected bot gets; close
  quietly and do **not** record `none-left`, or a wrongly refused player loses 30 days. Record `none-left` only when `answered` is above 0.
- `onFinished("end", …)` also fires when more questions couldn't be fetched part-way. Treat it as finished (P10).
- `lib/crowdSourced/flags.ts` reads a server-only variable. Import only its **type** in browser code.
- `npx tsc --noEmit` reports 8 errors, all in `.next/types` and `.next/dev/types` (old `catchphrase` routes, renamed on 2026-12-21).
  They are stale generated files, not source; don't delete `.next` while Andrew's dev server is using it.

### 6. Checks
`npm run test`: 739 files passed, 1 skipped. `npm run lint`: clean. `npx tsc --noEmit`: no error in source (see above). Seven deliberate
breaks (reporting after the player left, no reset, each of the three "survey is open" checks, ignoring an ad on its way, the run
of 10) each failed a test.

Focused run: `npx vitest run tests/lib.surveyInvite.test.ts tests/components.popupAds.surveyInvite.test.ts
tests/components.useSurvey.options.test.ts tests/components.ask.test.ts tests/crowd-survey-contract.test.ts`

**Not checked:** a real browser, or the real Carrabba's ad. Those tests use the real `PopupAds` in jsdom with a made-up ad reply.
Phase 2's browser check covers it: use a scratchpad clone with no `.env.local` and mocked routes, never `:3000`.

### 7. Open questions
None.

### 8. First steps
1. Read "Phase 2" and "When it shows" in the plan, then `lib/crowdSourced/survey/invite.ts`.
2. Move `Question` and `Dots` out of `components/ask/SurveyPage.tsx`; `tests/components.ask.test.ts` must pass untouched.
3. Build the pop up, then wire it in.

**Model / effort for Phase 2:** Sonnet 5.6 / medium. (Phase 1 named Sonnet 5.6 / high; it was done on Opus 5.6, the model the session was
running.)
