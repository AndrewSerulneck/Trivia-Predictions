# Crowd Sourced: S6 handoff (two-week survey check, 2026-12-21)

## Update, later on 2026-12-21 (replaces "Waiting on you" 1 to 3 below)

**For Andrew:** your 15 questions are in the first set, live. The five weak ones stay on. No paid test. Your ChatGPT folder isn't
in the game: it doesn't look like answers from real people. **Waiting on you:** the original export from the survey tool behind that folder. You first shared the link around December 7.

**For the next agent**
- **Production data changed:** tranche 2 to 1 for cs-122, 128, 134, 147, 152, 160, 267, 273, 308, 339, 366, 389, 414, 635, 851
  (`editSurveyQuestion`, by "claude (Andrew asked)"). Undo: set those ids back to tranche 2. Tranche 1 is 55 live questions, tranche 2 is 65.
- **Rounds:** rebuilt from the 1,365 real answers and imported. Only cs-109, 117, 150, 315 and 732 changed. Undo copy:
  `data/crowd-sourced/raw/boards-before-2026-12-21b.json` (this Mac only).
- **Holds:** the 15 are `"hold": true` in `groupings.json`; without it, five would have gone live with 5 or 6 people. Lift each
  when it passes D147. Undo copy: `raw/groupings-before-move15.json`.
- **Pace:** tranche 1 has 896 of 5,500 answers; at 86 a day it fills about mid-February 2027, not January 27. Rounds become playable well before that.
- **The folder `~/Downloads/question-responses`** (D150). Source recorded by macOS: chatgpt.com. 741 files, one per live question, exactly 100
  answers each; no blanks, no "don't know", every answer capitalised; 735 of 741 have 9 or 10 different answers; the counts
  repeat the same shape (about 46, 19, 11, 7, 5). Real answers: 9% start in lower case, and only 377 of 1,208 match anything in it.
  Andrew says real people answered, multiple choice plus a write-in. Checked against that: 0 of the 74,100 answers was given by only
  one person (write-ins always leave some), and the second most popular answer averages 18.3 with a spread of 1.5 across all 741
  questions, when chance alone in a sample of 100 gives about 3.8. ChatGPT may have made up the numbers while converting a real file, so
  ask for the survey tool's own export. If it's real, record the method (multiple choice) and build from that file, not this folder.
  Never add it to the sheet, the survey tables or `groupings.json` without Andrew's decision.
- **Next:** Phase 12's rehearsal on the 33 rounds (Sonnet 5.5 / medium). Launch still needs 40.

## For Andrew
The survey works and people like it, but free sharing alone is too slow. Tranche 1 (the first 40 questions) is 20% full
and would fill around **January 27**; the target was 4 weeks. Nothing was changed, bought or posted in this check.

**Waiting on you:**
1. Move about 15 tranche 2 questions into tranche 1? Launch needs 40 rounds; tranche 1 has exactly 40 questions and 7 don't work yet.
2. A paid test: 40 people on Prolific, **capped at $175**?
3. Switch off cs-110, cs-126, cs-132, cs-142 and cs-163?
4. The date you first shared the link (never recorded).

## For the next agent

**Next phase:** S6.1 (plan phase table), only after Andrew says yes to 1 or 2. Out of scope: buying anything above the cap,
writing survey answers, posting for him.

**State:** branch `feat/crowd-rounds-merged-answers`, not pushed. S6 is docs only. No data changed.

**Numbers** (production, 2026-12-21 about 9:35 pm Eastern; one dropped test person left out)

| | |
|---|---|
| People | 61 started, 57 answered |
| Answers | 1,365 on every question; tranche 1's 40 live questions have 828 of 4,000; 76 skips |
| Pace, last 7 days | 86 a day in tranche 1 (3,172 to go: 37 days, about 2027-01-27); 138 a day in all |
| Every question at 100 (D97) | 741 live questions, about 72,900 answers to go: about 530 days, mid-2028 |
| Spread in tranche 1 | 9 to 28 people per question; newest (cs-1074 to 1076) lowest |
| Busiest days (new people) | Dec 14 (10), Dec 17 (17), Dec 21 (21); 0 to 5 on other days |
| Concentration | Top 5 people gave 634 answers (46%); the median person gave 10 |
| Where people stop | 65 of 83 sittings (a 30-minute gap ends one) end exactly on a multiple of 10, 36 of them at 10; 8 people came back |
| Chain | 46 came directly, 14 from a friend, 1 from a friend's friend. About 0.25 new people per person; above 1 is needed to grow alone. 7 people brought anyone; one brought 7 |
| Channels | **Unknown.** All 61 have no `?s=` tag |
| Time per answer | Median person averages 15 seconds |
| Rounds | 33 play (25 standard, 8 spicy), 7 held; launch needs 40, target 64 |
| Usage | About 1,440 answer rows: far under plan section 8's 1,000-person row. Bills not read |
| 429 and 5xx on `/api/ask` | None in the Vercel logs still kept. Logs from 2 or more days ago came back empty, so earlier days are unchecked |

**Launch date:** about 2026-12-07 (Andrew, "I believe", told later on 2026-12-21), so 4 weeks is 2027-01-04. Before he said so: First visitor after go-live was 2026-12-06, steady traffic from 2026-12-13. Either way tranche 1
misses 4 weeks (Jan 3 or Jan 10), so D94's paid proposal applies.

**Tags:** the code reads `s` (`components/ask/useSurvey.ts`, `cleanSource` in `lib/crowdSourced/server/surveyHttp.ts`), and the
go-live test on 2026-12-05 was stored as `golive-test`. The video plan uses the plain address (Andrew, 2026-12-20), so the
likely cause is that plain links were shared. Not retested, since that writes to production.

**Paid proposal**

| | People | Questions each | Pay each | Prolific fee | Total |
|---|---|---|---|---|---|
| **Recommended** | 40 | 55 (tranche 1 plus 15), about 14 min | $2.80 | 42.8% | about $160, cap $175 |
| Fill today's 40 questions | 91 | 40, about 10 min | $2.00 | 42.8% | about $260 |

At $12 an hour, Prolific's recommended minimum. The first option takes every question to at least 40 people; it does not
reach 100. CloudResearch Connect charges 40%, plus 3% on cards. Prices came from search results quoting the vendors' pages
([Prolific](https://www.prolific.com/pricing), [Connect](https://www.cloudresearch.com/resources/blog/changes-to-connect-pricing/));
confirm at checkout.

**Before a paid run, the page needs work (S6.1):** panel people need a completion code or a return link, and their ID passed
in the link. `/ask` has neither. Storing the ID would touch the "nothing names a person" promise: prefer the code alone.

**Suggested `ask = no`:** cs-126 (0 of 19 people agree), cs-132 (2 of 16, 4 skips), cs-163 (6 of 24 skipped it); cs-110 and
cs-142 (one answer dominates, nothing else shared). Leave cs-1075 and cs-1076: only 9 to 10 people so far.

**Traps**
- `survey-status` prints "Survey off" from this Mac: it reads the local env. The live page returned 200 and took answers that evening.
- Its "Rounds ready: 64 standard, 13 spicy" is not launch readiness: it counts unmerged answers, and tranche 2 and 3
  questions with a handful of people. Use the 33 live rounds.
- Tranche 2 opens to everyone only when tranche 1 is 90% full; its 339 answers come from people who finished tranche 1.

**Phase 12** needs 40 rounds, so it can't launch yet; its rehearsal can start now on 33.
