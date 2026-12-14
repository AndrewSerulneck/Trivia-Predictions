# Phase 4 handoff — survey questions admin screen (2026-12-11)

## For Andrew

`/admin` → Crowd Survey now has a **Questions** button: search, filter by tranche, add, reword, switch on or off, and
delete. It is not live yet; it ships at Phase 6. Also fixed: `supabase db push` failing with "Remote migration versions
not found" (see below). Nothing needs you.

## For the next agent (Phase 5: sheet sync, docs and rules)

### 1. Goal and scope
Plan §4 Phase 5: `npm run crowd-sourced:survey-pull` (read-only on the database), docs and standing rules. Out of
scope: how rounds are built, pushing (Phase 6).

### 2. Starting state
- Branch `feat/crowd-survey-question-admin`, local commits only (Phases 2, 3, the db-push fix, Phase 4). No PR, no
  deploy.
- Database: nothing changed in Phase 4. `supabase db push --dry-run` says "Remote database is up to date."
- `.claude/settings 2.json` is untracked and Andrew's; leave it.

### 3. Decisions
- Questions is a sibling file opened by a button, so opening the panel adds no database read.
- Search runs on submit, not per keystroke. A save or delete reloads that page and the panel's counts.
- A new question defaults to the highest tranche with status "Asking", else the highest tranche.
- After Add, the list is searched by the new id so the row shows.
- A refused delete reloads the list, so the row shows the current answer count.

### 4. Files
- `components/admin/sections/CrowdSurveyQuestions.tsx` (new), rendered by `CrowdSurveySection.tsx`
  (`openTranche`, `onChanged`).
- `tests/components.crowd-survey-questions.test.ts` (new, 8 tests, mocked routes).
- `supabase/migrations/20261205130000_crowd_sourced_tv.sql`: copied unchanged from `feat/crowd-sourced-tv`; it was
  already applied to production, and its absence made `db push` refuse. **The Phases 2–3 copy-then-delete workaround is
  no longer needed.** Branches without this commit (and `main` until Phase 6) still show the error. Never
  `migration repair` or `db pull` for it. The Crowd Sourced TV code itself is still unmerged.
- `supabase/lint-warnings.json`: was `supabase/migrations/Warnings`, a saved linter report that made the CLI print
  "Skipping migration Warnings...".

### 5. Facts and traps
- A browser file may not import `lib/crowdSourced/content/*` (`tests/crowd-sourced-server-contract.test.ts`), so `questionRules.ts` is
  not browser-safe despite the Phase 3 handoff. The two lengths now live in `SURVEY_RULES` (`survey/rules.ts`); `questionRules.ts` reads them.
- `tests/components.crowd-survey-section.test.ts` answers every GET with the overview; keep Questions closed by default.
- Browser check: copy the repo to the scratchpad without `.env*`, `next dev -p 3111`, mock `**/api/**`; `/admin/crowd-survey`
  needs no cookie. The cached browser is `chromium_headless_shell-1234` (pass `executablePath`).

### 6. Verified
`npm run test`, `npm run lint`, `npx tsc --noEmit`; browser check of list, edit, On/Off, delete confirm, add form (no page
errors, no text under 12px). Not verified: against the real route on a deployment (Phase 6).

### 7. Open questions
None.

### 8. First steps (Phase 5: **Sonnet 5.5 / medium**)
Read plan §4 Phase 5, `lib/crowdSourced/content/boards.ts` `readSheet`, and `scripts/crowd-survey-seed-sql.cjs`.
