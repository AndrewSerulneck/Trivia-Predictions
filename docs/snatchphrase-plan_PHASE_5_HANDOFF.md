# Snatchphrase — Phase 5 handoff (venue integration)

Written 2026-12-07 by Claude Sonnet 5.5 (high), the model the plan names for Phase 5.

## Summary for Andrew

Snatchphrase is now wired into the rest of the site: a button on Venue Home (with "LIVE" while a match is on), a
**Snatchphrase Prize** partners can create ("Earn 250 points in Snatchphrase", every day, week, month or year), and its
own Share to social post and Reel. **Nothing is live:** it's all behind the Snatchphrase switch (off), saved on this
computer only, and the database changes are still unapplied (Phase 7). Checked in a browser with made-up data, not on a
real phone. Per your "default answers": the name stays Snatchphrase, and your "every game" Prizes don't count it.

**Decide before launch (not blocking Phase 6):**
1. **A player alone at the bar can earn a Snatchphrase Prize.** Solo play pays points (your earlier call), and 250
   points is roughly 10–15 minutes alone for someone good at it (estimate). The "how many winners" number caps what you
   give away. If that's too easy, the targets can be raised.
2. The FAQ, rules and privacy pages don't mention Snatchphrase yet. The plan never asked for it; it's a small job.

**Still waiting on you:** review of the 400 puzzles (`~/Documents/hightop-question-writer/snatchphrase/REVIEW.md`).

---

## For the next agent

### 1. Next phase, scope

**Phase 6: edge cases and test suite** (Sonnet 5.5 / high), `docs/snatchphrase-plan.md` §Phase 6.
**Out of scope:** shipping (7), applying migrations, `/info` copy, partner Results competition, career stats.

### 2. Starting state

- Worktree `/Users/andrewserulneck/Documents/Trivia-Predictions/.claude/worktrees/snatchphrase`, branch
  the original game branch (PR #82), on top of `origin/main` `cf781eea`: Phase 1 `9cee9e56`, Phase 2 `40be7007`, C1 `b05a9c92`,
  Phase 3 `7803188d`, 4.1 `25f537d5`, 4.2 `275e1498`, Phase 5 (the commit "Snatchphrase Phase 5: …"). **Not pushed**,
  no PR (push once, in Phase 7).
- Database: nothing applied or written. No env var added. No migration in this phase.
- The root checkout has other people's uncommitted edits, **including an old untracked copy of
  `docs/snatchphrase-plan.md`** ("Nothing built"). The current plan is the worktree's. Don't touch the root.

### 3. Decisions made (don't re-ask)

- D18: "every game" Prizes don't count Snatchphrase.
- The Prize is a points target only. No one-time form (there's no "next game"), no game winner, no places, no minimum
  players (never allowed on a points target). Targets 100 / 250 / 500 / 1,000, default 250, custom in tens.
- A weekly Prize's week starts Monday (`SNATCHPHRASE_PRIZE_DAYS[0]`).
- Switched off: the Prize isn't offered or creatable, a leftover one still describes itself but has no "Play Now!".
- Share to social offers the game while the switch is on, with or without a Prize.
- The admin's old free-form editor did **not** get a Snatchphrase checkbox: its default is "all boxes ticked", which
  would break D18. It only labels it.

### 4. Files

| File | What |
|---|---|
| `lib/snatchphrasePrizes.ts` (new) | Definition id, days, cadences, the stand-in "plays every day" schedule shape. |
| `lib/rewardDefinitions.ts`, `lib/rewardDescription.ts` | The definition; new `calendar: "any_time"` wording. |
| `lib/rewards.ts`, `app/api/owner/rewards/route.ts`, `app/api/admin/route.ts` | Context branch, cadence refusal, 409 when off. |
| `components/rewards/CreateRewardWizard.tsx` | Unavailable message only; the existing target + sentence UI does the rest. |
| `lib/results/rewardPlacement.ts` | A daily Snatchphrase win sits on its day, not on that day's Live Trivia game. |
| `components/venue/VenueHubClient.tsx`, `VenueGamesPanel.tsx`, `venueHubShared.tsx`, `lib/venueGameCards.ts`, `lib/seasonalGames.ts` | Button, order, one `peek=1` read for LIVE, Prize badge colours and "Play Now!". |
| `components/game-themes/gameTileThemes.tsx` | Real tile (speech bubble of tiles). |
| `lib/promo/themes/snatchphrase.ts` (new), `promoTemplates.ts`, `promoThemes.ts`, `scripts/preview-promo-themes.cjs` | Share to social design and Reel. Its sample board ("Y_UR B_R _ER_") is made up. |
| `lib/pageNames.ts` | Page name. Play-session analytics were done in Phase 3. |
| `components/ui/PopupAds.tsx` | `resolvePageKey` exported so a test can pin that `/snatchphrase` has no ad page. |
| `ChallengesSection.tsx`, `ChallengeRedeemPanel.tsx`, `PendingChallengesPanel.tsx` | The name instead of `snatchphrase` / "Prop Bingo". |
| `tests/snatchphrase-wiring-contract.test.ts` (new) | 13 tests for all of the above. |

### 5. Facts and traps

- **Fixed a flaky Phase 3 test** (`tests/snatchphrase-phone-server.test.ts`, failed about 1 run in 3): with the database
  clock frozen, a guess reply could read 1 ms older than the kick before it and be dropped. It now advances 1 s before
  guessing. Phase 6 tests on `tests/helpers/snatchphraseServer.ts` need the same care.
- Phase 6's "Flag off" row is largely covered by `snatchphrase-wiring-contract` (tile, Prize, promo),
  `snatchphrase-phone-contract` (page) and `api.snatchphrase` (routes).
- Venue Home adds one request (one database read) each time it opens, only with the switch on; no polling. At 50 bars ×
  40 opens a night that's about 60,000 a month: negligible.
- To see Venue Home with no `.env.local`: build with `NEXT_PUBLIC_SNATCHPHRASE_ENABLED=true`,
  `NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:<port>` and fake keys, answer `/rest/v1/venues` from a tiny server, set the
  `tp_user_id` / `tp_venue_id` cookies and mock `/api/**` in Playwright.
- The built Nunito file is now named `*-s.p.woff2`, which `preview-promo-themes.cjs`'s search doesn't match on a fresh
  build (it used a copy cached in `tmp/promo-previews/`). If it warns "Nunito not found", set `NUNITO_WOFF2`. Not fixed
  here.

### 6. Verification (2026-12-07)

- `npm run test`: 679 files passed, 1 skipped. `npm run lint`, `npx tsc --noEmit`, `npm run build` (switch on): pass.
- Mutation-checked: removing the Results guard fails its test.
- Share to social: Post, Story and Reel frames rendered by the real renderer and looked at; Reel hand-over difference
  1.09 / 255 (other games 1.03–1.87).
- Venue Home button at 320, 390 and 480 px: name on one line. Production build, mocked data, Pixel 7: button after
  Category Blitz, LIVE shown, exactly one `GET …/state?peek=1` in 40 s, no page errors.
- `/verify`: database seeding skipped on purpose (writes to production; tables not applied).
- **Not verified:** a real phone or the native apps; creating a Prize against the real database (needs Phase 7's
  migration); a solve moving a real Prize's progress (the path is the shared `applyChallengeCampaignPoints`, covered
  by Phase 2's tests with a stand-in).

### 7. Open questions for Andrew

- O1 (name trademark check); C1's puzzle review.
- Solo players earning Prizes, and the FAQ / rules / privacy mentions (see the summary).

### 8. Recommended first steps for Phase 6

1. `git log --oneline -8` in the worktree.
2. Read the plan's §Phase 6 table and the Phase 2 and 3 handoffs (§5 of each) for what is already covered.
3. Model / effort: **Sonnet 5.5 / high**.
