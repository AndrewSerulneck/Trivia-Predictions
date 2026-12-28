# Instagram growth plan — Phase D-CR handoff (review of sign-up from Instagram)

**For Andrew:** I reviewed sign-up inside Instagram, the Instagram texts and the screens after paying. There is no security problem, no password or personal detail reaches the wrong
place, nobody can be charged twice, and points and picks aren't touched. I found 10 things to fix, four of which matter most:
1. **A bar's location can jump.** If a partner answers the phone's location question late, after moving the pin by hand, the pin goes to where the phone is. A bar signed up from home could
   end up with its circle around the owner's house.
2. **A bar that hasn't paid is told "Finish setting up: Pick a game night"**, with nothing about paying. Unpaid sign-ups are later deleted, along with that work.
3. **With two bars, "Open in browser" can open the wrong one**, so Instagram gets connected to the wrong bar.
4. **One text is wrong. Please don't paste the "What does my bar need?" answer yet:** it promises a printed QR code. The code is a free download to print, and we sell the printed products.
   The other texts are fine.

The rest are small. **I changed no code, and none of this is live.**

**Needs you:** a yes to the two fix phases (D-CR.1, D-CR.2), then we can ship. The first half of your phone test (D1 handoff §8, 1 to 9) can be done any time on the live site.

## For the next agent

### 1. Next phase
**D-CR.1 (Opus 5.6 / medium), then D-CR.2 (Sonnet 5.6 / medium), only after Andrew says yes.** Findings: plan §6e (F26–F35). Fixes and tests: plan §7. Then **D-Ship** (Sonnet 5.6 / medium).
Out of scope: a DM bot (D4), changes the phone test asks for (D1 handoff §9), opening Instagram to other bars (C-Ship, M2), any new screen.

### 2. Starting state
- Branch `feat/instagram-signup`, worktree `.claude/worktrees/instagram-signup`. The reviewed code is `e77bcd60`; the review adds one docs-only commit. **Not pushed, no PR.**
- `origin/main` is at `cc6eac93` (PR #135). It already has this branch's first two commits (`24d6d2d3`, `67ac2b5c`), so D1–D3 and this review are what's left to ship. A trial merge
  conflicts only in `docs/instagram-growth-plan.md`: keep both sides. On `main`, C2's separate live test is dropped (I37) and unsettled states allow alcohol prizes (I34).
- D1's migration `20261228040000` is in production, as the D1 handoff left it. This review neither read nor changed production.

### 3. Decisions
- **F26 compares pins; it doesn't cancel requests.** One rule covers a drag, typed coordinates and a new address, and a late answer still counts when nothing has changed, which D1 wanted.
- **F28 shows no line at all** for a hidden venue. Telling them to pay there would be a new message, not a fix.
- **F29 and F31 reuse `socialVenue`,** which the dashboard and the reconnect email already use, rather than a second name for the same thing.
- Numbers carry on from part C (F1–F25), so an F-number means one thing in this plan.

### 4. Files changed
`docs/instagram-growth-plan.md` (status, phase table, §6e, and D-CR.1, D-CR.2 and D-Ship in §7) and this file. No code.

### 5. Traps
- jsdom's address is `http`, and "Open in browser" needs `https`: without `// @vitest-environment-options {"url":"https://hightop.test/"}` only "Copy link instead" shows.
- `GeofenceEditor` is shared by sign-up, "Add a venue", the admin forms and Venue Location. Its `emit` already ignores changes while locked; keep that.
- `tests/components.signup-wizard-errors.test.ts` replaces the draft file with a fake, so F27's test can't live there.
- In `tests/owner-setup.test.ts` the fake venue row has no `hidden`: add `hidden: false`, or F28's fix makes every test there answer null.
- The browser keeps each venue's brand for the visit (`lib/venueBrandClient.ts`). F33 relies on it; a test that wants a different brand needs a different venue id.
- `/verify` covers venue game pages and seeds the live database. The two browser walks stand in for it.

### 6. Checks (on `e77bcd60`)
- `npm run test` (11,771 passed, 13 skipped), `npm run lint` and `npx tsc --noEmit` pass. `npm run build` wasn't run again: D3 ran it on this same code.
- `node tests/browser/signup-in-app.mjs` and `node tests/browser/owner-welcome.mjs` pass in Safari's and Chrome's engines.
- Shown with throwaway tests, all removed: F26 (the pin), F27, F28, F29 (the link, and Reconnect without a button), F30, F32. By reading: F26's circle size, F29 in Share to social, F31, F33, F34, F35.
- **Not checked:** a real phone, Instagram itself, whether its links out work, a real payment returning to the welcome screen, connecting a real account.
- Cost: none, except one small read when the game screen opens (F30).

### 7. Open questions for Andrew
1. OK to do D-CR.1 and D-CR.2?
2. Still waiting from before: his phone test (D1 handoff §8), and setting up the texts in Meta (D2), minus the one answer above.

### 8. First steps
1. With his yes: D-CR.1. Write its tests first and see them fail.
2. Without it: D-Ship shouldn't start, because F26 and F28 would reach new bars. Nothing else in part D is open to an agent.
