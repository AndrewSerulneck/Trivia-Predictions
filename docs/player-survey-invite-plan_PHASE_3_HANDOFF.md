# Player Survey Invite: Phase 3 handoff (ship to the website, 2026-12-22)

## For Andrew
The pop up is going on the website: players who reach Venue Home in a phone's browser are asked for 10 quick answers. The
apps don't show it yet. **Needs you:** open a bar with no ad on your phone's browser, then Carrabba's (the ad shows first,
then the survey). Your answers are real and count. To turn it off, ask an agent to set the switch to `off`.

## For the next agent (Phase 4: the apps)

### 1. Goal and scope
"Phase 4: the apps" in `docs/player-survey-invite-plan.md`. Out of scope: points (R1), findings F7 and F8 (nits).

### 2. Starting state
Branch `feat/player-survey-invite`, one PR to `main` holding Phases 1 to 3. `PLAYER_SURVEY_INVITE=web` added to Vercel
production before the merge. No migration, no data change, no app release. **Merged:** PR #113, merge commit `7fde098b`; production build succeeded and
`play.`, `/ask` and `/privacy` (new words) answered 200. This note's later lines are a local commit for the next PR. **Undo:** set the variable to `off` and redeploy.

### 3. Decisions
P1 to P12 stand. The apps wait until both store ratings are updated (P8).

### 4. Files
This phase changed docs only: the plan (status, "Standing rules") and CLAUDE.md "Feature rules". The code is listed in the
Phase 1, 2 and CR1.1 handoffs.

### 5. Traps
- In the app the `/api/ask` bot check may fail silently: the pop up would close at once after "Yes". See Phase 4 step 4.
- `tests/snatchphrase-wiring-contract.test.ts` pins two Snatchphrase look sites in Venue Home.

### 6. Checks
`npm run test`, `npm run lint`, `npx tsc --noEmit` before the push; CI on the PR. Browser checks: CR1.1 handoff §6.
**Still unverified:** a real phone and keyboard, the real Carrabba's ad, Reduce Motion, the apps' bot check, and that a
`player-web` row has arrived (read only: `crowd_survey_respondents`).

### 7. Open questions
Andrew's phone check.

### 8. First steps
1. Confirm a `player-web` row arrived.
2. Update both store ratings with Andrew: `docs/crowd-sourced-device-checklist.md` "Store ratings".

**Model / effort for Phase 4:** Sonnet 5.6 / medium.
