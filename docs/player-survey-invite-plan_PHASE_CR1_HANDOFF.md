# Player Survey Invite: CR1 handoff (code review, 2026-12-22)

## For Andrew
The review found no privacy problem, no change to how often ads show, and no change to `/ask`. **Players still see nothing.** It
found six cases to fix before launch:

1. Someone at home could be asked, because the phone hadn't finished finding its location.
2. If our server fails for a moment when a player taps "Yes", the pop up vanishes instead of offering "Try again".
3. It could open over a Snatchphrase round that began while the ad was up.
4. In the apps, it could open together with a bar's message.
5. It could use up an ad that shows on scrolling. No bar has one today.
6. It could open while a prize the player tapped is opening.

**Needs you:** say go for CR1.1, which fixes all six.

## For the next agent (CR1.1: the fixes)

### 1. Goal and scope
Fix F1 to F6 as "CR1.1: fixes F1 to F6" in `docs/player-survey-invite-plan.md` specifies, tests first. **Wait for Andrew's OK.** Out
of scope: F7 and F8 (nits, no fix), pushing, Vercel's variable, the apps.

### 2. Starting state
Branch `feat/player-survey-invite`, from `main` at `673bf236`; code reviewed up to `2746e8a8`. CR1 adds one docs commit (the plan and
this file) and changes no code. Nothing is pushed or deployed. No migration, no data change; `PLAYER_SURVEY_INVITE` is set nowhere
(`off`).

### 3. Decisions
- P1 to P12 stand. All six fixes are one phase: they are one feature, mostly one file, and ship together.
- The two limits Phase 2 left to CR1: location not known yet became F1; Tab not trapped is F7, no fix.
- For F6, only `pendingChallengeRedeemId` is added. The transition gate (`isVenueTransitionGateActive()`) is wrong here: returning
  from a game keeps it on for 2.6 s (`RETURN_GATE_DURATION_MS`, `lib/venueGameTransition.ts`).
- After F1's fix the survey may appear a few seconds after arrival at a bar with no ad, once the phone's location is known. Accepted.

### 4. Files CR1.1 touches
`components/venue/PlayerSurveyInviteGate.tsx`, `components/venue/VenuePresenceBoundary.tsx`, `components/venue/VenueHubClient.tsx`,
`components/ask/useSurvey.ts`, `components/ask/PlayerSurveyInvite.tsx`, `lib/crowdSourced/survey/invite.ts`; new
`tests/components.playerSurveyInviteGate.test.ts`; more cases in `tests/components.playerSurveyInvite.test.ts`,
`tests/components.useSurvey.options.test.ts` and `tests/lib.surveyInvite.test.ts`.

### 5. Traps
- **Local `main` is behind `673bf236`.** `git diff main...HEAD` shows 231 files, mostly other work. Use `git diff 673bf236..HEAD`.
- `VenuePresenceBoundary` wraps every game. Only add the new value; don't change when it checks, `isCheckingAccess`, or the overlay.
- `isCheckingAccess` is true during the whole of `recheckLocation`, but in the automatic check only during the heartbeat.
- `VenuePanelFromUrl` removes `?panel=` as soon as it reads it, so the URL at opening time doesn't show it was there (F4).
- Phase 1's and Phase 2's "Traps" still apply.

### 6. Checks
Reviewed with `/code-review` at medium, then each finding read against the code. Not reproduced by running: CR1.1's failing tests do
that. The nine test files closest to this feature pass (200 tests). The full suite, lint and typecheck were not rerun: no code changed since
Phase 2 ran them.

**Still unverified:** a real phone and keyboard, the real Carrabba's ad, Reduce Motion in a browser, the bot check in the apps
(Phase 4).

### 7. Open questions
Andrew's OK for CR1.1.

### 8. First steps
1. Read "CR1: review" and "CR1.1" in the plan, then `PlayerSurveyInviteGate.tsx`.
2. Write the gate's test file; see it open when all is clear, and each new case fail.
3. Fix F1 first, then the rest.

**Model / effort for CR1.1:** Sonnet 5.6 / high. (CR1 named Opus 5.6 / medium and was done on Opus 5.6.) After it: Phase 3, ship to
the website, Sonnet 5.6 / low.
