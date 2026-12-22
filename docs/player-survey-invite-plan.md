# Player Survey Invite Plan

**Status (2026-12-21): planned, nothing built.** Branch `feat/player-survey-invite` (from `main` at `673bf236`), local, not pushed.
Next: Phase 1, on Andrew's go.

Parent: [crowd-sourced-plan.md](crowd-sourced-plan.md) §13 and its "Standing rules" (survey page). Read those before any phase.

## Summary for Andrew

When a player reaches Venue Home, a pop up asks for 10 quick answers to help build the next game. "Yes" turns the same pop up
into the questions. After 10 it says thank you and closes. `hightopchallenge.com/ask` doesn't change.

**Carrabba's:** nobody gets two pop ups in a row. The ad keeps the first arrival. The next time that player comes back to Venue
Home (usually after a game), the survey takes that turn and the ad skips it. Each player skips the ad at most once a day.
Bars with no ad show the survey on arrival.

**Website first, then the apps.** The apps are rated 12+ (Apple) and Everyone (Google), and 13 of the 55 questions being asked
now are risqué. You already accepted a rating up to 18+ (D19). Once both store ratings are updated, the pop up goes on in the
apps too. In the last 45 days 28 of 34 players used the website and 10 used the app (4 used both).

**What to expect:** about 2 players a day use the site or app, so this adds roughly 10 to 20 answers a day to the 138 `/ask`
already gets. The first set of questions still needs about 4,600. The pop up helps, and helps more as bars get busier, but it
won't fill the set alone.

**Cost:** close to nothing. A player who isn't asked, or says no, makes no extra request.

## Decisions

| # | Decision | Source |
|---|---|---|
| P1 | Players are asked inside the game site and apps. Replaces D91's "no survey question inside the game" for this pop up only | Andrew, 2026-12-21 |
| P2 | It appears on **Venue Home, on arrival**, and is held back when a group game is live or about to start | Andrew, 2026-12-21 |
| P3 | After finishing 10, asked again on the next day of play. "Not now" keeps it away 7 days | Andrew, 2026-12-21 |
| P4 | Yes button says 18 or older; same questions as `/ask`, risqué ones included | Andrew, 2026-12-21 |
| P5 | A thank-you only. No points, no Prize | Andrew, 2026-12-21 |
| P6 | Players stop at 10. `/ask` still runs to 100 (D151) | Andrew, 2026-12-21 |
| P7 | **Ad and survey take turns** (see "Taking turns with an ad") | Agent's answer to Andrew's Carrabba's question; he can change it |
| P8 | Website first; apps once both store ratings are updated | Agent, from P4 and D19; Andrew can change it |
| P9 | A skipped question counts toward the 10, as on `/ask` | Planning default |
| P10 | Closing part-way keeps the answers given and counts as finishing (asked again next day) | Planning default |
| P11 | Not shown to a player away from the bar: they can't play, and P2 is about people about to play | Planning default |
| P12 | Answers stay anonymous. The survey never receives or stores a player, account or venue id; only the tag `player-web` or `player-app` | Existing privacy promise |

## Words

| Where | Text |
|---|---|
| Title | Would you answer 10 quick questions? |
| Line | Help us build the next game on Hightop Challenge. |
| Yes | Yes, I'm 18 or older |
| No | Not now |
| Small link | Privacy |
| Progress | Question 3 of 10 |
| End | Thank you! |

Question screen words come from `SURVEY_COPY` (`lib/crowdSourced/survey/page.ts`). Never name the unreleased game (D96), and show
no count of other people's answers (D116).

## Phases

| Phase | What | Model / effort | Why | Needs |
|---|---|---|---|---|
| 1 | Rules: who is asked and when, turns with ads, a 10-question run, the switch. No screen yet | Opus 5.6 / high | Changes the pop-up ad code and the survey code that `/ask` runs on; timing bugs here cost ad views or answers | Andrew's go |
| 2 | The pop up, wired into Venue Home; privacy words; browser checks | Sonnet 5.6 / medium | Well-specified UI reusing the survey's own pieces | 1 |
| CR1 | Code review of 1 and 2; fixes become CR1.x | Opus 5.6 / medium | Small diff, but shared code on every player's landing page | 2 |
| 3 | Ship to the website: one PR, switch to `web`, live check | Sonnet 5.6 / low | Usual batch steps | CR1 and its fixes |
| 4 | Store ratings, then switch to `all` and check on real phones | Sonnet 5.6 / medium | Mostly console forms; medium because the app may fail the bot check silently | 3; Andrew in both store consoles |
| 5 | Two-week check: yes rate, answers, ad views; one recommendation | Sonnet 5.6 / low | Reads numbers | 14 days after 3 |
| R1 | **Reserved:** a reward, if few say yes. Points need their own design and migration | Opus 5.6 / high | Points path | Phase 5; Andrew's go |

Phases 1, 2, CR1 and 3 are one batch: one branch, one PR, pushed once in Phase 3. No migration in any phase. No app release: the
apps load the live site.

## How it works

### When it shows
All of these must be true on a landing on `/venue/[venueId]`:
1. The switch allows this kind of visit (`web` = not in the app, `all` = both).
2. The player is signed in, at the bar (`isAway` false), and Venue Home has settled (`contentReady`).
3. This player is due: no record, or its `nextAt` has passed.
4. Live Trivia's status has loaded, it isn't live and doesn't start within 10 minutes; no Category Blitz or Snatchphrase round is
   in play (`categoryBlitzSessionActive`, `snatchphraseLive`). Status unknown or failed: don't show on this landing.
5. The URL has no `message`, `panel` or `cs` parameter, and the push welcome isn't due or shown this visit
   (`pushWelcomeHoldsPopupAds()` false).
6. It's the survey's turn (below), and no other dialog or menu is open.

Then wait about 600 ms and open. If the player taps a game first, don't open.

### Remembering the answer
localStorage, one record per player per phone, key `tp_survey_invite:<accountId or userId>` (same idea as
`lib/crowdSourced/learned.ts`): `{ nextAt, heldAt }`. Shown: now + 18 h. Finished or closed part-way: now + 18 h. "Not now": now + 7
days. Server says no questions are left: now + 30 days. If storage can't be read, don't ask. 18 hours means "next day" even after
a night that ends past midnight.

### Taking turns with an ad
Checked 2026-12-21: Carrabba's East Brunswick has the only active `popup-on-entry` ad (interval 1, 30 s cooldown), so it opens on
nearly every landing, including the return from a game. "Never in the same visit" would therefore mean Carrabba's players (14 of
30 people who played in 45 days) were never asked.

- `components/ui/PopupAds.tsx` reports each Venue Home landing's result, `ad` or `none`, through a small new module
  `lib/venueHomeTurn.ts`. The invite waits for it. No report within 8 s: no survey on that landing.
- `none`: the survey may show.
- `ad`: no survey on that landing. Set a sessionStorage flag.
- Next Venue Home landing with the flag set **and** the player due: `PopupAds` skips before fetching (no request, no view
  counted), reports `none`, and clears the flag, whether or not the survey then shows.
- At most one skip per player per 18 h, even if the survey then couldn't show (`heldAt` in the record above).
- While the invite is open, no ad opens for any trigger (entry or scroll).
- The report is reset when the path changes, so a landing never reads the last one's result.

### The questions
Reuses the `/api/ask/*` routes unchanged. `useSurvey` takes options: `run` (default `SURVEY_RULES.run`), `source` (default: the
URL's `s`) and `onFinished`. The pop up passes `run: 10` and `player-web` or `player-app`.

## Phase details

### Phase 1: rules
**Files**
- `lib/crowdSourced/flags.ts`: `playerSurveyInvite(): "off" | "web" | "all"` from server-only `PLAYER_SURVEY_INVITE`; anything
  else, unset, or the survey itself off = `off`. The only reader.
- `lib/crowdSourced/survey/invite.ts` (new, browser-safe): numbers, `isInviteDue`, `recordInvite`, and a pure `mayInvite(input)`
  covering "When it shows" 1 to 5.
- `lib/venueHomeTurn.ts` (new): report, wait, reset, the flag, and `surveyInviteHoldsPopupAds()`.
- `components/ui/PopupAds.tsx`: the hold sits beside `pushWelcomeHoldsPopupAds`, before `loadSlotAd` (which bumps the ad counter).
  Every early return in the entry effect must report `none`.
- `components/ask/useSurvey.ts`: the options above. `/ask` passes none and behaves exactly as now.
- `SURVEY_RULES` gets `inviteRun: 10`.

**Tests first:** due / not due at each boundary; each `mayInvite` rule alone; ad then return gives the survey one turn, then the ad
is back; a second skip within 18 h never happens; not due means ads are untouched; a hold makes no `/api/ads/slot` request; a stale report is never read; `useSurvey` with
`run: 10` ends at 10 without calling `/next`, and `/ask` still reaches 100. Existing: `tests/components.ask.test.ts`,
`tests/ui.popup-blocking.test.ts`, `tests/lib.push.test.ts`, `tests/crowd-survey-contract.test.ts`.

**Trap:** the contract test pins who calls `isCrowdSurveyEnabled()`. Update that list on purpose, don't loosen it.

### Phase 2: the pop up
- `components/ask/PlayerSurveyInvite.tsx` (new), loaded with `next/dynamic` only once the invite may show, so other landings
  download nothing. Mounted in `components/venue/VenueHubClient.tsx` beside `PushWelcomeScreen`. The switch's value is a prop
  from `app/venue/[venueId]/page.tsx`.
- The invite is a panel over a dimmed Venue Home. On "Yes" the same panel grows to fill the screen, so the keyboard never covers
  the question (`useGameFrame`). Look: `SURVEY_THEME`.
- Move `Question` and `Dots` from `SurveyPage.tsx` to their own file and share them with `CrowdPanel` and `BurstOverlay`; don't copy
  them. `/ask` must look identical. No share button, no "more" button.
- An X on every question; closing keeps saved answers. "Thank you!" closes after about 1.5 s or on a tap.
- `role="dialog"`, focus moved in and returned, Escape, `setScrollLock`, `useNativeBackHandler("overlay", …)` (add it to the list
  in `tests/native-back-review-fixes.test.ts`). Its layer sits above the bottom ad (z 1600). Reduce Motion: fades only.
- **Zero questions back:** the bot check answers a suspected bot with an empty list. In the pop up, an empty first list closes it
  quietly; never "You've answered them all". `off` (404) also closes it.
- A failed start shows "Try again" and "Not now".
- `app/privacy/page.tsx`, "Survey page": also covers the survey inside the game; say we note whether an answer came from the
  website or the app, never the player. Bump `LEGAL_LAST_UPDATED` (`lib/legalInfo.ts`).
- **Check** in a scratchpad clone with mocked routes (never `:3000`, dev shares the live database): 390x844, 350x667, 289x568,
  and 390x420 for the keyboard; Chromium and WebKit; light and dark Venue Home; with and without an ad; the ten-question run;
  close at question 4; "Not now"; Live Trivia 9 minutes away.

### CR1: review
`/code-review` at medium. Look hardest at: an ad lost when no survey follows, a survey over an ad or over a game that's opening, a
stuck scroll lock, any player id reaching `/api/ask`, and any change to `/ask`. Fixes become CR1.x rows here.

### Phase 3: ship to the website
1. `npm run test`, `npm run lint`, `npx tsc --noEmit`. Push, one PR, CI, merge.
2. Add `PLAYER_SURVEY_INVITE=web` to Vercel production (`vercel env add`) **before** the merge, so one build picks it up.
3. Live: Andrew opens a bar with no ad on his phone's browser, then Carrabba's. His answers are real and count.
4. Confirm a `player-web` row arrived. Add this plan to CLAUDE.md's "Feature rules" table and write "Standing rules" below.

**Undo:** set the variable to `off` and redeploy.

### Phase 4: the apps
1. Update both ratings with Andrew: `docs/crowd-sourced-device-checklist.md` "Store ratings". Unresolved there: whether Apple needs
   a new version for a rating change. Look in App Store Connect first. If it does, tell Andrew; the switch waits.
2. In the same visit, check that Apple's App Privacy and Google's Data safety answers cover typed answers not linked to a person.
3. Set `PLAYER_SURVEY_INVITE=all`, redeploy.
4. **Real iPhone and real Android:** the pop up must show questions. If it closes at once after "Yes", the bot check (BotID) is
   refusing the app: set back to `web`, and add a phase that skips the check for a valid signed player session, reading the
   session only to verify it, never to store it.

### Phase 5: two-week check
Read production only (`node --env-file=.env.local`, read-only). Report: players per day (`user_sessions`), people and answers by
`player-web` / `player-app` (`crowd_survey_respondents` joined to `crowd_survey_answers`), share finishing 10, skip rate against
`/ask`, Carrabba's ad views before and after. Yes rate is an estimate (people who started ÷ players): nothing records "Not now",
on purpose. Recommend one thing: leave it, change when it asks, or R1.

**Baseline, 2026-12-21, last 45 days:** 34 people, 96 person-days (2.1 a day). Survey: 63 people; 138 answers a day over the last
week; tranche 1 at 896 of 5,500.

## Cost
- Not asked, or "Not now": 0 requests. The rules use status Venue Home already loads.
- A full run: 1 start and 10 answers, 11 small function calls.
- Today (2 players a day, all saying yes): about 700 calls a month. At 500 players a day with 40% saying yes: about 66,000 a month,
  about 60,000 answer rows. No cron, no polling, no paid service.

## Limits to know
- Per address: 10 new people a minute, 60 a day, 2,000 answers a day (D109). A bar's Wi-Fi shares one address, so a night with more
  than 60 new survey takers would start refusing. Fine at today's size; revisit when a bar nears 40 in a night.
- Someone who used `/ask` on `hightopchallenge.com` has no survey cookie on `play.`, so a question can repeat and count twice.
  Rare; accepted.
- Two players sharing a phone share one survey person.

## Open for Andrew
1. Go for Phase 1?
2. P7: happy for the survey to take one ad turn per player per day at Carrabba's? Yes is assumed.
3. P8: website first, apps after the ratings change? Yes is assumed.
