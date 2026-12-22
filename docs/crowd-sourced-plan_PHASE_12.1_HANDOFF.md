# Crowd Sourced — Phase 12.1 handoff (report and block; store answers left)

**For Andrew (2026-12-22):** In Crowd Sourced, players now have a flag button in the waiting room and during the game. They tap it,
pick a player, and either report them or block them. A report is emailed to support@hightopchallenge.com with what the player
typed. A block hides that player's name and words from the person who blocked them, now and in later games. The survey pop up now
says "a few questions" and leaves people at the top of Venue Home. "Creepy Uncle" is back in the game.
**Needs you:** answer report emails within about a day (Apple expects it), your OK or sign-in for the two store answers, and one
game on real phones.

## For the next agent

### 1. Next: step 3 of Phase 12.1, the store answers (Opus 5.6 / high)
- **Google Play:** retake the content rating: "natively allow users to interact or exchange content" becomes **Yes**, then the block,
  report and moderation questions. Needs Andrew's Play Console sign-in and his OK.
- **Apple:** `userGeneratedContent` true. A rating can't change without a new version, and 2.0.2 (build 4) was still waiting for
  review on 2026-12-22. Either pull it, change it and resubmit, or put it in the next version. Andrew's choice.
- Earlier answers, ids and API facts: `player-survey-invite-plan_PHASE_4_HANDOFF.md` §3 and §5.
- **Out of scope:** an admin page for reports, a suspend button, or game nights and Prizes, until Andrew asks.

### 2. Starting state
- Branch `feat/crowd-sourced-report-block`, from `main` at `d1447584`; the PR carrying this file ships it.
- Migration `20261222164952_crowd_sourced_report_block.sql`: applied to production **before** the code deployed. It replaces two
  functions with the same signatures, so the older code works with it. Undo: in its header.
- cs-786 has "Creepy Uncle" again and "Needles" fell off the end of its seven. The copies from before are in the git-ignored
  `data/crowd-sourced/raw/` (`boards-before-uncle-2026-12-22.json`, `groupings-before-uncle-2026-12-22.json`). Never commit them (D148).

### 3. Decisions (D154)
- Hiding happens on the phone, because everybody in a game gets the same broadcast. The server sends `blocked` only on reads made as
  the player. When a player with any block sees an unknown seat, the phone reads once more.
- A block covers every bar profile on both accounts. The other player isn't told.
- A report goes when **either** player deletes their account (Andrew's rule is remove, not anonymise). Support still has the email.
- Neither checks where the player is, and neither is a move in the game.
- Support page promises no reply time.

### 4. Files
- `lib/crowdSourced/safety.ts` (`REPORT_RULES`, `typedBy`, `hideSeats`), `lib/crowdSourced/server/safety.ts` (`reportPlayer`,
  `blockPlayer`, the email), `components/crowd-sourced/ReportSheet.tsx`, `components/crowd-sourced/useSafety.ts`.
- Route: `report` and `block` in `app/api/crowd-sourced/games/[id]/action/route.ts`. Expiry: `server/cleanup.ts` (hourly cron).
- Privacy and Support pages. Survey pop up: `components/ask/PlayerSurveyInvite.tsx`, `lib/crowdSourced/survey/invite.ts`.

### 5. Traps
- `supabase` commands need `--remote` for production, and `</dev/null` or they wait for input.
- `useCrowdSourcedGame.ts` is near its 400-line limit: put new code in a file of its own.
- Three full test runs at once overload the Mac and cause dozens of false timeouts. Run `npx vitest run` once.
- Known gaps: the game-night team lists (Prizes are off) and the bar's TV don't hide a blocked player. Admin can't suspend a player.

### 6. Checks
- `npm run test`, `npm run lint`, `npx tsc --noEmit`, `npm run test:crowd-sourced-sql`. New: `tests/crowd-sourced-report-block.test.ts`,
  `tests/components.crowd-sourced-report.test.ts`.
- In a browser (WebKit, isolated copy, invented players) at 289, 350 and 390 px: report, block, and the pop up's return to the top.
- **Not checked:** a real phone, and a real report email arriving.

### 7. Cost
One extra row and one email for each report; no polling. A player with no blocks costs no extra reads.

### 8. First step
`node native/scripts/store-release.cjs asc-status`, to see whether iOS 2.0.2 is still in review; then ask Andrew which way to go on Apple.
