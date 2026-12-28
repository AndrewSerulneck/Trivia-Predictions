# Instagram growth plan — Phase C-Ship handoff (ship part C)

**For Andrew:** part C's code ships with this change, with **posting switched off**. Nothing can be posted, and no bar sees Connect, Post now or Automatic posts.
- **What partners notice now:** the alcohol rules. A drink prize is refused with the reason, and in New Jersey and Missouri, gift card prizes say "Not valid for alcohol".
- **Why posting is still off:** the live test has never run. No real post has ever gone through this code, so letting it post by itself isn't safe yet.
- **Needs you:** full control of Hightop's Facebook Page, from whoever manages it. Then the live test (about 20 minutes, C2 handoff §7).

**C-Ship is not finished.** Stage 0 (code live, switches off) is done; stages 1 to 3 are below.

> **Update, 2026-12-27 (late): this replaces anything below that disagrees.**
> - **No separate C2 live test (Andrew's decision).** His first real use on the live site, on his own venues only, is the test: one Post now first, then
>   automatic posts. He reports problems. Delete any test post. M2 still needs a recording of a real connection and post.
> - **Facebook Page access rechecked in his Chrome: still missing.** His Facebook account manages no Page, the business portfolio has no Page and no
>   request waiting, and Meta Business Suite shows only `@thehightopchallenge`, with no Page linked. Being signed in to Business Suite and the developer
>   portal isn't enough: the Page's manager must give his account full control, he must accept, and Instagram must be linked to the Page.
> - **Stage 1 step 2 is done:** the production callback address is already in Meta's Valid OAuth Redirect URIs.
> - **Posting switches stay off in production until he has the Page;** until then Connect could only fail. Then do section 4, steps 1, 3, 4 and 5.
> - **L2 and L2.1 (alcohol rules for every state) ship in the PR that carries this note.** No migration, env var or data change.

## For the next agent

### 1. What's next, in order
| Stage | What | Waits on |
|---|---|---|
| 0 (done) | Code in production, switches off; alcohol rules live | nothing |
| C2 live test | C2 handoff §7, steps 5 to 11 and 13, on the test site | Andrew's access to Hightop's Facebook Page |
| 1 | Automatic posting on in production for **our own account**, one week; look at every post | the live test passing |
| 2 | 2 or 3 friendly bars, two weeks; look at every post | stage 1, and Meta's approval (M2) |
| 3 | Everyone | stage 2 |

M2 (record and submit) can start as soon as the live test passes; it doesn't wait for stage 1.
Out of scope: other states' alcohol rules (L2 and L2.1, done; they ride in the next part C PR), sign-up from Instagram (D).

### 2. State
- Branch `feat/social-autopost`, worktree `.claude/worktrees/partner-posts`; `origin/main` through PR #133 contained. PR and deploy: §6.
- Migration `20261227211514` was already in production (C3). No new migration, data change or env var in this phase.
- The hourly job `/api/cron/social-autopost` is now in production's `vercel.json`. Switched off, it reads nothing and answers `{ ok: true, off: true }`.
- Vercel env (names, 2026-12-27): `NEXT_PUBLIC_SOCIAL_PUBLISH_ENABLED` and `SOCIAL_TOKEN_KEY` are Preview only; `META_PARTNER_APP_SECRET` is Production and Preview;
  `SOCIAL_AUTOPOST_ENABLED` is nowhere.
- Test site (`preview/social-c2`) still runs `7ff4897e`, without C-CR.1 and C-CR.2. Rebuild it before the live test: `git push origin HEAD:refs/heads/preview/social-c2`
  (one paid preview build; ask Andrew first, he may be using it).

### 3. Checked in production, read-only (2026-12-27)
- `venue-hightop-test`: visible, no bill of its own, never on one, and its partner has a live bill, so it counts as comped: **it gets automatic posts**.
- `venue-pacific-street`: visible, active bill: **it gets automatic posts**.
- `venue-hightop-demo-bar`: hidden on purpose, so it never does.
- `social_connections`, `social_posts` and `social_autopost_rules`: 0 rows. This is how we know the live test hasn't run, and that nothing starts by surprise.

### 4. Stage 1, step by step
1. Read the three tables again. Pause any rule Andrew didn't mean to turn on: once the switch is on, every active rule posts.
2. Check that Meta's Valid OAuth Redirect URIs has `https://hightopchallenge.com/api/owner/social/meta/callback`.
3. Add to **Production** in Vercel: `SOCIAL_TOKEN_KEY` (the **same** value as Preview, or test-site connections can't be read), `NEXT_PUBLIC_SOCIAL_PUBLISH_ENABLED=1`,
   `SOCIAL_AUTOPOST_ENABLED=1`. The key is in `.env.local`: pipe it straight into `vercel env add`, never print it.
4. Redeploy production. It is still limited to `SOCIAL_POST_NOW_VENUES` (`lib/social/flags.ts`).
5. Andrew connects on the live site, picks **one** of his two bars, and taps Turn on. The bar needs at least one weekly game.
6. For a week, compare each post with what the screen said: right game, date, time, prize, look, and only once. Logs: `[SocialAutopost]`.
7. **To stop:** Pause all on the screen (at once), or remove `SOCIAL_AUTOPOST_ENABLED` and redeploy. Agents can't remove a Vercel variable, so that one is Andrew's.

**Stages 2 and 3:** stage 2 adds each bar's id to `SOCIAL_POST_NOW_VENUES` and to its test in `tests/social-publish-contract.test.ts`. **No venue ids of real partners in the
public repo without Andrew's OK**; if he says no, move the list to an env var. Stage 3 replaces the list with "every venue". Remove the demo bar after Meta approves.

### 5. Checks before the push
- `npm run test` (11,729 passed, 13 skipped), `npm run lint`, `npx tsc --noEmit`, `npm run build`.
- `node tests/browser/advertise.mjs` and `node tests/browser/share-to-social.mjs`: pass in Chrome and Safari's engine.
- The changes were scanned for keys and passwords: none.
- **Not checked:** any real connection or post; a real phone.
- Cost while off: about 730 near-empty job runs a month. Once on: plan §8.

### 6. After the merge
- PR #134 merged (`c9bf4395`, 2026-12-27); production deploy succeeded. CI green (shard 2 takes about 10 minutes, as before).
- Live, signed out: `/info`, `/owner/login` and `/owner/dashboard` answer 200; the social routes answer 404 even for our own test bar; the hourly job refuses
  outsiders (401); Meta's deauthorize address still answers.
- The alcohol words are in the live scripts. Not tried signed in.
- `social_connections`, `social_posts` and `social_autopost_rules` still had 0 rows after the deploy.
- The first hourly run in production (03:00 UTC, 2026-12-28) answered 200, and there were no server errors in the first minutes after the deploy.
- This update is a local commit on `feat/social-autopost`: take it along in the next PR (no docs-only PR).

### 7. Open for Andrew
1. Access to Hightop's Facebook Page, then the live test.
2. Which of his two bars goes first in stage 1.
3. For stage 2: which friendly bars, and whether their ids may be in the public code.
