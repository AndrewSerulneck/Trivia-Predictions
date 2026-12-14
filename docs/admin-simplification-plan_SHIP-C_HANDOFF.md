# Admin simplification — Ship-C handoff (Batch C live)

**For Andrew:** Batch C is live: Question Review lists every waiting question per game, the Variety overview, the CR-C fixes, and the Crowd Survey page is now readable (white card). Nothing needs you except a quick signed-in look at Question Review, Variety and Crowd Survey in `/admin`. No migrations, no cost change.

## For the next agent

1. **Next phase:** Batch D, Phase 10 — grading gate (labelled answer pairs, `lib/liveTriviaAiJudge.ts`, `scripts/live-trivia-judge-gate.cjs`, pass marks). No live change. Out of scope: Phases 11–13 (answer-key data change, judge in live grading).
2. **Starting state:** PR #92 (`feat/admin-content-pages`, commits `896c223b`..`f151af0d` plus Ship-B docs `bec2dcf3`) merged to `main` as `a1decbabe637f78f2699e13c9aa946bd66a42554` on 2026-12-12. CI: build, lint, test ×3, validate green; Vercel PR preview skipped by design. Production deploy for `a1decbab` reported `success`. This handoff and the plan status are committed locally on new branch `feat/admin-grading-gate` (from `main` at `a1decbab`), unpushed — they ride in Batch D's PR. No data changed, no migrations.
3. **Decisions:** D12 (Andrew approves every question) unchanged. CR-C.4 was Andrew's ask during Ship-C: the Crowd Survey section rendered dark text straight on the shell's `bg-[#030712]`; fixed with a white card like the other sections.
4. **Files in the batch:** see the Phase 8, 9, CR-C.1–CR-C.4 handoffs in `docs/`.
5. **Traps:** the admin shell's content background is near-black; any admin section that doesn't wrap itself in a `bg-white` card with dark text becomes unreadable.
6. **Live check (read-only, unauthenticated, 2026-12-12):** `https://play.hightopchallenge.com/admin` 200; `/api/admin/trivia/questions` 404 (removed in CR-C.3, as intended); `/api/admin/crowd-survey/questions` 401 without sign-in; `https://hightopchallenge.com/info` 200. **Unverified:** signed-in rendering of Question Review (Live candidates with Quick Review off), Variety totals, Crowd Survey card — needs Andrew's admin session.
7. **Open for Andrew:** the signed-in look above.
8. **Phase 10 first steps:** read the plan's "Phase 10 — Grading gate" section and `lib/crowdSourced/aiJudge.ts` / `scripts/crowd-sourced-judge-gate.cjs`; OpenAI only (no Gemini). Model / effort: Opus 5.5 / high.
