# Instagram growth plan — Phase D-CR.2 handoff (setup steps after paying)

**For Andrew:** the last six review findings are fixed. **Not live yet**; all of part D ships together next. No database change.
- A bar that hasn't paid is no longer told to finish setting up.
- "Open in browser" keeps the same bar, and now shows beside every Instagram connect or Reconnect on the dashboard.
- The game screen says "Game night scheduled." when the bar already has a game.
- Finishing setup lands on that bar's dashboard, and the setup line notices a logo you just added.
- The quick answer "What does my bar need?" now says the QR code is a free download you print.

**Needs you:** if you already pasted that answer into Meta, change it there (text in `docs/instagram-growth-plan_D2_TEXTS.md`). Otherwise paste the new one.

## For the next agent

### 1. Next phase
**D-Ship (Sonnet 5.6 / medium):** merge `origin/main` (on 2026-12-27 it had PR #135, `cc6eac93`; only the plan file conflicted in a trial), one push, one PR, CI, merge.
Out of scope: a DM bot (D4), opening Instagram posting to other bars (C-Ship, M2).

### 2. Starting state
- Branch `feat/instagram-signup`, worktree `.claude/worktrees/instagram-signup`. This phase is one commit on top of `9d32db96`. **Not pushed, no PR.**
- No migration, env var, data change or deploy. Production was neither read nor changed. D1's migration `20261228040000` is already in production.

### 3. Decisions
- **Andrew's OK** for D-CR.2: he asked for it to be run, 2026-12-27.
- **F28:** `lib/ownerSetupFacts.ts` answers only when `venues.hidden` is exactly `false`, before reading the brand or posting rules.
- **F33:** opening Automatic posts (card, toast or line) drops only the Instagram step from the line. Hiding the whole line would have lost a game or logo reminder.
- **F30:** the game screen shows a small loader until the games answer, so "Pick a night" never flashes for a bar with a game. A failed read behaves as before.

### 4. Files
- `lib/ownerSetupFacts.ts` (F28), `lib/ownerSetup.ts` (`gameScheduled`).
- `components/owner/welcome/WelcomeFlow.tsx` (F30, F31). Cost: one games read per visit to the game screen.
- `components/owner/advertise/AdvertiseAccounts.tsx`, `components/owner/social/SocialPostNowPanel.tsx` (F29).
- `app/owner/dashboard/page.tsx` (F33: `onLogoAdded`, `openAdvertise`).
- Tests: new `tests/components.connect-in-app.test.ts`; `tests/owner-setup.test.ts`, `tests/components.owner-setup.test.ts`, `tests/browser/owner-welcome.mjs`.

### 5. Checks
- New tests failed before the fix (the ambiguous button name in one was corrected afterwards).
- `npm run test` (803 files passed, 1 skipped), lint, typecheck, `npm run build`, `node tests/browser/owner-welcome.mjs` and `advertise.mjs` pass.
- A throwaway walk with every API faked, Instagram's user agent, 350 px, Safari and Chrome engines: game screen, both sheets, dashboard line.
- **Not checked:** a real phone or Instagram itself. Andrew's phone test (D1 handoff §8, 10–12) follows D-Ship.

### 6. First steps
`git fetch`, merge `origin/main` into `feat/instagram-signup`, resolve the plan file, run the checks, then one push and one PR.
