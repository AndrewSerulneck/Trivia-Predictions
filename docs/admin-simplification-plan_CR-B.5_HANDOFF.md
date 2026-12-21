# CR-B.5 handoff (small phase)

**For Andrew:** the admin Live Trivia question list was already reading the database, so newly published questions show up without a deploy. One gap remained: the category filter could list a category whose questions were all deleted. Fixed. Local only; nothing deployed, no database change.

**Changed:** `lib/admin.ts` (`listDistinctTriviaCategories` adds `status = active` and a stable `id` order; comment on `listAllLiveTriviaCategories`); `tests/admin.trivia-deletion.test.ts` (new test; fails without the fix). Plan status updated.

**Verified:** new test passes; lint clean; `tsc` clean outside generated `.next/types`. `npm run test`: 9 failures, all file-walking contract tests (snatchphrase, crowd-sourced, prize-sweep) tripping on Finder "name 2.ext" copies still on disk. Not from this change. I unstaged 288 such copies from the git index (files untouched); delete them from disk to turn those tests green.

**Branch:** `feat/live-trivia-supply`, unpushed; includes CR-B.1-CR-B.4 commits.

**Next agent (Ship-B):** push once, open one PR, `gh pr checks <n> --watch`, merge. Before that, apply nothing else: migrations through `20261212043146` are already in production. The writer repo branch `live-floor-pace` is still unpushed (see CR-B.4 handoff). Check `git ls-files | grep " 2"` is empty first or CI will fail `no-finder-duplicates-contract`.
