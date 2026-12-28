# Instagram growth plan — Phase C-CR handoff (review of automatic posting and the alcohol rules)

**For Andrew:** I reviewed everything built for connecting Instagram, automatic posts and the alcohol rules. There is no security problem, one bar can't touch another bar's
account, nothing can post twice, and nobody's points or picks are affected. I found 6 things to fix. Three matter before any bar uses this:
1. **Skip can fail.** If Instagram turns a post down and we're about to try again, tapping Skip does nothing, and the post goes out an hour later.
2. **The screen can say "On" when nothing will be posted.** This happens after a bar connects a different account, or when its subscription has ended.
3. **"Not valid for alcohol" is mistaken for offering alcohol.** A prize like "Dinner, drinks not included" is refused, and in New Jersey our own suggested caption for a gift
   card gets a warning that alcohol can't be a prize.

The rest are small: unticking an account at the wrong moment, a second try that comes too soon, and a wrong note in the code. **I changed no code. None of this is live, and
automatic posting is still switched off.**

**Needs you:** a yes to the two fix phases (C-CR.1, C-CR.2). Your live test (C2 handoff §7) doesn't have to wait for them.

## For the next agent

### 1. Next phase
**C-CR.1 (Opus 5.6 / medium), then C-CR.2 (Sonnet 5.6 / medium), only after Andrew says yes.** Scope, fixes and tests: plan §7. Findings: plan §6d (F20–F25).
Then **C-Ship** (Opus 5.6 / medium), which also needs C2's live test. Out of scope: other states' alcohol rules (L2), sign-up from Instagram (D), any new screen, and a
unique index for rules made twice (§6d, "left alone").

### 2. Starting state
- Branch `feat/social-autopost`, worktree `.claude/worktrees/partner-posts`. The reviewed code is `d529e283`; the review adds one docs-only commit.
  **Not pushed, no PR** (part C is one PR at C-Ship). `origin/main` (`03ef4c39`, PR #133) is already contained.
- The private test site (`preview/social-c2`) runs `7ff4897e`, the same product code. Don't push to it without Andrew's OK: he may be testing on it.
- Production: C3's migration `20261227211514` is applied and `SOCIAL_AUTOPOST_ENABLED` is unset, as the C3 handoff left them. This review neither read nor changed production.

### 3. Decisions
- **F20 is fixed in Skip, not in `recordSkippedPosts`.** The job calls that too, and must never replace a row.
- **F21 changes no rule by itself.** The screen says what the job would do; only the bar's own "Turn back on" moves posting to the new account.
- **F22 drops only posts for an account the rule lost.** A cancelled post is never made again, so a new look or time must not cancel today's.
- **F24 is fixed where drinks are recognized,** so the prize screen, the server and the caption reminder all follow. A drink offered beside the excluded words still counts.
- Numbers carry on from part B (F1–F19), so an F-number means one thing in this plan.

### 4. Files changed
`docs/instagram-growth-plan.md` (status, phase table, order, §6d, and C-CR.1, C-CR.2 and C-Ship in §7) and this file. No code.

### 5. Traps
- `tests/lib.social-autopost.test.ts` silences the console: write to a file if you need to see something. Its default `refusal(kind)` with an unknown kind counts as "unsure" and is
  never retried. Use `refusal("rate_limit", 9)` for a clear refusal, and `Object.assign(meta, fresh)` to end it.
- A waiting Instagram row in a test needs `container_id`, `external_account_id` and `connection_id`, or reading it marks it failed and F22 looks fixed.
- Draft rules (before Turn on) have an empty `accountIds`. The job's account test would refuse them all: F21 must skip them.
- `readAdvertise` isn't only a read: listing recent posts moves waiting ones on at Meta. That is what F22 is about.

### 6. Checks (on `d529e283`)
- `npx vitest run --shard=1/2` and `--shard=2/2`: 11,698 passed, 13 skipped. `npm run lint`, `npx tsc --noEmit` and `npm run build` pass.
- `node tests/browser/advertise.mjs` and `node tests/browser/share-to-social.mjs` pass in Chrome and Safari's engine.
- Shown with throwaway tests, all removed: F20–F24, and the word list in C-CR.2 (it gave every answer listed there). By reading: F25.
- **Not checked:** a real phone, real posts through Meta (C2's live test), whether a partner whose subscription ended can still open the screen (F21c), and whether our own venues are visible and
  subscribed or comped in production (a C-Ship step now: the job posts nothing for one that isn't).
- Cost: none in normal use. F21 adds one small read each time the sheet opens.

### 7. Open questions for Andrew
1. OK to do C-CR.1 and C-CR.2?
2. Still waiting from before: C2's live test, then M2. Both need full control of Hightop's Facebook Page (M2 handoff, top).

### 8. First steps
1. With his yes: C-CR.1. Write its tests first and see them fail.
2. Without it: C-Ship can't start. Nothing else in part C is open to an agent.
