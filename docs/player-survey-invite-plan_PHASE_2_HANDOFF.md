# Player Survey Invite: Phase 2 handoff (2026-12-22)

## For Andrew
The pop up is built and works in browser tests with made-up data. **Players see nothing yet**: it isn't pushed, and its switch
is off. Next is a code review (CR1), then Phase 3 puts it on the website. The privacy page now says the survey is also inside
the game. Nothing needs you.

## For the next agent (CR1: code review)

### 1. Goal and scope
`/code-review` at medium over `git diff main...feat/player-survey-invite` (Phases 1 and 2). Look hardest at what "CR1: review"
in the plan lists. Fixes become CR1.x rows in the plan and wait for Andrew's OK. Out of scope: Vercel's variable, pushing, the
apps.

### 2. Starting state
Branch `feat/player-survey-invite`, from `main` at `673bf236`. Phase 2 is the commit that adds this file. Nothing is pushed or
deployed. No migration, no data change, no Vercel variable (`PLAYER_SURVEY_INVITE` unset = `off`).

### 3. Decisions made in Phase 2
- The pop up's code is fetched with a plain `import()` in the gate (not `next/dynamic`), before the last check, so nothing can
  change between "yes" and it appearing.
- The panel is portaled to `document.body` (Venue Home's root is its own stacking layer), at z 1700.
- It "grows" on Yes by animating `flex-grow`.
- "No questions left" for someone who has answered before shows "Thank you!". An empty first list with no answers closes quietly.
- It waits while a location check is running (`isCheckingAccess`).
- A failed Category Blitz or Snatchphrase look (`ok` not true) means no survey on that landing.

### 4. Files
| File | What |
|---|---|
| `components/venue/PlayerSurveyInviteGate.tsx` (new) | Decides once per landing; reads the URL on first render (`useSearchParams`); checks again at the moment of opening, including any open dialog or scroll lock |
| `components/ask/PlayerSurveyInvite.tsx` (new) | The pop up |
| `components/ask/SurveyQuestion.tsx` (new) | `Question`, `Dots`, `useReducedMotion`, moved out of `SurveyPage.tsx`; `Dots` takes `of` |
| `components/venue/VenueHubClient.tsx` | `surveyInvite` prop; "has the look answered" state for the two games; mounts the gate |
| `app/venue/[venueId]/page.tsx` | Passes `playerSurveyInvite()` |
| `lib/crowdSourced/survey/invite.ts` | `SURVEY_INVITE_COPY`, `INVITE_THANKS_MS` |
| `app/privacy/page.tsx`, `lib/legalInfo.ts` | Survey wording; date now December 22, 2026 |
| `tests/components.playerSurveyInvite.test.ts` (new), `tests/native-back-review-fixes.test.ts` | What each way out keeps; Back closes it |
| Phase 1 handoff | Removed an old game name that made `tests/snatchphrase-name-contract.test.ts` fail |

### 5. Traps
- Venue Home may not contain the text "crowdSourced" or "crowd-sourced" beyond what
  `tests/crowd-sourced-wiring-contract.test.ts` allows, even in a type import. Take the switch's type from
  `PlayerSurveyInviteGateProps["invite"]`.
- `Dots` sits in a column on `/ask`: don't put `grow` on it.
- `fetchJsonWithTimeout` in Venue Home never throws; a failure is `null`.
- `npx tsc --noEmit` still reports stale errors in `.next/` only.

### 6. Checks
`npm run test`: 740 files passed, 1 skipped (10,483 tests). `npm run lint`: clean. Typecheck: no error in source.

Browser: a copy of the repo with no `.env.local`, fake Supabase address, every `/api/**` reply made up, Playwright, venue
`brunswick-grove`. Exclude folders with a leading slash when copying (`--exclude /native`), or `components/native` goes too.
Passed: 390x844, 350x667 (WebKit), 289x568 (WebKit and Chromium), keyboard heights 420 and 300; light and dark Venue Home
(light needs `NEXT_PUBLIC_LIGHT_THEME_ENABLED=true` and `htc_theme`); ad then survey (both engines); ad when not due; Category
Blitz starting behind the ad; Live Trivia 9 and 20 minutes away; ten questions with one skip; close at question 4; "Not now"
and reload; Escape; no scroll lock left behind; no player id in any `/api/ask` request; `/ask` looks as before.

**Not checked:** a real phone or its real keyboard; the real Carrabba's ad; Reduce Motion in a browser; the app (Phase 4).

**Limits to judge in CR1:** Tab is not trapped inside the pop up. On a first visit the location check can take a moment to
start, so a player who turns out to be away could be asked before Venue Home knows.

### 7. Open questions
None.

### 8. First steps
Read "CR1: review" in the plan, then run the review. **Model / effort:** Opus 5.6 / medium. (Phase 2 named Sonnet 5.6 / medium
and was done on it.)
