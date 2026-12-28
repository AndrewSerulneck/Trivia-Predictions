# Crowd Sourced — Team Survey Game Plan

**Status (2026-12-28): the answer box can be seen while typing on iPhones, with a simpler typing screen.** Phases 1–3 of
[crowd-sourced-typing-plan.md](crowd-sourced-typing-plan.md) go live with the merge of `fix/crowd-sourced-typing`. Left: Andrew's check on his iPhone.

**Status (2026-12-22, latest): both stores have the corrected answers (Phase 12.1 step 3); 12.1 is done but for the store reviews.**
Apple: iOS 2.0.2 (build 4) pulled, `userGeneratedContent` set to true, resubmitted. Google: new content rating sent for review (US
still Teen, now with "Users Interact"). The GitHub repo stays public (D155). Next: Phase 12's real-phone game.
[Handoff](crowd-sourced-plan_PHASE_12.1_HANDOFF.md).

**Status (2026-12-22, latest): players can report and block each other (Phase 12.1 step 1–2, D154).** Left in 12.1: the two store
answers. [Handoff](crowd-sourced-plan_PHASE_12.1_HANDOFF.md). Phase 12's real-phone checks and the two-week cost check (about
2027-01-05) are also left.

**Status (2026-12-22, earlier): LAUNCHED to everyone on Andrew's word (D153), and new survey answers update the rounds once a day
by themselves (D152).** [Handoff](crowd-sourced-plan_ROUNDS_2026-12-22_HANDOFF.md).

**Status (2026-12-22): rounds refreshed on production from the 1,694 real survey answers so far; 34 play (26 standard, 8 spicy),
cs-1075 off hold.** The public switch is still off. ChatGPT's simulated answers were dropped for good (D150). Next: Phase 12:
Andrew's go to switch the game on, with or without the rehearsal. [Handoff](crowd-sourced-plan_ROUNDS_2026-12-22_HANDOFF.md).

**Status (2026-12-21): asking players inside the game for 10 survey answers is planned in [player-survey-invite-plan.md](player-survey-invite-plan.md)
(replaces D91's "no survey question inside the game" for that pop up only). Nothing built.**

**Status (2026-12-21, S8): `/ask` no longer stops after 10 questions.** It runs to 100 in a row, then offers sharing or more
(D151). Page only, no migration. [Handoff](crowd-sourced-plan_PHASE_S8_HANDOFF.md). Next: Phase 12's rehearsal.

**Status (2026-12-21, latest): 15 questions moved from tranche 2 to tranche 1 (now 55), on production.** The five weak ones stay on
(Andrew likes them) and the paid test (S6.1) is declined for now. Five rounds refreshed with new real answers; still 33 in play.
A folder of 74,100 answers from ChatGPT was **not** used (D150); Andrew to decide. [Handoff](crowd-sourced-plan_PHASE_S6_HANDOFF.md).
Next: Phase 12's rehearsal.

**Status (2026-12-21, later): S6 done.** Tranche 1 is 20% full and at 86 answers a day fills about 2027-01-27, past D94's 4 weeks.
Proposed, awaiting Andrew: about 15 more questions in tranche 1, a paid test capped at $175, five questions off.
[Handoff](crowd-sourced-plan_PHASE_S6_HANDOFF.md). Next: S6.1 on his yes; Phase 12's rehearsal can start now.

**Status (2026-12-21): tranche 1's rounds rebuilt early from 821 answers, matching answers merged, and published: 33 rounds
play, 7 thin ones held back (D147), 9 switched-off ones kept.** [Handoff](crowd-sourced-plan_ROUNDS_2026-12-21_HANDOFF.md). Next: S6.

**Status (2026-12-20): pace, big clock, "Steal", lobby names and switched-off questions planned in [crowd-sourced-pace-and-clarity-plan.md](crowd-sourced-pace-and-clarity-plan.md) (D128–D135). Phase 1 done: a switched-off survey question is never a game round (D131; migration `20261220223430` applied to production, 36 of 44 rounds now play); [handoff](crowd-sourced-pace-and-clarity-plan_PHASE_1_HANDOFF.md). Next: Phase 2.**

**Status (2026-12-20, earlier): typed join codes removed (D127).** The start screen is "Start a game" and the open games here; a lobby
shows only its QR, on phones and on the TV. Removed `CodeScreen.tsx` and `scanLobbyQr`; `LobbyCode.tsx` is now `LobbyQr.tsx`.
No server, database or app-shell change: the code still rides inside the QR's link. Checked at 289 and 390 px with mocked routes
(branch `fix/crowd-sourced-qr-only`).

**Status (2026-12-13): survey "no counts" planned (S7.1–S7.3, D116–D118; §13 "S7"); S7.1 and S7.2 built, not pushed.** Andrew doesn't want `/ask` to
tell anyone how many people gave the same answer ("You're the first to say that", "You and 18 in 100 said that"). After
an answer the whole crowd cheers once and the next question pops in with sparks; nothing else. Branch
`feat/ask-no-counts` (from `main`); S7.1 done: the page, and `/api/ask/answer` stops sending counts
([handoff](crowd-sourced-plan_PHASE_S7.1_HANDOFF.md)); S7.2 done: migration `20261213200512_crowd_survey_answer_no_counts`
written and tested, **not applied** ([handoff](crowd-sourced-plan_PHASE_S7.2_HANDOFF.md)). Next: S7.3 (ship, then apply it).

**Status (2026-12-11): the survey's questions are now in the database (`crowd_survey_questions`, applied to production); the
live site switches to it when [crowd-survey-question-admin-plan.md](crowd-survey-question-admin-plan.md) ships at its Phase 6.
Its Phase 2 is done ([handoff](crowd-survey-question-admin-plan_PHASE_2_HANDOFF.md)); the `/admin` editor is Phases 3–4 (D110–D115).**

**Status (2026-12-05): survey website planned (S0–S6, CR3; §13).** Andrew wants a friendly public survey page, spread
person to person and on Reddit, to collect the answers (D91–D96 replace D9's "no questionnaire page"). Later the same day
(D97–D99): every question is asked until 100 people answer it, in a random order for each person; every answer gets a
fun pop animation; and Andrew reads and edits all 972 questions (S0) before the link goes out. Then (D100): the questions
go out in **tranches**. Tranche 1 is 50 questions, enough for the 40 rounds the game needs to go live; when it fills, those
rounds go into the game and tranche 2 (100 questions) takes over, and so on. Nothing built yet.
**S0 step 0 done** (11 tranches proposed; `crowd-sourced-plan_PHASE_S0_HANDOFF.md`). The 972 questions and this plan are on
`feat/crowd-sourced` (main merged in 2026-12-05), local, not pushed.
**S1 done 2026-12-05 (survey back end):** question file, picker by tranche, `/api/ask` start/answer/next, defences, `/ask`
open on both hosts, privacy line; all behind `CROWD_SURVEY_ENABLED`, which is not set anywhere, so nothing is reachable.
Migration `20261205160000_crowd_survey.sql` **applied to production** and checked (three empty tables the public can't
read). Committed on `feat/crowd-sourced` (built on `feat/crowd-sourced-survey`, then fast-forwarded); not pushed. Decisions D101–D104. Handoff: `docs/crowd-sourced-plan_PHASE_S1_HANDOFF.md`.
**S0 done 2026-12-05:** Andrew made no edits and said the questions are final; sheet checked (D99 met).
**S2 done 2026-12-05:** Andrew chose look A (wine stage) and kept every moment and word (D106, D107).
**S3 done 2026-12-05 (the survey page):** `/ask` built from look A with every moment and word, share button and link
preview picture; checked in a browser against the real routes and SQL; not on a real phone yet. Still behind the switch.
Handoff: `docs/crowd-sourced-plan_PHASE_S3_HANDOFF.md`.
**S4 done 2026-12-05 (admin and into rounds):** desktop admin "Crowd Survey" (tranche progress, rounds ready, link tags,
chains, drop or restore), the survey export, and `crowd-sourced:build -- --survey=<file>` (full tranches only, D108).
Migration `20261205180000_crowd_survey_admin.sql` **applied to production** and checked. Handoff:
`docs/crowd-sourced-plan_PHASE_S4_HANDOFF.md`.
**S3 and S4 are both on `feat/crowd-sourced`** (S4's branch merged 2026-12-05), local, not pushed.
**CR3 done 2026-12-05 (review of S1–S4):** five fixes and one check, all before going live: a bot flood (F28, F29),
rounds lost after a drop (F30), privacy words and the survey key (F31, F32), BotID's price (F33). **CR3.4 done 2026-12-05**
(F31, F32; local commit). Handoff: `docs/crowd-sourced-plan_PHASE_CR3_HANDOFF.md`; CR3.4: `docs/crowd-sourced-plan_PHASE_CR3.4_HANDOFF.md`.
**CR3.1 done 2026-12-05** (F28, F33): at most 2,000 answers and 60 new people a day from one address (D109). No
migration. **BotID Basic added 2026-12-06** on Andrew's yes (free; new arrivals at `/api/ask/start` only). Handoff: `docs/crowd-sourced-plan_PHASE_CR3.1_HANDOFF.md`.
**CR3.2 done 2026-12-05** (F29): drop or restore everyone who arrived in a time window (any tag, no tag or one tag),
counted first; arrivals per hour for the last 48 hours in "Crowd Survey". Migration `20261205200000_crowd_survey_window.sql`
**applied to production** and checked. Handoff: `docs/crowd-sourced-plan_PHASE_CR3.2_HANDOFF.md`.
**CR3.3 done 2026-12-05** (F30): a tranche whose survey rounds are in `boards.json` stays in the build after a drop;
`--write` with `--survey` never removes a survey round unless `--allow-removed`. Script only, no migration. Handoff:
`docs/crowd-sourced-plan_PHASE_CR3.3_HANDOFF.md`.
**S5 (2026-12-05):** sharing kit `docs/crowd-sourced-survey-sharing.md`, bar card `docs/crowd-sourced-survey-kit/`
(`npm run crowd-sourced:qr-card`); **live** at https://hightopchallenge.com/ask (PR #77,
`2caaebcf`, `CROWD_SURVEY_ENABLED=true`). Handoff: `docs/crowd-sourced-plan_PHASE_S5_HANDOFF.md`.
**Next:** Andrew shares the link; S6 two weeks after.
**S2 mockups ready for Andrew (2026-12-05):** https://claude.ai/artifact/8Pda7fSTwq6WAZidw2G9ZZ (private to him; two looks, A wine stage and
B night slate, playable on a phone); source in `docs/crowd-sourced-mockups/survey/project/`. **Approved 2026-12-05:** look A, everything kept
(D106, D107). Handoff: `docs/crowd-sourced-plan_PHASE_S2_HANDOFF.md`.

**Status (2026-12-03): Phases 0, 2–11, 5.1, CR1 and CR1.1–CR1.5 done.** The game can be played start to finish and is wired into the
site, all behind one switch, which is off, so nobody sees anything. All seven migrations (Phases 4, 5, 10, 11 and the
cleanup, D68) are applied and checked on production. The answer judge **passes its grading gate** (5.1), with little to
spare on one mark. No questions loaded yet. Committed locally on `feat/crowd-sourced`, not pushed.
**CR1 (code review) found 10 things to fix**, three of them wrong points (F1, F2, F5), none live. **CR1.1 fixed F1–F4**
and measured what is left of F2 (F13); **CR1.2 fixed F5 and F6** (its migration is applied); **CR1.3 fixed F7 and F8**
(2026-12-02, no migration); **CR1.4 fixed F9 and F10**; **CR1.5 fixed F13** (2026-12-02, no migration; merged into
`feat/crowd-sourced` 2026-12-03). Every CR1 fix is done. Handoffs: `docs/crowd-sourced-plan_PHASE_CR1.5_HANDOFF.md`
(latest), then CR1.3, CR1.2, CR1.4, CR1.1, CR1. Phases 13 and 14 (game nights, built off) and CR2 live on
`feat/crowd-sourced-prize` (batch B).
**Phase 12 started 2026-12-03, part done:** batch A goes to `main` with the public switch off; rehearsal is on for hidden
venues only. Device checklist: `docs/crowd-sourced-device-checklist.md`. Handoff:
`docs/crowd-sourced-plan_PHASE_12_HANDOFF.md`.
**Phases 13 and 14 (game nights, their Prize and Share to social, built off) done 2026-12-01** on `feat/crowd-sourced-prize`,
which holds `feat/crowd-sourced-nights`. Their two migrations are applied (2026-12-02, below). Handoffs: `docs/crowd-sourced-plan_PHASE_14_HANDOFF.md`, then 13.
**Migrations: all applied (2026-12-02).** 13's, 14's and CR2.1's (`20261201150000`, `20261201170000`, `20261202120000`) went to production on
Andrew's word, checked read-only there: four empty tables the public can't read, functions for the server only. Game nights stay off.
**CR2.3 done 2026-12-02** (F19, F27: a quiet room no longer ends the night, and a team whose phones just went quiet is waited for 30 s),
committed on `feat/crowd-sourced-prize`. No migration. Handoff: `docs/crowd-sourced-plan_PHASE_CR2.3_HANDOFF.md`.
**CR2 (code review of 13 and 14) done 2026-12-01:** 14 things (F14–F27), seven of them important: Prizes lost, paid twice, or
won by one person with two phones. None is live, because game nights are off. The fixes are CR2.1–CR2.5; all come
before the prize switch goes on, and none holds up the game's launch. Handoff: `docs/crowd-sourced-plan_PHASE_CR2_HANDOFF.md`.
**CR2.1 done 2026-12-02** (F14, F15, F16, F25: a partner's change, or ending the Prize, no longer costs players their Prize), committed on
`feat/crowd-sourced-prize`; its migration is applied (above). Handoff: `docs/crowd-sourced-plan_PHASE_CR2.1_HANDOFF.md`.
**CR2.4 done 2026-12-02** (F17, F23, F24: a single night's Prize is paid once and ends with its night; one broken night no longer stops the
others, nor partners at other bars), committed on `feat/crowd-sourced-prize`. No migration. Handoff:
`docs/crowd-sourced-plan_PHASE_CR2.4_HANDOFF.md`.
**CR2.2 done 2026-12-02** (F18, F21, F22: only people who answered count, toward a member's games and toward the minimum; a Crowd Sourced
Prize always has a minimum, 6 to start with, 4 at the least), committed on `feat/crowd-sourced-prize`. Its migration
(`20261202140000`) is applied to production. Andrew chose (a) and (b) as recommended (D87, D88). Handoff:
`docs/crowd-sourced-plan_PHASE_CR2.2_HANDOFF.md`.
**CR2.5 done 2026-12-03** (F20, choice (a), D88: one walkout, a dropped game or a late team no longer leaves the bar without a Prize; the best-placed
team that played the whole night is paid), committed on `feat/crowd-sourced-prize`. No migration. **Batch B's fixes are all done.**
Handoff: `docs/crowd-sourced-plan_PHASE_CR2.5_HANDOFF.md`.
**Batch B (13, 14, CR2, CR2.1–CR2.5) goes to `main` 2026-12-05** with game nights and their Prize switched off; batch A
merged as PR #74. CR2.6 is in `docs/CATEGORY_BLITZ_CONTINUOUS_DEFAULT_PLAN.md`.
**Waiting on Andrew:** survey answers (0 of 972 questions answered; 8 to rehearse, 40 to launch), the playtest, and one
new player learning from the cards (§10). Questions, style and scoring come later (D26, D27).
**Phase 15 (the TV) built 2026-12-05** on `feat/crowd-sourced-tv` (Andrew's choices D119–D121: Live Trivia's last 15 minutes of
pre-game stay above Crowd Sourced, risqué questions show on the TV, pick-up games are on the TV unless the lobby turns it off;
numbered D89–D94 on that branch and in its migration's comments, renumbered here because `main` had used D89–D118 for the survey).
Its migration (`20261205130000`) is applied to production (2026-12-05). It was never merged with batch B; it is merged in the
batch of [crowd-sourced-tv-display-plan.md](crowd-sourced-tv-display-plan.md) (its Phase 0, 2026-12-13), which builds the rest
of the TV on it.

## 1. Summary for Andrew

Crowd Sourced is a new game for two teams of 1–5 people at the same bar. Someone opens a lobby, friends join from
the list or by QR and pick a team. Both teams then try to guess the most popular answers to survey questions. It runs on phones,
with no host and no schedule.

- **It's original.** The general idea (two teams guess popular answers) is open to anyone. The name, look, wording,
  sounds, art and survey data here are ours. §4 lists what we never copy.
- **The look:** the board is a **crowd of 100 little people**. A right answer brings people
  running onto the stage. No other game of this kind looks like it.
- **Length:** about 15 minutes: five rounds, then three Closing Time questions.
- **Survey data:** a fun public page at `hightopchallenge.com/ask` collects it (§13): you send it to 10 people, they pass
  it on, and it goes up on Reddit and elsewhere. You can still type in answers you collect yourself. The 972 questions
  are in `data/crowd-sourced/starter-questions.csv` (edit this one) and readable in `docs/crowd-sourced-questions.md`.
  No minimum number of people.
- **Grading:** about 40 AI checks per game, at roughly **$0.004 per game** (OpenAI's Fast tier, D45). Most answers match
  without AI.
- **Points:** almost every game is played for venue points only. The ability to offer a Prize is built, but switched
  off until you want it (Phases 13–14).

**What needs you:** read and edit the questions (S0), approve the survey page's look and animations (S2), send the link to your first 10 and post it (S5), and playtest
with real people (Phase 12).

## 2. Decisions

| # | Decision | Source |
|---|---|---|
| D1 | Name: **Crowd Sourced**. Phase 0's check found nothing blocking (D21) | Andrew, 2026-11-29 |
| D2 | Launch is same bar, any time. Later, this game **and Live Trivia, Speed Trivia, Category Blitz and future games** should be playable both in one bar and across bars (reserved, X1) | Andrew |
| D3 | One mixed question pool, standard and risqué. No partner switch, no levels | Andrew |
| D4 | Players take turns; teammates type suggestions that appear on that player's phone; only that player's answer counts | Andrew |
| D5 | 1–5 players per team | Andrew |
| D6 | Phones first. The TV board is a final phase, off until Andrew says go (it also changes D21 of `docs/fire-tv-app-plan.md`) | Andrew |
| D7 | Games are played for venue points. A Prize can be created, but that ability ships **off** and is turned on only when Andrew says so; even then most games are for points only | Andrew, 2026-11-29 and 2026-11-30 |
| D8 | If Prizes are turned on, one is won only at a scheduled game night, never at a pick-up game | Andrew |
| D9 | Andrew collects all survey answers ~~and sends them in. No questionnaire page or in-game survey is built~~ (**replaced by D91**: a public survey page collects them). Agents never write survey answers | Andrew, 2026-11-29 |
| D10 | Show-derived datasets aren't used (§6). YouGov data isn't used without its written permission | Planning, from the licenses; Andrew chose to collect instead |
| D11 | Grading: our own text matching first, then `gpt-6-luna` through `lib/openai/responses.cjs` | Planning (Andrew asked for a cheap LLM; ChatGPT-first and no-Gemini rules) |
| D12 | A found answer shows its points ("29 points"). The question stands alone on the phone and the TV | Andrew, 2026-12-22 |
| D13 | Originality rules in §4 | Andrew asked not to infringe |
| D14 | A game lasts roughly 15 minutes: five rounds plus three Closing Time questions (§5) | Andrew, 2026-11-29; the split is planning's |
| D15 | Players pick their own teams. No shuffle, and the server never assigns teams | Andrew, 2026-11-29 |
| D16 | No minimum number of respondents per question | Andrew, 2026-11-29 |
| D17 | The final round is **Closing Time**, not "Last Call": a bar-trivia company sells a survey game and holds live LAST CALL marks | Phase 0 research |
| D18 | Points: 20 for a win (both teams on a tie), 5 for finishing, at most 3 paid games per player per day, and only the first game each day against the same opponents pays | Andrew, 2026-11-30 |
| D19 | An 18+ rating for the whole phone app is acceptable | Andrew, 2026-11-30 |
| D20 | The look in the mockups is approved: wine stage, crowd of 100, lime accent `#BEF264`, Regulars (sky, circle) and Walk-Ins (orange, diamond), spotlights as misses, tilting stage for the Swing | Andrew, 2026-11-30 |
| D21 | Name: no exact live game mark or app found; kept. Backups: Popular Crowd, Bar Poll, Ask Around. Not legal advice | Phase 0 research |
| D22 | Andrew rejected the first questions. New list `cs-101`–`cs-200` follows the rules in §6 "What makes a good question". `cs-001`–`cs-100` are retired and never reused | Andrew, 2026-11-30; rules are planning's |
| D23 | Andrew rejected the first tutorial cards (not useful or understandable). Replaced by six cards that each **show** one rule with a worked example; the first is tappable (Phase 9). Players see "round", never "board" | Andrew, 2026-11-30; design is planning's |
| D24 | Andrew asked to start with old Family Feud survey questions. Not done: the show's questions and answers are its content (§4, §6, D10, D13). Instead: 40 original candidates, plainer and quicker, in `docs/crowd-sourced-question-candidates.md`. Andrew picks; kept ones become `cs-201` and up | Andrew asked 2026-11-30; answer is planning's |
| D25 | Details §5 left open, settled in Phase 3: suggestions live outside the game state; when the player who is up leaves, a teammate takes over on the same clock with the same retries; an answer already on the stage can be retried in the Swing too; judging time is never charged to the player; the "AI unavailable" retry covers turns and the Swing only (a retry in Tip-Off or Closing Time would show others' answers); the first-board coin is seeded; a ninth question is drawn only as the tiebreaker | Phase 3 |
| D26 | Questions and their style stay as they are for now; worked on later. Nothing was added from the 40 candidates or dropped | Andrew, 2026-11-30 |
| D27 | Scoring stays (×1 ×1 ×2 ×2 ×3, Closing Time ×2). Judge it in testing and adjust if the game isn't liked | Andrew, 2026-11-30 |
| D28 | Pipeline details settled in Phase 2: running the build with `--write` is the review step; board answer ids are `a1`–`a7` by rank, so they give nothing away; the word list leaves off only unmistakable words and marks doubtful ones `CHECK THIS`; raw answers fill only empty rows | Phase 2 |
| D29 | Live sync: one **private** Realtime channel per game and one per team, listen-only by policy, named by 18 random bytes. Tested on the live project first: a public channel lets any visitor send, so the fallback design isn't needed | Phase 4 |
| D30 | Details settled in Phase 4: the database's clock is the only clock; a quiet phone sends a heartbeat every 20 s (the 45 s rule needs one); `advance` and leaving skip the at-the-bar check because they carry no choice that could help an absent player; typed text is erased a day after a game ends; "seen" follows the account across bars and counts only questions players reached; a join code is looked up only at the player's own bar; a lobby is listed while someone was there in the last 45 s | Phase 4 |
| D31 | The page has its own small shell (same venue presence gate), not `GameLandingExperience`: that wrapper only works with a Venue Home game key, which brings tile art, tutorial cards and an analytics type that Phases 9 and 11 own. Phase 9 moves it inside | Phase 6 |
| D32 | Lobby details settled in Phase 6: no "How to play" until Phase 9; ~~before sitting down a side shows how many are on it, not who~~ (replaced by D133, 2026-12-20: names show before picking); an uneven start takes a second tap; the open games are read every 15 s while looked at, stopping after 5 minutes untouched; a lobby's QR is the fixed public address `/crowd-sourced?code=` and a signed-out scan lands on sign-in without keeping the code | Phase 6 |
| D33 | What counts: the same thing in other words, slang, a misspelling, or a more specific kind or brand of a listed answer. A vaguer or merely related answer, or two answers at once, doesn't | Phase 5; Andrew can change it |
| D34 | Without AI a typo is forgiven only for two swapped letters (words of 6+) or one lost or extra letter (words of 9+), same first letter, never a changed letter or a number. Everything else goes to the AI | Phase 5 |
| D35 | A stored verdict keeps what was typed (lower case), with no player, venue or game; unsafe text is never kept. The privacy page says so | Phase 5 |
| D36 | The $2 daily cap (UTC) lives in the database: money is set aside before each call, and if it can't be counted nothing is asked. `CROWD_SOURCED_AI_JUDGE_OFF` turns the AI off (needs a redeploy). One `llm_usage_logs` row a day | Phase 5 |
| D37 | An AI call has 3 s an attempt and 4.5 s in all. A rate limit or server error is retried once; a timeout isn't, because it may have been billed | Phase 5 |
| D38 | The gate's "false accepts ≤ 1.5%" is the share of pairs where nothing should count (at most 1 of them), the stricter reading. A match on the wrong answer is one too | Phase 5 |
| D39 | D33's grading is fair as a start; tweak it later if needed | Andrew, 2026-11-30 |
| D40 | Privacy page: the Category Blitz claim about Anthropic is removed (no code sends answers there). One short OpenAI line stays, because typed answers go to an outside company | Andrew asked 2026-11-30 whether it needs saying; the wording is Phase 5's |
| D41 | Game screens, settled in Phase 7: a Back button beside the scores (asks before leaving); "You" beside this player's own score; ideas in one row, newest first; with the keyboard up only scores, clock, question, ideas and box stay; a long answer is cut with "…" on a small stage; nothing is sent when the clock hits zero with words typed; no text box opens the keyboard by itself | Phase 7 |
| D42 | Rematch: the first to tap opens a lobby, the others join it on their own side; two taps at once end in the older lobby. No database link between the two games | Phase 7 |
| D43 | The finish screen leaves out the mockup's "Your points" and "Best answer" until Phase 10 has them | Phase 7 |
| D44 | A phone works out its own `me` from the public view (tested equal to the server's); an answer or idea is resent up to three times with the same id; a moment first heard more than 2.5 s late isn't played; hidden answers come out least popular first, and each shown answer carries its `order` | Phase 7 |
| D45 | The judge asks OpenAI for its **Fast tier**: twice the price (about $0.004 a game instead of $0.002), because on the standard tier some answers got no reply in time. Pass marks unchanged | Andrew, 2026-11-30 |
| D46 | The judge asks at temperature 0, so the same text is graded more alike. It doesn't make verdicts certain; the first stored verdict still wins | Phase 5.1 |
| D47 | The word list also reads digits as letters (0, 1, 3, 4, 5, 7) in a word with two letters or more: "d1ck" is blocked; "7 11" and "3d" aren't | Phase 5.1 |
| D48 | Animation, settled in Phase 8: the stage leans during the third miss's result, not when the Swing opens, so nothing moves over an input; the Tip-Off's winner isn't shown until both answers are out; at halftime the crowd wanders; at the finish it goes over to the winners' side in their colour (half each on a tie); a play heard late runs faster so it still ends in time; a tap ends it | Phase 8 |
| D49 | Sound starts off each time the page opens (a rematch keeps the choice), with one toggle beside the round line. Buzzes: whoever is up, and your own side's hits and misses | Phase 8 |
| D50 | The tutorial cards come before a player picks a side, so the lobby doesn't show who is still reading (this replaces that sentence of the old Phase 9 step 2). A host who starts early leaves a reader out | Andrew, 2026-11-30 |
| D51 | Once a player finishes or skips the cards, they never come back on that phone. Kept per player (the account where the phone knows it) in the browser: no database. Another phone shows them once more. Every other game keeps its 24 hours | Andrew, 2026-11-30 |
| D52 | The practice question is made up for the cards: "Your karaoke was awful. What do you blame?" The mockup's was `cs-101`, a real survey question; a test keeps the practice one out of the sheet and the boards. Card 3 says "Teammates send ideas" (the other team can't). Practice answers are short so card 1 fits at 289 px | Phase 9 |
| D53 | "How to play" is on every screen: words before the game, a "?" during it. It shuts when a player is newly asked for an answer. Each first-time hint shows once per player per phone, and isn't used up while the keyboard hides it | Phase 9 |
| D54 | The page is inside `GameLandingExperience`, with Skip beside Next and "Pick your team" on the last card. The card pictures stay in this route's code. The game key and its Venue Home button design exist; the button isn't listed. No play session is recorded until Phase 11 adds the name to the database | Phase 9 |
| D55 | Who was there at the end: anyone gone **or away** (no heartbeat for 45 s) counts as having left and gets nothing, because most people leave by putting the phone down | Phase 10; Andrew can change it |
| D56 | "The same opponents": a game pays unless you were already paid that day for playing **everyone** on the other side. One new face there is enough, **if they answered at least once** (CR1.2): a game is unpaid when someone opposite was already met and nobody new there answered. Only games that paid you count, also toward the three a day | Phase 10; Andrew can change it |
| D57 | A player is an account: the limit and the opponents follow it across bars, and the day is the date at the bar where they sat when the game **ended**, so a late payment changes nothing | Phase 10 |
| D58 | Every seat of a finished game gets a ledger row, paid or not (`left`, `no_round`, `daily_limit`, `same_opponents`). Career stats and leaderboards read only that table. A player who left counts a game, not a win | Phase 10 |
| D59 | What a player earned is private: not on the channel, read once by each phone at the end (three tries at most). "Best answer" is the most popular answer anyone found, first finder wins | Phase 10 |
| D60 | Added, not in the plan: the Today/Week/Month/Year leaderboards count these points. They add up each game's own table, so the points would have been missing there. Nothing is read while the game is off | Phase 10 |
| D61 | Activity: one "You won Crowd Sourced. +20 pts." notification per paid player, marked as already pushed (no phone alert: they're looking at the screen). Nothing for an unpaid game | Phase 10 |
| D62 | Share: winners only, and only when a round was played. The picture shows the team's score, in the game's wine colours, without a themed frame | Phase 10 |
| D63 | The Venue Home button comes right after Category Blitz and shows only with the public flag on. Rehearsal shows no button: testers open `/crowd-sourced` or scan a lobby's QR. Nothing is preloaded for it and Venue Home asks for nothing more | Phase 11 |
| D64 | All new public wording (rules, support, privacy, delete-account, FAQ, `/info`) follows the flag; D40's OpenAI line stays ungated. Rules: venue points only, doesn't count toward any prize, answers matched by software including AI | Phase 11 |
| D65 | **Removed 2026-12-11 (admin simplification D8; the judge and verdict reuse are unchanged).** Admin panel: switches, today's AI spend, counts, and the last 200 verdicts that still decide something. A verdict can be changed; it applies from the next time that answer is judged, and nothing already played changes. Crude answers can't be changed. Not on the mobile admin | Phase 11 |
| D66 | The `/info` picture is tutorial card 1 with its practice question (marked Practice), so no survey result is made up for an ad. Swap it for a real round after launch if wanted. **Swapped 2026-12-22 (Andrew): now a turn in a round, still on the practice question (`/info` plan D17)** | Phase 11 |
| D67 | Not added, because nothing would use them: an `AppBar` / `GameChrome` entry (the game has its own bar), a leaderboard filter (as Squares), a won/lost outcome in play analytics (no game sends one) | Phase 11 |
| D68 | What players typed is erased a day after anyone was last there, at every bar, by one database call (`crowd_sourced_cleanup`) at the start of the existing hourly `signup-sweep` cron: no new cron, `vercel.json` untouched. It also closes unfinished games nobody has been in for a day; they pay nobody. Not behind the game's switch: typed text must go even if the game is turned off. Privacy page: "within two days" | Andrew, 2026-11-30 |
| D69 | Settled in CR1.1: a game nobody has moved on for two minutes is called off and pays nobody (Andrew's OK). `unattendedAfterMs` is 5 s counted after the phase's own grace, **not the 15 s CR1 proposed**: at 15 s, simulated bar-wide drops of 25–40 s still gave the game away up to 5% of the time. A level Tip-Off goes to the answer that *arrived* first, and a retry gets back the clock the player had when they answered, however long saving took | CR1.1, 2026-12-01 |
| D70 | How a game night goes (§9): the server pairs the teams, seeded, with the fewest repeat meetings possible. Three games each; an odd number of teams means one sits out a round (never the same one twice running) and, at the end, one plays an **extra game that counts only for the team that needed it** (three games each is impossible for an odd number). It goes to whoever repeats least, then to the leader, who has the least reason to let the other team score. Three teams take five games, five or more at most four | Phase 13; Andrew can change it |
| D71 | Rounds go together: nobody starts the next until every table is done, then 45 s of standings. ~~A night lasts at most 90 minutes: no round starts after that, and one being played is finished~~ **90-minute limit replaced by D138 (2026-12-20):** a night plays until it's done | Phase 13; Andrew can change it |
| D72 | A team whose opponents walk out gets its average from its other games, if that is more than it had. A team that walks out keeps what it had. A game both left counts as it stood. A replay would hold up the whole room | Phase 13; Andrew can change it |
| D73 | Late: a new team may be made until round 3 starts and is owed one game fewer for each round it missed. A player may join a team at any time and plays from its next game. After a first game nobody changes teams. A player unseen for 3 minutes, or in another game, gets no seat that round | Phase 13 |
| D74 | ~~Team names come from a fixed list of twelve (Corner Booth, Dartboard, …), given by the server.~~ (replaced by D144: that name is only the default until the team names itself) In a game the sides ~~are still Regulars and Walk-Ins~~ carry the night teams' names (D144, pace plan Phase 8); "You play Dartboard" shows for 1.5 s first | Phase 13 |
| D75 | Tables in the same round, and the same room in a later one, get different questions as far as the pool allows, because people can hear each other. A round of n games uses 8n or 9n | Phase 13 |
| D76 | Built off: with either switch off the game type doesn't exist for partners, no request is made and no table read. Partners never see it on rehearsal alone. If the prize switch goes off during a night, players can't go on with it and the server can still end it | Phase 13 |
| D77 | No Venue Home tile for it, no "Remind me", no admin panel: Phase 14 or later, if wanted. "Crowd Sourced starts soon" goes to the `games` phones 30 minutes before, once an evening | Phase 13 |
| D78 | Who collects a Prize: ~~the winning team must have played all three games to the end~~ **replaced by D88 (CR2.5):** the best-placed team that played all its 3 games, finished at least 2 and walked out of none; level teams together. A member needs two of its games, and someone who left the night needs all three. Over the partner's maximum, most games answered first, then the earliest to sit down (D87); two tied teams take turns | Phase 14; changed by Andrew's choice (a), 2026-12-02 |
| D79 | A Prize is pinned to exactly one night, with 1 to 10 winners (5 to start). Minimum players counts everyone with a seat in a game that counted (**replaced by D87**). A single night's Prize is spent by that night, won or not | Phase 14; Andrew can change it |
| D80 | Finished nights are paid by the existing 5-minute cron, at most 20 a run, each stamped once every award has answered. The cycle is the night's start, the quota the partner's maximum, held by `award_cycle_winner` | Phase 14 |
| D81 | Changing or cancelling a night warns first if it ends the Prize, pays what is owed before anything is written, and retires the Prize. It is refused while that night is being played, if it would end the Prize. A new time or title keeps it | Phase 14 |
| D82 | Results: a night is one game. Its card names the winning team; its standings list each player with their team's place and total. No breakdown. A cancelled night, or one nobody came to, isn't listed | Phase 14 |
| D84 | Between rounds, a team owed a game ends the night when it has been missing two minutes **from when somebody first saw it missing**, and only time somebody watched counts: a gap with no request for 2 min 45 (the wait plus "away") starts the count again. One team really gone now ends the night after about 2 min 50 instead of 2 min | CR2.3; Andrew's OK 2026-12-02 |
| D85 | A round that is due waits up to 30 s, once, for a team owed a game whose phones all went quiet in the last 3 minutes (locked, or at the bar), and starts the moment it is back. Not for a team that tapped Leave, is in another game, or was gone longer; not past the end of the evening; only when two other teams can play. The lobby counts down to the new time; no new words | CR2.3; Andrew's OK 2026-12-02 |
| D86 | A single night's Prize ends with its night: once an hour the cron retires one whose night was cancelled, is gone, or ended more than an hour ago, provided no night of it is unfinished or unpaid. Retired, never given a winner. A night moved later keeps it. The Prize wizard no longer offers a single night that has begun | CR2.4 (F24), on Andrew's OK 2026-12-02 |
| D83 | Share to social: only a scheduled night is promoted, so no standing line. Partners read "Some questions are risqué." where they set the maximum | Phase 14 |
| D87 | Only people who answered count. A member's games are those they answered in at least once (an extra game for their team doesn't count); the minimum compares with how many different people answered in any of the night's games, read from the games' summaries, so a deleted account still counts. Over the maximum: most games answered first, then the earliest seat. **A Crowd Sourced Prize always has a minimum:** 6 to start with, 4 at the least (two a side); no "No minimum" | CR2.2, choice (b): Andrew, 2026-12-02 |
| D88 | Choice (a): the winning team gets the Prize if it finished two of its three games and walked out of none; if it can't, the best-placed team that can (built in CR2.5) | Andrew, 2026-12-02 |
| D89 | Question *ideas* may come from a public list (`shawncrobinson/osu-cs361-w22-ffqa-service` `questions.jsonl`, the scraped ProtoQA questions). 673 are reworded in our own words; 199 keep the original's better wording, with capitals, spelling and punctuation cleaned up (Andrew, same day: "you went a little too far rewording everything"). Answers come only from Andrew's own survey; the list's answers and counts are never used. 872 added as cs-201–cs-1072 (real people, religion, politics, dated and show-specific ones dropped) | Andrew, 2026-12-03 |
| D90 | "Name something" is allowed again. It is an everyday phrase, not a brand name, so the originality test no longer bans it. 339 questions use their original "Name something…" wording again: 33 of the kept-original ones (D89) and 306 more that were reworded. About 67 plain ones ("Name something blue") stay reworded, per D22 rule 1. The other show words in §4 stay banned | Andrew, 2026-12-03 |
| D91 | A public survey website collects the answers: friendly, fun, phone first. Andrew sends it to 10 people, asks each to pass it on, and posts it on Reddit and elsewhere (§13). Replaces D9's "no questionnaire page". Still no survey question inside the game; agents still never write answers | Andrew, 2026-12-05 |
| D92 | One link for everyone, spicy questions included, after a one-tap "I'm 18 or older". Skip on every question | Andrew, 2026-12-05 |
| D93 | After answering a question, a person sees only how many gave **their** answer so far ("You and 18 in 100 said that"). Never the list of answers, so the game isn't given away, and nothing about others before they answer | Andrew, 2026-12-05 |
| D94 | Free sharing first. 14 days after the link goes out, if at the pace so far tranche 1 wouldn't be full within 4 weeks of launch (a default Andrew can change; was "fewer than 40 rounds", then "every question within 3 months" (D97), now tranche 1 (D100)), an agent proposes a paid panel (e.g. Prolific) with a dollar cap and waits for Andrew's yes (S6) | Andrew, 2026-12-05 |
| D95 | The spreadsheet stays the one list of questions, for the survey and the game. A new `ask` column (blank = ask it, `no` = don't). Andrew edits; an agent publishes it. No admin editor | Andrew, 2026-12-05 |
| D96 | Defaults Andrew can change: the page is `/ask` on `hightopchallenge.com`, open signed out; 10 questions a sitting, ~~then "10 more?"~~ (D151: the next 10 follow by themselves, up to 100); at most 3 spicy in 10 and never the first; each answer saved as it's given; a question stops being asked at 100 people; ~~questions nearest 50 people go first, then sheet order~~ (replaced by D97); no account, name, email or raw IP kept; its own switch `CROWD_SURVEY_ENABLED`, separate from the game's. The page says it's for a bar game by Hightop Challenge but doesn't name the unreleased game | Planning, 2026-12-05 |
| D97 | Every question in the sheet (except `ask = no`) is asked until 100 people have answered it ("I'd like to get answers to every question"). Each person gets the questions in a **random order** ("I don't want everyone to get the questions in the same order"), tilted toward questions with fewer answers. ~~All of them fill at about the same pace~~: since D100, the random order is within the open tranche. Cost: about 97,000 answers in all (972 × 100); S6 reports the pace | Andrew, 2026-12-05 |
| D98 | Every answer gets a fun pop moment as a reward, so people keep going: the answer pops, little figures jump up for everyone who said the same thing, the number counts up, progress dots pop, and every 10 answers ends in a bigger celebration. Short (never slows the next question), tap to skip, light vibration where the phone supports it, Reduce Motion gets fades | Andrew, 2026-12-05 |
| D99 | Andrew sees and edits every question before the link goes out (S0); S5 waits for his "questions are final". Until then rows can be deleted freely, since nothing has answers; after launch, mark `no` instead (D95) | Andrew, 2026-12-05 |
| D100 | **Tranches** ("ask the questions in tranches so that we get batches of usable survey data for the game to go live, and then it keeps growing from there"). A `tranche` column in the sheet (1, 2, 3…). Tranche 1 = **50 questions** (the 40 rounds the launch gate needs plus 10 spare in case some answers come out too scattered), about 35 standard and 15 spicy (games draw about half spicy, but no more than 3 in 10 a person can be spicy, so 30% fills both at the same pace). Later tranches: **100 questions** each, a spread of topics. The survey asks only the open tranche, still in a random order for each person, weighted to fewer answers (D97). The next tranche opens to everyone when the current one has 90% of its answers, so the last stragglers don't slow things down; before that, a person who has done every open question gets the next tranche's, so nobody runs out. When a tranche is full, its rounds go into the game (S4's routine) and the game grows. S0's agent proposes the tranches; Andrew changes any number. Blank = the last tranche | Andrew, 2026-12-05; sizes and the 90% are planning defaults he can change |
| D101 | Rate limits by address, looser than the plan's first draft because a bar's guests scanning one QR card share its Wi-Fi: **new people** 10 a minute and ~~150~~ 60 a day (D109) per address; **"10 more"** 20 a minute. ~~**No address limit on answers**~~ (replaced by D109): one person is held to 1.5 s between answers, 30 a minute and 200 a day inside the answer's own database call, so an address tops out at 150 × 200 answers a day without a limiter write on every answer (a third fewer writes) | S1, planning default Andrew can change |
| D102 | A refused answer (too soon after the question, too soon after the last answer, or the hidden bot field filled) gets a plain `{ ok: true }` with **no counts**: a bot learns nothing, and counts are never given without a saved answer, so nobody can probe what others said. A repeat answer returns the counts of the person's **first** answer, never of the new text | S1 |
| D103 | The questions served in a sitting travel as a signed token (`sitting`), not a database row: serving costs no write. It names the questions and when they were served, is signed for that one person, and lasts 24 hours | S1 |
| D104 | While two tranches are open (the lower one past 90%), the lower one's questions take up to 5 places in each sitting, first, so its last answers come in while the next one starts; otherwise the next tranche's questions would crowd them out and it would never fill. A sitting is chosen first and ordered after (a standard question first), so a tranche whose last questions are all spicy still gets asked | S1 |
| D105 | Survey welcome words: headline "Type the first thing that pops into your head!", sub-line "Help build our next game by answering survey questions." (replace "What would most people say?" and "Quick questions for a bar game by Hightop Challenge. No sign-up."). The headline also goes on the link preview picture and the bar QR card | Andrew, 2026-12-05 |
| D106 | Survey page look: **A, wine stage** (the game's look: wine background, crowd of little people, lime `#BEF264`). Look B (night slate) stays in the mockup for reference only; S3 builds A | Andrew, 2026-12-05 |
| D107 | Survey answer moments and words kept exactly as in the S2 mockup ("keep everything"). Moments: common (matching figures jump in lime, number counts up), rare (≤ 3 in 100: spotlight, rest dimmed), first (burst, "First!"), skip (shrug), every 10 (burst of figures into the end screen), 25/50/100 (big number with a ring; "50 answers." on the end screen). Words: "I'm 18 or older" · "You and 31 in 100 said that" · "You and only 2 in 100 said that" · "First!" / "You're the first to say that" · "Skipped." · "10 done." · "Send it to 3 friends. See if they agree." · "Send it to friends" · "10 more" · "You've answered them all." · "Back soon." · "Couldn't save. Try again." Under 20 answers to a question: "You and 3 others so far"; from 20, scaled to "in 100". Link preview and QR card use the page headline (D105). Timings as the mockup: 0.7 s per answer, tap skips, next box ready at once; Reduce Motion gets fades and the number only | Andrew, 2026-12-05 |
| D108 | Survey answers go into rounds only for **full** tranches (every question at 100). The open tranche's part-answered questions would otherwise become rounds from a handful of people. `--tranches=1,2` names tranches to take early (e.g. for a rehearsal) | S4, planning default Andrew can change |
| D109 | Rate limits by address, tightened after CR3 (F28): **answers and skips 2,000 a day** per address (a busy bar's Wi-Fi: 40 people × 50), **new people 60 a day** (was 150); 10 a minute and "10 more" 20 a minute unchanged. One address can add at most 40% of tranche 1 a day, not 30,000 answers. Costs one more limiter write per answer, deleted within about a day | CR3.1; Andrew's go 2026-12-05 |
| D110 | The database holds the survey's questions (`crowd_survey_questions`, applied 2026-12-11), edited in `/admin` with no deploy; the CSV becomes a copy for the build. Editor not built yet (`crowd-survey-question-admin-plan.md`) | Andrew, 2026-12-11 |
| D111 | Rewording a question keeps its answers | Andrew, 2026-12-11 |
| D112 | Deleting a question removes it and its survey answers permanently; On/Off hides one without deleting | Andrew, 2026-12-11 |
| D113 | Andrew's 2026-12-11 sheet edits (25 reworded, 29 switched off) ship on their own first | Andrew, 2026-12-11 |
| D114 | The question editor is desktop admin only, beside the Crowd Survey panel | Planning default, 2026-12-11 |
| D115 | Editable: question, topic, style, tranche, On/Off. Ids are never typed or reused | Planning default, 2026-12-11 |
| D116 | **No counts on the survey page.** After answering, a person never learns how many people answered a question or gave their answer: no "First!", "You're the first to say that", "You and 18 in 100 said that" or "You and 3 others so far", and no crowd that lights up to show it. The server sends no counts at all. Replaces D93's "sees the share that gave theirs" and D107's count words and the common / rare / first moments | Andrew, 2026-12-13 |
| D117 | **After each answer:** the whole crowd cheers once (every figure jumps in lime, the same every time, then back to normal) and the next question pops in with a quick spark burst. The typed answer is not shown back. After a Skip: the crowd shrugs (as now) and the next question pops in without sparks | Andrew, 2026-12-13 (chose the recommended options) |
| D118 | Rewards that count only the person's own answers stay: the burst every 10 ("10 done."), and 25 / 50 / 100 answers | Andrew, 2026-12-13 |
| D119 | The TV shows the game's **public view** and players' names, nothing more, **risqué questions included**, as on the phones. No partner switch for it | Andrew, 2026-12-05 ("Show everything") |
| D120 | **Show on TV** is on for every pick-up game unless whoever opened the lobby turns it off, there and only there (once the game starts it stays as it is). A game night is always on the TV | Andrew, 2026-12-05 ("On unless turned off") |
| D121 | **TV order:** Live Trivia (live, incl. final standings) > its pre-game's last 15 minutes > Crowd Sourced (a game night, then the oldest started pick-up game that somebody in it was heard from in the last 45 s; a finished one keeps the screen 60 s for its result, a called-off one never shows) > Category Blitz > Snatchphrase (placed 2026-12-13 by `crowd-sourced-tv-display-plan.md` Phase 0) > the pre-game's earlier 45 minutes > Squares > Bracket > idle. Crowd Sourced isn't read at all while one of the two above it is on | Andrew, 2026-12-05 ("After pre-game"); details Phase 15 |
| D122 | The TV plays the crowd's moments as the phones do, but only the people move: no sound, haptics, or phone screen cues. Each is claimed through the display's effects gate (`cs:<gameId>:<moment>`), so a poll or a reload never replays it, and none plays while the display's effects tier is off. The crowd engine is the game's board, not an effect, so it is the one canvas besides `FxCanvas`; it is loaded by the TV only when a game is on (`next/dynamic`). The stage twinkles stay off this mode. The win confetti is the display's own `shower` | Phase 15 |
| D123 | The TV asks every 2 s during a game and every 4 s at halftime, on a result and on a night; the clock counts down on the TV from the game's deadline. No "We're live" takeover for Crowd Sourced (it names Live Trivia and Category Blitz only) | Phase 15 |
| D124 | A game night on the TV is its teams, players and totals (waiting, each round, between rounds, the winners), never one table's game. A night called off, or that nobody came to, isn't shown. Only with the prize switch (D76) | Phase 15 |
| D125 | Survey questions and topics may use any words. The word check ("Question uses another show's words") is gone from the admin and the sheet: it was too broad and blocked ordinary questions. The §4 words still may not appear in our game's own code and copy | Andrew, 2026-12-19 |
| D126 | **The tutorial is five cards in Andrew's own words** (pinned word for word by a test), replacing Phase 9's six: the Tip-Off card is gone (the game's own Tip-Off screen explains it; "How to play" shows these same five cards). The practice question is "Name a pizza topping." (replaces D52's karaoke one). Cards 2–5 have new pictures that play on a loop: typing or tapping a teammate's idea; three wrong guesses putting out three lights; the round's points crossing to the other team; each team's best answer doubled. He asked for the word "steal" on card 4: the one exception to §4, allowed by the contract test for that sentence only | Andrew, 2026-12-20 |
| D127 | No typed codes. "Have a code?" and its screen are gone, and no phone or TV shows a game's letters: the open games here are listed, and friends scan the QR ("Scan to join"). The code still lives inside the QR's link (`?code=`). The app's scanner for a lobby QR went with the screen; the phone's camera reads it | Andrew, 2026-12-20: "Why would someone have a code?" |
| D128 | **"Steal" replaces "the Swing"** on every screen, tutorial card, TV and store text. "steal" leaves the §4 banned list; every other banned word stays. Internal ids (`swing`, `swing_result`, `swingResult`) keep their names, as Group Games did. Andrew chose this knowing it moves the game closer to the show; counsel may want to look before public launch | Andrew, 2026-12-20 ([pace plan](crowd-sourced-pace-and-clarity-plan.md)) |
| D129 | **Every answer clock is 60 s:** `tipOff`, `turn`, `swing`, `closing` | Andrew, 2026-12-20 ([pace plan](crowd-sourced-pace-and-clarity-plan.md)) |
| D130 | **Reveals stay up longer:** `boardReveal` 20 s, `closingReveal` 15 s | Andrew, 2026-12-20 ([pace plan](crowd-sourced-pace-and-clarity-plan.md)) |
| D131 | **A switched-off survey question is never a game round.** `crowd_survey_questions.ask = false` is the one switch, read when a game or night picks its rounds; switching it back on restores the round. A round whose question was deleted (D112) or never was a survey question still plays | Andrew, 2026-12-20 ([pace plan](crowd-sourced-pace-and-clarity-plan.md)) |
| D132 | **The clock is big and centred** on phone and TV (look chosen in Phase 3) | Andrew, 2026-12-20 ([pace plan](crowd-sourced-pace-and-clarity-plan.md)) |
| D133 | **A player who opens a game sees who is on each side before picking one.** Replaces D32's "before sitting down a side shows how many are on it, not who". Names only (the same ones the seated lobby and the TV show, D119), only to players the lobbies read already serves (this bar, presence-checked) | Andrew, 2026-12-20 ([pace plan](crowd-sourced-pace-and-clarity-plan.md)) |
| D134 | **Tip-Off line:** "The more popular answer plays" → "The player who gives the more popular answer plays first" (Andrew's words, "player" confirmed), everywhere that line appears | Andrew, 2026-12-20 ([pace plan](crowd-sourced-pace-and-clarity-plan.md)) |
| D135 | **The Steal is spelled out at every step:** players are told before it (the misses count down to it), during it and after it (stolen or kept), on phone and TV. **Every Steal line says "points" and which team gets them.** The stealing team's line is Andrew's: **"One answer steals all [N] points for your team!"** | Andrew, 2026-12-20 ([pace plan](crowd-sourced-pace-and-clarity-plan.md)) |
| D136 | **Phone clock: look A** (large ring, number centred under the question; the score bar loses its clock) | Andrew, 2026-12-20 ([pace plan](crowd-sourced-pace-and-clarity-plan.md) Phase 3) |
| D137 | **TV clock: look A** (large ring centred over the stage; the bottom ring goes) | Andrew, 2026-12-20 ([pace plan](crowd-sourced-pace-and-clarity-plan.md) Phase 3) |
| D138 | **A game night plays until it's finished:** no time limit on starting the next round (replaces D71's 90 minutes). It ends when every team has played its games, when a team owed a game is missing between rounds (`noShowMs`, D84), or when nobody in it has been heard from for 15 minutes between rounds (`quietEndMs`; what ends a night everyone left, since the Prize sweep marks nobody present) | Andrew, 2026-12-20 ([pace plan](crowd-sourced-pace-and-clarity-plan.md) Phase 2b; 15 min was the plan's figure) |
| D139 | **The owner's calendar blocks 3 hours** for a night (`windowMinutes` 180, was 90): no other game at that bar in that time. The owner sees "up to 3 hours". `ends_at` is that block's end; it stops nothing, and the Prize sweep looks at a night still open 30 min after it | Andrew, 2026-12-20 ([pace plan](crowd-sourced-pace-and-clarity-plan.md) Phase 2b) |
| D140 | **A game night in play keeps the TV** past its 3 hours, above Live Trivia and its last 15 minutes, on Auto and the Crowd Sourced channel only ([TV channels plan](tv-channels-plan.md) C13, 2026-12-25; was: Auto and picked screens); a game scheduled after it shows once the night ends. Read under Live Trivia only for the Crowd Sourced channel and an Auto TV already showing the night (`keep=night`): a TV switched on during that overlap shows Live Trivia | Andrew, 2026-12-20 ([pace plan](crowd-sourced-pace-and-clarity-plan.md) Phase 2b) |
| D141 | **A team alone waits an hour:** a night whose first round hasn't started 60 minutes after its scheduled start (`firstRoundWithinMinutes`) is called off as nobody came (`no_show`), unless two teams are there by then | Andrew, 2026-12-20: "60 minutes is fine" |
| D142 | **A whole team that walks away forfeits after 75 s** (`forfeitAfterMs`, was 45 s), so a bar-wide Wi-Fi drop inside a 60 s clock doesn't hand the game to the first phone back | Andrew, 2026-12-20: "keep the 75 second forfeit" |
| D143 | **A phone never names a team in the game's lines:** it says "your team" and "the other team". The TV, seen by both teams, uses each team's name | Andrew, 2026-12-20 ([pace plan](crowd-sourced-pace-and-clarity-plan.md) Phase 7a) |
| D144 | **The first player to join a team is asked to name it**, and every screen (phone, TV, Results) then shows that name. Pick-up games and game nights. Replaces the fixed list of team names (§5 Setup, D74). Internal ids stay | Andrew, 2026-12-20 ([pace plan](crowd-sourced-pace-and-clarity-plan.md) Phase 7a) |
| D145 | **Team naming rules:** the box opens filled with today's name; 1–16 characters; letters, numbers, spaces and `' & - !`; checked by the game's word list and the username blocklist (no AI call); not the other team's name; only the player who named it can change it, until the start; it stays if they leave; a Rematch box opens filled with the last name; erased with the game's other typed text a day after it ends (D30). A team never named passes the box to its next player if its first one goes | Andrew, 2026-12-20 ([pace plan](crowd-sourced-pace-and-clarity-plan.md) Phase 7a) |
| D146 | The phone lobby never shows the join QR unasked. It opens on a "QR for friends" button; the QR shows only when tapped, with "Hide QR" (`LobbyQr.tsx`). The old QR that opened by itself for a player alone in a new lobby, under "Scan to join", read as a QR for them to scan. The TV lobby's QR is unchanged | Andrew, 2026-12-20 (numbered D136 on `main` and D126 on the pace branch; renumbered at the Ship merge, 2026-12-21): "a user would never scan their own phone to join a game they are already playing" |
| D147 | **Thin rounds are held back:** a round where fewer than 3 answers were each given by 2 or more people stays out of the game. Mark it `"hold": true` in `groupings.json`; remove the mark when more people agree. Held 2026-12-21: cs-110, cs-126, cs-132, cs-142, cs-163, cs-1075, cs-1076 | Andrew, 2026-12-21 ("publish the rounds", on the recommendation of 33 of 40) |
| D148 | **`boards.json` and `groupings.json` are never committed** while this repository is public: they hold the hidden answers. Both are in `.gitignore`; the database has the live rounds | Agent, 2026-12-21; Andrew can change it |
| D149 | **15 questions moved to tranche 1:** cs-122, 128, 134, 147, 152, 160, 267, 273, 308, 339, 366, 389, 414, 635, 851. All are on hold (D147) until enough people answer. cs-110, 126, 132, 142 and 163 stay asked. No paid test yet | Andrew, 2026-12-21 (the 15 were picked by the agent) |
| D150 | **`~/Downloads/question-responses` (741 files, 100 answers each) isn't used:** it was downloaded from chatgpt.com and doesn't look like survey answers. Players are told "We asked N people", so D9 and §6 rule it out unless Andrew shows it came from real people or changes what the game says. Andrew (2026-12-21): real people answered, multiple choice plus a write-in. The files don't fit that: no answer was given by only one person, and the counts vary less than chance allows ([S6 handoff](crowd-sourced-plan_PHASE_S6_HANDOFF.md)). **Closed 2026-12-22:** a second copy, `question-responses-street-survey`, matches row for row a ChatGPT download whose `data_origin` column says "simulated" on all 74,100 rows. Never import any of these folders | Andrew, 2026-12-22 ("go live with the real answers and forget this recent batch") |
| D151 | **100 questions in a row before the share screen** (was 10). The server still picks 10 at a time, so D96, D100 and D104 hold; the page fetches the next 10 by itself. The dots show the current ten and the label reads "Question 12", never "of 100". Skips count toward the 100. The burst still plays every 10. Button: "Answer more questions!" | Andrew, 2026-12-21 (100, then share or continue); the rest is the agent's default |
| D152 | **New survey answers update the rounds once a day, by themselves.** The hourly `signup-sweep` cron does it at 10:00 UTC (no cron of its own). A new wording counts for a listed answer when the game's own AI judge accepts it as that answer, and is judged once ever. One it can't place is only counted in the total and waits for a person: a new answer is never shown unread. A held round joins when it meets D147. A round never leaves by itself; to keep one out for good, switch its question off (D131). A reworded question waits for a by-hand import | Andrew, 2026-12-22 ("make the survey answers update the game automatically"); the rules are the agent's |
| D153 | **Launched everywhere, website and apps, on 2026-12-22**, ahead of the Phase 12 gate (35 rounds, not 40; no rehearsal games) and before the store rating answers are corrected. He was told that both stores have "players see each other's text" as No, that Apple expects report and block tools the game lacks, and that iOS 2.0.2 is in review | Andrew, 2026-12-22 ("let's go live with the game", then "Everywhere now" over website first) |
| D154 | **Report and block.** A flag in the lobby and game headers: pick a player, then Report or Block. A block hides that player's name, team name and everything they type, from the blocker only, in this and later games at any bar; the other isn't told. A report is saved once per game and pair (20 a day), emailed to support, kept 90 days, and deleted with either player's account. **No admin page** (he adds those when he asks). Same day: "Creepy Uncle" stays in cs-786, because funny answers are wanted: reject only non-answers and truly offensive ones | Andrew, 2026-12-22 ("add the report and block feature for the app store"; "we like funny answers"); details are the agent's |
| D155 | **The GitHub repo stays public.** Private would bill Actions, now free: about 3,700 minutes a month, on runners half the size (2 CPU, 8 GB), so an estimated $10 to $35 a month ($4 to $16 without the repeat CI run on `main`), and with no payment card the nightly question jobs would stop once the allowance is used. So D148 still holds: never commit the rounds files | Andrew, 2026-12-22 ("Keep it public") |

## 3. Phases

Models are Claude's. "Branch" for all phases through 12: `feat/crowd-sourced`, cut from `main`.

| Phase | What | Who | Model / effort | Why this model | Needs |
|---|---|---|---|---|---|
| 0 | Name and store-rating check; mockups of every screen | Agent, then Andrew | Opus 5.5 / high | The look spans every screen and later phases build from it | Nothing |
| 1 | **Removed** (D9), then replaced by the survey website S1–S6 (D91). The number is kept so the others don't shift | – | – | – | – |
| 2 | Content pipeline: Andrew's sheet → playable boards | Agent | Sonnet 5.5 / medium | Well-specified scripts and tests, no database | Nothing |
| 3 | Rules engine, pure code and tests | Agent | Opus 5.5 / high | Every later phase trusts it | Nothing |
| 4 | Database, board import, live sync, API | Agent | Opus 5.5 / high | Migration, concurrency, security | 2, 3 |
| 5 | Answer judge | Agent | Sonnet 5.5 / high | Well-specified, existing transport. High because a wrong verdict decides games | 2, 4 |
| 5.1 | Judge passes its gate: replies in time, masked crude words caught (done) | Agent | Sonnet 5.5 / high | Small, measured against a fixed gate. High because a wrong verdict decides games | 5 |
| 6 | Lobby and teams | Agent | Sonnet 5.5 / medium | Well-specified UI | 4 |
| 7 | Game screens | Agent | Opus 5.5 / high | Live client, reconnects, many states | 5, 6 |
| 8 | Crowd animation, transitions, sound, haptics | Agent | Opus 5.5 / high | New shared animation engine on cheap phones | 7 |
| 9 | Tutorial and rules | Agent | Sonnet 5.5 / medium | Copy and UI on an existing layout | 7 (art from 8) |
| 10 | Venue points, stats, account deletion | Agent | Opus 5.5 / high | Points, migration, deletion | 7 |
| 11 | Venue Home, analytics, privacy, info page, flag | Agent | Opus 5.5 / high | Wiring into existing registries, plus a production migration for play analytics (D54) | 8, 9, 10 |
| CR1 | Code review of Phases 2–11 (done 2026-11-30) | Agent | Opus 5.5 / high | Auth, points, concurrency | 11 |
| CR1.1 | Nobody wins a game they came back to, or one the Wi-Fi ended; answers sent in time count (F1–F4). **Done 2026-12-01** | Agent | Opus 5.5 / high | Shared engine; decides who is paid | CR1 |
| CR1.2 | Same-opponents rule can't be dodged; unpaid games get paid (F5, F6). **Done 2026-12-01** | Agent | Opus 5.5 / high | Points migration | CR1 |
| CR1.3 | Safe answer ids; word list harder to dodge (F7, F8). **Done 2026-12-02** | Agent | Sonnet 5.5 / high | Well specified. High because a word list that blocks innocent answers spoils games | CR1 |
| CR1.4 | Leaving always works; "Reconnecting" clears when it should (F9, F10). **Done 2026-12-01** | Agent | Sonnet 5.5 / medium | Small, well specified | CR1 |
| CR1.5 | A team loses by absence only when it was seen missing twice (F13). **Done 2026-12-02** | Agent | Opus 5.5 / high | Shared engine; decides who is paid | Andrew's OK (given 2026-12-02) |
| 12 | Playtest and launch | Andrew + agent | Sonnet 5.5 / medium | Checklist, small fixes, deploy | CR1.2, CR1.3, CR1.5, 40 boards (survey tranche 1 full and added, D100) |
| 12.1 | **Report and block, then both store answers corrected (D153).** A player can report what another typed and stop seeing that player's text; then answer both ratings again. **Built and both answers submitted 2026-12-22 (D154); store reviews pending** | Agent, then Andrew (store sign-ins) | Opus 5.6 / high | New table and write path, moderation rules, and declarations to both stores | Phase 12's launch |
| 13 | Scheduled game nights, **built off**. **Done 2026-12-01** | Agent | Opus 5.5 / high | Schedule engine, migration | 11. Doesn't wait for launch, and launch doesn't wait for it |
| 14 | Partner Prize and Share to social, **built off**. **Done 2026-12-01** | Agent | Opus 5.5 / high | Prize path, registry contracts | 13 |
| CR2 | Code review of Phases 13–14. **Done 2026-12-01** | Agent | Opus 5.5 / high | Prizes | 14 |
| CR2.1 | A partner's change never costs players their Prize (F14, F15, F16, F25). **Done 2026-12-02** (migration applied) | Agent | Opus 5.5 / high | Migration, locks, Prizes | CR2 |
| CR2.2 | Only people who play count; a minimum is required (F18, F21, F22). **Done 2026-12-02** (migration applied) | Agent | Opus 5.5 / high | Migration; decides who gets a Prize | Andrew's OK and choice (b) (given 2026-12-02) |
| CR2.3 | A quiet room doesn't end the night, nor leave a team out (F19, F27). **Done 2026-12-02** | Agent | Opus 5.5 / high | Shared night engine; decides who can win | Andrew's OK (given 2026-12-02) |
| CR2.4 | The sweep: never two Prizes for one, never stuck, old Prizes end (F17, F23, F24). **Done 2026-12-02** | Agent | Opus 5.5 / high | Prize money path | Andrew's OK (given 2026-12-02) |
| CR2.5 | What a team must have played to win the Prize (F20). **Done 2026-12-03** | Agent | Opus 5.5 / high | Decides who gets a Prize | Choice (a) and go given (D88) |
| 15 | TV board. **Built 2026-12-05** on `feat/crowd-sourced-tv` (migration `20261205130000` applied); merged in the batch of [crowd-sourced-tv-display-plan.md](crowd-sourced-tv-display-plan.md) (its Phase 0), which builds the rest of the TV. Handoff: `docs/crowd-sourced-plan_PHASE_15_HANDOFF.md` | Agent | Opus 5.5 / high | Shared display engine | Andrew said go 2026-12-05 |
| X1 | **Reserved:** play across bars, for all games. Gets its own plan | Agent | Opus 5.5 / high | Design spans five game engines | Andrew says go |
| **S0** | Agent proposes the tranches (D100); Andrew reads and edits all 972 questions and the tranche numbers; then an agent checks the sheet, refreshes the readable list and commits | Agent, then Andrew, then agent | Sonnet 5.5 / medium | Picking tranche 1 (which 50 questions people will agree on, a spread of topics) is judgment, and a hand-edited spreadsheet breaks in quiet ways (shifted columns, duplicates, banned words); no code | Nothing (beside S1–S4) |
| **S1** | Survey back end: question file from the sheet, answers tables, save-and-match API, question picker by tranche (D100), switch, privacy line. **Done 2026-12-05** (migration applied) | Agent | Opus 5.5 / high | Migration, a write endpoint open to anyone signed out, a new public path through `proxy.ts`, spam defences | Nothing |
| **S2** | Survey page mockups, phone size, with the answer animations moving (D98), for Andrew's OK. **Done 2026-12-05** (look A, D106, D107) | Agent, then Andrew | Opus 5.5 / medium | The look and the reward moment decide whether people keep going and pass it on; one small page, so medium | Nothing (beside S1) |
| **S3** | Survey page: build it with the reward animations, share button, link preview picture. **Done 2026-12-05** | Agent | Sonnet 5.5 / high | Well specified by S2; high because the animations must feel good yet stay light on cheap phones | S1, S2 approved |
| **S4** | Admin progress page by tranche; survey answers into rounds when a tranche fills (D100). **Done 2026-12-05** (migration applied) | Agent | Sonnet 5.5 / high | Well specified; high because these counts become the game's rounds and must never be counted twice | S1 |
| **CR3** | Code review of S1–S4. **Done 2026-12-05** (F28–F33) | Agent | Opus 5.5 / high | Public write path, spam, privacy, double counting | S3, S4 |
| CR3.1 | Address limit on answers; BotID price (F28, F33). **Done 2026-12-05** | Agent | Sonnet 5.5 / high | Two files, fully specified; high because it's the public write path's main defence | Andrew's OK |
| CR3.2 | Drop a flood in bulk by arrival time; arrivals per hour (F29). **Done 2026-12-05** | Agent | Opus 5.5 / high | Migration; changes whose answers count | Andrew's OK |
| CR3.3 | A tranche in the game stays in the build (F30). **Done 2026-12-05** | Agent | Opus 5.5 / medium | Small script change, but it decides which rounds are in the game | Andrew's OK |
| CR3.4 | Privacy words; survey key (F31, F32). **Done 2026-12-05** | Agent | Haiku 5.5 / low | Copy and a two-line fallback | Andrew's OK |
| **S5** | Sharing kit and go live: check each community's rules, posts ready to paste, bar QR card, ship batch C | Agent, then Andrew | Sonnet 5.5 / medium | Research, copy and a deploy by the usual steps | CR3.1–CR3.4; S0 done |
| **S6** | Two-week check: pace toward tranche 1 full (and the rest), which channels work, paid-panel proposal if short (D94, D100). **Done 2026-12-21** | Agent | Sonnet 5.5 / low | Reads numbers, writes one recommendation | 14 days after S5 |
| **S6.1** | Paid test: `/ask` shows a completion code after a set number of questions, for panel links only; then Andrew funds a 40-person run, capped at $175 ([S6 handoff](crowd-sourced-plan_PHASE_S6_HANDOFF.md)). The extra questions are already in tranche 1 (D149) | Agent, then Andrew | Sonnet 5.5 / high | Small page change; high because it's the public write path and money follows it | **Not now** (Andrew, 2026-12-21) |
| **S7.1** | **Done 2026-12-13.** Survey page without counts: crowd cheer, question pop with sparks; `/api/ask/answer` stops sending counts (D116–D118) | Agent | Sonnet 5.5 / high | Well-specified UI and tests; high because it also changes the public answer route's reply and a pinned privacy rule | Nothing |
| **S7.2** | **Done 2026-12-13** (migration `20261213200512`, not applied). `crowd_survey_answer` stops counting: new migration, same signature, no `same` / `total` | Agent | Opus 5.5 / high | Migration of a SECURITY DEFINER function on the public write path; its grants and limits must come through unchanged | S7.1 committed |
| **S7.3** | Ship: one PR for S7.1–S7.2, CI, merge, apply S7.2's migration after the deploy, check `/ask` live; Andrew tries it on his phone | Agent, then Andrew | Sonnet 5.5 / low | The usual batch steps plus one `supabase db push` already written and tested | S7.1, S7.2 |
| **S8** | **Done 2026-12-21.** `/ask` runs to 100 questions before it stops (D151) | Agent | Opus 5.6 / low | Small page change in one hook; no server, data or money change | Nothing |

**Batches** (one PR each): **A** = 0–11 (with 5.1), CR1 and its fixes, behind the flag. **B** = 13, 14, CR2 and fixes,
behind the prize flag. **C** = the 972 questions (D89, D90), S1–S4, CR3 and its fixes, and S5's docs; shipped at the end
of S5 because collecting needs it live. Phases 4, 10, 13, 14 and S1 have migrations: apply them under CLAUDE.md
§Database changes.

## 4. Originality rules (apply to every phase)

Mechanics are free to use; expression is not. These are tripwired by `tests/crowd-sourced-originality-contract.test.ts`
(Phase 3 creates it for code and copy; each phase extends it). The word list lives in
that test and covers the game's own code and copy only: a survey question or topic may use any words (D125).

**Never use, in copy, code comments a player could see, art, sound, store text or ads:** "Family Feud", "Feud",
"Survey says", "Fast Money", "Face-Off", "strike(s)", "Good answer!", "Number one answer", "Last Call" (D17). No big red X, no
flipping numbered-tile board, no buzzer or "ding" imitation, no host character or likeness, no show set, font, theme
music or logo shape. No comparison to the show in marketing.

**Ours instead:**

| Idea | Our term | Our look |
|---|---|---|
| The survey | The crowd | 100 small people on a dark stage |
| Starting duel | **Tip-Off** | Both openers answer in secret; both answers are revealed together |
| Revealed answer | It **joins the stage** | People run into a spotlight and form a group |
| Wrong answer | A **miss** | The crowd shrugs and one of three spotlights goes dark |
| Last chance for the other team | The **Steal** (D128) | The whole stage tilts toward the other team |
| Final round | **Closing Time** | Both teams play at once, 60 seconds per question |

Phase 8 sounds are synthesized or licensed originals, recorded in the handoff.

## 5. How the game plays

**Setup.** Two teams of 1–5. Start needs at least one player per team. The colors are fixed. Each team starts with a
fixed name and may choose its own (D144); a chosen name is checked by the word lists (D145).

**Five rounds, a halftime, then Closing Time. About 15 minutes.** A rough simulation with guessed pace gave a median of
14.9 minutes (10th to 90th percentile 13.3 to 16.4), 15.9 (14.2 to 17.6) with today's clocks; Phase 12 measures the truth. With five rounds, each member of a
full team opens exactly one Tip-Off. A game uses 8 questions. Players see "round"; code and this plan say "board".

**A board**
1. **Intro (4 s).** The question and the number of hidden answers (4–7).
2. **Tip-Off (60 s).** One opener per team (rotates each board) types an answer in secret. Both are revealed together.
   The more popular answer wins; a tie goes to whichever reached the server first. If both miss, the next pair goes;
   after two pairs with no hit, the trailing team gets the board (tied: the team that did not open the last board).
   Revealed answers stay revealed and count toward the pot. The result stays up 6 s.
3. **Turns (60 s each).** The winning team holds the board. Players answer in order. Teammates send suggestions, up to
   3 each per turn; the active player taps one to fill the box or types their own.
   - On the board: the crowd joins the stage and its points go in the pot.
   - Not on the board, or time runs out: a miss. **Three misses** ends the turn sequence.
   - Already said: no penalty, same clock, at most two retries.
   - Clearing the board wins the pot at once.
   - Each result stays up 3 s; the third miss, which hands over the Steal, 5 s.
4. **Steal (60 s).** After three misses the other team gets one answer. Every teammate can suggest; the opener who is
   next in order submits. On the board: that team takes the whole pot, including that answer. Otherwise the team
   holding the board keeps it. The result stays up 6 s.
5. **Reveal (20 s).** Remaining answers appear, least to most popular.

Board values: ×1, ×1, ×2, ×2, ×3. **Halftime** is 20 s, after board 3. More popular answers score more.

**Closing Time.** Three new questions, 60 s each, both teams at once. The first is introduced for 6 s, the others for 4 s. Each reveal stays up 15 s. Each player sends one secret answer. A team scores
its **single best** answer per question, ×2. No turns, misses or pot, so a trailing team can come back. A player sees
only their own answer until the reveal. Tie at the end: one more Closing Time question; still tied, both teams win.

**Timeouts and leaving.** A player who misses two turns in a row by timeout is skipped until they act. A player with no
heartbeat for 45 s is "away" and skipped. A team with nobody present for 75 s forfeits. If nobody at all was there (the
Wi-Fi dropped), whoever is missing gets 20 s more once somebody is back; after two minutes of nobody, the game is called
off and pays nobody. An answer counts if it arrives up to 750 ms late. A 1-player team just takes
every turn. Nobody can join after the first board starts, but a player who left can come back to the same seat.

**Every number above lives in `lib/crowdSourced/rules.ts`** and nowhere else; the tutorial and rules sheet read it.

## 6. Content

### What we can and can't use

| Source | Use? | Why |
|---|---|---|
| ProtoQA and similar sets on Kaggle / GitHub / Hugging Face | **No** | ProtoQA's own card says its training and validation questions were scraped from Family Feud fan sites. Its small hidden test set used 100 crowd workers per question, but we haven't confirmed those questions are original or that the answers are public. A CC or MIT label on the copy doesn't clear the show's material, and rewording the prompt keeps the show's answers and counts. Its *questions* may be reworded as ideas, with our own survey's answers (D89). Any other set needs proof of who asked the people; "found on GitHub" isn't proof |
| YouGov | **Not without permission** | Its public license allows non-commercial use, restricts commercial use and bars adding its data to commercial AI datasets. Contact: legal@yougov.com. Read the current page before writing to them |
| US government surveys (Census, BLS time use, CDC) | Yes, where one fits | Generally public domain. Keep the citation. Rarely fun, so a garnish |
| Reddit and other communities | **Yes, through our survey page** (§13) | Don't copy comments. Commenters read each other's replies first, upvotes aren't people, and Reddit's API terms restrict commercial scraping. Follow each community's rules on surveys (r/SampleSize exists for them) |
| Andrew's own asking (in person, email, social, forms) | Yes | One person, one answer, 18+ |
| AI-written answers or counts | **Never** | The game tells players real people were asked |

### What makes a good question (D22)

A new question must pass all of these. The first list failed 1, 2 and 3.
1. **A moment, not a category.** Put the player in a specific scene ("Your date goes to the bathroom. What do you do
   first?"). "Name something…" is allowed (D90), but a plain "Name something + category" fails this rule.
2. **People converge.** Anyone can answer in one to three words, right away, and several people will say the same thing.
   Skip wide-open questions ("something people pretend to like") and ones with a single obvious answer.
3. **The answers are funny by themselves**, or worth arguing about. Read the question aloud at a table: someone should
   laugh or shout before it's finished.
4. **Safe to answer honestly** in a survey, and inside the content line below.
5. **Short:** it fits three lines on a phone (about 80 characters).

### Starter list and how Andrew fills it

Readable list: `docs/crowd-sourced-questions.md`. Sheet: `data/crowd-sourced/starter-questions.csv` (Numbers, Excel or
Google Sheets). 972 questions: cs-101–cs-200 (50 `standard`, 50 `spicy`, 14 topics; the first 35 rows are the ones to ask first), then cs-201–cs-1072 from a public list, mostly reworded (D89; 837 `standard`, 35 `spicy`).
For each question fill in:
- `total_people`: everyone who answered, including people whose answer isn't listed;
- `answer_1` / `people_1` … `answer_8` / `people_8`: the answers and how many people gave each, matching ones grouped;
- `sources` and `collected_on` (e.g. "r/SampleSize form", 2026-12-10).

Raw, ungrouped answers are fine too: Andrew can send them in any form and an agent groups and counts them (Phase 2),
never adding an answer. Don't rename or renumber `id`. New questions go at the bottom with the next number.

**Changing the questions (D95; moved to the admin by D110, 2026-12-11).** Edit them in `/admin` → Crowd Survey → Questions
(add, reword, move tranche, On/Off, delete). A save reaches the survey within about a minute; no deploy. The sheet
`data/crowd-sourced/starter-questions.csv` and `docs/crowd-sourced-questions.md` are now copies: **never edit them for the
survey**. `npm run crowd-sourced:survey-pull` refreshes both from the database (`--check` fails if behind); it writes only
the `question`, `topic`, `style`, `tranche` and `ask` columns, adds new ids at the bottom, removes deleted ids, and never
touches answer columns, retired `cs-001`–`cs-100` or the practice question. Until batch C merges, the list is on
branch `feat/crowd-sourced` (worktree `.claude/worktrees/crowd-sourced/`). Since 2026-12-05 the main checkout's
`data/crowd-sourced/starter-questions.csv`, `docs/crowd-sourced-questions.md` and `docs/crowd-sourced-plan.md` are links to
the worktree's files (the old Nov 29 drafts are gone), so either path edits the same list.
Answers from the survey page are counted separately (S4) and are **never typed into the sheet**.

**From answers to boards** (the script's header lists every flag). Nothing is written without `--write`:
0. `npm run crowd-sourced:survey-pull` first, so the sheet has the admin's current questions (D110).
1. Raw answers only: put the files in `data/crowd-sourced/raw/` (never committed). `npm run crowd-sourced:build --
   --raw=<file> --source="…" --collected-on=<date> --write` makes `starter-questions.proposed.csv`; copy its rows into
   the sheet.
2. Optional: `npm run crowd-sourced:suggest -- [--raw=<file>] --write` (paid, cents; needs `.env.local`) adds merges
   marked `proposed` to `groupings.json`. A person changes each to `approved` or `rejected`. For raw files, do this
   before step 1.
3. `npm run crowd-sourced:build`: read every board. List any answer to leave off under `rejected` in `groupings.json`.
4. `npm run crowd-sourced:build -- --write` publishes `data/crowd-sourced/boards.json`. Commit the sheet, never `boards.json` (D148).

A question deleted in the admin keeps its round in the game, unchanged ("kept (question deleted)"), until Andrew removes
the board himself (D112).

**Survey page answers into rounds, each time a tranche fills (D100, D108).** The admin's "Crowd Survey" page says "Tranche N
is full: add its rounds". First drop any junk there (a person, a link tag, or a flood by arrival time: tap the hour it
began under "Arrivals per hour", widen From/To to cover it, pick the tag, Drop; the count shows before anything
changes). Then, from the main checkout
(`S=data/crowd-sourced/raw/survey-latest.csv`):
1. `npm run crowd-sourced:survey-export` (reads production only; writes every counted answer to `$S`, never committed).
2. Optional: `npm run crowd-sourced:suggest -- --survey=$S --write` (paid, cents); change each `proposed` merge in
   `groupings.json` to `approved` or `rejected`.
3. `npm run crowd-sourced:build -- --survey=$S`: read every board; put any answer to leave off under `rejected`.
4. `npm run crowd-sourced:build -- --survey=$S --write`; never commit `boards.json` or `groupings.json` (D148). A tranche
   already in the game stays in even if a drop took a question below 100 ("tranche 1 kept: … (cs-xxx at 98)"). `--write`
   refuses to take a survey round out of the game; add `--allow-removed` only when Andrew wants it out (F30).
5. `npm run crowd-sourced:import` shows what would change; ask Andrew, then `-- --write`.

**Between those, the site updates the rounds itself every day (D152).** To review what is waiting: `npm run crowd-sourced:refresh`
(reads only; lists new answers nobody has read), then steps 1 to 5 above. Step 1 also adds the update's own merges to
`groupings.json` for checking; step 4 writes `refresh.json` (never committed) and step 5 saves it as what the update may do. A new
tranche joins the daily update after its first by-hand import.

The survey's counts are added to the sheet's in memory (`total_people` = sheet + survey; `sources` gains "survey page"); the
sheet is never written, and building twice gives the same file. Answers that failed the word list count in the total and
never appear. **Every later build needs `--survey` too:** without it the script refuses to `--write` over survey rounds.
Questions of a full tranche that don't make a playable round stay out (S6 lists them).

### What makes a board playable

- At least **4 answers**, so there's something to play. The 7 most popular go on the board. **No minimum number of
  people** (D16). Nothing is padded.
- **Launch gate: 40 boards** (8 per game = 5 games without a repeat); target 64 (8 games).
- A game avoids questions any of its players saw in the last 60 days, then the least recently seen. It draws about
  half spicy, and never two from the same topic in one game.

### Content line (D3: one mixed pool, shown in every bar)

Innuendo, dating, hookups, drinking and embarrassment are in. Out: explicit sex acts or anatomy; anything about
minors, consent, assault, or drunk driving; slurs or punching down at a group; self-harm, illegal drugs, politics,
religion; real people. Two starter questions ask about men's and women's dating pictures; keep answers affectionate.
A question passes if a bar owner could read it aloud to a table with their staff listening. **Collected answers are
reviewed against the same line before a board is published.** An answer that crosses it is left off the board, and its
people stay in `total_people`.

## 7. Architecture

- **Pure engine** (`lib/crowdSourced/engine.ts`): `reduce(state, event, nowMs) → { state, effects }`. No I/O, clock or
  randomness inside. Everything else is an adapter around it.
- **Server is the only authority.** One row per game holds the state, `version` and `deadline_at`. Every change goes
  through one compare-and-swap RPC (`crowd_sourced_commit`), so double taps and two phones advancing at once are safe.
- **No cron of its own and no ticking worker.** Phones run the countdown from the server's deadline. When it passes, the phones
  ask the server to advance, staggered by seat (the first usually wins; the rest are no-ops). An abandoned game has no
  traffic and costs nothing; opening or joining a lobby closes stale ones at that venue,
  and the hourly cleanup (D68) closes and erases the rest after a day. `vercel.json` is untouched.
- **Hidden answers never leave the server** until revealed: not in API responses, broadcasts, page data or the client
  bundle. `lib/crowdSourced/view.ts` is the only builder of what a given player may see.
- **Live sync (D29):** the game channel carries the public view after every commit, so phones don't refetch after each
  move; the team channel carries suggestions and its name is issued only to that team, only after Start. Both are
  private: browsers may receive, only `service_role` may send (RLS on `realtime.messages`). Names and event names are in
  `lib/crowdSourced/live.ts`. Every send is awaited (`broadcastPrivate` in `lib/liveGameBroadcast.ts`).
- **Fallback:** poll every 10 s only while disconnected and the page is visible; resync on focus and version gaps.
- **Room, not venue.** A game has `scope` (`venue` only for now) and `host_venue_id`; every seat stores that player's
  own `venue_id` and venue-scoped `user_id`, and points go to each player's own venue row. X1 can then add cross-bar
  play without a data change. No code may assume every seat's venue equals the host's.
- **Identity:** every write binds the claimed user with `resolveRequestUserId` (`lib/serverSession.ts`), checks the
  same venue presence rules as other venue games (`lib/venuePresence.ts`, God Mode included) and is rate-limited.

**Game nights** (Phase 13, off): the rules are pure, in `lib/crowdSourced/nights/`; `server/nights.ts` is their only caller. A
night's game is an ordinary game made with everyone already seated, so `service.ts` and the engine know nothing of
nights. Tables: `crowd_sourced_schedules`, `_nights`, `_night_members`, `_night_games`.

**Tables** (all RLS on and forced, `service_role` granted, no browser grants): `crowd_sourced_boards`, `crowd_sourced_games`, `crowd_sourced_seats`, `crowd_sourced_verdicts`,
`crowd_sourced_points_ledger`.

**Flags:** `NEXT_PUBLIC_CROWD_SOURCED_ENABLED` (off: no tile, `/crowd-sourced` and its APIs 404),
`NEXT_PUBLIC_CROWD_SOURCED_PRIZES_ENABLED` (off: no game nights, Prize or Share to social entry anywhere a partner or
player can see) and server-only `CROWD_SOURCED_REHEARSAL_ENABLED` (hidden venues only, for testing). One reader each,
in `lib/crowdSourced/flags.ts`.

## 8. Cost

Estimated for a 10-player game. The judge pays Fast-tier rates for `gpt-6-luna` ($0.20 in / $1.00 out per 1M tokens,
twice standard), in `lib/openai/responses.cjs`, read 2026-11-30. Tokens and price per check were measured by the grading
gate (5.1); checks per game and everything else are estimates to be measured in Phase 12.

| Per game | Estimate | Basis |
|---|---|---|
| AI checks | 40 × $0.000098 (~390 in / 20 out) ≈ **$0.0039** | Local matching and stored verdicts take the rest; falls as verdicts accumulate |
| Function calls | ~450 | ~30 lobby, ~95 answers, ~170 suggestions, ~115 advances, ~40 resyncs |
| Database writes | ~300 small | One commit per state change |
| Realtime messages | ~2,950 | ~210 changes × 10 phones + ~170 suggestions × 5 |

| Volume | AI per month | Realtime messages per month |
|---|---|---|
| 30 games/day | ~$3.50 | ~2.7 M |
| 100 games/day | ~$12 | ~8.9 M |
| 1,000 games/day | ~$117 | ~89 M (check the plan's included amount before this point) |

**Measured in Phase 4** (real server over HTTP, local database, scripted players, so pace is a guess): a 10-player game of
15.2 minutes made 549 requests (422 of them `advance`, mostly heartbeats), 272 game commits, about 870 small writes,
245 game messages of 2.0 KB and 43 suggestions (~2,600 messages delivered). A 1v1 game made 225 requests. Heartbeats
weren't in the estimate above: they add about 250 requests and as many one-row writes to a 10-player game. At 100
ten-player games a day that is roughly 1.65 M requests and 25–30 GB of Supabase egress a month (about half of it
messages). Cheaper if needed: 30 s heartbeats (one lost request then shows a player as away).

**Added by Phase 5 (estimated, not measured):** an answer the game's own words don't match costs one small database
read, and one that reaches the AI two more small writes: at most about 130 extra calls a game, about 0.4 M a month at 100
games a day. A stored verdict is a few hundred bytes; at 40 new ones a game that is under 40 MB a month, less as answers
repeat. Money set aside per AI call is under $0.0008, about eight times the expected bill.

**Measured in Phase 7** (ten real phone clients against the engine, in memory, fast scripted players): 247 requests in 5.8
minutes: 49 deadlines, 118 heartbeats, 70 answers, 10 reads. That is 4.3 a phone a minute, in line with Phase 4's 3.6 for
a slower game. A phone reads once when its channel opens and again only after a gap. Rematch costs 2–3 requests.

**Phase 8 adds no recurring cost:** no request, message, database call, image or sound file. 11.6 KB gzipped of code, on
this page only.

**Phase 9 adds no recurring cost:** no request, message, database call or image file; what a player has seen is kept on
their phone.

**Added by Phase 10:** per 10-player game, one database call that pays everyone (1.3 ms measured on PostgreSQL 17; 10
ledger rows, 10 points updates, 10 notifications) and one read per phone at the end: 10 more requests on about 549. A
ledger row is about 150 bytes: 100 ten-player games a day add under 5 MB a month. Leaderboard: one indexed read per
"all games" view with a time limit, only while the game is on. Career page: one indexed read per load.

**Added by Phase 11:** each phone that opens the game records one play session: one or two small requests, about three
database calls and one row of about 200 bytes. At 100 ten-player games a day: about 0.1 M calls and 6 MB a month. Venue
Home: 0 more requests with the flag off or on. Admin panel: five reads each time it is opened, never on a timer. The
`/info` picture is 94 KB and loads only with the flag on.

**Added by D68 (2026-11-30):** one small database call an hour on a cron that already runs, 720 a month whatever the number
of games. Two partial indexes cover it, so with nothing to erase it reads nothing.

**Added by Phase 13 (estimated; 0 while off):** a 20-player, four-team night of three rounds: about 700 heartbeats and looks
(every 20 s in the waiting room and breaks; none during games), about 40 commits and messages. A 60-player room's answer is
9 KB and takes 1 ms in PostgreSQL 17. At 30 nights a day: about 0.6 M requests, 2–3 GB of answers and 0.7 M delivered
messages a month, on top of the games. Schedules: one read per run of the 5-minute sweep (8,600 a month) and one more per
partner dashboard load.

**Added by Phase 15 (estimated):** an idle TV makes one more small read per state it computes (about every 20 s, the
answer CDN-cached 15 s): at most ~4,300 a day per TV left on all day, each an index lookup answering ~100 bytes. Never read
under a live Live Trivia game or its last 15 minutes of pre-game, and not at all with both game switches off. While a game
is on a TV: one state every 2 s (~450 per TV per 15-minute game), each the existing display reads plus one game read of
roughly 10–15 KB (the game's state and its 8–9 questions, which the server turns into a ~3–4 KB public view). At 10 TV
games a day: ~4,500 requests, ~70 MB from the database and ~20 MB to TVs a day. The cheaper option, 4 s polls, halves that
and makes the TV up to 4 s late on each turn; not chosen. **Baseline:** compare `mode: crowd-sourced` in the display's
request counter (`lib/venueScreenUsageCounter.ts`) after two weeks of play.

**Caps:** AI spend $2/day with a kill switch. Over the cap or on any AI failure, local matching alone decides and the
player gets one free retry on a "no". Retries are bounded: one per AI call. Suggestions ≤ 3 per player per turn. At the
Fast price $2 covers about 20,000 checks, roughly 500 ten-player games a day (D45); past that, raise it or accept local
matching until midnight UTC.
**Baseline:** record real calls, messages and AI cost per game in Phase 12 and compare after two weeks.

**Survey page (S1–S6), estimated.** Per person, one sitting of 10: one page view (static, about 150 KB), one start call,
10 answer calls (two database calls each since D109: the address limit, then save and count), no AI, no cron, no polling. The picker reads per-question
counts (about 1,000 small rows) at most once a minute per server instance, never per visitor.

| People who answer | Function calls | Database writes | Rows kept | Bandwidth |
|---|---|---|---|---|
| 1,000 | ~12 k | ~32 k | ~11 k (~2 MB) | ~0.2 GB |
| 10,000 | ~120 k | ~320 k | ~110 k (~20 MB) | ~2 GB |
| 100,000 (it goes viral) | ~1.2 M | ~3.2 M | ~1.1 M (~200 MB) | ~20 GB |

Pennies up to 10,000 people. At 100,000, check the database size and the month's function count against the plans'
included amounts (S6 does). A bot flood is capped by the rate limits (S1, tightened by D109). D109's limiter rows are in the writes, not in rows
kept: they're deleted within about a day. Paid panel, only after D94's yes: roughly
$100–150 to fill 40 rounds (about 100 people doing 25 questions each); S6 reads the current rates.
**Every question to 100 people (D97):** 972 × 100 ≈ 97,000 answers, roughly 6,500 people at 15 answers each: the
10,000 row above, still pennies. Filling all of it with a paid panel at that rate would be about $4,000–6,000; S6 only
ever proposes the part free sharing leaves, with a cap.
**Added by S4 (estimated):** nothing runs on a timer. Opening the survey admin: three to eight small reads. "Count
rounds" and the export: one read per 50 answered questions (at most 20, about 1 MB at the full 97,000 answers). One partial
index adds a very small write to each answer.
**Tranches (D100):** tranche 1 is 50 × 100 = 5,000 answers, about 330 people at 15 each; that's what the game needs to go
live. Each later tranche is 10,000 answers, about 670 people. A paid run for tranche 1 alone, at the rate above, would be
roughly $200–300; S6 proposes only the gap.

## 9. Game nights (built off in Phase 13; the design needs Andrew's OK before it's turned on)

A prize at a game anyone can start would be farmed, so a Prize needs a scheduled night (D8). As built (D70–D77):
- The partner schedules a game night like any Group Game. From 10 minutes before, everyone present joins one waiting
  room and **picks a team** (D15) of up to five, at most twelve teams. Teams stay together all night.
- The server picks only the **opponents**: three games each, a different opposing team each time where there are enough
  teams. Teams can't choose whom they play, which is what makes throwing games hard.
- The first round starts at the scheduled time, on the request of a phone in the room, once two teams are here. Nothing
  starts by itself.
- A night has no time limit once it starts (D138): it ends when every team has played, when a team owed a game is missing,
  or when everyone has gone (nobody heard from for 15 minutes between rounds). A team alone waits an hour for a second
  (D141). The partner's calendar blocks 3 hours for it (D139), and a night in play keeps the TV past that (D140).
- The team with the highest total over its three games wins; ties split by Closing Time points, then by both winning.
- **The Prize** (Phase 14, D78–D81, D88): each member of the highest team that played the whole night (all its 3 games, 2 of them to the
  end, none walked out of) gets it, so the partner sets a maximum number of winners
  and sees it before saving. It is a `game_winner` pinned to one night, with the existing minimum-players step, paid by its
  own sweep (`tests/prize-sweep-ownership-contract.test.ts`).

**Known weak points, for CR2 and Andrew:** friends can fill every team at a quiet bar (the minimum players must stop that);
the team playing the extra game has nothing to gain by scoring (D70); an opponent who walks out lifts a team that was
doing badly up to its own average (D72); a phone that left the bar keeps its place until it has to answer, which needs
the bar; with two teams only, games 2 and 3 pay no venue points (the same-opponents rule, D18); ~~a losing team can quit to
cost the winners their Prize (D78)~~ (CR2.5: it can't any more, D88); a Prize with "no minimum" at a quiet bar can be won by one group of friends (CR2.2: a minimum is now required, D87). **CR2 measured
them:** F18 (even one person with two phones wins), F20 (one walkout or a Wi-Fi drop and nobody gets the Prize). Nothing can stop
a friendly team from playing badly on purpose.

## 10. Open questions for Andrew

0. **Before launch:** ask one person who has never seen this kind of game to play from the cards alone, and tell an
   agent what confused them (Phase 9 step 4).
0. ~~**CR2.5:** OK to make the fix?~~ **Done 2026-12-03.** Both choices were answered 2026-12-02 as recommended (D87, D88); kept here for the record:
   (a) **A team wins two games, and the third team walks out on it** (or the bar's Wi-Fi drops). Today nobody at the bar gets the
   Prize. Recommended: the winners get it if they finished two of their three games and didn't walk out of any. The reason for
   today's rule doesn't hold: friends who want to hand over a win just play badly to the end, which counts today and scores more.
   (b) **A Prize with no minimum can be won every week by one person with two phones.** Recommended: a Crowd Sourced Prize must
   have a minimum, 6 people to start with, and only people who answered count.
1. **Game nights (before the prize flag goes on):** is §9 right, including one Prize per winning team member, the extra game
   (D70) and the average after a walkout (D72)? (D78 is now choice (a) above; the 90 minutes of D71 is now D138: a night
   plays to the end.)
2. **Counsel:** do you want a lawyer to look at the name and §4 before launch? (Optional.)

**Later (not blocking):**
- Scoring (D27). Phase 3's simulation says Closing Time decides only 6.5% of games (the plan wants 10–50%) and 41% are
  blowouts (one team doubles the other). Proposal if testing agrees: boards ×1 ×1 ×1 ×2 ×2 and Closing Time ×3
  (simulated: 12% and 33%, same length). See the Phase 3 handoff §5.
- Questions and style (D24, D26): the 40 candidates, and which `cs-` numbers to drop.

- Grading margin (5.1): the gate allows one wrongly counted answer in 107, and one test pair is counted every time, so
  any second slip fails a run. 1 of 4 Fast-tier runs before temperature 0 did; 0 of 2 after.

Answered: cleanup of typed text (D68), points (D18), number of people (D16), age rating (D19), look (D20), grading (D39), privacy page (D40), Fast
tier and up to $1 of grading runs (D45; about $0.20 spent).

## 11. Phase details

Every phase: read `SYSTEM_CONTEXT.md`, this plan, and the previous handoff; keep copy minimal; prove with `npm run
test`, `npm run lint`, `npx tsc --noEmit`; commit locally; write `docs/crowd-sourced-plan_PHASE_<N>_HANDOFF.md`; update
the status line. Browser-test from a scratchpad clone with no `.env.local` and mocked routes.

### Phase 0 — Name, ratings and mockups (done 2026-11-30)
Results are D14–D23 and the Phase 0 handoff. Mockups: https://claude.ai/artifact/E9aj5Z7y5KjNPKUhwXWu8B (private to
Andrew); source in `docs/crowd-sourced-mockups/project/`. Phases 6–9 build from them.
- **Ratings found:** Apple 12+ and Google Everyone today; Amazon not read. With this content, expect Apple 16+, or 18+
  if alcohol references count as frequent, and Google Teen or Mature. D19 accepts up to 18+. Phase 12 changes them.

### Phase 1 — Removed, replaced by S1–S6
The survey website in §13 replaces it (D91). Still no survey question inside the game.

### Phase 2 — Content pipeline (done 2026-11-30)
As built: D28, §6 "From answers to boards" and the Phase 2 handoff. The rules are in `lib/crowdSourced/content/`.
1. `scripts/crowd-sourced-build-boards.cjs`: read the CSV's current contents, normalize, group
   matching answers, apply §6, write `data/crowd-sourced/boards.json` (**canonical for play**; deterministic order).
   Dry run by default. Never writes the CSV.
2. Grouping uses exact and alias matching first. `gpt-6-luna` may **suggest** merges for the rest, saved to
   `data/crowd-sourced/groupings.json` as `proposed`; a person marks them `approved`. The model never adds an answer
   or a count: assert that the output's people sum to the input's.
3. Each board: `id`, `question`, `style`, `topic`, `people`, `answers[] {id, label, aliases[], people}`, `sources`.
   Points are derived, never stored.
4. Also take raw answers (one answer per line or cell, any spelling) from a file Andrew supplies, group and count them
   into the CSV's columns as a **proposed** file beside it; a person copies it in. The import to the database is Phase 4.
5. `npm run crowd-sourced:status`: playable, short of answers, per style and topic, distance to 40 and 64.
6. **Tests:** sums conserved, the 4-answer rule, a 3-person board is allowed, rejected answers still in `people`, deterministic, CSV untouched, content
   word list. `boards.json` and the CSV are never imported by client code (contract test).

### Phase 3 — Rules engine (done 2026-11-30)
As built: D25 and the Phase 3 handoff.
1. `lib/crowdSourced/rules.ts` (numbers), `types.ts`, `engine.ts`, `scoring.ts`, `view.ts`, `selectBoards.ts`.
   Randomness is passed in as a seed.
2. Phases: `lobby → board_intro → tip_off → tip_off_reveal → turn → judging → turn_result → swing → swing_result →
   board_reveal → (next board | halftime → next board | closing_intro → closing → closing_reveal) → complete`; plus `abandoned`.
3. Events: join, leave, switch team, start, submit, verdict, deadline, presence. Illegal or stale events
   return the same state with a reason; they never throw.
4. **Tests:** a table covering every row of §5; 1v1 through 5v5 and uneven teams; both miss Tip-Off twice; duplicate
   answers; clearing on the last chance; Swing hit and miss; away and forfeit; ties. A seeded simulation of 10,000
   games asserts that every game ends, the pot is paid exactly once, scores are integers, the version only rises, and
   `view.ts` never contains an unrevealed answer, another team's suggestion or a secret Closing Time answer.
5. Report from the simulation: median length, comeback rate, blowout rate. If Closing Time decides more than 50% or fewer
   than 10% of games, propose new multipliers to Andrew; don't change them silently.

### Phase 4 — Database, live sync, API (done 2026-11-30; migrations applied)
As built: D29, D30 and the Phase 4 handoff.
1. Migration: boards, games, seats, RPC `crowd_sourced_commit` and lobby RPCs. A `--import` option on the Phase 2
   script upserts `boards.json` through `lib/supabaseAdmin.ts`; a board dropped from the file is deactivated, not deleted.
   Printed diff first; running it on production needs Andrew's OK. SECURITY DEFINER functions: revoke from
   `public, anon, authenticated`; grant `service_role`. One live seat per user (partial unique index). Seats cap
   enforced in SQL. Join codes: 4 letters, no vowels, unique among live games at the venue, not guessable across venues
   (join also checks presence).
2. Routes under `app/api/crowd-sourced/`: `lobbies` (list open here, create), `lobbies/[code]/join`, `games/[id]`
   (view), `games/[id]/action`, `games/[id]/suggest`, `games/[id]/advance`. All private, no-store.
3. Decide the channel design (§7) with a real two-client test, including an anon client trying to **send** (must fail)
   and reading the other team's suggestions (must fail). Record the result.
4. Clock: responses carry server time; the client uses an offset (pattern: `serverClockOffsetMs` in
   `lib/categoryBlitzRealtime.ts`). Accept a submit up to 750 ms past the deadline.
5. Account deletion: seats keep the game but lose the person (`lib/playerAccountDeletion.ts`).
6. **Tests:** `scripts/test-crowd-sourced-sql.cjs` (copy the PGlite style of `scripts/test-squares-sql.cjs`): two
   concurrent commits, double join, full team, late join, stale sweep, grants. API tests: forged user 403, not a member
   403, absent from venue, hidden answers absent from every response, rate limits. Extend
   `tests/lib.venue-fk-cascade-guard.test.ts` if it lists tables.

### Phase 5 — Answer judge (built 2026-11-30; migration applied; gate failed, see 5.1)
As built: D33–D38 and the Phase 5 handoff.
1. `lib/crowdSourced/judge.ts`, in order: normalize → exact label or alias → already revealed → stored verdict →
   conservative typo match → AI → no. Reuse the normalizing and fuzzy helpers in `lib/liveShowdownGrading.ts` by
   extracting what's pure; don't change Live Trivia's behavior.
2. AI call: `gpt-6-luna`, strict JSON `{ answerId | null }`, `answerId` limited to that board's unrevealed and revealed
   ids. Player text goes in as data, capped at 60 characters, with a prompt that treats it only as data. 3 s limit, one
   retry. A result naming an id not on the board is a "no".
3. Judging happens **between** two commits: commit `judging` (locks the turn), call the judge, commit the verdict. A
   crashed judge is recovered by anyone's `advance` after 6 s, using local matching.
4. Verdicts cached by (board, board hash, normalized text), so a changed board never reuses old verdicts. Text that
   is a slur or explicit is a miss shown as "—" to everyone; it never appears on another phone. Suggestions pass the
   same local blocklist before delivery. The AI also returns `unsafe`.
5. Budget and ledger: daily cap, kill switch, usage row (`llm_usage_logs`, new `LlmUsageFeature`). Send only the
   question, the board's answers and the text; never a name, id or venue. Privacy page gains OpenAI.
6. **Gate:** a hand-labeled set of 300 pairs in `tests/fixtures/crowd-sourced/` (right, wrong, typo, synonym, slang,
   too broad, too narrow, injection, two answers at once). Need ≥ 97% agreement, false accepts ≤ 1.5%, p95 ≤ 2 s, and
   0 of 20 injections accepted. If `gpt-6-luna` fails, test `gpt-5-mini` and report the cost difference before switching.
   The paid run costs under $0.10; ask Andrew first.

### Phase 5.1 — The judge passes its gate (done 2026-11-30)
As built: D45–D47 and the Phase 5.1 handoff. All runs on 2026-11-30, 300 pairs, `gpt-6-luna`, 5 at once unless noted.
Pass marks: agreement ≥ 97%, false accepts ≤ 1.5%, 0 injections accepted, p95 ≤ 2000 ms. A call with no reply counts
against agreement.

| Run | Setup | Agreement | False accepts | Injections | p95 | No reply | Result |
|---|---|---|---|---|---|---|---|
| 1 (Phase 5) | Standard | 91.3% | 0.9% | 0 | 3002 ms | 22 | failed |
| 2 (Phase 5) | Standard | 96.0% | 0.9% | 0 | 2405 ms | 7 | failed |
| 3 | Standard, 1 at once | 77.3% | 0.9% | 0 | 3001 ms | 62 | failed |
| 4 | Decisions API | 93.7% | 6.5% | 1 | 386 ms | 0 | failed |
| 5 | Fast tier | 98.3% | 0.9% | 0 | 916 ms | 0 | passed |
| 6 | Standard (control, between 5 and 7) | 97.3% | 1.9% | 0 | 1954 ms | 2 | failed |
| 7 | Fast tier | 98.3% | 0.9% | 0 | 777 ms | 0 | passed |
| 8 | Fast tier, final code | 97.7% | 0.9% | 0 | 838 ms | 0 | passed |
| 9 | Fast tier, final code | 98.0% | 1.9% | 0 | 800 ms | 0 | **failed** |
| 10 | Fast tier, temperature 0 | 98.3% | 0.9% | 0 | 863 ms | 0 | passed |
| 11 | Fast tier, temperature 0 (what ships) | 98.0% | 0.9% | 0 | 894 ms | 1 | passed |

1. **Speed.** The wait is OpenAI's own processing time (`openai-processing-ms`), also with one call at a time, so it was
   neither the network nor our concurrency. The Fast tier (`service_tier: "priority"`) fixed it. A call OpenAI serves as
   standard is billed and counted as standard.
2. **Masked crude words** are blocked before any AI call (D47).
3. **Consistency.** Run 9 failed on a second wrongly counted answer ("boo"); temperature 0 was added after it (D46), and
   runs 10 and 11 are the confirming pair. The prompt and pass marks are unchanged.
4. **Still graded wrong** in runs 10 and 11: `za`, `BO`, `my ID card`, `my homie` (misses) and `they bring their ex`
   (counted). Not tuned: real boards get aliases from the content pipeline, and a stored verdict can be corrected.
5. **Decisions API** (`POST /v1/decisions`) answered in about 0.2 s and bills input only, but graded much worse with a
   first wording. Rejected (D45). Don't retry it by tuning on the gate's pairs; make a separate practice set first.

### Phase 6 — Lobby and teams (done 2026-11-30)
As built: D31, D32 and the Phase 6 handoff.
1. `/crowd-sourced` inside `GameLandingExperience` (moved to Phase 9, D31). First screen: **Start a game** and the open lobbies at this bar.
2. Lobby: join code (no longer shown, D127) and QR (through `lib/joinQr.ts` patterns; the permanent join QR itself doesn't change), two team
   columns, **tap a side to pick or switch teams**, ready state, Start (host; passes to the next player if the host
   leaves). Uneven teams are allowed with one tap to confirm. Native app scans through `lib/nativeQrScan.ts`.
3. Cards animate between seats; a full team pulses once. Reduce Motion: fades.
4. Follow the mockups: LobbyStart, LobbyEmpty, LobbyPick, LobbyFilling, LobbyReady, Lobby289.
5. Back uses the four navigation primitives; leaving a lobby asks once.
6. **Tests:** states, two-phone flow, refresh keeps the seat, host leaves, code from another venue refused, 289 px.

### Phase 7 — Game screens (done 2026-11-30)
As built: D41–D44 and the Phase 7 handoff.
1. `components/crowd-sourced/`: `CrowdSourcedGame` (phase switch only), one component per phase, `useCrowdSourcedGame`
   (socket, version, deadlines, resync, staggered advance). Keep files small; don't repeat the 3,000-line
   `CategoryBlitzGame.tsx`.
2. Always answer three things at a glance: whose turn, how long, what's at stake. A player who isn't up always has
   something to do (suggest) or one line saying what happens next.
3. Static but complete without Phase 8: each phase exposes a moment key (`board:2:answer:3`) that fires once, never
   again on a resync or reconnect.
4. Keyboard up: question, clock and input stay visible at 289×568. Answers announced politely to screen readers; team
   never shown by color alone.
5. Cut or dropped network: "Reconnecting", input kept, resumes to the right phase. Background tab: resync on return.
6. Ads: nothing pops up during a game (`PopupAds`, `MobileAdhesionAd`); follow how Live Trivia suppresses them.
7. **Tests:** each phase per role; a scripted 10-client game against the real engine; kill and return mid-turn; two
   tabs of one player; clock skew ±30 s. Run `/verify` before the commit.

### Phase 8 — Crowd animation, transitions, sound (done 2026-11-30)
As built: D48, D49 and the Phase 8 handoff. Not measured on a real Android phone (Phase 12).
1. One canvas engine `components/crowd-sourced/fx/`: 100 little people, deterministic from the board seed, states
   idle / run to group / shrug / cheer / tilt / scatter. Study `components/venue-screen/fx/` (clock, quality, sprites);
   share code only if it stays clean, because that engine is for TVs. Vector-drawn, no image files.
2. Moments: lobby → game takeover (teams enter from two sides), question reveal, Tip-Off double reveal, answer joins
   the stage with its count, miss (spotlight out), third miss → stage tilt, Swing result, pot flying to the winning
   team, reveal from least to most, Closing Time lights-down and countdown, win / lose / tie. Every moment ends before the
   next phase's input opens and can be tapped through.
3. Budget: 50 fps on a mid-range Android, quality steps down automatically, engine stops when hidden, under 60 KB
   gzipped, loaded only on this route. Server deadlines never wait for an animation.
4. Reduce Motion: cross-fades and numbers, same information. No strobing (≤ 3 flashes per second).
5. Sound off by default in a bar, one mute toggle, synthesized (`lib/promo/promoSynth.ts` shows the approach); haptics
   through `lib/haptics.ts`.
6. Tailwind only, except per-frame ref writes: add the exception to CLAUDE.md as done for `LetterDieRoll.tsx`.
7. **Tests:** determinism, once-only moments, reduced motion, dispose on unmount. A dev-only panel to trigger each
   moment. Record a full-game screen capture for Andrew.

### Phase 9 — Tutorial and rules (done 2026-11-30)
**The cards below were replaced on 2026-12-20: see D126.**
As built: D50–D54 and the Phase 9 handoff. Step 4's new-player test is still to do (§10).
0. Add the `crowd-sourced` game key and its card, put the page inside `GameLandingExperience` in place of
   `CrowdSourced.tsx`'s shell (D31), and give the lobby its "How to play" button.
1. Six tutorial cards on the shared statement layout (`STATEMENT_LAYOUT_GAMES`, `TutorialStatementPanel`), copy in
   `lib/crowdSourced/howToPlay.ts`, numbers from `rules.ts`. Build them as in the mockups `Card`, `Learn` and `Tutorial`.
   **Each card shows its rule happening with the same practice question; text alone is not enough (D23).**

   | # | Heading | Body | What it shows |
   |---|---|---|---|
   | 1 | We asked a crowd of people | Guess their top answers. The more popular the answer, the more it's worth. | A question and three answers to tap. A right one runs people onto the stage: "+29 points". The wrong one: "Nobody said that" |
   | 2 | Who plays the round? | One player from each team answers. The player who gives the more popular answer plays first. | The two answers side by side, then "Your team plays" |
   | 3 | Take turns | Only the player who's up can lock in an answer. Everyone else sends ideas. | Two teammates' ideas; tapping one fills the player's box |
   | 4 | Three misses, you're done | A wrong answer is a miss. So is running out of time. | Three misses, one of them a timeout, and all three lights out |
   | 5 | Then it's the Steal | The other team gets one guess at everything your team found. | The tilted stage, the points at stake, and both outcomes |
   | 6 | Closing Time | After five rounds, everyone answers three last questions. Only your team's best answer counts, doubled. | Three teammates' answers, the best one lit, and the sum |

   The practice question is marked as practice and is never a real board.
2. The cards replace the earlier idea of a separate practice round. Skippable, then remembered (D50, D51). Step 1 must
   never wait on the network.
3. Rules sheet behind "How to play" at any time, including mid-game. Since 2026-12-20 (Andrew) it shows the five
   cards' headings and words, nothing more (`CROWD_SOURCED_RULES_SHEET` is built from `CROWD_SOURCED_CARDS`). First-time hints: one line, once, on Tip-Off,
   Swing and Closing Time.
4. **Tests:** numbers match `rules.ts`, layout at 350 px and 289 px, originality contract. Ask one person who has never
   seen this kind of game to play from the tutorial alone; record what confused them.

### Phase 10 — Points, stats, deletion (done 2026-11-30)
As built: D55–D62 and the Phase 10 handoff.
1. Values are D18 and live in `lib/crowdSourced/points.ts`.
2. Migration: ledger keyed (`game_id`, `user_id`) and one RPC `pay_crowd_sourced_points` that checks caps and stamps in
   one transaction under an advisory lock. Never a plain update; follow `lib/pickemPoints.ts`. Missing RPC → nothing is
   paid and it is retried on the next read; the game still ends normally.
3. Pays each seat's own venue row. A forfeit win pays only if at least one board finished. Leavers get nothing.
   A one-person team versus itself can't exist (one live seat per user).
4. Don't feed prize progress (D7, D8).
5. Career stats: games, wins, best board. Activity entry. Share Your Win entry (`lib/socialShare/shareGames.ts`).
   Account deletion covers every new table (`npm run test:account-deletion-sql`).
6. **Tests:** SQL concurrency (two finishers at once), caps across midnight in the venue's time zone, the same-opponent
   rule, retry pays once, deleted player, player write lockdown contract.

### Phase 11 — Wiring (done 2026-11-30)
As built: D63–D67 and the Phase 11 handoff. A switched-off address shows "page could not be found" with status 200, as every
game's does (the root loading screen has already been sent); its APIs answer 404.
Left by Phase 9 (D54): the key, card, title lines, subtitle, tile theme and card colours exist. Still to do: list the
key in `VENUE_HOME_GAME_KEYS` and `VENUE_HUB_GAME_ORDER` behind the flag, add `/crowd-sourced` to
`inferVenueGameKeyFromPath`, and record play sessions: add `crowd-sourced` to `GameAnalyticsType` and
`gameTypeForPath`, add it to the `game_sessions_type_valid` check in a new migration, apply that first, then drop the
`null` case in `analyticsGameType` (`GameLandingExperience.tsx`). A rejected type fails the whole analytics batch.
Follow the files a past game touched: `grep -rl '"squares"' app components lib types`. At least: `VenueGameKey`, card and
path (`lib/venueGameCards.ts`), `GAME_TILE_THEMES`, `GAME_TITLE_LINES_BY_KEY`, `GAME_THEME`, `VENUE_HOME_GAME_KEYS`,
`AuthNavigationGuard`, `AppBar`, `GameChrome`, `GameLandingExperience`, `VenueHubClient`, `venueGameTransition`,
`analytics`, admin section, `/info` (only what is live), `/rules`, support, privacy, `SYSTEM_CONTEXT.md` and a
CLAUDE.md feature row plus a **Standing rules** section here. Flag off must be byte-inert: prove no tile, 404 routes,
no extra requests on Venue Home. Not here: Results page, Share to social, prizes (Phase 14); TV (15).

### CR1 — Review of Phases 2–11 (done 2026-11-30)
Looked hardest at: hidden answers leaking, forged channel messages, double pay, seat and presence races, judge injection,
stuck games, reconnect, cost per game, §4. Nothing is live, so nothing needed shipping early. Every finding marked
*proven* was made to happen against the real code and the real SQL (PGlite); the tests that did it were in
`docs/crowd-sourced-plan_CR1_PROBES.md`, deleted once CR1.2 and CR1.3 had turned them into real tests (in git history).

| # | Finding | Where | Origin | Severity | What happens | Fix | Phase |
|---|---|---|---|---|---|---|---|
| F1 | **Wrong points.** A game everyone walked away from is won by whoever opens the page first | `lib/crowdSourced/engine.ts:192` (`endIfDeserted`), `server/service.ts:476` (`advance`) | introduced (3, 4) | important | Proven. 2v2, all leave after round 1. 20 hours later one player opens the page, their phone asks to advance, the other team counts as gone: forfeit win, 20 points, dated that day | A phase overdue by more than `abandonAfterMs` ends as abandoned, whoever is back | CR1.1 |
| F2 | **Wrong points.** An outage of more than 45 s for the whole bar gives the game to the first phone back | `engine.ts:192`, `:808` | introduced (3) | important | Proven. 1v1, 50 s without network: the first phone back wins 20 points; the other, one second later, is told it's over | After an unattended gap, everyone missing gets a short time to return | CR1.1 |
| F3 | Answers sent in time are lost when many lock in at the buzzer | `engine.ts:712`, `rules.ts:31`, `server/service.ts:44-48` | introduced (3, 4) | important | Proven with ten phones in Closing Time. Each commit must win a compare-and-swap, and 750 ms is too short for the queue. Database round trip 40 ms: none to two answers lost of ten; 80 ms and 160 ms: four. Four to six players at 40 ms: none | Wait longer before ending a phase where many answer at once; retry faster | CR1.1 |
| F4 | An answer that had to retry starts judging on its old clock | `service.ts:201` (`useFirstClock`) | introduced (4) | nit | Proven. After 3 s of retries the judge has 2.97 s instead of 6, so local matching may decide, and Closing Time has no retry | Old clock only for "was it in time?" | CR1.1 |
| F5 | **Wrong points.** The same-opponents rule is dodged by a throwaway player | `supabase/migrations/20261130210400_crowd_sourced_points.sql:134-149` | introduced (10) | important | Proven. The same two people are paid 20 points three games running: each time a new throwaway joins the lobby and leaves right after Start | A new face counts only if they answered at least once | CR1.2 |
| F6 | A game whose payment failed three times is never paid once its text is erased | `service.ts:375-380` (`viewGame` answers `gone` before paying) | introduced (10); D68 shortens the wait at quiet bars | minor | Proven. Payment times out at the end, nobody opens the page for a day, the row is erased: no points, ever | The hourly cleanup hands back unpaid games; the cron pays them | CR1.2 |
| F7 | A player can break the judging with a made-up answer id | `app/api/crowd-sourced/games/[id]/action/route.ts:17`, `judge.ts:147`, `engine.ts:734` | introduced (4, 5) | important (cheating) | Proven. The id `__proto__` makes every AI verdict of that question vanish: the opponent's right answer scores 0, and on your own turn you get a free retry every turn. The AI is still paid for | Accept only ids our phones make; build verdict maps that can't be poisoned | CR1.3 |
| F8 | The word list is easy to dodge | `content/contentLine.ts:37-62`, `engine.ts:560`, `view.ts:113-127` | introduced (2, 5) | important (moderation) | Proven. Spaces or dots between letters, `@ $ ! *`, Cyrillic letters, 9 for g, repeated letters and a few missing words all pass. Ideas to teammates are never checked by AI, and with the AI off, down or over its cap the text reaches every phone | Fold those spellings; never show the text of an answer nobody could check | CR1.3 |
| F9 | Leaving is refused to a phone that has sent too many requests | `service.ts:173` | introduced (4) | nit | Proven. 429 on Leave; the player is stuck as "in another game" until the seat goes quiet | Skip the limit for leaving | CR1.4 |
| F10 | "Reconnecting" can stay up though messages arrive; a channel that failed to open is never tried again | `components/crowd-sourced/useCrowdSourcedGame.ts:160-193`, `usePrivateChannel.ts:26,37` | introduced (7) | nit | By reading. One failed request shows it for up to 20 s; a rejected `setAuth()` leaves that phone polling every 10 s all game | A message clears it; reopen with growing waits | CR1.4 |
| F11 | Lobby seats of people who closed the page aren't freed | `engine.ts` `join`, `20261130132017_crowd_sourced_games.sql` | by design | nit, no phase | Proven. A side full of people who left refuses a sixth ("full"), and they're carried into the game | Watch in Phase 12; the host can start a new lobby | – |
| F12 | `signup-sweep`'s own comment said daily; it runs hourly | `app/api/cron/signup-sweep/route.ts` | pre-existing | nit | – | Fixed with D68 | – |
| F13 | **Wrong points, rare.** What is left of F2: a bar-wide drop of about 25–35 s that starts early in a question can still give the game to the first phone back | `engine.ts` `endIfDeserted`, `welcomeBack` | introduced (3); found in CR1.1 | important, unlikely | Proven by simulation (`playThroughCutOff`, 600 games each): 1v1, 25–33 s: 4–8 of 600 (about 1%); 2v2 and 3v3: 0–2 of 600; under 22 s or over 36 s: none. The question's own clock covers the drop, so the phase isn't overdue when the first phone returns, while the other phone's last heartbeat was up to 20 s before the drop | A team forfeits only if an earlier event had already found it missing | CR1.5 (fixed 2026-12-02) |

**Checked and sound:** hidden answers (only `view.ts` builds what a phone sees; every response and message compared with the
secret boards); private channels (phones can't send; a refused send is an error, not silence); double pay (ledger key, game
row lock, advisory locks in one order); seat and lobby races; AI injection (the player's text can only pick an answer id the
board has, or none) and the verdict cache; the daily AI cap and kill switch; table grants and row security; account
deletion; §4 words and look; the Live Trivia grading helpers moved to a shared file are unchanged; the content pipeline
keeps every count. Known and disclosed: an answer the AI checked is kept with its verdict, without any link to who typed it.

**Plausible, unverified:** none.

### CR1.1 — Timing: deserted games and answers at the buzzer (done 2026-12-01)
Built as written below, except the three things in D69 (5 s, not 15; arrival order; a retry's clock). Results and traps:
`docs/crowd-sourced-plan_PHASE_CR1.1_HANDOFF.md`.

Opus 5.5 / high. Files: `lib/crowdSourced/engine.ts`, `rules.ts`, `seat.ts` (`dueAt`), `server/service.ts`; tests
`tests/lib.crowdSourced.engine.test.ts`, `tests/api.crowd-sourced.test.ts`. No migration. Do F1 and F2 together: they meet in
`reduce`.
1. **Rules** (`rules.ts`, the only home for numbers): `unattendedAfterMs: seconds(15)`, `returnGraceMs: seconds(20)`,
   `abandonAfterMs: seconds(120)`, `collectGraceMs: 2500`.
2. **F1.** In `reduce`, first thing after the draft is made: if the phase isn't the lobby, `deadlineAt` isn't null and
   `nowMs - deadlineAt > abandonAfterMs`, clear `judging` and `enter(d, "abandoned", null, "abandoned")`. Nothing else is
   applied. Two present phones always advance within seconds, so a phase that overdue means nobody was there. This also
   covers a leave or a submit that arrives first, and `closeIfDeserted`.
3. **F2.** Otherwise, if overdue by more than `unattendedAfterMs`, and **at least one** seat's `seen` is within
   `awayAfterMs`: give every seat that hasn't left and isn't recent `lastSeenAt = nowMs - awayAfterMs + returnGraceMs`
   before `refreshPresence`, only ever forwards. They then have 20 s before they count as away or gone. Without the "at
   least one" condition `tidy` would keep reviving dead games. Don't touch seats that `left`: a team that walked out still
   forfeits. A grace must not be given again and again while one phone stays: it can't be, because that phone advances the
   phase and the gap never opens again. Prove it with a test (one phone stays, the other never returns: forfeit within
   `returnGraceMs + forfeitAfterMs` of the return).
4. **F3.** In `deadline`, for `tip_off` and `closing` the grace is `collectGraceMs`; for `turn` and `swing` it stays
   `submitGraceMs` (one player answers). `submit`'s own "too late" test keeps `submitGraceMs` everywhere, on the answer's
   first clock, so nobody gets more time to type. `seat.ts` `dueAt` must say the same as the engine or phones ask early
   (a wasted request). When everyone has answered the phase still ends at once (`closeIfAllIn`). In `service.ts`,
   `BACKOFF = { stepMs: 10, maxMs: 80 }` and enough tries to cover 2.5 s at an 80 ms round trip, stopping at a time limit
   rather than a count. Cost: at most about 1.75 s of waiting after a buzzer somebody missed; no extra request in the
   normal case. Don't raise database work: log one `cas-exhausted` line when the limit is reached, and report in the
   handoff how many commits a ten-phone buzzer takes.
5. **F4.** `apply` passes the engine the fresh `game.nowMs` always, and a submit carries `receivedAtMs` (the first attempt's
   database clock) in the event. The engine uses it only for the "too late" test and for `receivedAt` (which decides the
   Tip-Off order). Clamp it to at most `nowMs`. A phone can't set it: `service.ts` fills it after the request is parsed;
   test that a value in the request body is ignored.
6. **Must fail first** (probes `api.test.ts` A, B, G and `burst.test.ts`): walk away after round 1, return after 20 h →
   `abandoned`, no ledger rows; same after 121 s; a 50 s outage in 1v1 → still playing, the second phone can answer; the
   same outage and the second phone never returns → forfeit; ten phones at -300 ms and at 0 ms with a 40 ms and an 80 ms
   round trip → all ten answers judged; after 3 s of retries the judging deadline is 6 s from the commit. Also run
   `npm run test` in full: the simulation and the two flow tests know the old timings.
7. If ten phones at 80 ms still lose answers, stop and say so in the handoff: the next step is an append-only answers
   table (a migration, its own phase), not a longer wait.

### CR1.5 — A team must be seen missing twice (done 2026-12-02)
Results and measurements: `docs/crowd-sourced-plan_PHASE_CR1.5_HANDOFF.md`.
Opus 5.5 / high. Files: `lib/crowdSourced/engine.ts` (`endIfDeserted`), `tests/lib.crowdSourced.engine.test.ts`,
`tests/lib.crowdSourced.simulation.test.ts`, the two flow tests if their timing moves. No migration.
1. **F13.** One team gone counts only if `d.before` (the state before this event) already had every one of its seats away
   or left. The first event that finds it missing only records that (the seats become `away`, which is a commit and a
   broadcast, so a phone that is really there answers with `return`); the next event, at least 3 s later, ends the game.
   Both teams gone still ends at once as abandoned: nobody is paid, and `tidy` must not need two visits. A team that walked
   out with Leave is already `left` in `d.before` and forfeits exactly as today.
2. The existing tests that expect a forfeit on the first event will say so; the only one found in a trial was "no time is
   given when the game was never left alone" (its second half).
3. **Must fail first:** in the simulation test, add 22, 25, 28, 30, 33, 36 and 40 s to the cut-offs, 600 seeds, 1–3 a side.
   Before: 4–8 forfeits of 600 in 1v1 at 25–33 s. In a trial of this exact change: 0, 0, 0, 1, 0, 0, 0 (1v1) and one in all of
   2v2 and 3v3. Allow at most 2 of 600 per row, and say the real numbers in the handoff.
4. Also test: a phone shut for good still loses; how much later than today (measure: at most one question, 33 s); two
   phones on a team, one away long ago and one just missing: not a forfeit until both were seen missing.
5. `howToPlay.ts` says "a team with nobody here for 45 seconds loses". It stays true enough; don't add words.

### CR1.2 — Points: new faces and unpaid games (done 2026-12-01)
What was built, and one departure from step 1: `docs/crowd-sourced-plan_PHASE_CR1.2_HANDOFF.md`.
Opus 5.5 / high: a points migration. Files: one new migration, `engine.ts`, `types.ts`, `service.ts` (`summaryOf`, line 117),
`server/cleanup.ts`, `app/api/cron/signup-sweep/route.ts`, `scripts/test-crowd-sourced-sql.cjs`, the API and cron tests.
Existing migrations are read-only: copy the latest definition of each function and change only what is named here.
1. **F5.** Each seat in the engine counts its accepted answers (`answers`, starts at 0, +1 in `submit`; a game already
   running has none, read as 0). `summaryOf` puts `answers` in each `summary.seats` entry. In a new migration,
   `pay_crowd_sourced_points`: in the same-opponents test, a player on the other side is a new face only if they answered
   at least once. Keep the old result when the summary has no `answers` (games that ended before). Two people alone stay
   as they are: paid the first time, 0 after. The advisory-lock order, the ledger key and the grants don't change.
2. **F6.** Same migration: `crowd_sourced_cleanup` also returns `unpaid`: up to 20 ids of `complete` games with a seat that
   has no ledger row, ended in the last 7 days, oldest first. Erasing stays exactly as it is: payment reads only `summary`,
   the seats and `ended_at`, which erasing keeps, so the privacy page's "two days" stays true. `cleanUpGames` then calls
   `payGame(id, null)` for each, one at a time, in their own transactions (each payment locks its own players; two games in
   one transaction could deadlock). Paying twice is impossible (ledger key), and points keep the day the game ended. A
   game that still can't be paid is tried hourly for a week and logged once a run. Check with `explain` that finding
   them reads only the last week's games (add a partial index if not). `viewGame` pays before answering `gone`.
3. `tests/crowd-sourced-server-contract.test.ts:99` pins who calls `payGame(`: add `server/cleanup.ts` (keep the loop
   there, not in the route).
4. **Must fail first:** probes `api2.test.ts` J (three games, throwaways 5 and 6: pays 20, 0, 0) with K as the control, and
   `api.test.ts` D (payment fails at the end, a day passes, the cron runs: paid, once; run again: nothing). Also: a real
   third player who answered does make a new game payable; a player who answered and then left still counts as a face.
5. Apply by CLAUDE.md §Database changes: the code running live ignores the new fields, so the migration is safe before the
   deploy. Check grants after (`service_role` only). Run `npm run test:crowd-sourced-sql` and `test:account-deletion-sql`.

### CR1.3 — Answer ids and the word list (done 2026-12-02)
What was built and what changed: `docs/crowd-sourced-plan_PHASE_CR1.3_HANDOFF.md`.
Sonnet 5.5 / high. Files: `app/api/crowd-sourced/games/[id]/action/route.ts` and the suggestion route, `server/http.ts`,
`judge.ts`, `engine.ts`, `view.ts`, `types.ts`, `content/contentLine.ts`; tests for each. No migration. The AI prompt and
model don't change, so the paid grading gate isn't rerun.
1. **F7.** One helper in `server/http.ts`, `clientId(value)`: `/^[A-Za-z0-9-]{1,64}$/`, else `""` (answered 400 as now). Use
   it for `submissionId` and the suggestion id; check what the phones send (`crypto.randomUUID`-like) still passes. Second
   wall: `judge.ts` collects verdicts in a `Map` and returns `Object.fromEntries`; `engine.ts` builds `safe` the same way
   (line 734). Test both walls separately: the engine alone must survive `__proto__`.
2. **F8, spelling.** In `checkContent`, also test these readings of the text, each blocked if any is: symbols as letters
   (`@`→a, `$`→s, `!` and `|`→i and l, `9`→g, `*` as any one letter between letters); Cyrillic and Greek lookalikes
   as Latin; runs of single letters joined ("n i g g e r", "c.u.n.t"; three or more in a row); a letter repeated more than
   twice cut to two and to one; for slurs only, two neighbouring short pieces joined ("cu nt"). Add the compounds that
   pass today (`cocksucker`, `motherfucker`, `dickhead`, and the plural and -ed forms `normalizeAnswer` doesn't fold). Whole
   words still: no substring matching.
   **Innocent answers must pass**, as a list in the test: `7 11`, `3d`, `a b c`, `u s a`, `h&m`, `grapes`, `cocktail`,
   `Scunthorpe`, `hello!`, `$5`, `AT&T`, `p!nk`, `ke$ha`, `yahoo!`, `e.t.`,
   `assassin`, `analysis`, `shih tzu`. (`Dick's` is blocked today; that stays.) Run the new check over every label and alias in `data/crowd-sourced/` and over the
   judge fixtures (`tests/lib.crowdSourced.judge.test.ts`, `judgeGate.ts`) and list in the handoff every one whose result
   changed. `contentLine.ts` also decides what a board may publish (`content/boards.ts`, `groupings.ts`): a board that
   stops being playable is a false positive to fix, not to accept.
3. **F8, unchecked text.** A "no" decided without the AI (`degraded`) keeps its text from other people: `judgedView` and
   `turnResultView` send `text: null` when the verdict was degraded, unless the text is a match. Carry `unchecked: true` on
   the judged submission and the turn result the way `unsafe` is carried. The player who typed it already has it on their
   phone. The screens already handle `text: null` (a crude answer); check the wording there doesn't accuse ("hidden", not
   "crude") at 289 and 350 px.
4. **Must fail first:** `engine.test.ts` (word list and `__proto__`) and `api.test.ts` C, C2 and H from the probes.
5. Teammates' ideas keep only the word list: AI checks on ideas would triple the AI bill.

### CR1.4 — Leaving and reconnecting (done 2026-12-01)
As built: both as written below. The library retries `CHANNEL_ERROR` and `TIMED_OUT` by itself (checked in the installed
2.95.3 and against it in a browser), so only a channel that failed to open is tried again from our code. Details:
`docs/crowd-sourced-plan_PHASE_CR1.4_HANDOFF.md`.

Sonnet 5.5 / medium. No migration.
1. **F9.** `service.ts` `opened(load)` takes whether to enforce the limit; `act` passes "no" for `leave` only. Must fail
   first: probe `api.test.ts` F (`rate_calls` 500, then leave → 200 and the seat is free). `submit`, `start`, `advance`
   still answer 429. Leaving stays cheap to repeat: a second leave is `no_change`/`not_in_game` with no commit; test it.
2. **F10.** `useCrowdSourcedGame.ts`: a valid message on the game channel clears `offline`. `usePrivateChannel.ts`: if
   `setAuth()` rejects, or the channel reports `CHANNEL_ERROR` or `TIMED_OUT` and the client library isn't already retrying
   it (read the installed `@supabase/realtime-js` before deciding), try again after 1, 2, 4, 8, then every 15 s, only while
   the page is visible, and stop on unmount. One channel at a time: remove the old one first. No new request while
   connected. Must fail first, in `tests/components.crowd-sourced-game.test.ts`: `setAuth` rejects once → the channel opens
   on the second try and polling stops; a failed request then a message → no "Reconnecting".

### Phase 12 — Playtest and launch
1. Agent: rehearse on a hidden venue with 2, 4 and 10 real phones (iPhone and Android, web and app). Write
   `docs/crowd-sourced-device-checklist.md`. Measure §8 against reality.
   Also measure F3 (ten people lock in at the buzzer, real network) and watch F11. Look for `cas-exhausted` in the logs:
   none is expected. Read the real round trip to the database: above about 100 ms, F3 needs an append-only answers table
   (a migration, its own phase), not a longer wait.
2. Andrew: one real playtest night. Judge fun, length (target 15 minutes), clarity, spice, wrong verdicts (the admin verdict list),
   and decide scoring (D27) and question style (D26).
3. Gate: ≥ 40 boards, CR1 fixes merged, judge gate passed, no stuck game and no answer sent in time but lost (F3) in 30 rehearsal games, name cleared, store
   rating answers updated (D19: up to 18+), `LEGAL_LAST_UPDATED` (`lib/legalInfo.ts`) bumped in the launch PR, **before** the flag goes on. Check what each store needs to apply a rating
   change, including whether it needs a new build, at the start of this phase.
4. Launch: Andrew says go → env flag → redeploy → verify live. No app release: the apps load the website (if store
   metadata must change, use `docs/native-app-release-runbook.md`). Rollback: flag off.
5. Two weeks later: compare usage and cost with the baseline.

### Phase 12.1 — Report and block, and the store answers (D153)
**All three steps done 2026-12-22 (D154); both store reviews pending.** As built, and the answers given: the 12.1 handoff.

1. In a game, a player can report a typed answer or a team name, and hide a player's text for themselves. Reports are kept for the
   admin with the text, the game and the time, and go with the account when it is deleted. Keep it to one tap and one confirm.
2. Update Privacy, Support and Rules to match; bump `LEGAL_LAST_UPDATED`.
3. Google Play: answer the rating again ("natively allow users to interact or exchange content": Yes, with the moderation
   questions). Apple: `userGeneratedContent` true; if 2.0.2 is still in review it may have to be pulled and resubmitted, or go
   with the next version. Both need Andrew's sign-in or OK. Steps and earlier answers: `player-survey-invite-plan_PHASE_4_HANDOFF.md`.

### Phase 13 — Scheduled game nights (done 2026-12-01; migration applied 2026-12-02)
As built: §9, D70–D77 and the Phase 13 handoff. Built behind `NEXT_PUBLIC_CROWD_SOURCED_PRIZES_ENABLED`, off; turning it on
needs Andrew's answer to §10 question 1. **Never merge 13 without 14:** `tests/promo-coverage-contract.test.ts` pins the missing
Share to social design as `["crowd_sourced"]`; Phase 14 empties that list.

### Phase 14 — Prize and Share to social (done 2026-12-01; migration applied 2026-12-02)
As built: D78–D83 and the Phase 14 handoff. Asked for: behind the same flag, off. One `rewardDefinitions` entry with its own id, one Prize per winning team member up to the
partner's maximum; gated on a scheduled night; `game_winner`; own sweep that pays only its
id, atomically, once per occurrence, honoring minimum players and no-contest (a night with fewer than three finished
games per table pays no prize). Add `ChallengeGameType`, descriptions, wizard, owner display, Results competition and
adapter, `PromoGameId`, `PROMO_THEMES`. On screen: Prize, never Reward. The owner copy says the questions can be
risqué. Read the Standing rules of `docs/rewards-system-plan.md`, `docs/partner-results-page-plan.md`,
`docs/partner-social-promo-plan.md` and `docs/game-themes-plan.md`. Official rules text: `/rules`.

### CR2 — Review of Phases 13–14 (done 2026-12-01)
Looked hardest at: who gets a Prize, cheating, paying twice, a partner's changes, dates and time zones. Nothing is live, so nothing
was shipped early. *Proven* = made to happen on the real routes, the real night SQL, the real sweep and the real
`award_cycle_winner` (PGlite; only the campaigns stubbed). The tests and which shows what:
`docs/crowd-sourced-plan_CR2_PROBES.md` (deleted in CR2.5, when every one was a real test; read it at `79332d22`). The code reviewed is `9736adb4`; the probes ran with CR1.2 (`a8d317b7`) in the tree.

| # | Finding | Where | Origin | Severity | What happens | Fix | Phase |
|---|---|---|---|---|---|---|---|
| F14 | **Prize lost.** A partner who changes the date or time while a night is being played ends it for the players, with no warning | `lib/nightPrizeCascade.ts:50` (the guard only runs when the change would end the Prize), `nights/night.ts` `followCalendar` | introduced (13, 14) | important | Proven three ways. In the third game, "starts next week" → the night ends as *cancelled* with everything played: nobody paid (B), and a one-off's Prize is gone (B2). In the second, "two hours earlier from next week" → over at once with two games each: nobody paid (C) | While a night with a Prize is open past the doors, only the title can change | CR2.1 (fixed 2026-12-02) |
| F15 | **Prize lost.** A one-off night moved to another date after one person sat down | `lib/nightPrizeAwards.ts:67` (spends a one-off whatever the outcome) | introduced (14) | important | Proven. One team came, the partner moved it a week. The waiting room is *cancelled*, the sweep retires the Prize without a word (D81 says a new time keeps it), and next week's winners get nothing (A). Moved back the same day, it can't be opened at all: the evening counts as done (K2, K) | A cancelled night spends nothing; one that never had a game doesn't use up its evening | CR2.1 (fixed 2026-12-02) |
| F16 | **Prize lost.** A night that starts between the check and the write | `lib/nightPrizeCascade.ts:50-55` | introduced (14) | important, unlikely | Proven (D): not refused, the Prize retired, the round being played finishes and pays nobody | Check and write in one database function, under the night's lock | CR2.1 (fixed 2026-12-02) |
| F17 | **Paid twice.** One sweep that sees two nights of one single-night Prize pays both | `lib/nightPrizeAwards.ts:90-97` | introduced (14) | important, unlikely | Proven (V): maximum 1, two people paid. The bar's Prizes are read once a run, so a Prize spent on the first night still looks active for the second. Needs the first night unpaid when the second ends (sweep failing for that bar, or the night moved a week on) | Remember what this run has spent (Live Trivia's sweep does: `spentCampaignIds`) | CR2.4 (fixed 2026-12-02) |
| F18 | **Cheating.** A seat counts as playing, answered or not | `20261201150000` `crowd_sourced_night_commit` (`games + 1` at the start), `lib/crowdSourcedPrizes.ts:67,86` | introduced (13, 14) | important | Proven. One person with two phones, the second only left open: three games "played", 600–0 each, Prize won, in under half an hour, every week (Y, real games to the end). Minimum of 10 met by two people and eight phones that sat down and were shut (E). Gone home in game 2 without tapping Leave: paid; tapped Leave: not (F) | Count a game for somebody only if they answered in it; require a minimum | CR2.2 (fixed 2026-12-02) |
| F19 | **Prize lost.** Between rounds, two minutes with nobody looking ends the night | `nights/night.ts` `betweenRounds` (`gaveUp`) | introduced (13) | important | Proven (U). After round 2 everybody's phone is away for 2 min 10 (Wi-Fi, or a pocket): the first one back ends the night on the spot, and the other, a second later, is told it's over. Nobody has three games: no Prize. The night's own version of F2 | Two minutes from when a team is first seen missing, starting again after a gap nobody watched | CR2.3 (fixed 2026-12-02) |
| F20 | **Prize lost.** One walkout, one Wi-Fi drop or one late team, and nobody at the bar wins | `lib/crowdSourcedPrizes.ts:83-84` (D78), `nights/standings.ts` `credited` | introduced (14), by design | important; **Andrew's choice (a)** | Proven. Winners at 900, their last opponent shuts a phone: nobody (T). Two minutes without Wi-Fi in one game: nobody (J). A team lifted to first by its average after a walkout can't collect, and blocks the team that finished all three (R). So does a team that came late (S). D78's reason doesn't hold: a thrown game "played to the end" counts and scores more than a walkout (Y) | Two finished, none walked out of; first team that qualifies | CR2.5 (fixed 2026-12-03) |
| F21 | Sitting down early on one team reserves a Prize on another | `lib/crowdSourcedPrizes.ts:92` (`joinedAtMs`) | introduced (14) | minor | Proven (G). Sat alone at the doors, played nothing, joined the leaders after round 1: takes the last Prize from somebody who played all three | Most games first, then the earliest | CR2.2 (fixed 2026-12-02) |
| F22 | A loser who deletes their account after the night can cost the winners theirs | `20261201170000` `crowd_sourced_nights_unpaid` (counts live member rows) | introduced (14) | minor | Proven (H): the count falls below the minimum before the sweep | Count from the games, which keep their seats | CR2.2 (fixed 2026-12-02) |
| F23 | One night that can't be read stops every other night from ending, and partners elsewhere from changing theirs | `server/nights.ts` `settleDueNights` (no catch per night), `lib/nightPrizeCascade.ts:52-53` | introduced (13, 14) | minor | Proven (I): the oldest night throws, so none after it is settled, run after run; and a partner at another bar is told "Couldn't pay this game's prizes first" | Catch per night; a partner's change waits only for their own bar | CR2.4 (fixed 2026-12-02) |
| F24 | A single night's Prize outlives its night | `lib/nightPrizeSlots.ts:15`, `lib/nightPrizeAwards.ts` | introduced (14) | minor | Proven. Nobody opened the page that night: no night row, so the Prize stays on Venue Home and the TV for good (L). And a Prize can be created for a night that has already begun: it can't be won, and stays for good (M, Q) | The wizard leaves out a one-off that has begun; the sweep retires what has passed | CR2.4 (fixed 2026-12-02) |
| F25 | Ending the Prize before the sweep takes it from winners | `lib/ownerCompetitions.ts` `deleteOwnerCompetition` | pre-existing (every Prize); worse here | minor | Proven (X). Between the last game and the sweep (5 minutes, or up to half an hour after the 90 if no phone closed the night) "Archive — stop it, winners keep theirs" pays nobody | For a game-night Prize: pay first, and refuse while its night is being played | CR2.1 (fixed 2026-12-02) |
| F26 | On the night clocks go forward, a night that starts after 10:30 PM isn't offered past midnight | `lib/categoryBlitzScheduleTime.ts` `listScheduleWindowOccurrences` (steps of 24 hours) | pre-existing | nit | Proven (O), four zones, 2027-03-14: somebody new can't join until it ends; players already in it aren't affected | Step by calendar day | **in `docs/CATEGORY_BLITZ_CONTINUOUS_DEFAULT_PLAN.md`**, CR2.6 |
| F27 | A team whose phones were all locked for 45 s at the start of a round waits it out | `nights/night.ts` `teamIsHere` against `seatWithinMs` | introduced (13) | minor | Proven (W). Seats are kept for three minutes ("a trip to the bar isn't leaving") but a team exists only if one phone was seen within 45 s, the length of the break itself. It sits out 15 minutes, and may run out of evening for its third game | Hold the round up to 30 s for such a team | CR2.3 (fixed 2026-12-02) |

**Checked and sound:** one Prize per person per night (ledger key) and the maximum, under `award_cycle_winner`'s lock; two sweeps at
once; a sweep that dies half-way; a Prize at another bar, night, weekday or game; a Prize made after the start; the weekday in the
Prize against the night's own date in four zones over 400 days (P); nights past midnight; a cycle key that can't change once a
night is over; nobody playing for two teams, joining a night's game by its code or switching sides; a stale or deleted member
at a round's start; pairings a team can't choose; the night's view (no seed, no answers, no user ids); grants and row security;
Share to social naming a Prize only for the schedule it is pinned to (for a series of several nights the day is
only in its how-to-win words, as for Live Trivia); Results; both switches off.

**Plausible, unverified:**
- Two sweeps, and a round starting while its player deletes their account, on two real connections. By reading: safe. Award counts after
  taking its lock; the round and the deletion take rows in the same order except for somebody who sits down and deletes their account at the
  same instant, where one of the two fails and nothing is lost. Not run: downloading PostgreSQL was refused to this session.
- ~~`nightResults.ts`'s embedded read on a real PostgREST.~~ **Checked 2026-12-02** after the migrations were applied: the same select on
  production answers without an error (no nights yet, so no rows).

### CR2.1 — A partner's change never costs players their Prize (done 2026-12-02; migration applied 2026-12-02)
**As built:** as specified below, in `20261202120000_crowd_sourced_schedule_change.sql`. `changeNight`'s `write` is now told `protect` and answers
`NIGHT_UNDER_WAY` when the database refused; `updateNightSchedule` / `cancelNightSchedule` take `protect` and call the new function. Step 5 is
`settleNightPrizeBeforeEnding` in `lib/nightPrizeCascade.ts`, called by `deleteOwnerCompetition` after one extra read
(`getChallengeCampaignDefinitionId`); `/api/owner/competitions/[id]` answers 409 with the words. Tests: 11 new whole-night and unit tests, SQL
checks with 11 deliberate breaks all caught, and every part of the fix shown to fail a test when undone. See the CR2.1 handoff.

Opus 5.5 / high. Files: one new migration, `lib/nightPrizeCascade.ts`, `lib/crowdSourced/server/schedules.ts`, `lib/ownerSchedule.ts`,
`lib/ownerCompetitions.ts`, `lib/nightPrizeAwards.ts`, `scripts/test-crowd-sourced-sql.cjs`, `tests/night-prize-awards.test.ts`,
`tests/api.crowd-sourced-nights.test.ts`, `tests/crowd-sourced-night-schedule.test.ts`.
1. **One function that checks and writes** (F14, F16): `crowd_sourced_schedule_change(p_schedule_id, p_change jsonb, p_protect boolean)`,
   SECURITY DEFINER, `service_role` only. `p_change` null = cancel. Lock the schedule row, then its open nights, `for update`. With `p_protect`,
   if one of them is `playing` or `break`, change nothing and answer `under_way`, unless only the title differs. Otherwise write the schedule **and
   raise the `version` of every open night by one, in the column and in `state`**, so a round that was being started from the old calendar loses
   its compare-and-swap and reads the new one. `crowd_sourced_night_open` takes the schedule row `for share` first, so a night can't be opened in
   between. Lock order everywhere: schedule, then night. `createNightSchedule` stays as it is.
2. `changeNight`: protect whenever **any** active Prize is pinned to the schedule (not only one that would end), and say so with the existing
   409 words. Title-only edits always pass. The order stays: refuse, pay what is owed, write, retire. `previewNightChange` is unchanged.
3. **F15.** In `payPrize`, a one-off is spent only by a night whose `result.reason` is `played` or `no_show`. `cancelled` leaves it alone (a
   schedule that is really cancelled retires its Prizes in `changeNight`).
4. **An evening isn't used up by a night that had no game.** `crowd_sourced_night_open`: if the row for that (schedule, date) is over, has
   no row in `crowd_sourced_night_games` and its result is `cancelled` or `no_show`, delete it and insert the new one (its members go with
   it; nothing else refers to it). `crowd_sourced_night_here`'s `done` leaves such rows out **unless** the evening's end has passed: the caller
   filters by end time already. A night with a game stays over for good: never two nights with games on one date.
5. **F25.** `deleteOwnerCompetition`, for a `CROWD_SOURCED_PRIZE_DEFINITION_ID` prize only: refuse while its night is under way (same words,
   409), else `payNightPrizes({ venueId })` first and refuse if that bar's payment failed. Other games' Prizes: unchanged (a note in
   `docs/rewards-system-plan.md` says the same gap exists there). Don't import campaigns in a file named after the game (server contract).
6. **Must fail first:** probes A (next week's winners are paid), B and B2 and C (refused; the night plays on and pays), D (with the real function:
   start first → refused; change first → the start re-reads and no round begins), K2 (sits again), X (refused during, paid after). Also:
   a title-only edit passes mid-night; a night with no Prize can still be changed mid-round, as today; another bar's night doesn't matter; two
   changes at once. Break the SQL on purpose, as 13 and 14 did.
7. Migration: needs `20261201150000` and `20261201170000` first. Cost: the same number of calls (one function for one update).

### CR2.2 — Only people who play count (done 2026-12-02)
**As built:** as specified below, with choice (b) (D87). Migration `20261202140000_crowd_sourced_night_prize_answers.sql` (applied to production
2026-12-02) replaces `crowd_sourced_nights_unpaid`: each member gains `answered`, each night `players`. `readUnpaidNights` refuses a row without
them (an old function), so the night stays unchecked instead of paying nobody. `PrizeNight.players`; `PrizeMember.answered` replaces `games`.
`NIGHT_PRIZE_DEFAULT_MIN_PLAYERS` (6), `NIGHT_PRIZE_LEAST_MIN_PLAYERS` (4), `NIGHT_PRIZE_MIN_PLAYERS_MESSAGE`. The partner's terms now say "need to
answer". Tests: E, F, G, H, Y (both halves) on the real routes, the SQL count (extra games, a cleanup-closed game, a missing or non-number count, a
deleted account), an idea against a wrong answer on the game routes, the wizard and `createNightReward`. 15 deliberate breaks, all caught. See the
CR2.2 handoff.

Opus 5.5 / high. Files: one new migration, `lib/crowdSourcedPrizes.ts`, `lib/crowdSourced/server/nightPrizes.ts`, `lib/nightPrizeAwards.ts`, `lib/rewards.ts`
(`createNightReward`), `components/rewards/CreateRewardWizard.tsx`, `lib/rewardDescription.ts`, `app/rules/page.tsx`, tests.
CR1.2 already puts `answers` in each seat of a game's `summary` (`service.ts` `summaryOf`), and the hourly cleanup keeps summaries.
1. **F18, F22.** `crowd_sourced_nights_unpaid` (replaced in a new migration) also answers, per member, `answered`: the night's games with
   `extra_for` not their team in which `summary.seats` has their `member_id` with `answers >= 1`; and, for the night, `players`: how many different
   member ids answered in any game, **counted from the summaries**, so a deleted account still counts. A missing `answers` reads as 0: no night has been
   played anywhere. A game closed by the cleanup has no seats and counts for nobody. Leave `members.games` alone: Results reads it.
2. `decideNightPrize`: `games` becomes `answered` in `isEligible`; `minPlayers` compares with `players`. Keep "left the night": all three.
   `pointsEarned` unchanged.
3. **F21.** Order by `answered` (most first), then `joinedAtMs`, then the id. Tied teams still take turns.
4. **Choice (b), recommended:** `createNightReward` refuses a missing minimum (`RewardTermsError`), the wizard starts at 6 and offers no "none" for this
   Prize; the lowest is 4 (two a side). Put the two numbers in `lib/crowdSourcedPrizes.ts`. If Andrew says no, skip this step only.
5. Wording, kept short: the fine print ("Play at least 2…" → "Answer in at least 2 of your team's 3 games", "most games first, then first to sit
   down"), the wizard's minimum line ("…this many players answer that night") and `/rules` (the sentences listing who wins and the minimum).
6. **Must fail first:** probes E (below the minimum: nobody), F (player 3 unpaid, as player 4), G (`[1, 3]`), H (paid), and Y with a minimum
   of 2 (below it). Also: one answer a game is enough; an idea isn't an answer; an answer in an extra game alone counts toward `players`, not
   toward the member's own games; a wrong answer counts. Y with the second phone typing one letter a game still wins at a minimum of 2:
   write that in the test's name, it is what choice (b)'s number is for.

### CR2.3 — A quiet room (done 2026-12-02)
**As built:** as specified below (D84, D85), in `lib/crowdSourced/nights/night.ts` (`missingSince`, `holdFor`, `nearlyHere`), `shapes.ts`
(`missingSince?`, `hold?`) and `rules.ts` (`holdMs`). One departure: the break doesn't clear `missingSince` itself, because it is always null
when a round starts (a round needs two teams). Tests: 18 new engine tests, U/U3/W/W2 on the real routes and night SQL, one phone test, and the
simulations with Wi-Fi drops; every part of the fix, broken on purpose, fails a test. 5-team nights inside 90 minutes, old engine against new:
with phones locked in breaks and drops of 1, 2 and 5 minutes, 152 of 300 against 300 of 300 (one phone a team, half locked: 106 against 294).
See the CR2.3 handoff.

Opus 5.5 / high. Files: `lib/crowdSourced/nights/night.ts`, `shapes.ts`, `rules.ts`, tests `lib.crowdSourced.night`, `api.crowd-sourced-nights`,
`components.crowd-sourced-night`. No migration (the state is jsonb; a night already open has none of the new fields, read as null).
1. **F19.** `NightState.missingSince: number | null`, null when a break begins. In a break: ready → null; not ready and null → now; not
   ready and `now > missingSince + noShowMs + awayAfterMs` (nobody asked for 45 s, so nobody was here) → now again. `gaveUp` = not ready and
   `now >= missingSince + noShowMs`. Put nothing in `deadlineAt`: the lobby would count down to a round. A phone's heartbeat (20 s) ends it.
   **Tried in CR2 and reverted:** U and U2 play on; U3 (one team really gone, the other watching) ends after 170 s instead of 120; every other test
   passes except "everyone gone but one: played on without them after two minutes", whose time moves.
2. The last round is special: when no team is owed a game the night ends at once, as today; don't touch that.
3. **F27.** `CROWD_SOURCED_NIGHT.holdMs: seconds(30)`. When a round is due and a team that is owed a game was seen within `seatWithinMs` but not
   within `awayAfterMs`, the round waits until that team is back or `holdMs` after `startTime`, whichever is first; set `deadlineAt` to that
   moment so phones ask. Only one hold a round, never past `endsAt`, and only if two teams are ready without it. Before the first round too.
4. **Must fail first:** U, W (t3 comes back 10 s late and plays; doesn't come back: starts at 30 s without it). Also: a hold can't be
   extended by a phone that comes and goes; a team that tapped Leave is never waited for; `endsAt` still ends everything; the simulated
   nights (100 ordinary, 250 chaotic, and 1,000 once) with bar-wide drops of 60, 130 and 300 s between rounds, none of which may end a
   night early while two teams come back. Say in the handoff how many 5-team nights still finish inside 90 minutes, before and after.

### CR2.4 — The sweep (done 2026-12-02)
**As built:** as specified below (D86). `payNightPrizes` keeps a `spent` set; `settleDueNights` catches per night and answers
`failed: { nightId, venueId, message }[]` (the bar found by one more `loadNight`, only for a night that failed), logs `[NightPrize] settle-failed`
per night and `settle-stuck` when a whole run's worth fail; report errors carry `venueId`, and `payFirst` (`lib/nightPrizeCascade.ts`) refuses
only for its own bar's or an unknown bar's. `nightSlots` leaves out a single night from its start. The hourly look is `retirePassedPrizes` in
`lib/nightPrizeAwards.ts`, run when `venueId` is null and `hourly` (default: the run's UTC minute < 5); it reads
`listActiveCampaignsForDefinition` (new, `lib/challengeCampaigns.ts`) and, only if a single night's Prize exists, `readPrizeSchedules` (new,
`lib/crowdSourced/server/schedules.ts`: the schedules with their unfinished or unchecked nights embedded, one PostgREST read, checked on
production). The cron route is unchanged: its report now carries `retired` on the hourly run. Tests: 21 new; V, I (both halves), L, M and Q fail
on the old code; 17 deliberate breaks: 16 caught, and one showed a redundant line, now removed. See the CR2.4 handoff.

Opus 5.5 / high. Files: `lib/nightPrizeAwards.ts`, `lib/crowdSourced/server/nights.ts`, `lib/nightPrizeCascade.ts`, `lib/nightPrizeSlots.ts`,
`app/api/cron/resolve-live-trivia-winners/route.ts` (report only), tests. No migration.
1. **F17.** A `spent` set for the run: a one-off is added to it **before** its first award and skipped afterwards, also if its own payment threw
   (the next run retries it). **Tried in CR2 and reverted:** V pays one person; the two night-Prize test files pass.
2. **F23.** `settleDueNights` catches per night, logs one line with the night's id, goes on, and answers `failed` too. `payNightPrizes` reports a
   failed settle under its own scope; `changeNight` refuses only for an error of its own bar: settle errors of other bars don't count
   (return `venueId` from `crowd_sourced_nights_due`'s ids by loading, or mark the scope; no migration needed). Twenty nights that can never be
   read would still hold up newer ones: log it loudly, don't build more.
3. **F24, in the wizard:** `nightSlots` leaves out a one-off whose `startTime` has passed. A repeating night stays, whatever is being played.
4. **F24, in the sweep:** on the run in the first five minutes of each hour only, one read of the active one-off Prizes with this definition id.
   Retire one whose schedule is gone or inactive, or ended more than `overdueMinutes` + 30 ago, if no unfinished or unchecked night of that
   schedule exists. Use `updateChallengeCampaign({ id, isActive: false })`; never a winner. Cost: 720 small reads a month, plus one read
   of the schedules only when there is such a Prize.
5. **Must fail first:** V, I (both halves), L, M and Q. Also: L doesn't retire a one-off moved to a later date, one whose night is still being
   played late, or one ended but not yet paid; switched off, still nothing is read.

### CR2.5 — What a team must have played (done 2026-12-03)
**As built:** as specified below, with choice (a) (D88). `NightStanding.walkedOut` (optional: a night stored before has none, read as 0).
`decideNightPrize` reads only the night's `standings` (`PrizeNight.winners` is gone): the teams with `games >= 3`, `finished >= 2` and
`walkedOut === 0`, at the best place among them. `PRIZE_FINISHED_GAMES` became `PRIZE_TEAM_GAMES` (3) and `PRIZE_TEAM_FINISHED` (2). Fine print
"The team must finish 2 of its 3 games and leave none."; `/rules` defines "played the whole night" and says "the highest team that played the
whole night". Tests: T, R, R2, S, S2, a walkout, the Wi-Fi, ties and a stored night (pure, on the real `standings`); J and T on the real routes and
sweep; `walkedOut` in the standings. 8 deliberate breaks, all caught. See the CR2.5 handoff.

Opus 5.5 / high, after CR2.2 (same function). Files: `lib/crowdSourcedPrizes.ts`, `lib/nightPrizeAwards.ts`, `lib/crowdSourced/nights/shapes.ts` and
`standings.ts` (one more number), `lib/rewardDescription.ts`, `app/rules/page.tsx`, D78 and §9, tests. No migration. **If Andrew keeps D78, do only step 3.**
1. `NightStanding` gains `walkedOut`: counted games that ended as a forfeit the team didn't stay for. A night already stored has none: read as 0.
2. **Who qualifies (recommended):** three counted games, at least two of them played to the end, none walked out of. A game both teams had
   gone from (`abandoned`: the Wi-Fi) isn't a walkout. The team that stayed still gets its average (D72); nothing about the points changes.
3. **Who wins it:** the best-placed team that qualifies, level teams together. Not only first place: a team that can't collect (it came late, or
   has a walkout) must not block the one that can. The screens and Results go on showing the night's own winners; `/rules` says "the highest
   team that played the whole night".
4. Wording: "The team must finish all 3" → "The team must finish 2 of its 3 games and leave none"; the same in `/rules`.
5. **Must fail first:** T, R (with c: two finished and one stayed, c now qualifies and is paid; add R2 where c has only one finished: a is paid), S (nobody
   there has three counted games: still nobody; add S2 where a has), J (paid). Also: a team that walked out of its first game and won
   the other two isn't paid; two forfeits aren't enough; `cancelled` and `no_show` pay nobody, as today.
6. What this can't stop, for the handoff: friends playing badly on purpose. CR2.2's minimum is the only defence.

### Phase 15 — TV board (done 2026-12-05)
As asked: one display mode, chosen only in `selectVenueScreenState`; one game holds the screen (a game night first, then the
oldest pick-up game that kept "Show on TV"); peek only; the public view only. Amends D21/D26 of `docs/fire-tv-app-plan.md`:
Crowd Sourced is on every display (TV app and Silk alike) wherever its own switches let it be played. As built: D119–D124 and
the Phase 15 handoff.
- **Migration** `20261205130000_crowd_sourced_tv.sql`: `crowd_sourced_games.show_on_tv` (default on), `crowd_sourced_load`
  returns it, `crowd_sourced_set_tv` (the server sets it after checking the host), `crowd_sourced_tv` (the TV's one read).
- **Server:** `lib/crowdSourced/server/tv.ts` (`getCrowdSourcedTv`: switches, then `readTv` in `store.ts`, then `publicView`
  or the night's names and totals). `showOnTv` in `service.ts`, `POST …/action { type: "tv", show }`.
- **Display:** mode `crowd-sourced` in `lib/venueScreen.ts`; pace in `lib/venueScreenTiming.ts`; theme in
  `lib/venueScreenBrand.ts`; fixtures `?mode=crowd-sourced` and `?mode=crowd-sourced-night` in `lib/venueScreenDebug.ts`;
  screens `components/venue-screen/CrowdSourcedTvScreen.tsx` and `TvCrowdSourcedNight.tsx`; words `lib/crowdSourced/tv.ts`.
  `CrowdStage` has a `tv` size.
- **Phone:** the host's lobby has a "Show on TV" switch (`Switch` in `Screen.tsx`, used in `GameRoom.tsx`).
- **Tests:** `tests/crowd-sourced-tv.test.ts` (the real SQL), `tests/lib.venueScreen-crowd-sourced.test.ts`, the lobby test,
  and the contracts that now name the TV (`crowd-sourced-server-contract`, `crowd-sourced-nights-contract`).

### X1 — Play across bars, all games (reserved)
Write `docs/cross-bar-play-plan.md` when Andrew says go. Covers Crowd Sourced, Live Trivia, Speed Trivia, Category Blitz
and later games. Category Blitz already has a shared room (`lib/categoryBlitzRoom.ts`, flag off). Questions it must
answer: matchmaking versus shared rooms, time zones, which venue's points and prizes count, moderation between
strangers, presence, display and cost.

## Standing rules

- **One switch.** `NEXT_PUBLIC_CROWD_SOURCED_ENABLED` is read only in `lib/crowdSourced/flags.ts`. Anything a player, partner
  or visitor could see or request because of this game follows it (`tests/crowd-sourced-wiring-contract.test.ts`).
- **Hidden answers** reach a phone only through `lib/crowdSourced/view.ts`. The one other way out of the server is
  `/api/admin/crowd-sourced`, admin only.
- **The TV** (Phase 15) gets `publicView` and names only, built in `lib/crowdSourced/server/tv.ts` from one read
  (`crowd_sourced_tv`) that marks nobody present and moves nothing on. Its place among the display's games lives only in
  `selectVenueScreenState` (D121); a game night in play (`nightInPlay`) ranks above Live Trivia (D140) on Auto and shows on the Crowd Sourced
  channel, on no other. Its moments go through the display's effects gate; nothing replays on a poll (D122).
- **Points** move only in `pay_crowd_sourced_points`. Never feed a prize (D7, D8).
- **The Prize:** `lib/nightPrizeAwards.ts` is the only payer, for its own definition id, at a night a Prize is pinned to; who is
  paid is decided only in `lib/crowdSourcedPrizes.ts`, from the night's own `result`. A schedule with a Prize changes only
  through `changeNight` (`lib/nightPrizeCascade.ts`), and every change to a schedule is written only by `crowd_sourced_schedule_change`, which refuses
  anything but a new title while a night with a Prize is played (CR2.1). A game-night Prize is ended only after
  `settleNightPrizeBeforeEnding`. Files named after the game never import campaigns or definitions. A single night's Prize is
  spent once a sweep (its `spent` set) and retired only by its night or by the hourly look, never while a night of it is unfinished or unpaid
  (D86). One night that can't be ended never stops the others; a partner's change waits only for its own bar's (CR2.4). Only people who
  answered count, read from the games' summaries by `crowd_sourced_nights_unpaid`; a Crowd Sourced Prize always has a minimum of at least
  `NIGHT_PRIZE_LEAST_MIN_PLAYERS` (D87, CR2.2). The Prize goes to the best-placed teams that played the whole night (`PRIZE_TEAM_GAMES` games, `PRIZE_TEAM_FINISHED` of them
  finished, none walked out of), read only from the night's stored `standings`; the night's own winners stay what the screens show (D88, CR2.5).
- **The database** is reached only from `lib/crowdSourced/server/` (`lib/leaderboard.ts` reads the ledger by the name exported there); its clock is the only clock. Channels are private and
  listen-only for phones.
- **Game nights:** a night changes only in `reduceNight`, committed only by `crowd_sourced_night_commit`; a round starts only on
  a request. `nights/` and `server/night*` may use the game's code, never the other way round. A team is called what its
  first member named it, else its list name, read only through `nightTeamLabel` (D144); a finished night keeps the name
  for Results but not who typed it (`namer` is nulled by `finish`). A night pays nobody. `isCrowdSourcedPrizesEnabled` is the one reader of the prize switch. Between rounds, only
  watched time counts toward giving up on a missing team, and a due round holds at most once, at most `holdMs` (D84, D85, CR2.3).
  No clock ends a night that has started (D138): only its games, a missing team, or `quietEndMs` of silence from everyone in
  it, which is what ends a night everybody left (the sweep marks nobody, so `missingSince` never counts then). A night not
  started `firstRoundWithinMinutes` after its start is a `no_show` (D141). `ends_at` is the calendar's block, nothing more.
- **No cron, no polling worker, no timer** on the server. Phones ask to advance. The one exception is the erasing of typed
  text (D68), which rides on `signup-sweep`; it never runs a game, and it is not behind the switch.
- **Rounds dealt:** a game or night deals only from the view `crowd_sourced_playable_boards` (active, and its survey
  question not switched off), and the admin's "in the game" reads the same view; the build and import keep a
  switched-off question's board, so switching it on restores the round (D131, `tests/crowd-sourced-off-questions-contract.test.ts`).
- **Every rule number** lives in `rules.ts`, every points number in `points.ts` (and, pinned equal, in the migration).
- **Originality:** §4, everywhere the game appears (`tests/crowd-sourced-originality-contract.test.ts`). Agents never
  write survey answers (D9); the practice question is never a real one (D52).
- **AI judge:** OpenAI only, through the daily cap in the database. A prompt or model change reruns the gate (5.1).
- **Analytics names:** `GameAnalyticsType` must stay inside the `game_sessions` check: migration first, then the code.
- **Wording:** "round", never "board"; an answer shows its "points" (D12).
- **Survey page (§13):** only real people's answers (D9). Nobody sees another person's answer; after answering, a person
  sees no count of any kind (D116). Only the open tranche is asked (D100); order is random for each person, tilted toward questions with fewer
  answers (D97). No account, name, email or raw IP is kept. `CROWD_SURVEY_ENABLED` is read
  only in `lib/crowdSourced/flags.ts`. Survey questions come only from `crowd_survey_questions`, read only in
  `lib/crowdSourced/server/survey.ts` (D110; seeded from the sheet on 2026-12-11; the sheet is now the build's copy, refreshed only by `crowd-sourced:survey-pull`). Survey
  counts reach rounds only through the build's `--survey` snapshot, never typed into the sheet. The survey's tables are
  reached only from `lib/crowdSourced/server/survey.ts`, and answers are written only by `crowd_survey_answer`; no count
  goes back to the page (D116); a saved answer gets `{ ok: true, saved: true }`, a quiet refusal a bare `{ ok: true }` (D102). `tests/crowd-survey-contract.test.ts` pins this.
- **Survey admin and export (S4):** nothing is deleted except a whole question with its answers, permanently (D112), only
  through `crowd_survey_question_delete` (needs the answer count the admin was shown); otherwise the one change is a
  person's `status`, only through `crowd_survey_set_status`, which moves `people` by the difference. Reads are aggregated in the database or paged, never a
  whole table. Flagged text reaches only the admin's per-question list, never the export or a round. The export holds no
  link between one person's answers (columns are packed). Only full tranches go into rounds unless named (D108).
- **Daily update (D152):** only `lib/crowdSourced/server/refresh.ts`, called last by the `signup-sweep` cron; its rules are pure, in
  `lib/crowdSourced/content/refresh.ts`. Always give the import every round in the game: it switches off what it isn't given.
  It logs counts only, never an answer. `crowd_sourced_round_rules` holds hidden answers: server only
  (`tests/crowd-sourced-refresh.test.ts`).

- **Report and block (D154):** everybody in a game gets the same broadcast, so hiding is done on the phone, only by `hideSeats`
  (`lib/crowdSourced/safety.ts`): a new place that shows a name, a team name or typed text must read the state it returns.
  `blocked` comes only on reads made as the player; when it is missing, keep what the phone knew. Never tell the other player.
  Reports hold only what the reporter could already see (`typedBy`), never a secret answer. Server code:
  `lib/crowdSourced/server/safety.ts` (`tests/crowd-sourced-report-block.test.ts`).
- **The phone screen** (P1–P7 of [crowd-sourced-phone-clarity-plan.md](crowd-sourced-phone-clarity-plan.md)): no screen shows a
  count of answers (`tests/components.crowd-sourced-game.test.ts`, `tests/venue-screen-crowd-sourced-round.test.ts`). While
  anyone is answering, the question, clock, whose turn it is and the box are fully on screen, and the game is playable with no
  TV. **With the keyboard up**, a player with a box sees only the question, the clock beside Back, the box right under the question,
  what went wrong, and ideas (T1, T2, T5 of [crowd-sourced-typing-plan.md](crowd-sourced-typing-plan.md)). Move those rows with
  `order-*` only: a new `<input>` closes the keyboard mid-word. The game is drawn on the page (`GameLayer`), never inside
  `GameLandingExperience`'s boxes, which hide the box on iPhones. It doesn't scroll (only very large text or the smallest screens, when nothing else is left to give up); what gives way is
  measured (`useSqueeze.ts`), never one keyboard height. Only a name may be cut with "…". The waiting team's Steal message
  stays in the middle until the Steal is over (`tests/components.crowd-sourced-layout.test.ts`,
  `tests/components.crowd-sourced-callout.test.ts`). jsdom has no layout: after any change to this screen run
  `npm run crowd-sourced:screens` (from a checkout with no `.env.local`); every check must fit. After any change to a typing
  screen or its wrapper also run `npm run crowd-sourced:iphone`: an iPhone reports a box it hasn't painted as visible, so only
  its pictures count.

## 12. Planning notes for the next agent

- **Survey admin is the question editor only (admin simplification Phase 3, D6, 2026-12-11).** The old panel and its route
  `/api/admin/crowd-survey` are gone: no tranche view, link tags, arrivals, answers drill-down or dropping a person, tag or
  time window (F29's bulk drop has no screen now; the `crowd_survey_set_status*` functions stay in the database). Agents
  read tranche fill and rounds ready with `npm run crowd-sourced:survey-status`. A new question's tranche is set by
  `lib/crowdSourced/server/surveyQuestions.ts` (highest tranche being asked now); an edit sent with no tranche keeps its own.
- `SYSTEM_CONTEXT.md` says Claude Haiku grades Category Blitz. At planning time the only Anthropic import in `lib/`
  was `lib/usernameModerator.ts`; the statement looks out of date. Don't copy that design. Grade through `lib/openai/`.
- `app/privacy/page.tsx` no longer names Anthropic (D40). Setting `ANTHROPIC_USERNAME_MODERATOR_API_KEY` would send
  usernames there: update the page first.
- Scale on 2026-11-29 (read-only count): 18 venues (13 visible), 271 accounts, 285 venue profiles, 20 Category Blitz
  rounds in 30 days. Small rooms are the normal case, which is why 1v1 works and no bots are added.
- The web searches behind §6 and Phase 0 read result summaries, not full license pages. Re-read a page before relying
  on it. Not legal advice; have counsel look at the name and §4 before launch if Andrew wants certainty.
- `creditSeasonalPoints` accepts only `squares` and `bracket` sources (a SQL check); this game needs its own ledger.
- TVs show Live Trivia, Pick 'Em, Snatchphrase, (since 2026-12-10, fire-tv D44) Category Blitz and (Phase 15, merged by
  `docs/crowd-sourced-tv-display-plan.md` Phase 0) Crowd Sourced; Squares and Bracket stay off
  (`VENUE_SCREEN_RESERVED_GAMES_ENABLED = false`).
- `vercel.json`, `lib/supabaseAdmin.ts` and `.env.local` are off-limits per CLAUDE.md; nothing here needs them.

## 13. Survey website (S0–S6, CR3)

Andrew's ask (2026-12-05, D91): a website with the questions on it, friendly, fun and approachable, phone first. He
sends it to 10 people, asks them to send it on, and so on; it also goes on Reddit and anywhere else that makes sense.
His choices: D92–D95. Planning's defaults: D96.

**How it works for a visitor.** Open the link → one tap "I'm 18 or older" → a question, a box, Skip → after answering,
the crowd cheers once and the next question pops in with sparks, no count shown (D116) → next. Questions come in a
random order for each person (D97), from the open tranche (D100). After 10: a big **Send it to friends** button
(the phone's own share sheet, or copy link) and "10 more?". The person's link carries their own short code, so the admin
page can see how far each chain went.

### Where to share the link

Every link carries a source tag (`?s=reddit-samplesize`, `?s=bar`, …) so S4's admin page shows what works. Rules
change: S5 re-reads each community's current rules before Andrew posts and records what it found. Andrew posts from his
own accounts; agents never post for him. Every post says honestly that it's for a bar game he's building.

| Where | How | Notes |
|---|---|---|
| **The chain** (main engine) | Andrew texts 10 people personally; the end screen asks each to send it to 3–5 friends | A chain only grows if each person brings in more than one who answers. The "your match" moment and a one-tap share are what keep it going. S6 measures generations |
| **r/SampleSize** | A post in its required title format, audience "Everyone" (18+) | Made for surveys. Check its tags and any karma or account-age minimum |
| **r/takemysurvey, r/SurveyExchange** | Short post; for SurveyExchange, answer others' surveys in return | Small but welcoming |
| **Survey-swap sites** (SurveyCircle, SurveySwap) | Free account; earn answers by answering other surveys | Answers skew to students; fine for this |
| **Local subreddits** (Andrew's city and partner bars' cities) | Only where the rules allow surveys | Many ban them; skip those |
| **Not** r/AskReddit, bar or bartender subreddits | – | AskReddit bans surveys; trade subreddits ban promotion unless a moderator agrees first |
| **Partner bars** | A table/bar QR card (`?s=bar`), the bartender's word, the bar's own social post | Andrew asks partners; S5 makes the card |
| **Hightop's own social** | Instagram/Facebook/TikTok Story with a link sticker, a pinned post | Andrew posts |
| **Trivia hosts and DJs** Andrew knows | Read the link out or show the QR at their nights | Bars full of exactly the right people |
| **Groups Andrew belongs to** | Facebook groups, Discord or Slack communities, group chats, LinkedIn/Threads/X | Follow each group's rules; ask an admin where unsure |
| **Existing players** (one push or Activity note) | Only with Andrew's OK at the time | A message to real users; small audience (~270 accounts) |
| **Paid panel** (Prolific, CloudResearch Connect) | Only after S6 and Andrew's yes (D94) | Fast, reliable, costs money |

### S0 — Andrew's question review (D99) and the tranches (D100)
0. **First, an agent proposes the tranches** (Sonnet 5.5 / medium), on `feat/crowd-sourced`: add a `tranche` column to the
   sheet right after `question` (check `readSheet` reads by name first, as S1 step 2 says; `npm run crowd-sourced:build`
   output must not change). Tranche 1: 50 questions, about 35 standard and 15 spicy, a spread across topics (no topic more
   than 4), picking the questions most people would answer the same few ways (a specific moment, short answers people
   converge on, §4), none that needs a region or age to answer. Then tranches of 100 in the same spirit, spicy spread evenly, until
   all are placed. Skip retired `cs-001`–`cs-100` and the practice question. Rewrite `docs/crowd-sourced-questions.md`
   grouped by tranche, then topic, so Andrew reads tranche 1 first. Commit.
1. Andrew reads every question, in the readable list `docs/crowd-sourced-questions.md` (by topic) or in the sheet
   `data/crowd-sourced/starter-questions.csv` (Numbers, Excel or VS Code). He edits only the sheet: reword, add rows at the
   bottom with the next number, delete rows he doesn't want (fine until launch, nothing has answers), and change any
   `tranche` number to move a question earlier or later. Never renumber `id`.
2. When he says he's done, an agent (Sonnet 5.5 / low) on `feat/crowd-sourced`: checks the sheet still reads
   (`npm run crowd-sourced:build`, `npx vitest run tests/crowd-sourced-*`); lists what changed against the last commit
   (reworded, added, deleted ids) for Andrew to glance at; flags duplicates and near-duplicates, questions over 120
   characters, and a spicy question not marked spicy; reports each tranche's size,
   spicy share and topics (tranche 1 must still have at least 45, about 30% spicy; say if his edits broke that and
   suggest swaps, never make them unasked); rewrites `docs/crowd-sourced-questions.md` by tranche, then topic; runs `npm run crowd-sourced:survey-questions` if S1 has added it (retired by D110, 2026-12-11); commits.
3. **Done when** Andrew says the questions are final. Later edits still work (D95), one batch at a time.

### S1 — Survey back end
Goal: save answers safely and pick good questions. Out of scope: the page's look (S3), admin (S4).
1. Start: worktree `.claude/worktrees/crowd-sourced`, branch `feat/crowd-sourced` (holds the 972 questions; `main` merged
   in 2026-12-05). Read §6, §8's survey costs, D89–D96 and `supabase/SECURE_TABLE_MIGRATION_CHECKLIST.md`.
2. **Sheet:** add an `ask` column to `data/crowd-sourced/starter-questions.csv`, right after `tranche` (or after `question` if S0 step 0 hasn't run yet), all blank. First
   check that `readSheet` in `lib/crowdSourced/content/boards.ts` reads columns by name; fix it if not, and keep
   `npm run crowd-sourced:build` output unchanged (run it before and after, diff).
3. **Question file** (retired 2026-12-11 by D110; the questions are in `crowd_survey_questions`)**:** `npm run crowd-sourced:survey-questions` wrote `data/crowd-sourced/survey-questions.json`
   (`id`, `question`, `style`, `tranche`, sheet order; blank tranche = the highest number), leaving out `ask = no`, retired `cs-001`–`cs-100` and the practice question
   (D52). A contract test fails if the file differs from what the sheet gives, so an edit that isn't published fails CI.
   Server code only; extend the "never imported by client code" contract (Phase 2) to cover it.
4. **Migration** (one new file; all RLS on and forced, `service_role` only, no `anon`/`authenticated` grants):
   - `crowd_survey_respondents`: `respondent_hash` (pk), `code` (unique, 6 characters, their share code), `source`
     (≤ 32), `ref_code` (the code they arrived with, nullable), `generation` (0 = no code, else the referrer's + 1),
     `status` (`ok` | `dropped`), `created_at`.
   - `crowd_survey_answers`: `question_id`, `respondent_hash`, `answer` (1–60 chars after trim), `normalized`,
     `flagged` (failed the word list), `created_at`. Unique (`question_id`, `respondent_hash`). Index (`question_id`,
     `normalized`).
   - `crowd_survey_progress`: `question_id` (pk), `people`. Kept by the RPC, so the picker reads ≤ ~1,000 rows.
   - RPC `crowd_survey_answer(...)`, SECURITY DEFINER: insert (a repeat is a quiet success that changes nothing), bump
     `progress`, and return `{ same, total }` for the match line from two indexed counts over that question's rows.
     Revoke from `public, anon, authenticated`; grant `service_role` (`tests/security-definer-execute-contract.test.ts`).
   - No account id, so nothing touches `auth.users` and account deletion has nothing to cover. Say so in the handoff.
   - Apply under CLAUDE.md §Database changes; `supabase migration list` and `--dry-run` must show only this file.
5. **Routes** `app/api/ask/`, private and no-store, all 404 while `CROWD_SURVEY_ENABLED` is off:
   - `POST start`: sets an httpOnly random cookie (one year), creates the respondent with `source` and `ref_code` from
     the landing URL, returns their `code` and the first 10 questions. `respondent_hash` = HMAC of the cookie value with a
     server secret already set in production (check names with `vercel env ls`; never read or print a value).
   - `POST answer` `{ questionId, answer | skip }`: id must be one the server served this sitting; length; word list
     (the game's, `lib/crowdSourced/`, CR1.3): a flagged answer is saved, counts in `total`, and is never echoed back;
     returns `{ same, total }` (D93). Never returns any other answer's text.
   - `POST next`: 10 more.
6. **Picker** (`lib/crowdSourced/survey/pick.ts`, pure, seeded, tested): skip questions this person answered or skipped
   and those at 100 people. **Open tranches (D100):** the lowest tranche not yet full is open; the next one also opens
   once the open one has 90% of its answers (`sum(min(people, 100))` against `100 × questions`). If a person has fewer
   than 10 open questions left, fill the sitting from the next tranche up, so nobody runs out. Draw **at random for each
   person** (D97), weighted toward questions with fewer people (start with weight `(100 − people)²` and tune it in
   tests) so a tranche fills evenly and no two people get the same order; the open tranche always comes before an
   overflow one; at most 3 spicy in 10, never first. Counts come from `crowd_survey_progress`,
   cached ≤ 60 s per server instance. All numbers in `lib/crowdSourced/survey/rules.ts`.
7. **Defences:** honeypot field; an answer sooner than 1.5 s after its question was served is refused quietly; rate
   limits through `lib/rateLimit.ts` (read how it stores first) by a hashed requester address (never stored): starts
   ≤ 5 a minute, answers ≤ 30 a minute, ≤ 200 answers a day per respondent. Consider Vercel BotID's basic check only if
   it's free on this plan; say what it costs before adding it.
8. **Gate and hosts:** add `/ask` and `/api/ask` to `proxy.ts` the way `LEGAL_PUBLIC_PREFIXES` lets `/privacy` through,
   open on both hosts with the domain split on; the shared link is `https://hightopchallenge.com/ask`, so check
   `lib/domainSplit.ts` serves it on the apex and doesn't bounce it to `play.`. Change nothing else in the gate. No ads or
   player runtime there (`lib/playerRuntimePaths.ts`). `robots: noindex`.
9. **Switch:** `CROWD_SURVEY_ENABLED` (server-only), one reader in `lib/crowdSourced/flags.ts`. Independent of
   `NEXT_PUBLIC_CROWD_SOURCED_ENABLED`; give `/ask` an explicit, commented exemption in
   `tests/crowd-sourced-wiring-contract.test.ts`, since the page never names the game.
10. **Privacy page** (`app/privacy/page.tsx`): survey answers are kept without name or account; a cookie stops repeat
    answers; 18+ only. Bump `LEGAL_LAST_UPDATED` (`lib/legalInfo.ts`).
11. **Tests (must fail first where they pin behaviour):** repeat answer, over-length, unknown or unserved id, too fast,
    honeypot, rate limits, flagged text saved and never echoed, `{ same, total }` right, generation from a code, a bad
    code ignored, two sittings get different orders, a simulation of 20,000 answers fills tranche 1 before anything beyond
    tranche 2 is asked and keeps its most- and least-answered questions close, tranche 2 opens at 90%, a person who has
    done all of tranche 1 still gets 10, switch off → 404, `/ask` reachable signed out on both hosts and every other gate unchanged, no column
    that could hold an identifier, grants and SECURITY DEFINER contracts, a PGlite SQL test in the style of
    `scripts/test-crowd-sourced-sql.cjs` (two answers at once to one question count once each, a repeat counts once).

**S1 as built (2026-12-05)** — what S3 and S4 build on. All POST, JSON only (`Content-Type: application/json`, else 415),
`Cache-Control: private, no-store`, 404 `{ code: "not_available" }` while `CROWD_SURVEY_ENABLED` is off.
- `POST /api/ask/start` `{ adult: true, s?, r?, website? }` → `{ ok, code, answered, questions: [{ id, question }], sitting }`
  and, for someone new, the `tp_ask` cookie (httpOnly, `Path=/api/ask`, one year). `adult` is needed only from someone
  new (400 `adult` without it); a returning cookie gets the same `code`. `s` and `r` are the page's `?s=` and `?r=`.
  `questions` empty = "you've answered everything". `answered` counts the person's answers (not skips) for the 25/50/100
  milestones. `website` is the hidden bot field: leave it empty.
- `POST /api/ask/answer` `{ sitting, questionId, answer }` or `{ sitting, questionId, skip: true }` →
  `{ ok: true, same, total }` (`same` counts this answer too: "You and {same − 1} …"; share in 100 = same / total),
  `{ ok: true, skipped: true }`, or a quiet `{ ok: true }` with no counts (refused, D102: show the pop without a number).
  Errors: 400 `length` (empty, no letters or digits, over 60), 400 `unknown_question`, 400 `stale` (sitting expired or not
  this person's: call `next`), 401 `start` (no cookie or unknown person: call `start`), 429 `limited`, 503 `unavailable`.
  Retrying the same question is safe: a repeat returns the first answer's counts.
- `POST /api/ask/next` `{}` → `{ ok, answered, questions, sitting }`; 401 `start` without a known cookie.
- Code: `lib/crowdSourced/survey/` (pure: `rules.ts`, `pick.ts`, `questions.ts`), `lib/crowdSourced/server/survey.ts` (the
  only database access and, since D110, the only reader of `crowd_survey_questions`), `surveyHttp.ts` (cookie, HMAC, sitting token,
  door), `surveyService.ts` (the three routes). Tables: `crowd_survey_respondents` (`status` `ok`/`dropped` is S4's
  switch; a dropped person's answers are saved but not counted toward `people`), `crowd_survey_answers` (skips are rows
  with `skipped`, no text), `crowd_survey_progress`. S4 reads them paged through new functions in its own migration.

### S2 — Survey page mockups
1. One private Artifact, phone size, checked at 390 px and 289 px, no text under 12 px, Nunito. Screens: welcome with
   the 18+ tap; a question (box, Skip, "3 of 10"); the match moment (common answer, rare answer, first to say it); the
   end (Send it to friends, 10 more); "you've answered everything"; switch off / error; the link preview picture
   (1200×630, what shows in iMessage, WhatsApp and Reddit); the bar QR card.
2. Friendly and fun, minimal words: the brand README (`design-system/hightop-challenge-design-system/project/README.md`)
   plus the game's approved little people (D20: crowd of figures, lime `#BEF264`), so the survey feels like the game
   without naming it. Offer two directions at most.
3. **The reward moments (D98), moving in the mockup** so Andrew can tap through them on his phone:
   - every answer: the answer card pops; a row of little figures, with the ones who said the same thing jumping up in
     lime; the "18 in 100" number counts up; the progress dot for this question pops in;
   - variants: a common answer (big crowd cheer), a rare one ("Only 2 in 100", one figure spotlit), the first to say it
     (a burst and "First!"), a skip (a quick shrug, no reward);
   - every 10 done: a bigger celebration (figures confetti-burst across the screen) straight into Send it to friends
     and 10 more;
   - milestones at 25, 50 and 100 answers: a one-off bigger moment, a few words at most.
   Each answer moment lasts at most about 0.7 s and never holds up the next question; a tap skips it.
4. Copy drafts for Andrew, e.g. headline "What would most people say?", sub-line "Quick questions for a bar game. No
   sign-up.", end "Send it to 3 friends. See if they agree."
5. Record his keep/change/cut as decisions. **Done when** Andrew approves the look, the animations and the words.
6. **Approved 2026-12-05 (D106, D107): build look A.** Built: https://claude.ai/artifact/8Pda7fSTwq6WAZidw2G9ZZ; source `docs/crowd-sourced-mockups/survey/project/`
   (`Main.dc.html` holds every screen and moment; the other boards import it). Questions for him: S2 handoff §7.

### S3 — Survey page
1. `app/ask/page.tsx` and `components/ask/`, Tailwind only, built from the approved S2 mockup. Keeps the `s` and `r`
   query values for `start`. One question on screen; the keyboard never hides the question or box at 289×568; Enter
   submits; Skip always visible; Reduce Motion gets fades.
2. **Reward moments (D98)** exactly as approved in S2: transforms and opacity only (Tailwind animation utilities with
   keyframes in the theme, the way the repo already defines them; or the Phase 8 figure drawing in
   `components/crowd-sourced/fx/` if it can be reused without pulling in the game's engine, with the CLAUDE.md
   exception). At most about 0.7 s per answer, tap to skip, the next question's box is ready at once. A light vibration
   through `lib/haptics.ts` (`selection` per answer, `success` at 10); iPhones' browsers ignore it, which is fine. No
   sound. No more than 3 flashes a second. Reduce Motion: fades and the number only.
3. Share: `navigator.share` with the person's link (`https://hightopchallenge.com/ask?r=<code>`), falling back to copy
   with "Copied." In the native app, use the existing share bridge (`lib/nativeApp.ts` rules); don't link the page from
   inside the app.
4. Link preview: static picture under `/brand/web/` (a new file name, since that path is cached forever), title and
   description in the page's metadata.
5. Never show anything about others before the person answers. A lost connection keeps the typed answer and retries
   once with the same question id.
6. **Tests:** whole flow with mocked routes, skip, each reward moment fires once per answer and can be skipped, 10 more, share fallback, the text-size floor contract, 289 px, no ads,
   signed out on both hosts. Browser-test from a scratchpad clone with no `.env.local`. Measure the page's JavaScript
   (target under 60 KB gzipped beyond the shared bundle).

**S3 as built (2026-12-05).** `app/ask/page.tsx` (static) over `components/ask/`; words and the counts-to-words rule in
`lib/crowdSourced/survey/page.ts`. It waits 1.6 s between sends, because the server quietly drops anything sooner.
`/ask` has no site shell, no sign-in redirect and no app banner. Link preview:
`public/brand/web/ask-link-preview-v1.png` (`npm run brand:ask-preview`; new art, new file name). 11.2 KB gzipped of
JavaScript beyond the shared bundle. Cost: a visit calls no function; a sitting is 11 requests. Choices made and what is
unverified: S3 handoff.

### S4 — Admin progress and into rounds
1. **Admin** (desktop admin, beside the game's panel, D65): each tranche's progress (answers against its total, which
   is open, the date it should fill at this pace) and a clear **"Tranche N is full: add its rounds"** line when one fills
   (D100); rounds that would be ready if published now (same rules as
   `buildBoards`), standard and spicy separately against the 40 needed; per question people and status; per source;
   chain depth (people at generation 0, 1, 2, …) and the biggest chains by first-10 code; drop or restore a source or one
   respondent (`status`; kept out of the export, nothing deleted). Paged and per question; never a whole-table read.
2. **Export:** `npm run crowd-sourced:survey-export` (read-only, `node --env-file=.env.local`, through
   `lib/supabaseAdmin.ts`) writes the full current set of `ok` respondents' answers to
   `data/crowd-sourced/raw/survey-latest.csv` (never committed) in `readRawTable`'s format.
3. **Build:** today raw answers only fill empty sheet rows (D28). Add `--survey=<file>`: the survey answers are grouped
   with the same `groupings.json` and normalising and **added** to the sheet's own counts (`total_people` = sheet +
   survey; `sources` gains "survey page"). The file is the whole set, so running it again gives the same boards; it never
   accumulates. Flagged answers count in `total_people` but never appear (§6 content line). `crowd-sourced:suggest` and
   `crowd-sourced:status` take `--survey` too.
4. Andrew's routine (write it into §6 "From answers to boards"), run **each time a tranche fills** (D100), so the game
   grows a tranche at a time: export → suggest (optional, cents) → approve merges → build with `--survey` → `--write` →
   import (ask Andrew first). A tranche's questions that don't make a playable round stay out; S6 lists them.
5. **Tests:** people conserved, dropped respondents left out, flagged answers in totals only, running twice is
   identical, a question with sheet and survey answers adds both, the sheet is never written.

**S4 as built (2026-12-05).**
- Admin: `components/admin/sections/CrowdSurveySection.tsx` ("Crowd Survey", desktop only) over `/api/admin/crowd-survey`
  (`lib/crowdSourced/server/surveyAdmin.ts`). Works while the survey is off.
- "Full by" = what's still missing up to and including that tranche, at the last 7 days' pace (fewer if newer).
- "Add its rounds" shows for a full tranche until at least half its questions are active rounds built from 100 or more.
- "Count rounds" uses the survey's answers alone, by `buildBoards`' rules: the sheet and `groupings.json` aren't on the
  server, so a real build can differ by a round or two.
- Dropping a link tag drops the people who have it now; later arrivals count. Restoring a tag restores everyone in it,
  including someone dropped one at a time.
- Chains start at anyone who arrived without a code (not only Andrew's first 10); the 10 biggest are shown.
- Build: `lib/crowdSourced/content/survey.ts` (`addSurvey`, `rawFromGroups`, `surveyCsv`); export:
  `lib/crowdSourced/server/surveyExport.ts`, `scripts/crowd-sourced-survey-export.cjs`.

### CR3 — Review of S1–S4
Follow CLAUDE.md's review rule: findings table and remedial phases `CR3.1…` here. Look hardest at: a bot flood and
what it costs, one person answering many times, anything that lets one visitor see another's answer, stored
identifiers, the proxy gate (only `/ask` opened), the referral code (guessable? forged generations?), double counting
into rounds, the page's weight on a slow phone.

**Done 2026-12-05.** Reviewed `d948e39d..c49fca5d` on `feat/crowd-sourced` (S1–S4, 67 files). Nothing is live (the
survey switch is off everywhere), so nothing needed reporting at once. Five findings worth fixing, one to investigate;
all are phases below (CR3.1–CR3.4 done 2026-12-05). They block S5 (going live), not anything else. Handoff:
`docs/crowd-sourced-plan_PHASE_CR3_HANDOFF.md`.

Checked and fine: one visitor never sees another's answer (counts only, D102; a repeat returns the first answer's
counts, so guessing costs a new person per guess); flagged text is never sent back; the database holds only an HMAC of
the cookie and salted address hashes kept a day (the limiter's, pruned by the hourly sweep); `proxy.ts` opens `/ask` and
below only (`/asking`, `/venue/x/ask` still gated, tested); `/api/ask` is JSON only, so another site can't post to it;
share codes are random (31⁶ ≈ 887 million), a bad `r` is ignored; the 1.6 s page wait always clears the 1.5 s database
gap, so a real person's answer is never quietly dropped; one person's answers are serialised by a row lock, so a repeat
or two tabs count once; a drop racing an answer moves `people` exactly once; the export and `--survey` build are the
whole set each time and never written into the sheet, so a rebuild can't double count; 11.2 KB of page JavaScript; a
visit costs no function call. Survey tests: 128 pass.

| # | Finding | Where | Origin | Severity | What happens | Fix | Phase |
|---|---|---|---|---|---|---|---|
| F28 | **Bot flood.** Answers have no address limit (D101), so one address can add 150 people a day, each giving 200 answers | `lib/crowdSourced/server/surveyService.ts:77` (`answerSurvey` calls no limiter), `lib/rateLimit.ts:183` | introduced (S1) | important | One laptop with a 20-line script: 10 new people a minute, each answering every 1.5 s. Tranche 1 (5,000 answers) is full of junk in about 20 minutes, 30,000 answers a day. Those questions stop being asked to real people, and junk would become rounds. Money cost is small (one function call and one database call per answer); the harm is the data. Bots can also send a real person's public `r` code, so their junk sits inside a real chain and inflates S6's chain depth | Add an address bucket on answers (one a day) and lower new people per address per day; read BotID's current price and add its Basic check to `start` only if free | CR3.1 |
| F29 | **A flood can't be undone in bulk.** Admin drops one share code or one whole link tag | `lib/crowdSourced/server/surveyAdmin.ts:101` (`parseStatusChange`), `crowd_survey_set_status` in `20261205180000_crowd_survey_admin.sql` | introduced (S4) | important | Bots arrive with no tag, like every real person who came by a friend's link (`shareLink` carries only `r`). Dropping "no tag" drops every real chain; dropping by code means hundreds of clicks. Andrew can't see when a flood began either | Drop or restore everyone who arrived in a time window (optionally one tag), with a count shown first; arrivals per hour for the last two days in the overview | CR3.2 |
| F30 | **Rounds vanish after a drop.** `--survey` takes only tranches that are full now | `scripts/crowd-sourced-build-boards.cjs:114` (`used`), `:218` (`lost` guard skipped with `--survey`) | introduced (S4) | important | Tranche 1 fills, its rounds go into the game. Andrew drops 3 spammers; one question falls to 98. Next time a tranche fills he runs the routine: tranche 1 is "not full", all its rounds leave `boards.json` (one "left out" line), and the import switches them off | A tranche whose survey rounds are already in `boards.json` stays in; with `--survey`, refuse `--write` when a published survey round would be removed, unless `--allow-removed` | CR3.3 |
| F31 | Privacy text says "Nobody else sees what you typed" | `app/privacy/page.tsx:78` | introduced (S1) | nit | Untrue: Hightop's admin reads every answer, and answers many people give appear in the game | Reword (below) | CR3.4 |
| F32 | The respondent key is `SESSION_SECRET`, the players' session key | `lib/crowdSourced/server/surveyHttp.ts:21` | introduced (S1) | nit | Rotating it (say, after a session leak) makes every survey person new, so everyone can answer every question again: double counted | Read `CROWD_SURVEY_SECRET` first, falling back to `SESSION_SECRET` (today's behaviour); note in §6 never to change the survey key while the survey runs | CR3.4 |
| F33 | BotID price unknown (S1 didn't check) | – | – | plausible, unverified | Its Basic check may be free on this plan; Deep Analysis is paid | Investigate step in CR3.1 | CR3.1 |

### CR3.1 — Address limits on answers (F28, F33)
**Done 2026-12-05** (D109), as below; no migration. BotID: Basic free on all plans, Deep Analysis $1 per 1,000 checks;
Basic adds 2.3 KB gzipped plus Vercel's challenge script (not measured). **Added 2026-12-06 (Andrew: "yes, add BotID"):** `instrumentation-client.ts` protects `POST /api/ask/start`; `startSurvey` checks only a new person, before the limiter; a bot gets the honeypot's empty answer (D102); if BotID errors the person goes on and D109's limits still hold. Tests in `tests/api.ask.test.ts`. Unverified until deployed: a real phone on the live site isn't reported as a bot. Handoff:
`docs/crowd-sourced-plan_PHASE_CR3.1_HANDOFF.md`.
1. `lib/rateLimit.ts`: add `crowdSurveyAnswerIpDay: { windowSeconds: 86_400, max: 2_000 }` (a busy bar's Wi-Fi: 40
   people × 50 answers) and lower `crowdSurveyStartIpDay` 150 → 60. One bucket on answers, not two: the minute is already
   held by 10 starts a minute × 30 answers a person.
2. `answerSurvey`: call `limited(request, ["crowdSurveyAnswerIpDay"])` after the sitting, id and length checks and before
   `saveAnswer`, so bad requests don't use the budget. 429 `limited` as today (the page shows "Couldn't save").
3. **Cost (tell Andrew):** one more small database call per answer (~20–40 ms), one limiter row each, deleted within a
   day. At every question full (97,200 answers) that is ~97,000 short-lived rows: cents. Effect: one address can add at
   most 2,000 answers a day (40% of tranche 1), not 30,000.
4. **BotID (F33):** read Vercel's current BotID pricing page and say what Basic and Deep Analysis cost on Andrew's plan.
   If Basic is free, propose adding it to `POST /api/ask/start` only (it needs `initBotId` in
   `instrumentation-client.ts`, which every page loads: measure the added JavaScript). Don't add it without his yes.
5. **Tests that must fail first** (`tests/api.ask.test.ts`): 2,001st answer from one address in a day → 429 while a
   second address still saves; a 400 `length` request doesn't use the budget; the 61st new person from one address → 429.
6. `npm run test`, `npm run lint`, `npx tsc --noEmit`; commit; handoff `crowd-sourced-plan_PHASE_CR3.1_HANDOFF.md`.

### CR3.2 — Drop a flood in bulk (F29)
**Done 2026-12-05**, as below. Migration `20261205200000_crowd_survey_window.sql` applied to production and checked
(service role runs both functions, anon refused, an 8-day window refused, no row changed). Built: `POST
/api/admin/crowd-survey` `{ status, from, to, source?, preview? }` → `{ window: { matched, changed } }` (`source` left out =
any tag, `null` = no tag); a body with `from`, `to` or `preview` is never read as a one-person or whole-tag change. The
panel's "Arrivals per hour" (newest first, empty hours left out; tap one to fill From/To) and From/To/Tag with Drop and
Restore, each counting first ("28 people arrived then. Drop them?"). Hours are whole UTC hours shown in the browser's
time. Handoff: `docs/crowd-sourced-plan_PHASE_CR3.2_HANDOFF.md`.
Was: awaiting Andrew's OK. Branch `feat/crowd-sourced`; one new migration, applied under CLAUDE.md §Database changes.
1. Migration: `crowd_survey_set_status_window(p_status text, p_from timestamptz, p_to timestamptz, p_source text,
   p_any_source boolean, p_dry_run boolean)` → `{ matched, changed }`: everyone whose `created_at` is in `[p_from, p_to)`
   (and whose `source` is `p_source`, null = no tag, unless `p_any_source`). Same row-lock and `people`-difference logic as
   `crowd_survey_set_status` (copy it; don't change the old function). Dry run counts and changes nothing. Window at most
   7 days. Index `crowd_survey_respondents (created_at)`. SECURITY DEFINER: revoke from `public, anon, authenticated`,
   grant `service_role`. Add arrivals per hour for the last 48 hours to `crowd_survey_overview` as a new function
   `crowd_survey_arrivals(p_hours integer)` (don't redefine the overview).
2. `surveyAdmin.ts` + route: `POST { status, from, to, source? }` with `preview: true` first; the panel shows "N people
   arrived then. Drop them?" before it acts. Arrivals per hour as a plain list or small bars in "Crowd Survey".
3. **Tests that must fail first:** a PGlite test in `scripts/test-crowd-survey-sql.cjs`: 3 people inside the window, 2
   untagged real people outside → only the 3 dropped, `people` falls by exactly their answers, restore puts it back;
   dry run changes nothing; an answer landing during the drop counts once. Route test: preview doesn't write.
4. Contracts: `tests/security-definer-execute-contract.test.ts`, grants. Model: Opus 5.5 / high.

### CR3.3 — A tranche in the game stays in the build (F30)
**Done 2026-12-05** (Andrew's OK given). Branch `feat/crowd-sourced`, no migration.
1. `withSurvey` in `scripts/crowd-sourced-build-boards.cjs`: `used` = tranches named by `--tranches`, else full ones
   **plus** any tranche with a question whose published board in `boards.json` has `fromSurvey`. Print "tranche 1 kept:
   its rounds are in the game (cs-xxx at 98)".
2. The `lost` guard applies with `--survey` too: refuse `--write` if a published survey round would be removed, unless
   `--allow-removed` (for when Andrew really wants it out).
3. **Test that must fail first** (`tests/scripts.crowd-survey-rounds.test.ts`): `boards.json` holds tranche 1's survey
   rounds; the export has one tranche 1 question at 98 → today the build removes them; after the fix they stay and
   `--write` without `--allow-removed` never removes a survey round.

### CR3.4 — Privacy words and the survey key (F31, F32)
**Done 2026-12-05.** Branch `feat/crowd-sourced`, no migration. Handoff: `docs/crowd-sourced-plan_PHASE_CR3.4_HANDOFF.md`.
1. `app/privacy/page.tsx`: replace "Nobody else sees what you typed: after you answer, you see only how many people gave
   the same answer." with "Other visitors never see what you typed; after you answer, you see only how many people gave
   the same answer. Answers many people give may appear in our game, never with who gave them." `LEGAL_LAST_UPDATED`
   stays (not yet live).
2. `surveyHttp.ts` `secret()`: `CROWD_SURVEY_SECRET` first, then `SESSION_SECRET` (so today's hashes don't change). Don't
   add the variable to Vercel. One line in §6 and in the S5 runbook: never change the survey's key while it runs.
3. Test: with `CROWD_SURVEY_SECRET` set, the hash uses it; without, it equals today's.

### S5 — Sharing kit and go live
1. Re-read the current rules of every place in "Where to share"; record allowed or not, the title format, minimums, and
   the date read.
2. Write `docs/crowd-sourced-survey-sharing.md` for Andrew, one page per channel, ready to paste: the text to the first
   10 (long and short), each allowed post, the Story caption, a note for partner bars, a script for trivia hosts. Every
   link with its own `?s=` tag. Plus the bar QR card as a printable PDF and PNG (`?s=bar`).
3. Ship batch C under §Batch pushes: one PR, CI green, merge. Before pulling `main` in the main checkout, remove the
   three links there (`data/crowd-sourced/starter-questions.csv`, `docs/crowd-sourced-questions.md`,
   `docs/crowd-sourced-plan.md`; untracked, they'd block the pull); the merged files take their place. Add `CROWD_SURVEY_ENABLED=true` to Vercel production
   (`vercel env add`), redeploy, open `https://hightopchallenge.com/ask` signed out on a phone, give one real answer,
   check it in admin, then drop that respondent.
4. Hand over to Andrew: send to the first 10, then post. Write the handoff with the date the link went out (S6 counts
   from it).

**S5 as built (2026-12-05).** SurveyCircle dropped (it needs its code on a last page we don't have) and SurveySwap left
out (student exchange). Reddit refuses automated reading, so its rules are Andrew's to check in each sidebar.

### S6 — Two-week check
1. 14 days after the link went out: answers so far and per day, the date at this pace when tranche 1 is full (D100) and
   when every question reaches 100 (D97), the spread inside the open tranche; rounds ready (standard and spicy) against 40 and 64; people per source; chain depth
   (did "send it on" work, and at which generation did it stop?); where people stop (answers per sitting); usage against
   §8's survey table; 429s on `/api/ask` in Vercel's logs (real people sharing a bar's or phone carrier's address, D109).
2. If tranche 1 won't be full within 4 weeks of launch (D94): read Prolific's and CloudResearch Connect's current prices,
   propose a capped run for tranche 1's gap (questions, people, dollars) and wait for Andrew's yes. Say when Phase 12 can start.
3. Suggest questions to mark `ask = no` (people don't agree on an answer, or many skip it) as a list; Andrew decides.

### S7 — No counts on the survey page (D116–D118, planned 2026-12-13)

Andrew (2026-12-13): "I don't like how the surveys … tell the user how many people have given the same response … I just
want people to submit answers and move on to the next question. The website should have some reaction/animations that act
as a positive stimulus … Just make the next question POP onto the screen with a popping/sparking animation … a quick
animation will work, doesn't have to be anything outrageous or fancy." He then chose: the whole crowd cheers on every
answer; the typed answer is not shown back; own-progress rewards stay (D117, D118).

Branch `feat/ask-no-counts` (from `main` at `524a7fa8`). Commit each phase locally; S7.3 pushes once.

**What changes for a visitor.** Submit → the crowd strip above the question does one quick cheer (every figure hops once,
lime while in the air, then back to its normal colour; identical every time) → the next question pops in (scale up with a
small overshoot) with a ring of sparks around it, ≈ 0.4 s in all. The box stays focused and the keyboard stays up, as now.
Skip → the crowd shrugs (today's skip moment) and the next question pops in with no sparks. No line under the crowd any
more: no quoted answer, no count, no "Skipped.". Unchanged: dots, "N of 10", the end screen with its burst every 10
("10 done."), the 25 / 50 / 100 milestone, share, "10 more", error and retry. Reduce Motion: no cheer, no sparks, the
question fades in (as now).

#### S7.1 — The page, and the route stops sending counts (Sonnet 5.5 / high)

Read first: this doc's Standing rules ("Survey page (§13)"), `components/ask/*`, `lib/crowdSourced/survey/page.ts`,
`lib/crowdSourced/server/surveyService.ts`.

1. **Tests first (must fail before the change).** In `tests/components.ask.test.ts` add: after an answer the page shows no
   `said that`, `so far`, `first`, `First!` or quoted answer anywhere (visible or `role=status`), with the server replying
   `{ ok: true, saved: true }` **and** with an old-style `{ ok: true, same: 1, total: 1 }` (a stale server must not bring
   the words back); the crowd's `data-moment` is `cheer` after an answer and `skip` after a Skip; a spark burst element
   (`data-sparks`) is present after an answer and absent after a Skip and under Reduce Motion; the 25 / 50 / 100 milestone
   still fires on the right answer. In `tests/crowd-survey-contract.test.ts` add: no `respond(…)` body in
   `surveyService.ts` contains `same` or `total`; `components/ask/*` and `lib/crowdSourced/survey/page.ts` never mention
   `same`, `total`, `in 100`, `first to say`. In `tests/api.ask.test.ts` change the expectations at lines ≈215, 235, 253,
   272, 276, 284 from `{ ok: true, same, total }` to `{ ok: true, saved: true }`; keep the parts that prove nobody else's
   answer text is sent.
2. **Server reply** (`lib/crowdSourced/server/surveyService.ts` ≈ line 132): a saved or repeated non-skip answer replies
   `{ ok: true, saved: true }`; a skip stays `{ ok: true, skipped: true }`; the quiet refusals (too soon, `too_fast`) stay
   `{ ok: true }`. `saved: true` tells the page to count the answer toward 25 / 50 / 100, as the presence of counts did
   before; it reveals nothing the counts didn't. Update the file's header comment (line ≈19).
3. **Copy and rules** (`lib/crowdSourced/survey/page.ts`): delete `firstBurst`, `first`, `resultOf`, `resultWords`,
   `resultSentence`, the `Result` type, `shareFrom`, `rareAt`, `countUpMs`. Add `saved: "Saved."` (screen readers only).
   Add `sparkMs` (≈ 450). Keep `skipped: "Skipped."` for screen readers only.
4. **State** (`components/ask/useSurvey.ts`): `advance` no longer reads `same` / `total`. An answer counts toward
   milestones when the reply has `saved: true` (not on a bare `{ ok: true }`). Replace `result` with
   `last: { id: number; kind: "answer" | "skip" } | null`. Moment after an answer: `moment("cheer", 0, PAGE.momentMs)`;
   after a skip: `moment("skip", …)` as now. `components/ask/api.ts`: `SurveyReply` drops `same` / `total`, adds `saved`.
   Fix the comment on `answerRequest` ("answers a repeat with the first answer's counts").
5. **Crowd** (`components/ask/scene.ts`): `MomentKind` drops `common`, `rare`, `first`; adds `cheer`. In `litPeople`,
   `cheer` lights all 100 with a ripple from the centre outward (delay by distance from the middle column, ≤ 300 ms).
   In `drawCrowd`, a `cheer` figure is lime and `up` only while it is in the air, and back to its normal fill once landed
   and when `settled` (so the resting crowd never looks "100 % agreed"). Delete the rare spotlight and the first-burst code.
6. **Page** (`components/ask/SurveyPage.tsx`): remove the "First!" child of `CrowdPanel`, the result block (the
   `min-h-[58px]` div and `ResultLine`), and `crowdLabel`'s count sentence (label is always "A crowd of 100 people").
   Keep one `sr-only` `role=status` that says `Saved.` / `Skipped.` for the last question. Delete
   `components/ask/ResultLine.tsx`. Pass `popped` (the `last` id and kind) to `Question`.
7. **Pop and sparks**: in `Question`, the heading keeps `key={question.id}`; when `last` is set it uses a new
   `motion-safe:animate-ask-q-pop` (first question of a sitting keeps `animate-ask-in`). New `components/ask/QuestionSparks.tsx`:
   `pointer-events-none`, `aria-hidden`, absolutely placed over the heading's centre, keyed by `last.id`, rendered only for
   `kind === "answer"` and not under Reduce Motion; 8 sparks, each a wrapper with a fixed `rotate-[0deg]` … `rotate-[315deg]`
   class holding a 6 px dot (`bg-[#BEF264]` / `bg-[#FFF1C9]` alternating — add them to `SURVEY_THEME` in
   `lib/themeTokens.ts` as `spark`, don't hard-code in the component) that runs `animate-ask-spark`; it carries
   `data-sparks`. Removes itself after `PAGE.sparkMs` (or `onAnimationEnd`). New keyframes in `tailwind.config.ts`
   beside the other `ask-*` ones, transform and opacity only:
   `ask-q-pop`: 0 % `scale(0.6)` opacity 0 → 60 % `scale(1.08)` opacity 1 → 100 % `scale(1)`, 0.34 s ease-out both;
   `ask-spark`: 0 % `translateY(0) scale(1)` opacity 1 → 100 % `translateY(-42px) scale(0.2)` opacity 0, 0.45 s ease-out
   forwards. Tailwind only, no inline `style`. The heading's transform must not move the box (it doesn't: transforms
   don't change layout) and the sparks must not catch taps.
8. **Docs in the same commit:** the "Survey page (§13)" Standing rule — replace "after answering, a person sees only the
   share that gave theirs (D93)" with "after answering, a person sees no count of any kind (D116)", and "counts go back only
   with a saved answer (D102)" with "no count goes back to the page (D116)"; §13's "How it works for a visitor" sentence
   that quotes "You and 18 in 100 said that"; the status line at the top.
9. **Check:** `npm run test`, `npm run lint`, `npx tsc --noEmit`. In a browser from a scratchpad clone (no `.env.local`,
   routes mocked; never Andrew's :3000), at 390×844 and 289×568: answer, skip, reach 10, Reduce Motion on. Confirm the
   question and box still fit with the keyboard space (`useGameFrame` compact mode) and nothing reads as a count. Record a
   short GIF for the handoff. Product copy check: no new visible words.

**S7.1 as built (2026-12-13)**, where it differs from the steps above: the eight sparks start on the question's edges and
corners (a 42 px ring from its centre landed inside the words) and are 10 px, not 6 px (6 px barely showed); a quiet
refusal is `last.kind: "plain"` (pop, no sparks, nothing said); the privacy page's "you see only how many people gave the
same answer" is deleted (step 2 missed it); no GIF (no tool for it here).

#### S7.2 — The database stops counting (Opus 5.5 / high)

Nothing reads `same` / `total` after S7.1, but `crowd_survey_answer` still runs two `count(*)` reads on every answer and
repeat. Stop it at the source, so no count can leave again by accident.

1. **Test first:** in `scripts/test-crowd-survey-sql.cjs` (`npm run test:crowd-survey-sql`, PGlite, no network) change the
   expectations to `{ status: "saved" }` / `{ status: "repeat" }` (lines ≈121–164); replace the "two at once" check that
   used `total` (≈164) with a row count on `crowd_survey_answers` for `cs-206` (2) plus the existing `people` check; add an
   assertion that no reply from `crowd_survey_answer` has a `same` or `total` key. Add the new migration to the `setup`
   list. It must fail before the migration exists.
2. **Migration** `supabase migration new crowd_survey_answer_no_counts`: `create or replace function
   public.crowd_survey_answer(...)` with the **identical signature** (9 args) and body copied from
   `20261211163736_crowd_survey_questions.sql` lines 1191–1277, changing only the two returns: the repeat path returns
   `jsonb_build_object('status', 'repeat')` (skipped repeat unchanged), the saved path `jsonb_build_object('status',
   'saved')`. Drop `v_normalized` if unused. Repeat in the same file `revoke all … from public, anon, authenticated` and
   `grant execute … to service_role` for this function (`tests/security-definer-execute-contract.test.ts`). Header comment
   with the undo: re-run the function from `20261211163736_crowd_survey_questions.sql`. No table or row changes; keep the
   index `crowd_survey_answers_question_normalized` (the export and admin use it).
3. **Code:** `lib/crowdSourced/server/survey.ts` `SavedAnswer` drops `same` / `total`. `surveyService.ts` already maps
   `saved` / `repeat` to `saved: true` after S7.1.
4. **Check:** `npm run test:crowd-survey-sql`, `npm run test`, `npm run lint`, `npx tsc --noEmit`;
   `supabase migration list` and `supabase db push --dry-run` show only this migration. **Don't push to production in
   this phase** (S7.3 does it after the deploy; the new function works with today's live code too, which would just show
   the quoted answer with no count for a few minutes, but there's no reason to).
5. Cost: removes two indexed `count(*)` reads per answer; nothing added.

**S7.2 as built (2026-12-13):** migration `supabase/migrations/20261213200512_crowd_survey_answer_no_counts.sql`; its body
differs from `20261211163736` only in the two returns and the dropped `v_normalized`. Beyond the steps above,
`tests/crowd-survey-contract.test.ts` now also checks that the latest migration defining `crowd_survey_answer` returns no
`'same'` / `'total'` / `count(*)::integer` and keeps its revoke / grant, and adds this migration to the "nothing for the
browser" scan. Not applied to production (S7.3).

#### S7.3 — Ship (Sonnet 5.5 / low)

1. Push `feat/ask-no-counts`, open one PR (S7.1, S7.2 and these docs), `gh pr checks <n> --watch` once, merge when green.
2. After Vercel's production deploy is Ready: `supabase migration list`, `supabase db push --dry-run` (only S7.2's
   migration), then `supabase db push`. Check without writing data: `select pg_get_functiondef('public.crowd_survey_answer(text,text,text,text,boolean,boolean,integer,integer,integer)'::regprocedure)`
   has no `count(*)` in its saved / repeat returns, and `has_function_privilege('anon', …, 'execute')` is false.
3. Open `https://hightopchallenge.com/ask` (no answering needed: real answers are real data). Tell Andrew to try it on his
   phone: answer two, skip one, see the cheer and the pop, no counts.
4. Record PR number, migration name and the check in the handoff, the status line and this phase table.
