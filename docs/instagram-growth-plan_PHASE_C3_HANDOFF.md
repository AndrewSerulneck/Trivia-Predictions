# Instagram growth plan — Phase C3 handoff (automatic posting engine)

**For Andrew:** the part that posts a bar's games by itself is built, and **switched off**. Nothing is live, nothing has been posted, and no bar can turn it on
yet: the screen for that is C4. It posts a picture the day before a game and a Story on the day, never twice, never after the game starts, and at most one feed
post a day per bar. If a bar's Instagram connection breaks, it stops and sends that bar one email.
**Alcohol prizes (answered 2026-12-27):** only where the law allows it. Phase L1 builds that; until then automatic posts leave the drink out.

## For the next agent

> **Update, 2026-12-27: L1 now comes before C4** (plan I31, I32 and §7 L1; Opus 5.6 / high), on this same branch. Start there. L1 replaces the
> `isDrinkPrize` filter in `lib/social/autopostContent.ts` with the state's rule. Sections 1 and 8 below are for C4, after L1.

### 1. Next phase: C4, the "We'll advertise your games" screen
Plan §7 C4. The engine has no screen and no route a bar can call: C4 creates, changes, pauses and skips.
Out of scope: turning it on for real bars (C-Ship), Meta App Review (M2, another session), alcohol phases (L1 is done before C4; L2 comes later), automatic Reels (I8).

### 2. Starting state
- Branch `feat/social-autopost`, worktree `.claude/worktrees/partner-posts`. Local commits only: no push, no PR (part C is one PR at C-Ship).
- **Migration `20261227211514_social_autopost.sql` is in production (2026-12-27).** Checked read-only after: the table and columns are there and empty, and the
  public key is refused. Additive, so the live site is unaffected. The undo is in its header (tested locally); take this branch's code off any deployment before
  running it, because Connect, Disconnect and Post now use the new columns too.
- `SOCIAL_AUTOPOST_ENABLED` is not set anywhere. The job also needs `NEXT_PUBLIC_SOCIAL_PUBLISH_ENABLED` (Preview only today). No env var or data was changed.
- The cron line is in `vercel.json` (hourly). It starts running at C-Ship's merge and does nothing until the switch is on.
- C2's live test has not run, so no Meta call in this code has ever been made for real. Run it on a build that includes this phase: C3 changed how "sent to Meta"
  is recorded.

### 3. Decisions, and where the build differs from the plan
- **One post per game, account and format for the venue**, not per rule: the index is `social_posts_one_per_occurrence (venue_id, occurrence_key, provider, format)`.
  Two rules, or a rule deleted and made again, can't repeat a post.
- **D39 closed:** `publish_sent_at` is the only "sent" mark. `external_post_id` is only ever Meta's id.
- **Never late:** a post has 3 hours from its time and must be out 10 minutes before the game. `publish_before` is checked just before the call Meta can't undo
  (`too_late`).
- **Game day:** if the bar's hour is under an hour before the game, it posts 2 hours before, never before 8 AM (then it is left out).
- **Several rules wanting one day** become one "What's on" post, which shows no prizes. Any feed post made through us that day, Post now included, uses up the day.
- **One retry**, next hour, same row, only for a clear refusal.
- **Own logo or photo won't load:** wait an hour if there is time, then post without it.
- **Pauses:** `reconnect` (broken; one email per break; reconnecting the same account resumes it), `not_connected`, `account_changed`, `partner`. The last three are
  only turned on again by the bar. With one of two accounts broken, the other still posts.
- **A drink prize:** Bottle of Wine, or an "Other" prize naming a drink (`lib/promo/drinkPrizes.ts`). When unsure, it counts as a drink.
- Free (comped) bars count as subscribed. Bars not in `SOCIAL_POST_NOW_VENUES` get nothing.
- Model: Opus 5.6 / high, as Andrew asked (the plan said xhigh).

### 4. Files
- `lib/social/autopost.ts`: `runSocialAutopost`, the job. `app/api/cron/social-autopost/route.ts` runs it.
- `lib/social/autopostSlots.ts`: when posts go out. `nextSlots(plan, place, now, 3)` is the screen's "next 3 posts"; `STARTER_RULES` are the starting choices (I16).
- `lib/social/autopostRules.ts`: the only reader and writer of `social_autopost_rules`.
- `lib/social/autopostContent.ts`: words, prizes, style and photo; `postWords` and `pictureFor` feed `renderPromoJpeg` (C1), so C4's preview can be the real picture.
- `lib/social/socialPosts.ts`: `startAutomaticPost`, `recordSkippedPosts`, `cancelUnsentPost`, `listOccurrencePosts`, and D39.
- `lib/social/socialConnections.ts`: `claimReconnectEmail`; saving a connection resumes its `reconnect` pauses.
- `lib/email/reconnectEmail.ts`, `sendReconnectEmail.ts`; words in `partnerEmailCopy.ts` (`RECONNECT_EMAIL`).
- `wakeAutopostRules` is called after a game is edited or deleted in `lib/liveShowdownAdmin.ts`, `lib/categoryBlitzSchedules.ts`, `lib/crowdSourced/server/schedules.ts`.
- `lib/challengeCampaigns.ts` `listWonOutCampaignIds`: prizes nobody can win any more. `lib/ownerSchedule.ts` `listVenueGameSchedules`: a bar's games without an owner session.

### 5. Facts and traps
- **`next_run_at` is the job's claim.** Every edit of a rule must set it to now, or a running job may finish with the old choices.
- **Skip in C4:** write a `skipped` row for each account and format with that slot's `key`, and add a reason such as `partner` to `AutopostSkipReason`
  (none exists yet). A row that exists is never replaced, so if the post is already waiting (`uploading` or `processing`), use `cancelUnsentPost`.
- **Pause in C4:** set `paused` / `partner`, then call `cancelUnsentPost` on `listOpenRulePosts(rule.id)`. Otherwise a picture already waiting at Meta could still go out
  if something polls it.
- `account_ids` holds the accounts the bar agreed to. Changing account in C4 must save the new ids with an explicit tap.
- A rule on a game that is over ends by itself, but only once the last game is over (it may still be moved).
- Changing only the hour of a game, same date, after its picture is already waiting at Meta doesn't redraw it. Minutes-wide; accepted.
- One run takes 25 rules and starts nothing new after 40 seconds. What is left stays due for the next hour.
- `.next/types/routes.d 2.ts` errors in `tsc` are a stray local copy, not this code.

### 6. How it was checked
- 11,550 tests pass (13 skipped), `npm run lint`, `npx tsc --noEmit`, `npm run build`. New: `tests/lib.social-autopost.test.ts` (two runs at once, a crash after publish,
  deleted game, won prize, lapsed bar, daily cap, a rule edited mid-run), `tests/lib.autopost-slots.test.ts` (both clock changes), `tests/drink-prizes.test.ts`.
- The migration ran in a local Postgres (PGlite): its limits, the unique index, the claim and the undo.
- The built route: 401 without the cron secret, `{"ok":true,"off":true}` with it. Its bundle includes the picture fonts and `@napi-rs/canvas`.
- `node tests/browser/share-to-social.mjs`: Post now unchanged. `npm run email:preview`: the reconnect email.
- **Not checked:** a real post, the drawing on Vercel from this route, a real email.
- Cost: nothing due = 1 small read an hour. A post = about 15 small reads, 8 writes, one stored picture (deleted after) and 2–5 free Meta calls (plan §8).

### 7. Waiting on Andrew
- ~~Alcohol prizes in automatic posts.~~ Answered 2026-12-27 (I31). Open for L1: plan §4 question 2 ("Not valid for alcohol" on existing prizes).
- C2's live test (C2 handoff §7).

### 8. First steps for C4 (Sonnet 5.6 / high)
1. Read plan §7 C4 and §9, then `autopostSlots.ts` and `autopostRules.ts`.
2. Add create, change, pause and skip to `autopostRules.ts` with tests, then the owner routes behind `isSocialPostNowLive(venueId)`, then the screen.
