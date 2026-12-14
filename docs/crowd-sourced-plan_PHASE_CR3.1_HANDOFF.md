Done: one internet address can now add at most 2,000 survey answers and 60 new people a day. Not live (the survey is
still switched off); committed on `feat/crowd-sourced`, not pushed. Needs you: say yes or no to Vercel's free bot check
(BotID Basic), below.

## For Andrew
- Before, one computer could add about 30,000 junk answers a day; now 2,000 (40% of the first 50 questions' 5,000).
  A determined person with many addresses can still add more; CR3.2 (bulk drop) is the cleanup for that.
- **Cost:** one more small database write per answer, deleted within about a day. About 97,000 short-lived rows if every
  question fills: cents.
- **Possible side effect:** phone carriers can put many people behind one address. If more than 60 new people from one
  such address arrive in a day, the extra ones see "Couldn't save. Try again." Unlikely at small volume. S6 checks.
- **BotID:** Basic is free on every plan; Deep Analysis is $1 per 1,000 checks (Pro). Recommended: add free Basic to the
  survey's start only. It would stop simple scripts like the one in F28; it won't stop a determined bot. Not added.

## For the next agent

### 1. Next
CR3.2 (plan §13, Opus 5.5 / high, needs Andrew's OK): drop a flood by arrival time. Out of scope: S5 (go live), the
game, adding `CROWD_SURVEY_ENABLED` or `CROWD_SURVEY_SECRET` to Vercel. CR3.3 and CR3.4 are independent of it.

### 2. State
Worktree `.claude/worktrees/crowd-sourced`, branch `feat/crowd-sourced`; CR3.1 is one commit on top of `d2e53900` (CR3's
docs). Nothing pushed or deployed; batch C ships at the end of S5. No migration, no data change, no env change.

### 3. Decisions
D109 (plan §2): the numbers CR3 proposed, built on Andrew's "Execute CR3.1" (2026-12-05).

### 4. Changed
- `lib/rateLimit.ts`: `crowdSurveyAnswerIpDay` (86,400 s, 2,000), `crowdSurveyStartIpDay` 150 → 60.
- `lib/crowdSourced/server/surveyService.ts`: `answerSurvey` claims the answer bucket last, just before `saveAnswer`.
- `tests/api.ask.test.ts`: the limiter mock now counts per hashed address; new "limits by address" tests.

### 5. Facts and traps
- Skips use the budget too (they are saved rows). Honeypot, stale, unknown id, bad length and too-soon-after-served
  requests don't. A repeat, or one the database then refuses (per-person limits), does.
- The window slides over 24 h. If the limiter is down, answers get 503 (fails closed); the page retries once.
- The limiter's rows are pruned by the hourly `signup-sweep` cron.
- `hightopchallenge.com` has no AAAA record (checked 2026-12-05), so a bot can't rotate through IPv6 addresses.
- A refused request writes nothing, so 429s show only in Vercel's logs.

### 6. Verified
- The two limit tests failed before the fix. `npm run test` 9,314 passed, 13 skipped; `npm run lint` and
  `npx tsc --noEmit` clean.
- A temporary test (deleted) ran the real `/api/ask` routes over the real `claim_signup_attempt` SQL in PGlite: 2,000th
  answer 200, 2,001st 429, saves again 24 h later, 60th new person 200, 61st 429.
- Not verified: anything on production or a deployed preview; the added time per answer there (estimated 20–40 ms).

### 7. BotID (F33), read 2026-12-05
- https://vercel.com/docs/botid (updated 2026-06-16): Basic free on all plans; Deep Analysis $1 per 1,000
  `checkBotId()` calls on Pro, custom on Enterprise. Deep Analysis is a dashboard switch; leave it off.
- Added JavaScript: `botid` 1.5.14's `client/core` is 6.3 KB, 2.3 KB gzipped, as shipped. Vercel's challenge script,
  fetched when a protected request is first made, was not measured (needs a deploy).
- If Andrew says yes: `checkBotId()` in the start route only, and `initBotId` for `POST /api/ask/start`. `initBotId`
  wraps `fetch` and XHR on every page that runs it, so start it on `/ask` only, not for the whole site. A protected
  route without the client entry treats everyone as a bot. Local dev never reports a bot, so check on a preview. Check
  that `proxy.ts` lets the challenge script's path through; the docs say no `next.config` wrapper is needed (unverified).

### 8. Open for Andrew
OK for CR3.2–CR3.4? BotID Basic: yes or no?
