# Crowd Sourced: S0 step 0 handoff (tranches proposed, 2026-12-05)

**For Andrew:** every question now has a tranche number. Nothing is live. Your turn: read
`docs/crowd-sourced-questions.md` (tranche 1 is first), edit `data/crowd-sourced/starter-questions.csv`, and say when the
questions are final.

**For the next agent (S0 step 2, Sonnet 5.5 / low, after Andrew says he's done; steps in plan §13):**
- Changed: a `tranche` column right after `question` in the sheet (no other cell changed); the readable list is now
  grouped by tranche, then topic, with spicy questions marked. Branch `feat/crowd-sourced`, committed, not pushed.
- Tranches: 1 = 50 (35 standard, 15 spicy, 20 topics, none over 4); 2–10 = 100 each (7–8 spicy); 11 = 22 (2 spicy).
- Choice: judgment, not data. Tranche 2 is the rest of the first list plus the strongest imported ones. Trivia-like,
  wide-open, dated or region-bound questions are in 9–11. cs-178 and the other unlisted first-list spicy ones are later.
- Verified: `npm run crowd-sourced:build` output identical before and after; the 15 `crowd-sourced` test files (313
  tests) pass. Lint and typecheck not run (data and docs only).
- S1 note: add `ask` right after `tranche`. S1 and S2 were running in other chats in this worktree; only the sheet,
  readable list, this note and the plan's status line belong to this step.
- The one-off script that assigned tranches was not kept; the sheet is the record. The list rewrite for step 2 follows
  the current page's layout.

## Step 2: done 2026-12-05

**For Andrew:** the questions are final (you made no edits). Nothing changed or went live.

**For the next agent:** no sheet or list changes; `survey-questions.json` already up to date. Checked: 972 rows, no
broken columns, duplicate ids or duplicate wording; none over 120 characters; none of §4's banned phrases; readable list
matches the sheet; no `ask = no`. Tranche 1: 50, 15 spicy (30%), 20 topics, none over 4. 30 crowd/survey test files
(955 tests) pass. The board build's "question is long" notes (over about 90 characters) are warnings, left as is.
Branch `feat/crowd-sourced`, not pushed. Next: S4 now; S3 after Andrew's OK on the S2 mockups.
