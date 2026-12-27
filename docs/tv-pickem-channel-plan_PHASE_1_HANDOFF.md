# Pick 'Em TV channel, Phase 1 handoff (mockups), 2026-12-26

## For Andrew

The mockups are ready for your review (Phase 2): https://claude.ai/artifact/FNNLfwxUs7Eyzz9bhkWehh (private to you).
Nothing is live and no app code changed. Pick under each frame, press **Copy answers**, and paste them back.

Your choices:

1. **Layout:** four equal games (recommended) or one featured game with three small.
2. **Keep or change:** Wednesday, mid-game, finals, the empty screen, spreads, the waiting screen and the phone page.

Your two answers (playoffs: yes; suggest a prize to bars: yes) are in the plan as P15 and P16. Neither has its own plan
yet. Playoffs have the deadline: they need to be live the weekend after Week 18.

## For the next agent

### Next step and scope

Phase 2 is Andrew's review. Record the answers as decisions P17 onward in `docs/tv-pickem-channel-plan.md`. Phase 3
(data), Phase 4 (scan) and Phase 7 (app offer) don't wait on it. Phase 5 builds what he approves. Playoffs (P15) and the
dashboard suggestion (P16) are outside this plan.

### State

- Branch `feat/tv-pickem-channel`, worktree `.claude/worktrees/tv-pickem`, from `origin/main` `21c6d6e2`. Nothing pushed.
- Commits: `28b6b569` (plan), then this phase's commit.
- No app code, migration, data, env var or deploy.
- The worktree has no `node_modules`. `npm run test`, lint and `tsc` were not run: only files under `docs/` changed.
  Install (`npm ci`) before Phase 3.

### Files

- `docs/tv-pickem-channel-plan_PHASE_1_MOCKUPS.src.html`: the review page, self-contained (about 40 KB). Republish to
  the same artifact: slug `745bb60d-1118-4281-b309-e92bc62dec24`, version `1798295543-bf78`.
- `docs/tv-pickem-channel-plan.md`: status, P15, P16, follow-ups.
- This file.

### What the mockups propose (1920×1080 design pixels; not approved yet)

- **Frame:** header as today (title 80, venue 40). Body from y 206 to 930: games, then a fixed 440 px column (gap 44).
  The bottom 150 stays for dots and ticker.
- **Column, identical in every state:** prize card 200 px high (name 44, how 28, two lines each at most), then
  "Scan to pick" 54, a 384 px white plate with a 300 px QR, and one 34 px line for the lock time. No prize: "10 points"
  84 / "for every right pick".
- **Open game:** two boxes side by side (away, home): team 70, count 76 + "picked" 34, spread 34 beside the team. The
  side with more picks has a cyan border. Side by side so a count never looks like a score.
- **Both sides 0:** no numbers, teams at 96, "No picks yet. Be the first." One side 0 shows "0 picked".
- **10 picks or more:** percentages with no "picked" word (it overflowed the box), "14 picks" top right.
- **Closed, not started:** same boxes, "Picks closed" top right, no "Be the first".
- **Live and final:** stacked score rows. Under each team, across the full tile width: "Maya and Dre picked KC" or, on
  the winner of a final, "Maya and Dre got it right" in gold.
- **Countdown:** amber; red (`#fb7185`) in the last 10 minutes.

### Where the mockups differ from the plan's wording

Andrew sees these in the frames; make them decisions when he answers.

- **Top list** is a top **three** strip under the games, not in the column (P13 says top 5, smaller). The column is full,
  and this keeps the QR from moving. Five chips cut even short names.
- **Nothing to pick:** the QR heading reads "Scan to play", not "Scan to pick" (P8), with "Picks open Tuesday" under it.
- **Long names:** each name cut at about 11 characters so "and 3 more" survives.

### Facts and traps

- The planned link (`/go/nfl-pickem?v=<bar>`) makes a denser QR than the app's: 37 modules against 29, about 8 px a
  module at 300 px. It decodes from a full-size screenshot; distance is untested (Phase 10). A shorter link helps.
- Not drawn: a mixed-sport board (proposed title "Pick 'Em", league label on each tile as today), an unknown pick count
  (say nothing about picks) and an unknown score.
- 10 points a right pick is `PICKEM_POINTS_PER_CORRECT_PICK` (`lib/pickemPoints.ts`) and `PICKEM_REWARD_POINTS`
  (`lib/nflPickEm.ts`); use the constants in Phase 5.
- The mockup uses made-up teams' matchups, players and bar.

### Verified

In headless Chromium at 1920×1080: all eight TV frames read by eye where changed, their QR codes decode, no TV text
under 28 px, no page errors, no sideways scroll at 390 px. The Keep/Change controls and Copy button were not clicked.
Not seen on a TV.

### Open questions for Andrew

The choices above.

### Recommended first step

Get his answers and write them into the plan. If he hasn't answered, start Phase 3 (Opus 5.6 / high): privacy test
first.
