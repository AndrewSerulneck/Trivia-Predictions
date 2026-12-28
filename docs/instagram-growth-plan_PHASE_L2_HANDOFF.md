# Instagram growth plan — Phase L2 handoff (alcohol rules for the other states and DC)

> **L2.1 (2026-12-27) changed the policy below.** Read this section first; the rest is L2 as it was, and its "refused everywhere" is no longer true.

## L2.1 — unsettled states allowed, sealed bottles allowed

**For Andrew:** your three decisions are in the code. Tested, **not live** (a local commit; it goes out with the next part C push).
- **Not settled (22 states and DC):** a drink or a bottle can be a prize now. "We're still checking the state's rules" is gone.
- **Drinks banned, sealed bottle allowed (7):** CT, IL, MA, NH, NM, NC, RI. A drink there gets "Only a sealed bottle can be a prize in Illinois. State law doesn't allow drinks."
  "Bottle of Wine" works, and guests read "Sealed bottle, to go" with it. A typed prize has to say "sealed".
- **Still banned (21):** everywhere else. Kansas and Maine stay here: they also ban giving any alcohol away.
- **Advertising:** Arkansas, South Carolina and North Carolina ban advertising free alcohol. The prize works there but stays off Share to social and automatic posts.
- **Alabama:** gift card prizes stay on, with "Not valid for alcohol".
- The lawyer page says all this, with a new question about advertising.

**For the next agent**
- **Decisions:** I34, I35, I36 in the plan. They replace I20 and I32. Don't re-ask.
- **Facts and policy are kept apart.** `unconfirmed` still means "we read it and it isn't settled"; `alcoholPrizeCheck` lets it through. To go back to refusing, change `refusalOf`, not the table.
- **Files:** `lib/alcoholRules.ts` (`sealedOnly(...)` entries, `DrinkOffered`, `alcoholPrizeCheck(states, use, drink)`, `SEALED_BOTTLE`); `lib/promo/drinkPrizes.ts` (`drinkInPrize`, `drinkInText` and
  `drinkOffered` answer "drink", "sealed_bottle" or null, and `prizeAlcoholNote` gives the words a prize must show); `lib/alcoholPrizeGuard.ts`, `lib/promo/promoPrizes.ts`, `lib/rewardDescription.ts`,
  `CreateRewardWizard.tsx`, the wallet route and cards. A won prize's `noAlcohol` flag became `alcoholNote`, the words themselves.
- **What counts as sealed:** the ready-made "Bottle of Wine", or words that say "sealed" or "unopened" with "bottle". "Bottle of Bud Light" is a drink. A sealed 6-pack isn't covered: Andrew said bottle.
- **New Mexico is the weakest reading:** 15.10.51.11(D)(7) protects sweepstakes only for "goods that are not or do not include alcoholic beverages".
- **Not covered:** the TV's Prizes slide shows a prize's name without these notes (as it did in L1), and nothing checks that a bar's license lets a bottle leave.
- **Checks:** types and lint pass. Full test run: four tests in other areas timed out with everything running at once, and passed when rerun alone. The post layout rules ran on a bottle with its
  note. In a real browser at phone width, with made-up answers and no database: the prize screen in NY, IL, NJ and KS (bottle of wine, a pint, a typed sealed bottle), the Confirm screen's
  "Sealed bottle, to go", and the same words on a won prize. **Not checked:** a signed-in partner account, a real phone.
- **State:** no migration, env var, data change or running cost. No prize in production is or was the ready-made bottle (read 2026-12-27).
- **Next:** unchanged, section 1 below.

---

## L2 as it was
**For Andrew:** all 50 states and DC are read. Tested, **not live** (a local commit on `feat/social-autopost`; it goes out with the next part C push). Nothing in the database changed.
- **28 states ban an alcoholic prize.** 22 states and DC aren't settled by any official text we could read. **None clearly allows it**, so a drink prize is still
  refused everywhere.
- **What changes on screen:** bars in 25 more states read "State law doesn't allow it" instead of "We're still checking". Alabama gift card prizes now say
  "Not valid for alcohol".
- **For a lawyer:** [the list, with every quote and link](https://claude.ai/artifact/CuNm7Fmn4RFXLsy1i8Nrkp) (private; share it from the page). It includes M3's New Jersey questions.
- **Needs you:** (1) Alabama's ABC Board has said a gift card prize is the same as an alcohol prize. We keep gift cards on, with "Not valid for alcohol", until a lawyer says
  otherwise. Is that OK? (2) One Mississippi rule might stop a bar running any prize contest. Ask before signing a bar there.
- This is our reading, not legal advice.

## For the next agent

### 1. Next phase
C2's live test, then C-Ship stage 1 (Opus 5.6 / medium): start from [the C-Ship handoff](instagram-growth-plan_PHASE_C-Ship_HANDOFF.md). It waits on Andrew's access to Hightop's
Facebook Page. L2 changes nothing in it. Out of scope: turning any state to `allowed`, city and county rules.

### 2. Starting state
- Branch `feat/social-autopost`, worktree `.claude/worktrees/partner-posts`. Two commits not pushed: `24d6d2d3` (C-Ship live check, docs) and this phase's. Take both
  along in the next part C PR.
- `origin/main` is `c9bf4395` (PR #134), with L1's table (NJ, PA, MO).
- No migration, env var, cron, data change or running cost.

### 3. Decisions
- **`banned`** only where the text reaches a bar's own prize: it bans alcohol prizes (21 states), or giving alcohol away at all (DE, KY, NH, NC, UT, VT, WA).
- **`unconfirmed`** covers silent texts, supplier-only rules and unclear ones. On purpose: MS, MN, MT, SC, VA and WI, which have text that comes close.
- Unsettled states now have an entry too, so the 18-month recheck covers them. What partners read there is unchanged (I32).
- AR and SC ban the advertising only. It is recorded, and shows only if the prize itself ever becomes `allowed`.
- `excludeAlcoholFromCredit` is "yes" for NJ, MO and AL. Everywhere else nothing was found, so it stays `unconfirmed` and prints nothing.
- No city or county override: Maryland and others leave it to local boards, and we don't survey those.
- The plan's second reading of every `allowed` entry had nothing to check: there are none. The rule is in the file's header for whoever adds the first.

### 4. Files
- `lib/alcoholRules.ts`: 51 entries, each with its quote and citation in a comment, built by two small helpers, `banned(checked, source, credit?)` and
  `unconfirmed(checked, source, ads?)`. The functions below the table are unchanged.
- `tests/alcohol-rules.test.ts`: which states are banned, unsettled and allowed; the wording for each; an https source and date on each; **fails when an entry is over 18 months old**
  (first on 2028-06-27).
- `docs/instagram-growth-plan.md`: status, phase table, order, §6a, §7 L2.

### 5. Facts and traps
- When the 18-month test fails, read those states again. Don't just change the date.
- Block automated reading (403): Justia, FindLaw, the New York SLA and Senate sites, Virginia ABC, Arizona's and Georgia's rule sites, mass.gov. Cornell's copy
  (law.cornell.edu) has most state regulations, but answers 503 to several requests at once: go one at a time, about 2.5 seconds apart.
- Texas: § 45.103(c)(10) is the rule for bars. The one the plan had, § 45.106, is mostly about suppliers. California: 4 CCR § 106(i)(1) covers retailers.
- CT, IL, KS, MA, ME and NM ban awarding "drinks". A sealed bottle isn't named; we refuse it too. It is a question on the lawyer page.
- Montana has the closest thing to a yes (a 2012 gambling-division article on dice games), and a liquor rule for suppliers that says no.

### 6. Checks
- Every quote in the code and on the lawyer page was matched by a script against the saved source text. New York has no quoted sentence to match.
- Every link was opened on 2026-12-27. Two refuse automated requests: New York's (nysenate.gov) and Colorado's, whose text had been saved earlier.
- `npx tsc --noEmit` and `npm run lint` pass. `npm run test`: four tests in other areas timed out while everything ran at once; all four files passed when rerun alone.
- The real save check, with a stand-in database: a bottle of wine is refused and nothing is written in TX, AL, WA, DC, MS and NY; a gift card still saves.
- **Not checked:** a browser (only the state in the sentence changes), court decisions, local rules.

### 7. Open for Andrew
1. ~~Alabama gift cards: keep them on with "Not valid for alcohol", or refuse them?~~ Answered 2026-12-27: keep them on (I36).
2. Send the page to a lawyer (this also covers M3).

### 8. First steps
1. If a lawyer answers, change that state's entry and its list in the test, quote the source, and set the date.
2. Otherwise go to the C-Ship handoff.
