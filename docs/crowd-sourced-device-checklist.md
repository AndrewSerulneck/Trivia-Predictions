# Crowd Sourced: device checklist (Phase 12)

## Before you start
- [ ] At least 8 boards imported (one game uses 8; 40 to launch). Without them a lobby opens but a game can't start.
- [ ] `CROWD_SOURCED_REHEARSAL_ENABLED` on in production, public flag off.
- [ ] A **hidden** venue the testers can join: set where they are, or use God Mode.
- [ ] Open `/crowd-sourced` signed in, or scan a lobby's QR. There is no Venue Home button in rehearsal.
- Phones: at least one iPhone and one Android; each in the web browser and in the app.

## Games to play
| Run | Phones | Do this |
|---|---|---|
| A | 2 (1v1) | A whole game. Time it (target 15 minutes) |
| B | 4 (2v2) | A whole game, ideas sent every round |
| C | 10 (5v5) | A whole game. In Closing Time, everyone locks in on the last second |

## On each phone model
- [ ] Join by code, by browser QR scan, and by the app's camera scan
- [ ] Keyboard up: question, clock and box all visible
- [ ] The crowd animation is smooth; the phone doesn't get hot
- [ ] Sound on: plays; on iPhone, note what the silent switch does
- [ ] Buzz on your turn (app)
- [ ] Share picture after a win
- [ ] A crude answer shows others a dash
- [ ] Tutorial cards show once, then never again

## Break it
- [ ] Lock one phone for 30 s mid-turn, then unlock: it catches up
- [ ] Wi-Fi off for the whole table for 30 s: nobody is handed the win
- [ ] Wi-Fi off for 50 s on one phone, then on: it comes back
- [ ] Everyone closes the page for 3 minutes: the game is called off, no points
- [ ] Close the page in a lobby: note whether the dead seat blocks anyone (F11)
- [ ] One player taps Leave mid-game

## After
- [ ] Every answer sent in time was counted
- [ ] Points: 20 for a win, 5 for finishing; the same two teams again pays 0
- [ ] `/admin/crowd-sourced`: wrong verdicts noted, today's AI spend noted
- [ ] Vercel logs: no `[CrowdSourced] cas-exhausted`

## Measure against plan §8
| Per 10-player game | Estimate | Measured |
|---|---|---|
| Length | 15 min | |
| Requests | ~550 | |
| AI checks | ~40 | |
| AI cost | ~$0.004 | |
| Realtime messages | ~2,950 | |
| Server to database round trip | under 100 ms (above that, F3 needs a new phase) | |

Gate to launch: 30 rehearsal games with none stuck and no answer sent in time but lost.

| # | Date | Players | Stuck? | Lost answer? | Notes |
|---|---|---|---|---|---|
| 1 | | | | | |

## Store ratings (checked 2026-12-03; nothing changed)
Only the iOS and Google Play apps load the game. The TV apps don't show it, so Amazon needs nothing.
- **Apple** (App Store Connect → App Information → Age Rating): expect 16+, or 18+ if alcohol counts as frequent. Sources
  disagree on whether it can be saved without creating a new version. If it's greyed out, create the version; a new build
  may then be needed. [Apple forum](https://developer.apple.com/forums/thread/796744)
- **Google Play** (Policy → App content → Content rating → Start new questionnaire): expect Teen or Mature. Google
  requires a new questionnaire when content changes; no source says a new build is needed.
  [Google help](https://support.google.com/googleplay/android-developer/answer/9859655)
- Answer both **before** the public flag goes on.

## Launch (only on Andrew's go)
1. 40 boards, 30 clean rehearsal games, name cleared, both ratings updated.
2. Bump `LEGAL_LAST_UPDATED` (`lib/legalInfo.ts`) in the launch PR.
3. Decide whether the partner manual and partner emails mention the game.
4. Set `NEXT_PUBLIC_CROWD_SOURCED_ENABLED`, redeploy, check live. Rollback: flag off, redeploy.
5. Two weeks later, compare usage and cost with the table above.
