-- Live Trivia: learn and fold (docs/admin-simplification-plan.md Phase 13, D14).
--
-- Adds four nullable columns to live_trivia_answer_verdicts (Phase 12). Nothing existing changes meaning:
--   * second_check: an independent second AI check of a 'correct' AI verdict (npm run live-trivia:fold-verdicts, run
--     nightly): 'agree' or 'disagree'. Null = not checked yet. Disagreements are listed in Question Review → Answers.
--   * decided_at: when Andrew accepted or rejected a disagreement there (the row's source becomes 'admin').
--   * fold / folded_at: 'folded' once the answer is in the canonical JSON key (added in a Live Publish PR), 'held' when
--     it can't be added (question gone or reworded, or it would let a shorter answer score). Held rows stay as the cache.
-- Server only, as before: the table's grants and RLS are unchanged. No function changes.

alter table public.live_trivia_answer_verdicts
  add column second_check text null,
  add column decided_at timestamptz null,
  add column fold text null,
  add column folded_at timestamptz null,
  add constraint live_trivia_answer_verdicts_second_check_valid check (second_check is null or second_check in ('agree', 'disagree')),
  add constraint live_trivia_answer_verdicts_fold_valid check (fold is null or fold in ('folded', 'held'));
