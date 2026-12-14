# Admin simplification — Ship-B handoff (Batch B is live)

## For Andrew
Batch B is live: the Live question supply work (Phases 5–7, CR-B.1–CR-B.5). PR #91 merged 2026-12-12 as `43d5aec0`,
CI green on the PR and on `main`; the production deployment is Ready. The writer repo change (`live-floor-pace`, its
PR #1) merged first.

- **Checked:** `play.hightopchallenge.com/` and `hightopchallenge.com/info` return 200; the new admin route
  `/api/admin/venues/live-trivia-runway` returns 401 without a login.
- **Not checked:** the signed-in admin pages (Question Inventory, the runway banner, Trivia Questions → Live). They need
  your login. Please open Question Inventory once.
- **The real test is tonight's writer run** (about 9 prompts of up to 40 Live questions, 3 at a time; ~205 asked). Up to
  150 Live questions should be waiting for you in Quick Review tomorrow, and a nightly Publish of what you keep.
- **Needs you:** that one look, and to review tomorrow's Live queue. Nothing blocks Batch C.

## For the next agent

### 1. Next phase
**Phase 8** (Batch C, Opus 5.5 / medium): Question Review shows one list per game (Live, Speed) with Quick Review off.
Spec: `docs/admin-simplification-plan.md` §6 "Phase 8". Out of scope: Phase 9 (Variety), Batch D (grading).

### 2. Starting state
- `main` = `43d5aec0` (PR #91). Branch `feat/live-trivia-supply` is merged and can be deleted.
- Batch C branch `feat/admin-content-pages`, created from `origin/main` (`43d5aec0`) 2026-12-12. This note and the plan
  status line are its first commit; nothing pushed.
- Writer repo `AndrewSerulneck/hightop-question-writer`: `live-floor-pace` merged via its PR #1 (no CI there).
- Migrations applied earlier in Batch B: `20261212003259` (Phase 6), `20261212043146` (CR-B.4). No data changed in Ship-B.
- Local cleanup in Ship-B: 288 untracked Finder copies ("name 2.ext") deleted from disk; every one had an original
  (`supabase/lint-warnings 2` duplicated the tracked `lint-warnings.json`). Some empty untracked "name 2" folders remain
  (e.g. `lib/crowdSourced/server 2`); git and CI ignore them.

### 3. Decisions
Unchanged: plan §3. D12 (Andrew approves every question; nothing sets `keep`) and D17 (write enough that Garden State
doesn't repeat) hold. Batch C (Phases 8–9) is planned in §6; Andrew said "move on and execute Phase 8" on 2026-12-12.

### 4. Files
Ship-B changed no code: this note and the plan status line only.

### 5. Facts and traps
- `npx tsc --noEmit` reports errors only in stale `.next/types` files pointing at removed routes (gitignored); source
  is clean. Delete `.next/types` or run `npx next typegen` to clear them.
- Production queries: `node --env-file=.env.local <script>`; scratchpad scripts need
  `createRequire(process.cwd() + "/package.json")`.

### 6. Verification
Local before push: `npm run test` (694 files) pass, `npm run lint` clean, `tsc` clean on source. PR #91 CI: build, lint,
three test shards, validate all green; CI on `main` green. Unverified: signed-in admin pages; the first real Live writer
run at the new pace (tonight, 2026-12-12).

### 7. Open questions
§8 Q1–Q2 of the plan (neither blocks Batch C). Plan follow-up: re-read the runway 14 days after shipping (~2026-12-26) and
report it (CR-B/Ship-B spec).

### 8. First steps for Phase 8
Read CLAUDE.md, SYSTEM_CONTEXT.md, plan §3 (D4, D12) and §6 Phase 8. Look at `TriviaPendingReviewSection.tsx`,
`lib/liveTriviaReview.ts` (`readLiveReviewQueue`, `publishLive`) and the Speed RPC `speed_trivia_review_queue`. Write the
failing test first: one Live candidate `pending_review`, Quick Review off → the list shows it.
