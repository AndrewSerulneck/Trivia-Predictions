# /info redesign: CR1 handoff (code review of Phases 3–7, 2026-12-21)

## For Andrew
I reviewed all the code behind the new /info page. It's in good shape. I found one thing worth fixing: an old link to
the sports games (`hightopchallenge.com/info#sports-games`, the old top bar's "Sports" link) now opens the page at the
top on the trivia list instead of jumping to the sports games. The fix is small (CR1.1) and **waits for your OK**. I also
noted one tiny thing not worth fixing (the footer year only updates when the site is redeployed). Nothing is pushed or live.

## For the next agent
**Next:** CR1.1 (old `#sports-games` links), Sonnet 5.5 / medium, **after Andrew's OK**. Then Phase 8 (ship, after
Andrew's OK), Sonnet 5.5 / low. Phase 5 (Snatchphrase card) still waits on the rename on `main`.

**State:** branch `feat/info-fire-tv-mention`, local, unpushed; newest commit is the CR1 docs commit on top of Phase 7
(`2ed4f2b3`). CR1 changed docs only: `docs/info-page-redesign-plan.md` (status line, CR1.1 phase row, "CR1 findings"
table and "Phase CR1.1" details) and this file. No code, data, migration, env or native changes.
`data/crowd-sourced/boards.json` is untracked and not ours.

**How the review ran:** `/code-review high` on `origin/main..feat/info-fire-tv-mention` (Phases 3–7: `69d64c67..2ed4f2b3`),
then a manual read of `app/info/page.tsx`, `components/info/{GameCatalog,GameDetail,InfoTopBar,HeroVideo,Reveal,SectionHeading}.tsx`
and `components/info/infoContent.ts`, and a check of every `/info#…` link in the repo (`#app`, `#live-trivia`,
`#prop-bingo`, `#fantasy-sports`: all still have targets).

**Findings:** F1 (medium, introduced in Phase 4) → CR1.1. F2 (footer year fixed at build time, nit) → no phase. Full rows,
failure scenarios and the fix are in the plan under "CR1 findings". No security hole, data leak, wrong points or lost picks.

**Facts:**
- On `main`, deep links to game cards (`#live-trivia`) never worked: the cards sat inside closed "Show more" boxes that
  weren't rendered. Only section ids (`#games`, `#sports-games`, `#features`, …) worked. So `#sports-games` is the only
  old link that got worse.
- The phone-menu button lacks `!border-0` (globals.css adds a thin border) but matches `main`; not a finding.

**Verified:** full `npm run test` on the branch at Phase 7 (2026-12-21): 734 files passed, 1 skipped; 10 394 tests passed, 13 skipped. CR1 touched docs only, so lint and `tsc` were not re-run.

**Open questions:** Andrew's OK for CR1.1.
