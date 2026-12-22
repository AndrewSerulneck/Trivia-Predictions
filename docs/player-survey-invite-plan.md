# Player Survey Invite Plan

**Status (2026-12-22, later):** on Andrew's word the pop up now asks for "a few" questions, never a number, and closing it after the
questions returns the player to the top of Venue Home, where the games are (it used to leave them far down the page).

**Status (2026-12-22): on everywhere** (`PLAYER_SURVEY_INVITE=all`, website and both apps). Andrew turned the apps on before the
store reviews finished. **Left in Phase 4:** a check on a real iPhone and a real Android, and both reviews. Read
[player-survey-invite-plan_PHASE_4_HANDOFF.md](player-survey-invite-plan_PHASE_4_HANDOFF.md) first.

Parent: [crowd-sourced-plan.md](crowd-sourced-plan.md) §13 and its "Standing rules" (survey page). Read those before any phase.

## Summary for Andrew

When a player reaches Venue Home, a pop up asks for a few answers (it is ten; the pop up doesn't say so) to help build the next game. "Yes" turns the same pop up
into the questions. After 10 it says thank you and closes. `hightopchallenge.com/ask` doesn't change.

**Bars with an ad on Venue Home (today only Carrabba's):** the ad shows first, as now. When the player closes it, the survey
appears right after. The ad still shows every time it does today; the survey follows it only when that player is due to be asked
(once a day, or 7 days after "Not now"). Bars with no ad show the survey on arrival.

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
| P7 | **The survey appears as soon as the Venue Home pop-up ad is closed.** The ad is never skipped or delayed. Replaces the first draft's "ad and survey take turns" | Andrew, 2026-12-22 |
| P8 | Website first; apps once both store ratings are updated | Andrew, 2026-12-22 |
| P9 | A skipped question counts toward the 10, as on `/ask` | Planning default |
| P10 | Closing part-way keeps the answers given and counts as finishing (asked again next day) | Planning default |
| P11 | Not shown to a player away from the bar: they can't play, and P2 is about people about to play | Planning default |
| P12 | Answers stay anonymous. The survey never receives or stores a player, account or venue id; only the tag `player-web` or `player-app` | Existing privacy promise |

## Words

| Where | Text |
|---|---|
| Title | Would you answer a few questions? (Andrew, 2026-12-22: never say how many) |
| Line | Help us build our next game on Hightop Challenge. |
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
| 1 (done 2026-12-22) | Rules: who is asked and when, waiting for the ad to close, a 10-question run, the switch. No screen yet | Sonnet 5.6 / high | The ad code only reports now, so this is well specified; high because the ad and survey code it touches are shared and timing is the risk. CR1 reviews it on the top model | Andrew's go |
| 2 (done 2026-12-22) | The pop up, wired into Venue Home; privacy words; browser checks | Sonnet 5.6 / medium | Well-specified UI reusing the survey's own pieces | 1 |
| CR1 (done 2026-12-22) | Code review of 1 and 2; fixes become CR1.x | Opus 5.6 / medium | Top model because it touches shared code on every player's landing page; medium because the diff is small | 2 |
| CR1.1 (done 2026-12-22) | Fix F1 to F6: never asks a player who is away, opens over a game, message, ad or prize, or vanishes on a brief failure. First tests for the gate | Sonnet 5.6 / high | Fully specified below; high because it touches the location check every game uses and is all timing | Done on Sonnet 5.6, as named |
| 3 (done 2026-12-22) | Ship to the website: one PR, switch to `web`, live check | Sonnet 5.6 / low | Usual batch steps | CR1 and its fixes |
| 4 (on in the apps 2026-12-22; real-phone check and store reviews left) | Store ratings, then switch to `all` and check on real phones | Sonnet 5.6 / medium | Mostly console forms; medium because the app may fail the bot check silently | 3; Andrew in both store consoles |
| 5 | Two-week check: yes rate, answers, whether two pop ups cost any games; one recommendation | Sonnet 5.6 / low | Reads numbers | 14 days after 3 |
| R1 | **Reserved:** a reward, if few say yes. Points need their own design and migration | Opus 5.6 / high | Points path | Phase 5; Andrew's go |

Phases 1, 2, CR1, CR1.1 and 3 are one batch: one branch, one PR, pushed once in Phase 3. No migration in any phase. No app release: the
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
6. The ad has finished on this landing (below), and no other dialog or menu is open.

Open at once after an ad has slid away. With no ad, wait about 600 ms after Venue Home settles. Check 1 to 6 again at the moment of
opening: an ad can stay up for minutes, and a game may have started behind it. If the player taps a game first, don't open.

### Remembering the answer
localStorage, one record per player per phone, key `tp_survey_invite:<accountId or userId>` (same idea as
`lib/crowdSourced/learned.ts`): `{ nextAt }`. Shown: now + 18 h. Finished or closed part-way: now + 18 h. "Not now": now + 7
days. Server says no questions are left: now + 30 days. If storage can't be read, don't ask. 18 hours means "next day" even after
a night that ends past midnight.

### Right after an ad
Checked 2026-12-21: Carrabba's East Brunswick has the only active `popup-on-entry` ad (interval 1, 30 s cooldown), so it opens on
nearly every landing, including the return from a game. The survey follows it only when the player is due.

- `components/ui/PopupAds.tsx` reports each Venue Home landing through a small new module `lib/venueHomeAdGate.ts`:
  `waiting`, then `open` if an ad opens, then `clear`. It reports only: when, whether and how often an ad shows doesn't change.
- `clear` means no ad opened, or the ad was closed **and** its slide-down has finished (the timer in `beginClose` that unmounts
  it), so the two are never on screen together.
- Still `waiting` after 8 s: no survey on that landing. There is no limit while an ad is `open`.
- Tapping the ad opens a new tab and leaves the ad up; the survey waits until it is closed.
- While the invite is open, no ad opens for any trigger (entry or scroll).
- `PopupAds` resets to `waiting` when it leaves a path (effect cleanup), not when it arrives, so an invite that subscribed first
  can't be wiped and a landing never reads the last one's result.
- The app's push welcome is different: it asks for a phone permission on a first visit, and the survey still skips that visit
  (rule 5).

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
- `lib/venueHomeAdGate.ts` (new): `waiting` / `open` / `clear`, subscribe, reset, and the flag that the invite is open.
- `components/ui/PopupAds.tsx`: report to the gate. Every early return and the `catch` in the entry effect must report `clear`,
  except a cancelled run (the player left). `showPopup` returns false while the invite is open, before `loadSlotAd` (which bumps
  the ad counter).
- `components/ask/useSurvey.ts`: the options above. `/ask` passes none and behaves exactly as now.
- `SURVEY_RULES` gets `inviteRun: 10`.

**Tests first:** due / not due at each boundary; each `mayInvite` rule alone; no ad gives `clear`; an open ad holds the survey for as
long as it is up; `clear` comes only after the slide-down; a failed ad request gives `clear`; ad requests, counters and views are
the same with the invite off, due and not due; no ad opens over the invite; a stale state is never read on the next landing;
`useSurvey` with `run: 10` ends at 10 without calling `/next`, and `/ask` still reaches 100. Existing: `tests/components.ask.test.ts`,
`tests/ui.popup-blocking.test.ts`, `tests/lib.push.test.ts`, `tests/crowd-survey-contract.test.ts`.

**Trap:** the contract test pins who calls `isCrowdSurveyEnabled()`. Update that list on purpose, don't loosen it.

### Phase 2: the pop up
- Start with the Phase 1 handoff's "How to use them" and "Traps": the URL is read on the first render, and an empty first list
  is never recorded as "no questions left".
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
  and 390x420 for the keyboard; Chromium and WebKit; light and dark Venue Home; no ad; ad closed, then the survey; ad
  closed when the player isn't due (nothing follows); a game starting while the ad is up; the ten-question run;
  close at question 4; "Not now"; Live Trivia 9 minutes away.

### CR1: review
`/code-review` at medium. Look hardest at: any change to when or how often ads show, a survey over an ad or over a game that's opening, a
stuck scroll lock when one pop up follows the other, any player id reaching `/api/ask`, and any change to `/ask`.
Fixes become CR1.x rows here.

**Done 2026-12-22** over `673bf236..2746e8a8`. All findings were introduced by Phases 1 and 2, checked by reading the code, not by
running them. Nothing is live, so none is urgent.

| # | Finding | Where | Severity | What goes wrong | Fix | Phase |
|---|---|---|---|---|---|---|
| F1 | A player who isn't at the bar can be asked (breaks P11). The gate waits on `isCheckingAccess`, which is true only during the heartbeat request, not while the phone is finding its location; `isAway` starts false | `components/venue/PlayerSurveyInviteGate.tsx:76`, `components/venue/VenuePresenceBoundary.tsx` (`runPresenceCheck`) | important | At home, bar with no ad, no check in 15 minutes: the location takes 2 to 10 s, the survey opens after 0.6 s, then the page turns view-only behind it | Wait until this landing's location is known | CR1.1 |
| F2 | "Yes" makes the pop up vanish when the server fails for a moment. `join()` turns any 5xx into `off`, and `off` closes it | `components/ask/useSurvey.ts:132`, `components/ask/PlayerSurveyInvite.tsx:33` | important | `/api/ask/start` answers 503; no message, no "Try again", and not asked again for 18 h | In the pop up a 5xx is a failed start | CR1.1 |
| F3 | It can open over a Snatchphrase round that began behind the ad (breaks P2). Venue Home looks at Snatchphrase once per visit | `components/venue/VenueHubClient.tsx:1384` | important | Ad left up 3 minutes, a round starts, ad closed, survey opens on a value 3 minutes old | One fresh look after an ad | CR1.1 |
| F4 | It can open with a bar's message. `landingSearch` is frozen on the first render, but a push tapped on Venue Home changes the URL without a remount | `components/venue/PlayerSurveyInviteGate.tsx:44` | important (apps only) | Message still loading when the ad closes: survey opens, then the message lands on top | Remember any holding parameter seen since landing | CR1.1 |
| F5 | It can use up a scroll ad. After the ad gate says `clear`, the gate awaits a download and never looks again | `components/venue/PlayerSurveyInviteGate.tsx:68` | minor (no bar has a scroll ad today) | Player scrolls during the download: the ad request goes out and is counted, the survey opens, the ad is dropped (`PopupAds.tsx:334`) | Look at the ad gate again after the download | CR1.1 |
| F6 | It can open while a tapped prize is opening. `busy` leaves out `pendingChallengeRedeemId` | `components/venue/VenueHubClient.tsx:1758` | minor | The page changes under the survey, and the player isn't asked for 18 h | Add it to `busy` | CR1.1 |
| F7 | Tab isn't kept inside the pop up | `components/ask/PlayerSurveyInvite.tsx` | nit | Only with a hardware keyboard | None | – |
| F8 | "Privacy" leaves Venue Home (on `play.` it goes to the main site), and "shown" is already kept | `components/ask/PlayerSurveyInvite.tsx:128` | nit | A player who reads it isn't asked again for 18 h | None: same link as `/ask` | – |

**Checked and sound:** when and how often ads show (the only change is while the survey is up, and F5); the ad gate's reset between
landings; scroll locks released by both pop ups; no player, account or venue id in any `/api/ask` request; the tags pass
`cleanSource`; `/ask` unchanged (the moved pieces match the originals, and `useSurvey()` with no options behaves as before); the bot
check's browser half loads on every page (`instrumentation-client.ts`), so Venue Home isn't refused for lacking it.

### CR1.1: fixes F1 to F6
**Done 2026-12-22**, on Andrew's OK. As built: F6's gate test passed before the fix (the gate already refused when busy), so a
check of what Venue Home passes in is what failed first; the Snatchphrase contract now pins two look sites, not one. Write the tests first: the gate has none. New file `tests/components.playerSurveyInviteGate.test.ts` (jsdom,
`createElement`, fake timers), rendering `PlayerSurveyInviteGate` with `next/navigation`, `@/lib/nativePush` and
`@/components/ask/PlayerSurveyInvite` mocked, and the real `lib/venueHomeAdGate.ts` and `popupBlocking.ts`. First prove it opens when
everything is clear; each test below must then fail before its fix.

1. **F1.** `VenuePresenceBoundary`: add `isPresenceKnown` to the context. True when: not `enabled`, God Mode, the last check is under
   15 minutes old (`msUntilNextCheck > 0`), or this landing's first `runPresenceCheck` has finished, whatever its result. False again
   when the user or venue changes. Default context: `true`. Change nothing about when it checks or what it shows. Gate: new
   prop `presenceKnown`, required in `known`; and don't ask when `lastFailure` isn't null (pass it as `isAway || lastFailure !== null`).
   *Tests:* not known, no survey after 600 ms; then away, never; then at the bar, it opens. In the boundary's own tests: false while
   the location is pending, true after success, after failure and with a recent check.
2. **F2.** `useSurvey` gets `retryStart?: boolean`; the pop up passes `true`. With it, `join()` treats 5xx like any other failure
   (`failed`), and only 404 is `off`. `/ask` passes nothing and still shows `off` on 5xx. *Tests:* pop up with 503 shows
   "Try again" and stays open; 404 closes it; `/ask` with 503 as now.
3. **F3.** `waitForVenueHomeAd` calls `onReady(sawAd)`. After an ad only, the gate calls a new prop `recheckRounds(): Promise<boolean>`
   alongside the download; anything but true means don't open. Venue Home supplies it: the same `peek=1` read as
   `loadSnatchphraseStatus`, true only if it answered and no round is on; true with no request if `isSnatchphraseEnabled()` is
   false. No poll. Cost: one request per invited player at a bar with an ad. *Tests:* a round found after the ad, no survey; a failed
   look, no survey; no ad, not called.
4. **F4.** Export a helper from `invite.ts` that says whether a query string holds the invite (`HOLDING_PARAMS`, also used by
   `mayInvite`). In the gate, an effect on `searchParams` sets a ref once any holding parameter is seen, and the last check refuses if it
   is set. Reading `window.location.search` at the end isn't enough: Venue Home removes `panel` at once. *Tests:* `?message=` arriving
   while the ad is up; `?panel=` arriving and then removed.
5. **F5.** In `openNow`, after the await and **before** `decided.current = true`: if `venueHomeAdPhase(path)` isn't `clear`, start
   `waitForVenueHomeAd` again (keep its stop function for cleanup). *Test:* an ad becomes pending during the download: no survey until
   it has come and gone, then it opens.
6. **F6.** Add `pendingChallengeRedeemId !== null` to `busy` in `VenueHubClient`. **Don't** use `isVenueTransitionGateActive()`: coming
   back from a game keeps that on for 2.6 s, so it would block good landings. *Test:* `busy` turning true before opening, no survey.

Then `npm run test`, `npm run lint`, `npx tsc --noEmit`, and in a scratchpad clone with mocked routes: a slow location that ends away,
and one that ends at the bar; a 503 on "Yes". Commit locally; don't push.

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

**Done 2026-12-22 (steps 1 to 3, with Andrew's OK); step 4 is left:**
- **Apple:** the rating is locked without a new version, so iOS 2.0.2 (build 4, same app) was submitted with the new answers.
- **Google:** new rating questionnaire (US result: **Teen**) and a corrected Data safety form, both in review, no new build.
- **Switch:** set to `all` the same day on Andrew's word ("Just turn the pop ups on now"), before either new rating was public.
- Every answer given is in the Phase 4 handoff §3.

### Phase 5: two-week check
Read production only (`node --env-file=.env.local`, read-only). Report: players per day (`user_sessions`), people and answers by
`player-web` / `player-app` (`crowd_survey_respondents` joined to `crowd_survey_answers`), share finishing 10, skip rate against
`/ask`. At Carrabba's, before and after: people who arrived and people who started a game, to see whether two pop ups in a row put
players off (small numbers, so a hint only). Yes rate is an estimate (people who started ÷ players): nothing records "Not now",
on purpose. Recommend one thing: leave it, change when it asks, or R1.

**Baseline, 2026-12-21, last 45 days:** 34 people, 96 person-days (2.1 a day). Survey: 63 people; 138 answers a day over the last
week; tranche 1 at 896 of 5,500.

## Cost
- Not asked, or "Not now": 0 requests. The rules use status Venue Home already loads.
- Invited after an ad (CR1.1): 1 look at Snatchphrase.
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
None. (Phase 4's store questions were all answered 2026-12-22.)

## Standing rules (moved from CLAUDE.md, 2026-11-03)
Added 2026-12-22, when the pop up shipped.

- **One switch:** `PLAYER_SURVEY_INVITE` = `off` | `web` | `all`, read only by `playerSurveyInvite()` in
  `lib/crowdSourced/flags.ts`. The survey being off turns it off too. P8 wanted both store ratings updated
  before `all`; Andrew chose `all` on 2026-12-22 while both were in review.
- **The survey stays anonymous (P12):** no `/api/ask` request carries a player, account or venue id. Only the tag
  `player-web` or `player-app`.
- **The ad comes first and is never changed (P7):** `PopupAds` only reports to `lib/venueHomeAdGate.ts`. No ad opens over
  the invite.
- **Never over a game, a message, a prize or a player who is away** (P2, P11). Anything new that opens on Venue Home must be
  added to `busy` in `VenueHubClient`, or to `HOLDING_PARAMS` in `lib/crowdSourced/survey/invite.ts`.
- **When in doubt, don't ask.** Unknown location, unknown game status or unreadable storage means no pop up on that landing.
- **The `/api/ask` bot check answers a suspected bot with an empty list.** The pop up closes quietly, never "You've answered
  them all".
- **`/ask` behaves as before.** The pop up's differences are `useSurvey` options (`run`, `source`, `onFinished`,
  `retryStart`), and the question screen is shared, never copied.
- **No polling.** A player who isn't asked, or says no, makes no extra request.
