# Player Survey Invite: CR1.1 handoff (the review's fixes, 2026-12-22)

## For Andrew
All six problems the review found are fixed. **Players still see nothing**: it isn't pushed and its switch is off. The pop up
now waits until the phone knows you're at the bar, offers "Try again" if our server hiccups, checks once more for a
Snatchphrase round after an ad, and stays out of the way of a bar's message, a scroll ad and a prize that's opening.

Next is Phase 3, putting it on the website. **Needs you:** say go for Phase 3 (it pushes, merges and turns the switch on).

## For the next agent (Phase 3: ship to the website)

### 1. Goal and scope
"Phase 3: ship to the website" in `docs/player-survey-invite-plan.md`. Out of scope: the apps and the `all` setting (Phase 4),
points (R1), findings F7 and F8 (nits, no fix).

### 2. Starting state
Branch `feat/player-survey-invite`, from `main` at `673bf236`. CR1.1 is the commit that adds this file. All the plan's commits
are local: nothing pushed or deployed. No migration, no data change. `PLAYER_SURVEY_INVITE` is set nowhere (`off`).

### 3. Decisions
P1 to P12 stand. All in one batch, one PR. Add `PLAYER_SURVEY_INVITE=web` to Vercel production **before** merging.

### 4. What CR1.1 changed
| File | What |
|---|---|
| `components/venue/VenuePresenceBoundary.tsx` | New context value `isPresenceKnown` (F1). When it checks and what it shows are unchanged |
| `components/venue/PlayerSurveyInviteGate.tsx` | Waits for `presenceKnown`; remembers a message or push that arrives later; calls `recheckRounds` after an ad; waits again if an ad is on its way when it is about to open |
| `components/venue/VenueHubClient.tsx` | A failed location check counts as away; `recheckSnatchphrase`; `pendingChallengeRedeemId` is busy; `loadSnatchphraseStatus` now returns whether no round is on |
| `components/ask/useSurvey.ts`, `PlayerSurveyInvite.tsx` | `retryStart`: in the pop up a 5xx offers "Try again"; `/ask` unchanged |
| `lib/crowdSourced/survey/invite.ts` | `holdsInvite(search)`; `waitForVenueHomeAd` passes `sawAd` |
| Tests | New `tests/components.playerSurveyInviteGate.test.ts`; more cases in four survey and boundary tests; `tests/snatchphrase-wiring-contract.test.ts` updated on purpose (two look sites) |

### 5. Traps
- **Local `main` is behind `673bf236`.** `git diff main...HEAD` shows mostly other work. Use `git diff 673bf236..HEAD`, and
  fetch before opening the PR.
- Venue Home may not contain "crowdSourced" or "crowd-sourced" beyond what `tests/crowd-sourced-wiring-contract.test.ts` allows.
- `npx tsc --noEmit` reports stale errors in `.next/` only.

### 6. Checks
`npm run test`: 741 files passed, 1 skipped. `npm run lint`: clean. Typecheck: no error in source. The new tests failed before
the fixes.

Browser (throwaway copy, no `.env.local`, every `/api/**` reply made up, Chromium and WebKit, 390x844): location taking 5 s
that ends at the bar (asks) and away (never, nothing kept); 503 on "Yes" then "Try again"; ad then survey with one more
Snatchphrase look; a round starting behind the ad (no survey). No page errors.

**Still unverified:** a real phone and keyboard, the real Carrabba's ad, Reduce Motion in a browser, the bot check in the apps
(Phase 4).

**Very small limit, left as is:** if an ad is closed during the one-second heartbeat that runs every 15 minutes, the extra
Snatchphrase look is skipped for that landing.

### 7. Open questions
Andrew's go for Phase 3.

### 8. First steps
1. `npm run test`, `npm run lint`, `npx tsc --noEmit`; `git fetch`.
2. `vercel env add PLAYER_SURVEY_INVITE production` with `web`, then push, one PR, CI, merge.
3. Ask Andrew to open a bar with no ad on his phone's browser, then Carrabba's; confirm a `player-web` row (read only).

**Model / effort for Phase 3:** Sonnet 5.6 / low.
