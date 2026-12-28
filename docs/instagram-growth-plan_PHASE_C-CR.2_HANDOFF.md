# Instagram growth plan — Phase C-CR.2 handoff ("Not valid for alcohol" isn't an offer)

**For Andrew:** a prize like "Dinner, drinks not included" is no longer refused, and our own "Not valid for alcohol." caption no longer gets an "Alcohol can't be a prize"
warning under it. Real drink prizes are still refused. **Not live:** committed on `feat/social-autopost`, not pushed. Nothing needed from you for this phase.

**For the next agent:** changed `lib/promo/drinkPrizes.ts` (`withoutLeftOut` removes exclusion words before `namesDrink` and before `textOffersDrink` splits the text;
"for the sake of" and "bucket list" added to `NOT_A_DRINK`), a comment in `lib/email/partnerEmailCopy.ts` (F25), and tests in `tests/drink-prizes.test.ts` and
`tests/lib.promo.test.ts`. One difference from plan §7: removed words become a space, not a comma, so "Win a gift card (not valid for alcohol) and a free beer" is still
refused (tested). The new tests failed before the fix (15) and pass after; full suite 11,729 passed, 13 skipped; `npm run lint` and `npx tsc --noEmit` pass. `npm run build`
and a browser run were not repeated (pure text matching; `/verify` covers game pages only and writes to the production database). No migration, env var, data or cost change.
Branch `feat/social-autopost`, worktree `.claude/worktrees/partner-posts`, **not pushed, no PR**; the test site (`preview/social-c2`) still runs `7ff4897e`, without
C-CR.1 or C-CR.2. **Next: C-Ship** (Opus 5.6 / medium). It waits on Andrew's live test (C2 handoff §7), which needs full control of Hightop's Facebook Page; M2 follows that
test. First step: read plan §7 "C-Ship" and the C-CR.1 handoff, and check that our own venues are visible and subscribed or comped.
