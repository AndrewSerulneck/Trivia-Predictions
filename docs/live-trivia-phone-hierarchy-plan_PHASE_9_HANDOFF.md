# Live Trivia on the phone: Phase 9 (Ship) handoff

## For Andrew

**The new Live Trivia phone screens ship with this pull request**, with every code-review fix you approved. The TV is unchanged. No app release and no database change. No new recurring cost: the screens ask the server as often as before; sponsor pop-ups now write one small row each time one is shown.

The two Live Trivia pictures on `/info` are retaken from the new screens, with your words unchanged.

**Needs you: one real game on your phone.**

1. Is the category obvious at a glance? Can you read what you type?
2. At a break, do you know when to come back without looking for it? In the app, does it buzz at 1:00 and 0:10?
3. Answer, leave the app, come back: is it quiet?
4. Win on a closest guess: does it feel like a win? On a small number ("How many wives did Henry VIII have?"), does the nearest guess win when nobody has it?
5. Have a friend tap Live Trivia in the middle of a question: do they know what's going on?
6. If a sponsor pop-up is running, tap it in the app: does its link open?

Still waiting for your OK: CR-LT1 (prize progress can rarely miss points, in every game).

## For the next agent

**Next:** nothing to build in this plan. If Andrew's game turns something up, add it as a phase here. CR-LT1 is in `docs/rewards-system-plan.md` (Opus 5.6 / high), awaiting his OK.

- **State:** branch `feat/live-trivia-phone-hierarchy`, worktree `.claude/worktrees/lt-phone-hierarchy`, shipped as one PR into `main`. Check the merge and the production build before assuming it is live. No migration, data change or environment variable.
- **Changed in this phase:** `public/info/live-trivia-question-v2.webp` and `…-leaderboard-v2.webp` (new names: served pictures are cached; the old `.png` files are deleted), `components/info/infoContent.ts` (paths and marker positions), this plan's standing rules, one row in `CLAUDE.md`.
- **Verified 2026-12-31:** `npx vitest run --maxWorkers=3` 12,535 passed, 13 skipped; lint, `npx tsc --noEmit` and `npm run build` clean; `live-trivia:screens` 546 of 546; `live-trivia:iphone` 14 of 14 (app web view and Safari); Android 16 emulator Chrome: keyboard opens by itself on the first and the longest question with box and button visible; `/info` pictures looked at in a browser. All with a made-up server.
- **Not checked:** a real phone, the Android app's own web view, iOS older than 27, a real game.
- **Trap (Android check):** a fresh emulator's Chrome shows a notifications prompt that holds the keyboard back, and a script driving a background tab sees no keyboard.
- **After release:** compare Vercel usage with the week before; none expected.
