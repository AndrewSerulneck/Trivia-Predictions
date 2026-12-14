# Crowd Sourced: S5 handoff (sharing kit and go live, 2026-12-05)

## For Andrew
**The survey is live: https://hightopchallenge.com/ask.** Your posts are in `docs/crowd-sourced-survey-sharing.md`, the
bar card in `docs/crowd-sourced-survey-kit/`. Both are in this worktree (`.claude/worktrees/crowd-sourced/`) and on `main`.

Needs you:
1. Open the link on your own phone (keyboard, share button; try it inside Reddit or Instagram too). Not yet tried on a
   real phone.
2. Read each subreddit's sidebar before posting there: Reddit refuses automated reading, so its rules are **unverified**.
3. Send it to your first 10, then post. **Tell an agent the date you send it:** S6 is due 14 days later.
4. Scan the printed card once before handing cards out.

Left out: SurveyCircle (needs its code on a last page we don't have) and SurveySwap (a students' exchange).

## For the next agent

**Date the link went out:** not yet. Fill it in here when Andrew says.

**Next phase:** S6 (Sonnet 5.5 / low), 14 days after that date; scope in plan §13. Out of scope: buying a paid panel
without Andrew's yes (D94). Meanwhile, each time a tranche fills, run plan §6's routine (ask before importing).

**State:** PR #77 merged to `main` (`2caaebcf`), CI green. Vercel production env `CROWD_SURVEY_ENABLED=true` added
before the merge, so that build has it. To turn off: Andrew removes the variable (agents may not) or sets it false, then
redeploy. Never change the survey's key (`CROWD_SURVEY_SECRET`, else `SESSION_SECRET`) while it runs. This note and the
plan's "live" line are committed on `feat/crowd-sourced`, **not pushed**: put them in the next PR.

**Data:** one test person (code `R8CD84`, tag `golive-test`, one answer "pizza" on `cs-110`) added and then **dropped**
with `crowd_survey_set_status`; `cs-110` is back to 0 people. Undo: restore that code in Admin → Crowd Survey. It will
show in admin as one dropped person.

**Verified:** `npm run test` 9326 passed, 13 skipped; lint and `tsc` clean. Live, iPhone-sized Chromium: signed out,
18+ tap, first question, answer saved, "First!" shown, no page errors; `play.hightopchallenge.com/ask` and the preview
picture return 200. The test used the database function to drop, not the admin page: **the live admin page is unchecked**.

**Files:** `docs/crowd-sourced-survey-sharing.md` (posts, one `?s=` tag per channel);
`scripts/render-ask-qr-card.cjs` (`npm run crowd-sourced:qr-card`, fails if the QR doesn't decode to
`https://hightopchallenge.com/ask?s=bar`; that link is permanent once printed).

**Traps:** worktree scripts resolve packages from the main checkout's `node_modules`. The main checkout has three
untracked links (`data/crowd-sourced/starter-questions.csv`, `docs/crowd-sourced-questions.md`,
`docs/crowd-sourced-plan.md`) that will block a pull or checkout of `main` there; they were left in place. Remove the
links (not their targets) just before doing that. Until then, editing through them edits the worktree's files.

**Open for Andrew:** BotID Basic (free, CR3.1) still not added; the 25/50/100 dimmed background (S3).
