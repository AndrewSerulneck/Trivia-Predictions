# Admin simplification — Phase 7 handoff (writer pace, targeting, weekly Publish, stuck runs)

## For Andrew
- **The repeat fix is live** (PR #90, merged 2026-12-11, with the Phase 5 Inventory page). Bars past 1,000 seen
  questions no longer get old questions as new ones. Expect Garden State to use up its unseen questions within weeks
  (plan §8 Q4, still on default (c): accept repeats there).
- **More Live questions to review, aimed where they're short.** The writer will ask for 40 Live questions a night (was
  24), and up to 25 a night will wait for you in Quick Review (was 15). Categories that are behind come up more often:
  today Science & Tech gets 3 nights in every 14 (was 1 in 9), Geography, Movies and History 2, the rest 1. You still approve every
  question; nothing is kept without you.
- **Publish runs itself once a week.** Every night the site checks: if you have kept questions and nothing was
  published in the last 6 days (or 100 are waiting), it publishes them, exactly as your Publish button does. Your
  button still works and resets the week. A Publish no longer costs a site build.
- **Stuck batches.** GitHub starts the scheduled jobs 8–22 hours late, so sometimes the writer's batch arrived after
  that night's check had already run (Live, Dec 2), and twice the Speed check crashed (Nov 23, Dec 9). Dec 3 has no
  batch: the writer's Dec 3 job started on Dec 4. The nightly now also checks up to two earlier days from the last 14
  that were missed, and marks anything older as stale. The admin banner now lists any batch left unchecked for a day.
  The Dec 2 Live and Dec 9 Speed batches will be checked on the first night after this ships (if that's by Dec 16);
  the Nov 23 Speed batch (13 questions) will be marked stale.
- **Live?** No. Phase 7 is committed on `feat/live-trivia-supply`, not pushed. It ships with Batch B after the code
  review (CR-B).
- **Cost:** writing uses your ChatGPT plan: about 68k tokens a night for Live instead of 41k (+16% of the night's
  ~168k with Speed). OpenAI checks: about +$0.25 a month. The nightly makes one extra small call to the site. Fewer
  Vercel builds (none per Publish).
- **Needs you:** nothing to continue. Plan §8 Q4 (Garden State volume) still needs an answer before CR-B tunes the
  banner. One thing to check at Ship-B: the GitHub secret `CRON_SECRET` was last set 2026-06-07; if it no longer
  matches the site's, the weekly Publish step fails with 401 and you'd need to set it again (I can't read it).

## For the next agent

### 1. Next phase
**CR-B** (Batch B code review of Phases 5–7, Opus 5.5 / high). Phases 5–6 are already live (PR #90), so review them as
shipped code and Phase 7 as the unshipped diff (`git diff 6390fd23..HEAD`). Then **Ship-B** (Sonnet 5.5 / medium).
Out of scope: Batches C–D.

### 2. Starting state
- Branch `feat/live-trivia-supply`. PR #90 (Phases 5–6 + Ship-A handoff) merged to `main` as `6390fd23`
  (2026-12-12 00:56 UTC); production deploy of it was building at handoff time (`vercel ls hightop-challenge`).
- Phase 7 is one local commit on top of that, **not pushed**. When pushing, the branch is `main` + this commit (the
  merge commit is on main; rebase onto `origin/main` first if GitHub shows it behind).
- No migrations, no data changes in Phase 7. No env vars added. No production writes made by me.
- Writer repo (`~/Documents/hightop-question-writer`, `AndrewSerulneck/hightop-question-writer`) unchanged and in sync
  with `tools/question-writer/`: the count lives in the site's brief, so **no writer repo PR is needed**.

### 3. Decisions
- 40 asked / 25 to review (not 40 to review): processing rejects ~35% before review; 25 waiting × ~70% kept ≈ 1.5× the
  old ~12/night published (D11). `MAX_ITEMS` (40) already allowed it.
- Targeting = weighted rotation of one category a night (smooth weighted round robin, stateless, `day % length`), not
  several categories a night. Weight = 1 on target, else `1 + round(2 × (target − pace) / target)`, capped at 3, so
  every category still comes up every cycle. Equal weights reproduce the old rotation exactly. Current Events has
  target 0, so weight 1. Runway failure → even rotation (the brief never fails because of it).
- Weekly Publish runs from the site (`/api/cron/live-trivia-publish`, called by Trivia Nightly), not from Actions:
  the Actions token can't open PRs here (`can_approve_pull_request_reviews: false`, workflow permissions read) and a
  merge by `GITHUB_TOKEN` wouldn't trigger Sync Live Trivia. Not a Vercel cron: `vercel.json` is off-limits unasked.
  "Weekly" = last Live import (`trivia_questions.created_at`, live_showdown) ≥ 6 days, which survives GitHub's late
  or skipped nightly runs; 100 kept (`LIVE_PUBLISH_LIMIT`) publishes early so a backlog can't grow.
- `data/live-trivia/categories/*.json` added to `SKIPPABLE`: players read Live questions from the database; Publish
  reads files via the GitHub API; the only runtime reader is Image Review's GET (`app/api/admin/trivia-images`), a
  local tool in practice (its POST writes files, which fails on Vercel), which can wait for the next code build.
  `tests/build-skip-contract.test.ts` previously listed `history.json` as "builds"; moved to "skips" on purpose.
- Stuck runs: catch-up ≤ 2 earlier days (`MAX_CATCH_UP_RUNS`) within 14 days (`CATCH_UP_DAYS`), oldest first, each in
  its own budget and try/catch, after tonight's run; older `received` rows → `skipped` / `stale` (status allowed by
  `question_candidates_status_check`). Live conversions are excluded from both (every run reads them already).
  Catch-up runs pass `runDate`; gates still use real `today`; a Live catch-up skips the sweep and conversions.

### 4. Files
- `lib/question-variety/slots.cjs` (+ `.d.cts`): `LIVE_ASK` 40, `LIVE_DAILY_REVIEW` 25, `LIVE_DELIVER` 25/25,
  `LIVE_MAX_WEIGHT` 3, `weightedRotation`, `nightPlan(game, categories, today, weights)`.
- `lib/question-writer/brief.cjs` (+ `.d.cts`): `liveCategoryWeights`, `buildBrief({ liveWeights })`.
- `app/api/question-writer/brief/route.ts`: Live reads `loadLiveTriviaRunway()` → weights (catch → even).
- `lib/question-writer/liveProcess.cjs`: cap `LIVE_DAILY_REVIEW`; `runDate` / catch-up; D12 comment.
- `lib/question-writer/process.cjs`: `runDate`.
- `scripts/process-question-candidates.cjs`: `main(argv, deps)` with catch-up, `stuckRunDates`, `settleStale`.
- `lib/liveTriviaAutoPublish.ts` (`autoPublishLive`, `AUTO_PUBLISH_DAYS` 6) and
  `app/api/cron/live-trivia-publish/route.ts` (POST, `isCronAuthorized`, `?dryRun=1`).
- `.github/workflows/trivia-nightly.yml`: step "Weekly Live Publish" (`curl`, `vars.SITE_URL` default
  `https://hightopchallenge.com`, `secrets.CRON_SECRET`; non-200 fails the step, `if: always()`).
- `scripts/vercel-ignore-build.cjs`: SKIPPABLE `^data/live-trivia/categories/[^/]+\.json$`.
- `lib/questionWriterStuckRuns.ts` (`loadStuckWriterRuns`, `groupStuckRuns`); `app/api/admin/venues/live-trivia-runway/route.ts`
  returns `stuckRuns`; `components/admin/sections/QuestionInventoryAlert.tsx` shows "Writer questions not checked: …".
- Tests: `tests/lib.question-variety.test.ts` (weighted rotation ×3, counts), `tests/lib.question-writer.test.ts`
  (weights, aimed brief), `tests/scripts.live-question-candidates.test.ts` (25 cap, catch-up, no-keep ×2),
  new `tests/scripts.question-candidates-catch-up.test.ts`, `tests/lib.live-trivia-auto-publish.test.ts`,
  `tests/lib.question-writer-stuck-runs.test.ts`; `tests/build-skip-contract.test.ts`.
- Docs: plan (status, table, Phase 7 notes, §9 rule), `docs/speed-trivia-backlog-and-quality-plan.md` writing-volume rule.

### 5. Facts and traps
- GitHub scheduled runs here start 8–22 h after their cron time (nightly cron 02:15 UTC ran at 09:00–19:00 UTC; one
  ran at 00:29 next day). Both writer and nightly key on the UTC date, so any "run date" logic must tolerate that.
- Writer run 2026-12-11 failed with a GitHub internal error after posting Speed; no Live batch for 12-11.
- The Speed nightly crash on 12-09 was `Speed Trivia verification failed (speed_trivia_corpus_delta)`; 11-23 exited 1
  with no message. Not investigated further (Speed is out of scope); catch-up retries them.
- `loadLiveTriviaRunway` is `server-only`; to run it from a script use a `.cts` file with
  `node --env-file=.env.local --conditions react-server --import tsx` (an `.mts` import fails to see the export).
- Runway on 2026-12-11 (before the repeat fix was live, so Garden State use is understated): behind = Science & Tech
  (pace 12 / target 61), Geography (25/69), Movies (22/51.5), History (29/51.5). After the fix, §8 Q4 makes every
  category "behind"; weights then cap at 3 for most and targeting flattens toward the even rotation. Option (b) in Q4
  would make it meaningful again.
- `.env.local` reads are denied (even `cut` of names was refused this session); couldn't check local OpenAI keys, so
  stuck batches were not processed by hand.
- `npm run test` locally: failures only from Andrew's untracked `* 2.*` Finder copies (see Phase 6 handoff).

### 6. Verification
- New/changed tests pass; they reference the new exports and the 25 cap, so they fail on the old code.
- `npm run lint` clean; `npx tsc --noEmit` clean outside `.next/`; `npm run test`: see the commit message for the count.
- Not verified: the cron route against production (needs deploy), the GitHub `CRON_SECRET` match, a real 40-slot night.
- **Ship-B checks:** (1) after deploy, dispatch "Trivia Nightly" once or wait for the next run; the "Weekly Live
  Publish" step must print `{"ok":true,…}` (401 = secret mismatch → Andrew sets `CRON_SECRET` in GitHub to Vercel's).
  To test without publishing, call the route with `?dryRun=1`. (2) Next writer brief: `GET /api/question-writer/brief?game=live`
  returns 40 slots. (3) The next Live night shows ≤ 25 `pending_review`. (4) 12-02 Live / 12-09 Speed get processed
  (if shipped by 12-16) and the banner's "not checked" line clears. (5) A Publish-only merge shows "Canceled by
  Ignored Build Step" on Vercel. (6) Re-read the runway 14 days after shipping (plan CR-B/Ship-B).

### 7. Open questions
- Plan §8 Q4 (Garden State volume): default (c). Needed before CR-B tunes the banner/target.

### 8. First steps for CR-B
Read CLAUDE.md, plan §3 (D11, D12), §6 Phases 5–7 and this handoff. Review `git diff 6390fd23..HEAD` plus the live
Phase 5–6 code. Things worth a hard look: catch-up interplay with the daily star cap and the per-date daily target;
`settleStale`'s PostgREST JSON-path filter on an update; the cron route's auth and its 120 s budget vs `publishLive`;
whether weights should use something other than pace vs target once Q4 is answered.
