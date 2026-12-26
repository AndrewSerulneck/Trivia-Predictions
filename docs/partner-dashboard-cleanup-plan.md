# Partner Dashboard cleanup and Alerts

**Status (2026-12-26):** Phases 1–12 and 14 done. Phases 1–11 are live (PR #125); Phase 14 ships in its own pull request
from `feat/partner-account-tweaks`. **Next: Phase 13** (cost compare, on or after 2027-01-01), the last one. Handoff:
`docs/partner-dashboard-cleanup-plan_PHASE_14_HANDOFF.md`.

Each phase ends with a handoff, `docs/partner-dashboard-cleanup-plan_PHASE_<N>_HANDOFF.md`, and an update to this line.

## Summary for Andrew

- **Alerts bell** replaces "Shop" in the top right. It shows contest wins, prize wins, prizes redeemed and payment
  problems. Prize wins and payment problems are also emailed, and partners can turn those emails off.
- **Shorter menu.** Venue Display and Venue Location leave it. Partner Manual becomes a small link at the bottom.
- **Game Results** lists only the game, when it was played, and who won. Tapping a game still opens its scores and prizes.
- **Billing** says "Monthly Subscription", with the price, next payment date and status. Everything from "Payment method"
  down stays exactly as it is.
- **Account Settings** becomes a short list. Each row opens only when tapped. Venue Location and the TV code live here.
- **Cost:** no new scheduled job and nothing that checks constantly. Emails are a handful a month today (one prize was won
  in the last 30 days).

**Stripe check (2026-12-25):** "Send emails when card payments fail" is off (Andrew), so partners get only our email.

**Phone check (2026-12-26):** done by Andrew. His three fixes are Phase 14.

**What "Hightop Venues — Graduated Monthly" was:** an internal nickname for the Stripe price that gives a discount to
partners with several venues. A bill with one venue is a plain monthly subscription. The Billing page shows the nickname
because it prints Stripe's label as is.

## Decisions

| # | Decision | Source |
|---|---|---|
| P1 | "Shop" leaves the top bar and an Alerts bell takes its place. The store stays in the menu as **Order Join Merch**. | Andrew, 2026-12-25 |
| P2 | Alert types: **contest won, prize won, prize redeemed, payment problem**. | Andrew, 2026-12-25 |
| P3 | Offered and not chosen: "connection broken" and "nothing scheduled" alerts. The dashboard's yellow Square notice stays as it is. | Andrew, 2026-12-25 |
| P4 | **Bell + email.** All types show in the bell; **prize won** and **payment problem** are also emailed. Off switch in Account Settings. | Andrew, 2026-12-25 |
| P5 | A "contest" is a game on Game Results today: Live Trivia, Squares, March Madness (and Crowd Sourced game nights if they are switched on). Prize wins count from **any** game, such as Pick 'Em. Crowd Sourced table games and Category Blitz do not count. | Andrew, 2026-12-25 |
| P6 | Venue Display leaves the menu and its page goes. The **TV code** and the **Game sounds** switch move to a "TVs" row in Account Settings. | Andrew, 2026-12-25 |
| P7 | Venue Location moves into Account Settings. | Andrew, 2026-12-25 |
| P8 | Partner Manual becomes a small link at the bottom of the menu. Game Settings and Order Join Merch stay as rows. | Andrew, 2026-12-25 |
| P9 | "Results" is renamed **Game Results** (replaces R4 of `partner-results-page-plan.md`). | Andrew, 2026-12-25 |
| P10 | The list is **games only**: game, date, winner. Tapping still opens full scores, player search and prizes won at that game. Weekly prizes appear in Alerts, not in this list (replaces part of R3). | Andrew, 2026-12-25 |
| P11 | Billing shows **"Monthly Subscription"**, never the Stripe nickname. Everything from "Payment method" down is unchanged. | Andrew, 2026-12-25 |
| P12 | Mockups are approved before anything is built. | Andrew, 2026-12-25 |
| P13 | The bell covers **all** the partner's venues, and names the venue when they have more than one. | Planner. Reason: a win at the other bar shouldn't hide behind the venue switcher. |
| P14 | If the winner of a game also won a prize for that game, there is **one** alert, the prize one. | Planner. Reason: two alerts for one win is noise. |
| P15 | No old wins are loaded in. The bell starts empty and keeps one year. | Planner. Reason: avoids a burst of old emails. |
| P16 | "Venues on this bill" shows only when the bill has two or more venues, or one is leaving or can be added back. | Planner. Reason: with one venue it repeats the price. Multi-venue partners still need Remove / Undo / Add back. |
| P17 | No constant checking for new alerts. The count loads with the dashboard and refreshes when the bell is opened. | Planner, cost rule |
| P18 | Bell is a quiet outline button (A), not solid cyan. | Andrew, 2026-12-25 (mockups) |
| P19 | Billing with a payment due says "Update your card below." instead of a date (A). | Andrew, 2026-12-25 (mockups) |
| P20 | Check payers' status reads "Active", not "Active — billed offline" (A). | Andrew, 2026-12-25 (mockups) |
| P21 | ~~Account Settings, TVs: includes a "Get the Fire TV app" link (A).~~ Replaced by P23. | Andrew, 2026-12-25 (mockups) |
| P22 | Opening the Email or Password row shows only a button ("Change email" / "Add email" / "Change password"). The form opens from that button. | Andrew, 2026-12-26 (phone check) |
| P23 | No Fire TV app link in TVs: the app goes on the Fire TV Stick, not the partner's phone. | Andrew, 2026-12-26 (phone check) |
| P24 | The store links to Amazon's Fire TV Sticks, so partners know what to order. | Andrew, 2026-12-26 (phone check) |
| P25 | That link goes to `amazon.com/firetv`, Amazon's page for its current models, not to one model. | Agent. Reason: Amazon retires models; `amazon.com/firetvstick` already opens a discontinued one. |

## Phases, model and effort

| Phase | What | Who | Model / effort | Reason | Status |
|---|---|---|---|---|---|
| 1 | Mockups of every changed screen, phone size | Agent | Sonnet 5.6 / high | Design work; layout quality is the point of the project | Done 2026-12-25 |
| 2 | Mockup review | Andrew | none | His call | Done 2026-12-25 |
| 3 | Billing: simpler top | Agent | Sonnet 5.6 / medium | Display only, well specified; no payment code changes | Done 2026-12-25 |
| 4 | Account Settings: tap-to-open rows, Venue Location, TVs | Agent | Sonnet 5.6 / high | Several forms and states on one page, including password entry | Done 2026-12-25 |
| 5 | Menu cleanup; Venue Display page removed; emails and manual updated | Agent | Sonnet 5.6 / medium | Specified moves and copy; the traps are listed below | Done 2026-12-25 |
| 6 | Game Results: new name and list | Agent | Sonnet 5.6 / high | UI, plus a small change to the paging code, where a slip hides games | Done 2026-12-25 |
| 7 | Alerts engine: table, capture of wins and redemptions, API | Agent | Opus 5.6 / high | Migration, and database triggers beside the code that awards prizes | Done 2026-12-25 |
| 8 | The bell and Alerts sheet; "Shop" removed | Agent | Sonnet 5.6 / medium | Specified UI on Phase 7's API | Done 2026-12-25 |
| 9 | Payment alerts, alert emails, the off switch | Agent | Opus 5.6 / high | Touches the Stripe webhook; a slip means lost billing events or duplicate emails | Done 2026-12-25 |
| 10 | Code review of 3–9 (`/code-review high`); findings become 10.x | Agent | Opus 5.6 / high | One review of the whole batch | Done 2026-12-25 |
| 10.1 | Alert fixes: one win one alert after a corrected Squares score, a deleted winner, repeat "access ends" emails (F1, F2, F4) | Agent | Opus 5.6 / high | The alert engine that decides who gets emailed; a slip means wrong names or repeat emails | Done 2026-12-25 |
| 10.2 | A paid invoice never turns back to "failed" (F6) | Agent | Opus 5.6 / high | Stripe webhook and payment history | Done 2026-12-25 |
| 10.3 | Email links survive signing in; March Madness brackets are named (F3, F5) | Agent | Sonnet 5.6 / medium | Specified UI and wording, no data change | Done 2026-12-25 |
| 11 | Ship: docs, push, one PR, CI, merge, live check | Agent | Sonnet 5.6 / medium | Scripted, but CI and the live check need care | Done 2026-12-25 |
| 12 | Phone check | Andrew | none | Real phone, real account | Done 2026-12-26 |
| 13 | Cost compare, one week after 11 | Agent | Haiku 5.5 / low | Read counters and report | |
| 14 | Phone check fixes: Email and Password open from a button, no Fire TV app link in TVs, Fire TV Stick link in the store; ship | Agent | Sonnet 5.6 / medium | Specified UI and copy, no data change | Done 2026-12-26 |

**Batch:** 3–10.x on one branch, `feat/partner-dashboard-cleanup`, pushed once in Phase 11. Each phase commits locally with
`npm run test`, `npm run lint` and `npx tsc --noEmit` green. Phases 3, 4, 5 and 6 don't depend on Alerts, so if Andrew wants
them sooner they can ship as a first batch after 6.

**Setup:** Andrew's main folder may be on another branch, so work in a worktree:
`git worktree add .claude/worktrees/partner-cleanup -b feat/partner-dashboard-cleanup origin/main`. This plan was written
uncommitted in the main folder; copy it in and commit it with Phase 1.

---

# For agents

Read before starting: `CLAUDE.md`, and the "Standing rules" sections of `docs/partner-results-page-plan.md`,
`docs/multi-venue-volume-billing-plan.md`, `docs/navigation-unification-plan.md`, `docs/rewards-system-plan.md`.

## Where things are (checked 2026-12-25, `origin/main` `a8989756`)

| Thing | Where |
|---|---|
| Top bar, "Shop" button, menu | `components/owner/OwnerAppBar.tsx` (`HeaderStoreButton`), `components/owner/menu/ownerMenuItems.ts`, `OwnerMenuDrawer.tsx` |
| Dashboard page and sheet hosts | `app/owner/dashboard/page.tsx`; sheet ids in `lib/ownerSheetParams.ts` (`OWNER_SHEET_IDS`) |
| First-load API | `app/api/owner/dashboard/route.ts` (one round trip) |
| Billing | `app/owner/billing/page.tsx`, `components/owner/billing/BillVenuesPanel.tsx`, `app/api/owner/billing/route.ts` |
| Account | `app/owner/account/page.tsx`, `app/api/owner/account/*`, `lib/ownerAccount.ts` |
| Venue Location | `app/owner/venue-location/page.tsx` |
| Venue Display | `app/owner/display/page.tsx`; **keep** `app/owner/display/connect/page.tsx` |
| Results | `components/owner/results/*`, `lib/results/*` |
| Prize ledger and coupons | tables `challenge_cycle_winners`, `challenge_campaign_redemptions` |
| Email | `lib/email/*` (Resend) |

## Phase 1: mockups

One static HTML page (artifact plus `docs/partner-dashboard-cleanup-plan_PHASE_1_MOCKUPS.src.html`). Dark theme, the real
tokens from `lib/themeTokens.ts`, Nunito, 390 px wide, checked at 350 px. No text under 12 px. Synthetic names only.

Frames:
1. Dashboard with the bell (unread count, and none).
2. Alerts sheet: a mix of all four types, two venues, and empty.
3. Menu: Game Results, Order Join Merch, Message Your Players, Billing, Point of Sale, Game Settings, Account Settings. No
   subtitles under the rows. Footer links: Partner Manual, then the legal links. Sign Out last.
4. Game Results list, and one game opened.
5. Billing: normal, payment due, cancelled but still active, paid by check, discounted, three venues.
6. Account Settings: all closed, then Email, Password and TVs open.

Starting layouts:

```
Game Results                    Billing                         Account Settings

DECEMBER                        Monthly Subscription  ● Active  Email      you@bar.com  ›
Fri 18   Live Trivia            $100 / month                    Password                ›
         🏆 bobby_t             Next payment   Jan 25, 2027     Venue Location          ›
Fri 11   Live Trivia                                            TVs                     ›
         🏆 kate99              PAYMENT METHOD (unchanged…)     Alert emails          [on]
```

Where a design choice is open, show the recommendation and at most one alternative.

## Phase 3: Billing

Change only what is above "Payment method" in `app/owner/billing/page.tsx`.

- Card: "Monthly Subscription", status badge, price with "/ month", then **one** dated line: "Next payment", "Paid through"
  (offline) or "Access ends" (cancelled or cancelling).
- Remove `subscription.planType` from the page, the "Billing cycle" row (it repeats the title), the decorative glow and the
  page subtitle. Leave `plan_type` in the database, the webhook and admin alone.
- Keep: discount line and struck-through list price (via `effectiveAmountCents`), Resume, Resubscribe, banners, the "No
  subscription yet" and free-venue states.
- `BillVenuesPanel` renders only when P16 says so. Put the rule in a pure helper in `lib/billAccountView.ts` and test it for
  one billed venue (hidden), two venues, one leaving, one removed, one lapsed.
- Don't touch any handler, request or the JSX from `{/* Payment method */}` down.
- Tests: "graduated" never reaches the page for a subscription whose `planType` is the Stripe nickname; the lower half
  renders the same text as before for card, offline and cancelling bills.
- **Check:** the partner may also see a Stripe **product name** on Stripe's card page and receipts (it is not the nickname).
  Read it without changing it and report it to Andrew.

## Phase 4: Account Settings

- One list, one row open at a time, collapsed by default. A row is a `<button aria-expanded>`; closing it clears typed
  passwords and messages.
- **Email:** shows the current address. Open: new email, current password, Save.
- **Password:** open: current, new, confirm, Save, and a text link "Email me a reset link".
- **Venue Location:** a link to `/owner/venue-location`. Its Back goes to `/owner/account`. No other change to that page.
- **TVs:** on open, load `GET /api/owner/venues?with=displayCode` (never before). For each venue show its name (if more than
  one), the 4-character code, and `hightopchallenge.com/tv/<code>` with Copy, for TVs that use a browser. Game sounds switch
  only while `isCrowdSourcedEnabled()`, using `PATCH /api/owner/venues/sound`.
- `?open=email|password|tvs` opens that row on arrival. Phase 5's redirect needs `tvs`.
- Drop the "Secure change" / "Password required" badges and the explaining paragraphs. Keep every validation message.
- The API routes don't change. The "Alert emails" switch arrives in Phase 9; don't show a dead one.

## Phase 5: menu and Venue Display

- `ownerMenuItems.ts`: remove `display`, `venue-location` and `manual`; rename `history` to "Game Results"; order as in
  frame 3. Partner Manual opens from a footer link with the same sheet and the same `returnFocusRef`.
- Delete `app/owner/display/page.tsx` and redirect **exactly** `/owner/display` to `/owner/account?open=tvs`. Sent emails and
  bookmarks use the old URL, so the redirect is permanent.
- **Trap:** `/owner/display/connect` is the page every TV's QR code opens, including the released Fire TV and Vega apps. It
  must keep working signed out. Run `tests/tv-connect-signin-only-contract.test.ts`.
- **Trap:** a TV still needs a phone scan or the typed code the first time, so the code must stay visible (Phase 4's TVs row).
  Phase 4 therefore ships with or before this phase.
- Update text that sends partners to "Venue Display": `lib/email/partnerEmailCopy.ts` (two places),
  `lib/email/sendVenueAddedEmail.ts` (`tvSetupUrl`), `lib/partnerManual.ts` (section "Venue Display"). Tell partners to
  install the Fire TV app, then find their TV code in Account Settings.
- Update, don't delete, the tests that pin the old page: `owner-menu-contract`, `display-code-contract`,
  `app.owner-display-sound`, `owner-loader-contract`, `venue-screen-intro-stinger-contract`, `lib.email.venueAddedEmail`,
  `native-app-contract`, `components.owner-app-bar`. Move the TV rules they protect to where they now apply.

## Phase 6: Game Results

- Title "Game Results" with no emoji. The sheet id and URL stay `history`.
- List: month heading; each row has the date on the left, the game in bold, and the winner under it. Tie: names, using the
  existing `winnersLabel`. "Playing now" and "Nobody scored" stay. Two games on one date also show the start time.
- Game name = the competition's `label`. If the schedule has its own title, show it on the game's screen, not in the list.
- **Server:** the list no longer needs prizes. In `lib/results/ownerResults.ts`, pass `buildResultsTimelinePage` a prize
  source that returns nothing for the list route, so no page is ever empty or bounded by a prize. Saves reads too. The
  game screen keeps its prizes (`getResultsGameScreen`). Paging tests: sparse games more than 56 days apart, a venue with
  prizes but no games, and "Show more" to the end with no game missed or repeated.
- Game screen: date and game, then scores. Show "Find a player" only with more than 10 scorers. Prizes won stay below.
- Remove code this leaves unused (`ResultsRewardRow`, list-level prize summaries) after checking for other callers.
- Privacy rules are unchanged: no player id leaves the server (`tests/results-privacy-contract.test.ts`).

## Phase 7: Alerts engine

*Built 2026-12-25, with three changes from the text below: seasonal games and game nights are found by the same sweep as
Live Trivia instead of where each is settled; the totals come from `loadLiveTriviaWeekTotals`; and account deletion blanks
the winner's id inside a contest alert. Reasons in the Phase 7 handoff.*

**Table `partner_alerts`** (migration; follow `supabase/SECURE_TABLE_MIGRATION_CHECKLIST.md`: RLS forced, `service_role`
grant only):

| Column | Notes |
|---|---|
| `id`, `venue_id` (FK, cascade), `created_at` | index `(venue_id, created_at desc)` |
| `kind` | `contest_won`, `prize_won`, `prize_redeemed`, `payment_failed`, `access_ending` |
| `dedupe_key` | unique; every writer uses `on conflict do nothing` |
| `cycle_winner_id` | FK to `challenge_cycle_winners`, cascade: a withdrawn win removes its alert |
| `redemption_id` | FK to `challenge_campaign_redemptions`, cascade |
| `details` jsonb | contest: competition id, game key, winner ids; payment: amount, date |
| `emailed_at` | used in Phase 9 |

Also add `alerts_seen_at timestamptz` and `alert_emails_enabled boolean not null default true` to `venue_owners`.

**Capture:**
- **Prize won:** `after insert` trigger on `challenge_cycle_winners`. Several functions write that table (`award_cycle_winner`,
  `award_ranked_cycle_places`, `award_pickem_tier_prize`, and the Crowd Sourced night functions), so a trigger catches them
  all, including future ones.
- **Prize redeemed:** `after update of prize_redeemed_at` on `challenge_campaign_redemptions`, when it goes from null to a
  value. If any path sets it back to null, remove the alert.
- **An alert must never block a prize.** Both trigger functions catch every error and only raise a warning. Prove it with a
  test that makes the alert insert fail and shows the award still commits. Follow the SECURITY DEFINER rules in `CLAUDE.md`.
- **Contest won, Live Trivia:** it has no "game over" event. Add a sweep at the **end** of
  `app/api/cron/resolve-live-trivia-winners` (every 5 minutes already), after prizes are awarded, in its own try/catch. Use
  `findEndedOccurrences` for venues that have a partner, skip games that already have an alert, then
  `loadOccurrenceFinalStandings`. Nobody scored: no alert. Skip when a `prize_won` alert exists for that game (P14); a
  *weekly* prize is a different win and does not count as one.
- **Contest won, Squares and March Madness (and game nights):** call the same helper where each game is settled. Super Bowl
  Squares is the first one due, in February 2027.

**API** (owner auth; scope every read to `auth.venueIds`; `no-store`):
- `GET /api/owner/alerts`: newest 50, plus a cursor. Send sentences' parts (username, prize name, game, venue name, time),
  never a player id. A deleted player reads "Deleted player".
- `POST /api/owner/alerts/seen`: sets `alerts_seen_at` to the newest alert the client was shown, not "now".
- `GET /api/owner/dashboard` gains `unreadAlerts` (one indexed count, capped at 100). If it fails, the dashboard still loads.

**Upkeep:** delete alerts older than a year in the existing daily `billing` cron. Check
`tests/account-deletion-contract.test.ts`: this table must not add a foreign key to `users` without handling it.

**Apply to production** under the "Database changes" rule. Alerts then collect quietly before the bell ships, which is
harmless. Undo: drop the two triggers, the table and the two columns.

## Phase 8: the bell

- Replace `HeaderStoreButton` with a bell: 44 px, Lucide `Bell`, a count badge up to "9+", label "Alerts, 3 new". Only on the
  dashboard; other pages keep the spacer.
- New sheet id `alerts` (`?sheet=alerts`), hosted by the page like the store, opened with `pushSheet`, never `router.push`.
- Row: icon, one sentence, time. "bobby_t won Live Trivia." "kate99 won Free Appetizer." "kate99 redeemed Free Appetizer."
  "Your payment didn't go through." New ones carry a dot. Empty: "No alerts yet."
- Only payment rows are tappable; they open Billing.
- Opening the sheet loads the list, then marks it seen and clears the badge. No timer, no polling.
- Partners see "Prize", never "Reward" (`tests/prizes-wording-contract.test.ts`). Update the tests that pin the Shop button:
  `owner-menu-contract`, `components.owner-app-bar`, `app.owner-dashboard-merch`.

## Phase 9: payment alerts and emails

*Built 2026-12-25, with three additions to the text below: a payment the partner saw fail on screen (signing up, adding a
venue) makes no alert; an "ending" alert is taken back if the partner resumes or the check comes; a venue hosted for free
gets no "Payment due". Reasons in the Phase 9 handoff.*

- **Payment failed:** in the Stripe webhook, after `recordInvoice(…, "failed")` succeeds. `dedupe_key` = the invoice id, so
  Stripe's retries make one alert. `invoice.paid` for the same invoice removes it. Only for invoices on a tracked
  subscription. An alert error is logged and never fails the webhook.
- **Access ending:** in the daily `billing` cron, 7 days before the end: a cancelling card subscription, or an offline
  partner's paid-through date. One per period end. Offline venues never lapse automatically, so theirs says "Payment due
  Jan 25", not "Access ends".
- **Emails:** `lib/email/sendPartnerAlertEmail.ts`, same contract as `sendVenueAddedEmail` (no-op without Resend, never
  throws). Sent from the same 5-minute cron. One SQL function claims unsent `prize_won`, `payment_failed` and
  `access_ending` alerts from the last hour by stamping `emailed_at` **before** sending, so an email is never sent twice.
  Group everything claimed for one partner into one email. Every partner linked to the venue who has emails on gets it.
- `alert_emails_enabled` covers all alert emails. Switch row "Alert emails" in Account Settings, saved by a new
  `PATCH /api/owner/account/alerts`. Each email ends with "Turn off alert emails" linking to Account Settings.
- **Check first:** whether Stripe already emails partners about failed payments (Stripe Dashboard → customer emails). If it
  does, tell Andrew before release so partners don't get two.
- Never send a real email from a test.

## Phase 10: code review findings (2026-12-25)

`/code-review high` on `a8989756...1502f806`, then each finding checked against the code. F1, F2, F4 and F6 were reproduced
with throwaway tests that failed; F3 and F5 were confirmed by reading. No security hole, data leak, wrong points or lost picks.
Line numbers are at `1502f806`.

| # | Finding | Where | Origin | Severity | What goes wrong | Phase |
|---|---|---|---|---|---|---|
| F1 | A corrected Squares score can leave two alerts for one win (breaks P14) | `lib/partnerAlerts/contestSweep.ts:105`, `:156` | Phase 7 | Medium | Ana's contest alert exists; a re-grade makes Ben the winner and pays Ben the game's prize. The sweep renames Ana's alert to Ben, beside Ben's prize alert | 10.1 |
| F2 | A Squares winner who deletes their account is replaced by the runner-up | `lib/partnerAlerts/contestSweep.ts:107` | Phase 7 | Medium | `squares_results.user_id` cascades on delete, so within 6 hours of the game the sweep sees Ben on top and rewrites "Deleted player won" to "ben won", which is false | 10.1 |
| F3 | Alert email buttons lose their page when the partner is signed out | `app/owner/dashboard/page.tsx:525`, `app/owner/billing/page.tsx:149` and `:166`, `components/owner/alerts/AlertsSheet.tsx` | Phase 9 (the links); the redirects are older | Medium | "Open Billing" from an email leads to sign-in, then the plain dashboard. "See your alerts" lands with Alerts closed | 10.3 |
| F4 | "Your access ends" can be emailed twice or with the wrong day | `lib/partnerAlerts/paymentAlerts.ts:148` | Phase 9 | Medium | The unique key holds the venue-local day, and `getVenueTimezone` answers New York when its read fails. A Los Angeles bill ending `2027-01-26T07:30Z` is "Jan 25" one day and "Jan 26" the next: old alert deleted, new one emailed | 10.1 |
| F5 | March Madness brackets can't be told apart | `components/owner/results/ResultsGameCard.tsx:33`, `lib/partnerAlerts/read.ts:72` | Phase 6, 7 | Low (first due March 2027) | Up to four brackets all read "March Madness" in Game Results, and one player winning two gives the same alert twice. Before Phase 6 the row said "Men's bracket 2027" | 10.3 |
| F6 | A paid invoice can show as failed | `app/api/webhooks/stripe/route.ts:927` | Pre-existing, on the live site | Medium | Stripe can deliver `invoice.payment_failed` after the `invoice.paid` that settled it; the upsert overwrites the row and nothing repairs it. Production on 2026-12-25: 13 invoices, all "paid" | 10.2 |

F6 stays in this plan: no active plan owns invoice recording, and Phase 9 changed the same function.

## Phase 10.1: alert fixes (F1, F2, F4)

*Built 2026-12-25 as written, with one addition: an alert whose winner has not changed is also removed if that winner's prize
alert arrives after the one-hour wait.*

Write each test first; it must fail before the fix. No migration: production had 0 alerts on 2026-12-25, so no old keys exist.

- **F1**, `recordFinishedContests` in `contestSweep.ts`: for an existing Squares alert, wait while `prizesPending` (same
  `PRIZE_WAIT_MS` rule as a new alert) and compute `prizeWinners(contest, alerts)` first. In `correct()`, delete the alert when
  nobody won **or** any new winner is in that set; otherwise update it. The next run then skips the game through the normal P14
  path.
- **F2**, `correct()`: return false, before comparing, when the stored `winner_ids` contain `null`. A real re-grade after a
  winner deleted their account is then not followed; that is accepted.
- **F4**, `recordEndingAccess` in `paymentAlerts.ts`: key on
  `access_ending:<bill id>:<new Date(current_period_end).toISOString()>`; keep the local day only in `details.ends_on`. Replace
  the per-bill `getVenueTimezone` with one read of `venues (id, timezone)` for the bills' venues that **throws** on an error (the
  cron already catches it and logs `access-ending-threw`), so a wrong day is never emailed; the next day's run catches up. A
  venue with no timezone uses `DEFAULT_VENUE_TIMEZONE`. Read nothing when no bill is ending.
- **Tests:** `tests/lib.partner-alerts-contests.test.ts` (§"Super Bowl Squares"): stored winner Ana, now Ben, Ben has the
  halftime `squares_challenge` prize alert → one delete, no update; the same with `prize_checked_at: null` → no write; stored
  `[null]`, now Ben → no write. `tests/lib.partner-alerts-payments.test.ts` (§"access ending"): a Los Angeles bill ending
  `2027-01-26T07:30:00Z`, then `clearVenueTimezoneCache()` and `db.broken.add("venues")` a day later → the same single alert.
  Update the cases there that pin the old key.

## Phase 10.2: a paid invoice stays paid (F6)

*Built 2026-12-25 as written.*

- `recordInvoice` in `app/api/webhooks/stripe/route.ts`, "failed" only: upsert with `ignoreDuplicates: true` (adds a new
  invoice), then update the same `stripe_invoice_id` with `.neq("status", "paid")`. "paid" keeps today's upsert. Both writes throw
  on an error, as now, so Stripe retries. No Stripe call.
- It must still return the anchor venue, so `followInvoice` runs as before (`stillOwed` guards the alert).
- **Test** (`tests/lib.partner-alerts-payments.test.ts`; its in-memory database needs `update`): `invoice.paid` then
  `invoice.payment_failed` for `in_1` → one row, "paid", amount unchanged. Also failed then paid → "paid"; failed twice → one
  "failed" row. Run the other webhook tests (`tests/api.webhooks.stripe*`), whose mocks may need `neq`.

## Phase 10.3: email links and bracket names (F3, F5)

*Built 2026-12-25 as written.*

- **F3:** add `ownerSignInPath(code, returnPath)` to `lib/ownerAuthCodes.ts`: for `no_session`,
  `ownerLoginWithReturn(returnPath)`; anything else, `ownerAuthRecoveryPath(code)`. Use it with the current path and search in the
  dashboard's first load, both Billing reads and both `AlertsSheet` reads (the dashboard and the sheet then push the same URL, so
  their race doesn't matter), and in `app/owner/account/page.tsx` for its `?open=` case. Leave other pages alone. `/owner/login`
  already honours `?next=` (`OwnerLoginForm.tsx:89`).
- **F5:** March Madness only; every other game keeps its label, as Phase 6 says. Add `usesGameTitle: boolean` to
  `ResultsCompetition` (true for `bracket`) and let `ResultsGameCard` show `game.title` when it is set, so nothing branches on an
  id. For alerts, export the bracket adapter's `gameTitle`, read `season` and `purpose` in `contestSources.ts`, and store the
  title as `details.game_title`; `read.ts` prefers it over the label ("ana won Men's bracket 2027."). `partner_alerts_page`
  already returns `details` without the ids: no migration.
- **Tests that must fail first:** a 401 `no_session` on `/owner/dashboard?sheet=alerts` and on `/owner/billing` pushes
  `/owner/login?next=…` with that path (`tests/components.owner-alerts.test.ts`, `tests/app.owner-billing-card.test.ts`), while
  `no_venue` still goes to signup; two brackets give two different rows (`tests/components.owner-results-sheet.test.ts`) and two
  different sentences (`tests/lib.partner-alerts-contests.test.ts`, `tests/api.owner.alerts.test.ts`).

## Phase 11: ship

Update `SYSTEM_CONTEXT.md`, the standing rules of `partner-results-page-plan.md` (P9, P10), the feature table in
`CLAUDE.md`, and `docs/partner-dashboard-app-redesign-device-checklist.md`. Then push, one PR, CI, merge. Live check without
writing data: `/owner/display` redirects, `/owner/display/connect` loads signed out, the bell loads for a partner. No app
store release: `/owner` never opens in the player app, and the TV apps' files don't change.

## Phase 14: phone check fixes (P22–P25)

- `EmailForm.tsx`, `PasswordForm.tsx`: a button first, the form after. A save closes the form and leaves "Saved.".
  "Email me a reset link" stays inside the password form. `?open=email|password` still opens only the row.
- `TvsPanel.tsx`: the app link is gone. `/info` keeps its Appstore badge.
- New `components/owner/store/FireTvStickLink.tsx`, between the products and the free QR card. A plain link out
  (`FIRE_TV_STICK_SHOP_URL` in `lib/tvApp.ts`), never a catalog product, price or cart line. No Amazon logo or photo.
- Tests: `tests/app.owner-account.test.ts`, `tests/components.owner-merch-store.test.ts`. Then one PR, CI, merge.

## Cost estimate

Production on 2026-12-25: 4 partners, 6 linked venues, 1 prize win and 0 redemptions in the last 30 days.

| | Added | Now | At 100 venues, 3 prize wins a week each |
|---|---|---|---|
| Dashboard load | 1 small count | negligible | negligible |
| Existing 5-minute cron | 2 small reads a run | ≈ 580 a day | ≈ 580 a day, plus about 3 per finished game |
| Emails | 1 per prize win, per linked partner | about 1 a month | ≈ 1,300 a month |
| Game Results list | fewer reads than today | lower | lower |

Worked out from the code, not measured. Resend allows 10 requests a second (read 2026-12-26); its monthly
plan can only be seen in the Resend dashboard. Phase 13 compares real usage. No new cron, no polling, no paid API.

## Standing rules (keep after the plan ends)

- An alert never blocks, delays or fails a prize, a redemption or a billing event.
- A new contest joins alerts with one source in `lib/partnerAlerts/contestSources.ts`; prize wins need nothing, the
  database trigger catches them.
- Every alert trigger function catches its own errors (`tests/partner-alerts-sql.test.ts`).
- Alerts carry usernames only, never a player id.
- An alert email is claimed in the database before it is sent (`partner_alert_emails_claim`), so it is never sent twice; one
  that fails is not retried. Its wording is in `lib/email/partnerEmailCopy.ts` and `lib/partnerAlerts/display.ts`.
- A date in an alert is stored as a day at the venue ("2027-01-25") and never goes through a JS `Date` on screen.
- `/owner/display/connect` is permanent: released TV apps open it.
- Partners never see a Stripe nickname or `plan_type`.
