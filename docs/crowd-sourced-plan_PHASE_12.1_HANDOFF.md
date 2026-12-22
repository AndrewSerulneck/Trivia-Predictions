# Crowd Sourced — Phase 12.1 handoff (report and block; both store answers submitted)

**For Andrew (2026-12-22):** In Crowd Sourced, players now have a flag button in the waiting room and during the game. They tap it,
pick a player, and either report them or block them. A report is emailed to support@hightopchallenge.com with what the player
typed. A block hides that player's name and words from the person who blocked them, now and in later games. The survey pop up now
says "a few questions" and leaves people at the top of Venue Home. "Creepy Uncle" is back in the game.
Both stores now have the corrected answer, that players see what others type, and are reviewing it.
**Needs you:** answer report emails within about a day (Apple expects it), and play one game on real phones.

## For the next agent

### 1. Next: watch both reviews, then Phase 12's real-phone game (Sonnet 5.6 / medium)
**Apple (2026-12-22):** submission `878aac61-…` canceled through the API, `ageRatingDeclarations/36aba618-ae90-4b2e-8715-545f5fdd8e87`
patched to `userGeneratedContent: true` (nothing else changed; `messagingAndChat` stays false), same version 2.0.2 and build 4
resubmitted 17:34 UTC as `e356aeb5-27cb-4d52-8507-413e608eba7f`. Releases itself on approval. The review notes were not changed: they
don't mention Crowd Sourced or its flag button. If Apple asks how players report or block, point to that button.

**Google (2026-12-22):** the morning's rating and Data safety changes were already published. A new questionnaire was sent for review with
the same answers (`player-survey-invite-plan_PHASE_4_HANDOFF.md` §3) except Miscellaneous:

| Question | Answer | Why |
|---|---|---|
| Users interact or exchange content | Yes | Players see each other's answers, suggestions and team names |
| Block / report users or content | Yes / Yes | D154 |
| Chat moderation | Yes | The word filter (`content/contentLine.ts`) checks answers, suggestions and team names; reports go to support |
| Limited to invited friends only | No | Open games are listed for anyone |
| Shares precise location with other users | No | |

Results: US Teen, now with "Users Interact". Google says up to 7 days. Andrew agreed to the IARC terms for this questionnaire.

**Out of scope:** an admin page for reports, a suspend button, or game nights and Prizes, until Andrew asks.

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
`node native/scripts/store-release.cjs asc-status` (want 2.0.2 `READY_FOR_SALE`), and Play Console → Publishing overview. Fix any rejection.
