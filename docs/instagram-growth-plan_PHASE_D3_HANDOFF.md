# Instagram growth plan — Phase D3 handoff (the screens after paying)

**For Andrew:** after a bar's **first** payment it now lands on a welcome screen: **pick a game night**, **add your logo**, **connect Instagram**. Each has Skip. Anything
left shows as one line on the dashboard ("Finish setting up: Add your logo"). **Not live.** No database change, and nothing new to pay for.
- **A new bar will see two screens, not three.** Instagram connecting is still limited to our own venues until Meta approves the app, so the third screen is hidden for everyone else.
- A bar that subscribes again, or updates its card, goes to Billing as before.
- **Worth a look once it's live** (or with D1's phone test): finish a real sign-up inside Instagram and see that payment brings you to "Pick a game night".

## For the next agent

### 1. What's next
**D-CR** (Opus 5.6 / high): review D1, D2 and D3, then plan any fixes as D-CR.1…. Then **D-Ship** (Sonnet 5.6 / medium). Out of scope for both: a DM bot (D4).
Review range: `67ac2b5c..HEAD` on `feat/instagram-signup`.

### 2. State
- Branch `feat/instagram-signup`, worktree `.claude/worktrees/instagram-signup`, local and **not pushed**. It also carries `feat/social-autopost`'s two unpushed commits (C-Ship stage 0
  notes `24d6d2d3`, L2 `67ac2b5c`). `origin/main` is at `c9bf4395` (PR #134), one merge commit this branch doesn't have; merge it at D-Ship.
- No migration in D3. D1's `20261228040000` is already in production. No env var, cron, data change or deploy.

### 3. Decisions (planner's, not asked)
- **Its own page** (`/owner/welcome?at=game|logo|instagram`), not dashboard sheets: each step is a history entry, so the phone's Back works. The game step opens the real Group Games sheet on top.
- **First payment only:** the checkout route sends a venue with no billing row to the welcome screens, everyone else to Billing. An admin-activated venue paying for the first time gets them too; all skippable.
- **Instagram only where it works** (`isSocialPostNowLive`). Posting is still switched off (C-Ship), and the Automatic posts sheet says so itself.
- **Turning posting on happens on the dashboard:** Meta already returns to "Automatic posts" (`from=advertise`), so the sign-in code is unchanged.
- **The dashboard line** reads real state, not what was skipped, so it follows the bar to another browser (they sign up inside Instagram, then open Safari). Only self-serve venues, for 30 days.
- The logo screen shows the logo only; photos and color stay in Account Settings and Share to social.

### 4. Files
- `lib/ownerSetup.ts` (steps, words, links; safe for the browser); `lib/ownerSetupFacts.ts` (server: what a new venue has done).
- `app/owner/welcome/page.tsx`, `components/owner/welcome/WelcomeFlow.tsx`.
- `app/api/owner/billing/checkout/route.ts` (`success_url`); `app/api/owner/dashboard/route.ts` (`setup`); `app/owner/dashboard/page.tsx` (the line); `DashboardNotice` (new `setup` tone).
- `VenueBrandPanel` / `VenueBrandLoader`: `logoOnly`. The diff looks large because photos and color moved inside a condition.
- `lib/promo/promoCopy.ts`: `ADVERTISE_COPY.connectTrouble`, now shared with `AdvertiseAccounts`.

### 5. Cost
Every dashboard load: one more one-row read by primary key, in parallel. A venue that signed itself up in the last 30 days adds its brand row, and its posting rules where Instagram is offered.
The welcome page: one venue list read, and the brand read on the logo screen. Nothing polls.

### 6. Checks
- `npm run test` (11,771 passed, 13 skipped), `npm run lint`, `npx tsc --noEmit`, `npm run build`: pass.
- Tests: `tests/owner-setup.test.ts`, `tests/components.owner-setup.test.ts`, additions to the dashboard and checkout-matrix tests.
- `node tests/browser/owner-welcome.mjs [folder]` (Safari's and Chrome's engines, 390 and 350 px, every API faked, needs a worktree without `.env.local`): the real Group Games sheet
  from start to saved, Back and Forward, the dashboard line, the Instagram screen. Screenshots looked at. `venue-brand.mjs` and `advertise.mjs` still pass.
- `/verify` is for venue game pages and seeds the live database, so it wasn't used; the walk above stands in for it.
- **Not checked:** a real Stripe payment returning to the page, a real phone, connecting a real account.

### 7. Traps for the review
- The welcome page keeps its step in `at`, because `step` and `sheet` belong to the sheets (`lib/ownerSheetParams.ts`).
- The browser keeps each venue's brand for the visit (`lib/venueBrandClient.ts`), so a test that wants a different brand needs a different venue id.
- "You're subscribed." shows on the game screen however it was reached; only Stripe's success link goes there.
