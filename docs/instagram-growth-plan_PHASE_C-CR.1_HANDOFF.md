# Instagram growth plan — Phase C-CR.1 handoff (Skip holds, and the screen tells the truth)

**For Andrew:** the four problems found in automatic posting are fixed and tested. **Not live:** committed on `feat/social-autopost`, not pushed, and automatic posting is still
switched off. Nothing in the database changed.
- **Skip always holds,** also when Instagram had just turned the post down, or when the account is broken and gets reconnected in time.
- **The screen says what will happen.** If the bar connects a different account it reads "Paused. Your connected account changed." with **Turn back on**. Next posts name only accounts
  we can post to. With no subscription it reads "Posts need an active subscription."
- **Unticking an account** also drops a post still waiting to go to it.
- **A second try waits for the next hour** instead of being used up seconds later.
- I also fixed one thing the review missed: **Save** under Change moved posting to a newly connected account without saying so. Now only **Turn back on**, which names the account, does.

**Needs you:** a yes to C-CR.2. Your live test (C2 handoff §7) is still waiting too.

## For the next agent

### 1. Next phase: C-CR.2 (Sonnet 5.6 / medium), after Andrew's yes
"Not valid for alcohol" is no longer read as offering alcohol (F24, F25). Scope, word list and tests: plan §7 "C-CR.2". Files: `lib/promo/drinkPrizes.ts`,
`lib/email/partnerEmailCopy.ts` (a comment), `tests/drink-prizes.test.ts`, `tests/lib.promo.test.ts`. Out of scope: other states (L2), automatic posting.
Then **C-Ship** (Opus 5.6 / medium), which also needs C2's live test.

### 2. Starting state
- Branch `feat/social-autopost`, worktree `.claude/worktrees/partner-posts`. C-CR.1 is the commit after `b366c695`. **Not pushed, no PR** (part C is one PR at C-Ship).
- The private test site (`preview/social-c2`) still runs `7ff4897e`, without these fixes. Don't push to it without Andrew's OK (one paid build; he may be testing on it).
- No migration, env var, cron, deploy or production read or write. `SOCIAL_AUTOPOST_ENABLED` stays unset.

### 3. Decisions
- Andrew's request to do C-CR.1 (2026-12-27) was its OK. He has not said yes to C-CR.2.
- **Skip records every account the post could go to,** a broken one too: reconnecting within the three hours would otherwise send it there.
- **A run restarts a refused post only if its reason is unchanged** (`moveIf`'s new `error` guard): a row skipped for a broken account and then by the bar is "skipped" both times.
- **F22 cancels after the rules are saved, not before** (the plan said before): once saved, a running job has lost the rule, so it can't add a post in between.
- **Save keeps the old account** while the account has changed (`accountsFor` in `saveAdvertise`), for new rules too. Connecting the old account again carries on by itself.
- **The status shown is worked out, not stored.** "Paused" can show while the rules are still `active` in the database: the job pauses them at their next post.
- "Hidden" and "no subscription" share one line, as the plan says. Turn on isn't blocked, and an active bar without a subscription still reads "On", with that line under Next posts.

### 4. Files
- `lib/social/autopostRules.ts`: `connectionProblem` (moved from `autopost.ts`) and `stoppedBy`, the one test of the accounts for the job and the screen.
- `lib/social/autopostSubscription.ts` (new): `isSubscribed`, `venueOwnerId`, moved from `autopost.ts`.
- `lib/social/advertise.ts`: `readBar` (`subscribed`), `upcomingPosts` (`canPost`, `wanted`), `stateOf`, `saveAdvertise`, `skipAdvertised`.
- `lib/social/socialPosts.ts`: `skipNextTry`; the guard in `startAutomaticPost`.
- `lib/social/autopost.ts`: `REFUSED_REST_MS` (30 min) in `RuleRun.postFormat`.
- `lib/social/advertiseChoices.ts` (`AdvertiseState.subscribed`), `lib/promo/promoCopy.ts` (`notSubscribed`), `components/owner/advertise/AdvertiseSheet.tsx`.
- `tests/lib.social-autopost.test.ts` (12 new tests), `tests/browser/advertise.mjs` (states 7c and 7d).

### 5. Traps
- `advertise.ts` must not import `autopost.ts` (`tests/social-publish-contract.test.ts`): it would pull the server renderer and email into the screen's route.
- Rules not saved yet have no `accountIds`: pass `anyAccount` to `upcomingPosts` for them, `canPostOf(bar)` for saved ones.
- The Hightop Demo Bar is hidden with no billing row, so its Automatic posts screen now shows the subscription line and no pictures. M2's recording uses Post now, so it isn't affected.
- Rare and left alone: when two games share a day's "What's on" post, unticking Instagram for the game whose rule made it, while it waits at Instagram, drops that day's
  Instagram post for both.
- The `/verify` skill is for game pages and seeds the shared production database. For this screen use `node tests/browser/advertise.mjs`.

### 6. Checks
- The 12 new tests were run before the fix and failed, then passed.
- Full suite: 11,710 passed, 13 skipped. `npm run lint`, `npx tsc --noEmit` and `npm run build` pass.
- `node tests/browser/advertise.mjs <folder>` passes in Chrome (390 px) and Safari's engine (350 px); the two new states were looked at.
- **Not checked:** a real phone, real posts through Meta (C2's live test), and whether our own venues are visible and subscribed or comped (a C-Ship step).
- Cost: one more small read each time the sheet opens or a button on it is used (up to a few for a bar with no bill). The hourly job makes the same reads as before.

### 7. Open questions for Andrew
1. OK to do C-CR.2?
2. Still waiting: C2's live test, then M2. Both need full control of Hightop's Facebook Page (M2 handoff, top).

### 8. First steps
With his yes: write C-CR.2's tests, see them fail, then change `namesDrink`. Without it, nothing else in part C is open to an agent.
