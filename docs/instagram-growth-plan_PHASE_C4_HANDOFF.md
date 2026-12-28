# Instagram growth plan — Phase C4 handoff ("We'll advertise your games")

**For Andrew:** the screen where a bar turns automatic posting on is built. **It is not live** (committed on `feat/social-autopost`, not pushed), it appears only for
our own two venues, and nothing has been posted.
A bar connects its account, sees its weekly games already ticked and the first post as it will look, and taps **Turn on**. After that it sees the next three posts
with **Skip**, plus **Pause all** and **Change**. Scheduling a new weekly game asks "Advertise this every week?".
**Before C-Ship:** anything turned on while testing a preview is saved in the real database, and starts posting once the master switch
(`SOCIAL_AUTOPOST_ENABLED`) is set. Pause it first if you don't want that.
**Order:** the plan now puts L1 (alcohol rules) before C4. C4 was built first, as asked; nothing needs redoing. L1 is next.

## For the next agent

### 1. Next phase: L1, then C-CR
- **L1** (plan §7 L1; Opus 5.6 / high), on this branch. The screen needs no change to obey it: its previews call the job's `postWords`
  (`lib/social/autopostContent.ts`), so replacing the `isDrinkPrize` filter there covers both. Consider showing L1's refusal sentence on this screen where
  a drink prize would have been (`AdvertiseSheet.tsx`; today the prize is silently left out, as in the job).
- **Then C-CR** (Opus 5.6 / high): code review of C1–C4 and L1.
- Out of scope for both: turning posting on for other bars (C-Ship), Meta App Review (M2), automatic Reels (I8).

### 2. Starting state
- Branch `feat/social-autopost`, worktree `.claude/worktrees/partner-posts`. Local commits only: no push, no PR (part C is one PR at C-Ship).
- No migration, env var, data change or deploy in C4. The C3 migration `20261227211514` is already in production.
- `SOCIAL_AUTOPOST_ENABLED` is not set anywhere. `NEXT_PUBLIC_SOCIAL_PUBLISH_ENABLED` is Preview only, so production shows no card.
- C2's live test still has not run: no Meta call in part C has ever been made for real.
- `feat/social-m2-demo-bar` (the reviewer's demo bar, from the M2 session) is not merged in. It merged cleanly with C4 on 2026-12-27. Merge it before this
  branch goes to a preview branch or a PR; the automatic posts card will then show for the demo bar too.

### 3. Decisions, and where the build differs from the plan
- **Previews are drawn on the partner's device** (`renderPost`), not by the server. The server works out the facts exactly as the job does (same times,
  words, prizes, look and photo, and the same clean-up of letters our fonts can't write) and sends them; the browser draws them. Same layout code as the
  server's picture (C1), at no server cost.
- **The screen is not hidden while our master switch is off.** It says "Posting is paused on our side." so it can be tried on a preview.
- **Change** works on all games or one. Under "All games" a tap changes each ticked game; what else they differ in stays.
- Before turning on, one post is shown; after, three.
- **A Post and a Story are separate rules** (each has its own time). Frequency, prize, look and accounts are shared by both.
- **A broken account blocks saving.** If an account the bar's posts use needs reconnecting or picking, **Turn back on**, **Add** and **Save** are refused:
  saving then would have dropped Instagram from the rules and deleted the Stories. Turning everything off still works.
- **A disconnected account does not block.** Disconnecting is deliberate, so **Turn back on** (the button names who gets posted to) drops it, Stories included
  if it was Instagram. Connecting again before turning back on keeps everything.
- A Facebook-only bar gets no "Connect Instagram" button on this screen (Share to social has it). Small; change if Andrew wants.
- The card always says "Connect Instagram once.", even when on: the dashboard makes no request for it.
- Model: Sonnet 5.6 / high, as the plan says.

### 4. Files
- `lib/social/advertiseChoices.ts` (browser-safe, pure): a bar's choice and how it becomes rules (`rulesFor`, `choiceFromRules`, `starterChoice`,
  `fitChoice`, `choiceProblem`, `choiceFrom`), and the types the screen and route share.
- `lib/social/advertise.ts` (server): `readAdvertise`, `previewAdvertise`, `saveAdvertise`, `pauseAdvertise`, `skipAdvertised`; the "next posts" list.
- `app/api/owner/social/advertise/route.ts`: GET and POST, behind `guardOwnerSocialVenue`; `maxDuration = 90` (a cancel can claim a post).
- `components/owner/advertise/`: `AdvertiseEntry` (card), `AdvertiseSheet` (`?sheet=advertise`, `step=choices`), `AdvertiseAccounts`,
  `AdvertiseChoicesForm`, `AdvertisePosts`, `useDrawnPosts`. `components/owner/social/RecentSocialPosts.tsx` is now shared with Post now.
- `app/owner/dashboard/page.tsx` (card, sheet, the toast after a new weekly game), `ScheduleGameFlow.tsx` (`shareWeekly`).
- `lib/social/autopostRules.ts`: `listVenueRules`, `saveRule`, `deleteRules`, `pauseVenueRules` (all set `next_run_at` to now).
- `lib/social/oauthState.ts`, `ownerSocialGuard.ts`, the Meta `connect` / `callback` routes: `from=advertise` brings Meta's answer back to this screen.
- Words: `ADVERTISE_COPY` in `lib/promo/promoCopy.ts`.
- **Engine fix in `autopost.ts`:** a post skipped under the day's shared "What's on" name was drawn again every hour. It now stops before drawing.
- `maybeOnTheAccount` moved to `socialPosts.ts`, so the owner route doesn't bundle the server renderer or email (a contract test holds this).

### 5. Facts and traps
- **Preview deployments use the production database.** Turn on, Skip and Pause there write real rows.
- Vercel crons run only on production, so nothing posts from a preview by itself.
- Saving is several writes, not one transaction. If one fails the bar sees an error and saves again.
- A choice of accounts not yet made is only kept for an hour (`loadConnection` deletes it); after that the account reads as not connected.
- Delete stray `.next/types/* 2.ts` / `* 3.ts` copies if `tsc` complains about them.
- `lib/social/advertise.ts` and the job must stay in step: change one, run the "what it lists is what goes out" test.

### 6. How it was checked
- `npm run test` (794 files pass, 1 skipped), `npm run lint`, `npx tsc --noEmit`, `npm run build`. The new route's bundle has no canvas or fonts.
- `tests/lib.social-autopost.test.ts` (the screen's section): listed posts match what the job posts; Skip, including a shared day; Pause and a waiting post;
  unticking; wrong account names; a broken account. The engine-fix and broken-account tests were seen to fail first.
- `tests/lib.social-advertise-choices.test.ts`: every choice the form can make fits the real table's limits (PGlite).
- `node tests/browser/advertise.mjs [folder]`: the real screen and drawing in Chrome (390 px) and WebKit (350 px), against a stand-in server: connect, first
  post, choices, turn on, skip, pause, broken and disconnected accounts, adding a game; nothing under 12px or off the side.
- **Not checked:** the dashboard card and the "Advertise this every week?" toast in a browser (typecheck and a contract test only), a real phone (desktop
  WebKit draws the drop-downs short; look on an iPhone), a real connect or post.

**Cost:** opening the screen is one request, roughly a dozen small reads (from the code, not measured). Before turning on, one more each time the ticks change.
One per button. One small read after scheduling a weekly game where the screen is on. Nothing polls; the job's cost is unchanged.

### 7. Waiting on Andrew
- C2's live test (C2 handoff §7). Include this screen once a preview is built: connect, Turn on, Skip, Pause all.
- Plan §4 question 2 (for L1): "Not valid for alcohol" on prizes that already exist.
- At C-Ship: set `SOCIAL_AUTOPOST_ENABLED`, the publish flag and the same `SOCIAL_TOKEN_KEY` in Production.

### 8. First steps for L1 (Opus 5.6 / high)
1. Read plan §7 L1 and §6a, and the "Standing rules" of `docs/rewards-system-plan.md`.
2. Start with `lib/alcoholRules.ts` and its tests; then the server check in `lib/challengeCampaigns.ts`.
