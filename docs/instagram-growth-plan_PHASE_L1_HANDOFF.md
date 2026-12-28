# Instagram growth plan — Phase L1 handoff (prizes follow the state's alcohol rules)

**For Andrew:** built and tested, **not live** (committed on `feat/social-autopost`, not pushed; it ships with part C). Nothing in the database changed.
- A partner who picks or types a drink as a prize reads why it isn't allowed, and can't go on. New Jersey, Pennsylvania and Missouri ban it. Everywhere else,
  New York included, it is refused with "We're still checking the state's rules".
- No refused prize appears on a post, in a suggested caption or in an automatic post. The game is still advertised.
- Where the state requires it (New Jersey and Missouri), prize gift cards and money off a whole order say **"Not valid for alcohol"**, including prizes already
  running or won (your answer, 2026-12-27).
- **Staff have to follow the words:** Square can't block an item at the register. We also can't stop a bar typing its own words in Instagram.
- This is our reading of the rules, not legal advice. M3 (questions for New Jersey's ABC or a lawyer) is still worth doing.

## For the next agent

### 1. Next phase: C-CR (Opus 5.6 / high)
Code review of C1–C4, the M2 demo-bar merge and L1, on this branch (plan §7 C-CR; findings become C-CR.x phases, per CLAUDE.md). Out of scope: other states (L2),
opening posting to other bars and the PR (C-Ship), Meta App Review (M2).

### 2. Starting state
- Branch `feat/social-autopost`, worktree `.claude/worktrees/partner-posts`. M2's branch `feat/social-m2-demo-bar` is merged in (`ec405694`). L1 is the commit
  after it. No PR.
- **The private test site (`preview/social-c2`) runs `ec405694`: C1–C4 and M2, without L1.** To update it (one paid preview build, ask Andrew):
  `git push origin HEAD:refs/heads/preview/social-c2`.
- No migration, env var, cron or data change. `SOCIAL_AUTOPOST_ENABLED` is set nowhere.
- Production, read-only check 2026-12-27: no running prize names a drink; no won prize is still waiting to be used; a few running prizes will gain the line when this
  ships. `venues.state` holds only `NJ`, `NY` or nothing.

### 3. Decisions
- **The line also shows on prizes already running or won** (Andrew, 2026-12-27; I33). It is worked out when the prize is shown, from the venue's state, so there is
  nothing to backfill and an address change is followed.
- An unconfirmed state is refused but never called illegal (I32). New York has no entry on purpose: no official text settles it (§6a).
- **No county or city override:** no state needs one yet, and a venue has no county. Add it with the first rule that needs it.
- **What counts as credit** (`isCreditPrize`): a gift card, money off the whole order, an "Other" item named like a meal, tab or voucher, and "$X off" a
  dish taken as a Square gift card. A named dish doesn't.
- An edit is checked only when it touches the prize's words, kind or venues, or switches it on. Switching off and finishing always work.
- If the state can't be read, posts leave drinks out and show the line; the wizard shows nothing and leaves it to the server.
- Post now's caption reminder doesn't block.
- Model: Opus 5.6 / high, as planned.

### 4. Files
- **`lib/alcoholRules.ts`** (pure, browser-safe): the table with the quoted rules, `alcoholPrizeCheck`, `needsNoAlcoholLine`, `isCreditPrize`, `AlcoholPrizeError`,
  `NOT_VALID_FOR_ALCOHOL`.
- **`lib/alcoholPrizeGuard.ts`** (server): `readVenueState(s)`, `refuseAlcoholPrize`. Called where the row is written: `createChallengeCampaign` and
  `updateChallengeCampaign` (`refuseAlcoholEdit`) in `lib/challengeCampaigns.ts`. Routes turn the error into a 400 with the same sentence: `app/api/owner/rewards`,
  `app/api/owner/competitions`, `app/api/admin` (three places).
- **`lib/promo/drinkPrizes.ts`**: what names a drink, the false alarms ("root beer", "mocktail"…), and `captionAlcoholReminder`.
- **Wizard:** `components/rewards/CreateRewardWizard.tsx`; `venueState` comes from the two context routes.
- **The line:** `describeReward` (prize details), `prizeCardBack` (a "Note" row), `PrizeWalletPanel`, `SquareGiftCardPanel` (`NoAlcoholLine`),
  `win.noAlcohol` from `app/api/challenge-campaigns/redeem`, posts (`promoPrizes.ts` → `PromoPrize.note` → `postWords.ts`, `postLayout.ts`), `promoCaptions.ts`.
- **State for the readers:** `getVenueBasics` in `lib/venueDisplayName.ts` (name and state in the one cached read), `lib/venueShareDetailsStore.ts`.
- **Posts:** `prizesForGame`, `refusedPrizeMessage` (`lib/promo/promoPrizes.ts`), `lib/social/autopostContent.ts`, `ShareToSocialSheet.tsx`,
  `SocialPostNowPanel.tsx`.

### 5. Facts, traps and known gaps
- **A running "$X off an appetizer" taken as a Square gift card doesn't show the line in its prize details:** the shared campaign read leaves out
  `prize_pos_delivery` on purpose. The won coupon and the Square card do show it.
- The TV headline, the "Win a $25 gift card" push and the Pick 'Em banner show no terms, so they have no line.
- On the smallest phone (288 px card) the back of the card scrolls, so its Note row can sit at the fade. The same words are always in sight under the card.
- C4's screen (`AdvertiseSheet`) leaves a refused prize out without saying why. Optional.
- A post says the line once, on the "+ N more prizes" line when there is one: a separate line squeezed the photo on House Card.
- A state's rule change reaches a running server within 10 minutes for the wallet and prize details (cached read), at once in the wizard and when saving.
- `tests/helpers/postPrizes.ts` lays every prize out as a New Jersey bar's, so the layout tests carry the longest words.
- The plan's Missouri paragraph number was wrong: it is 11 CSR 70-2.140(16)(B). §6a is corrected.

### 6. How it was checked
- `npx vitest run --shard=1/2` and `--shard=2/2`: 11,698 passed, 13 skipped. `npm run lint` and `npx tsc --noEmit`: clean. `npm run build` was not run.
- New: `tests/alcohol-rules.test.ts`, `alcohol-prize-guard.test.ts` (the server, create and edit), `alcohol-prize-routes.test.ts` (400 with the sentence);
  `drink-prizes.test.ts` rewritten; additions in the wizard, wallet, Square card, card back, description, posts, caption and automatic-post tests.
- `npm run posts:preview -- server`: 532 posts drawn, none with problems, browser and server alike. `-- prizes` looked at. `npm run prize-card:render -- --specimen`
  (also `--width 288`) looked at; it has a New Jersey back now.
- `node tests/browser/share-to-social.mjs` and `advertise.mjs`: pass in Chrome and WebKit.
- The real wizard (refusal, and a refused drink in another place's tab), Share to social (refused drink next to a gift card) and wallet (list, back, staff screen)
  in Chrome 390 px and WebKit 350 px with made-up data, by a throwaway script that wasn't kept.
- **Not checked:** a real phone, and the issued Square card's line in a browser (component test only).

**Cost:** nothing polls and nothing new is scheduled. The wizard's options request reads one more small venue row. Saving a prize that names a drink reads the
venue's state; editing a prize's words, or switching one on, reads that prize once. The wallet and prize details use the venue read already cached for 10 minutes.

### 7. Waiting on Andrew
- C2's live test, then M2: both wait on full control of Hightop's Facebook Page (M2 handoff, top).
- Whether to put L1 on the test site too.
- M3 when he likes. New Jersey also says no prize may be open to under-age people or the bar's staff and families: his question 1 there.

### 8. First steps for C-CR
1. Read plan §7 C-CR, the C1–C4 handoffs and this one, and plan §9.
2. Review `git diff origin/main...HEAD`. For L1 look hardest at `refuseAlcoholEdit` (does any way of writing a prize skip it?) and the drink matcher.
