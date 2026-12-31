-- Live Trivia phone plan, phase CR1.6: trivia answers are recorded by the server only.
--
-- Every write to these tables already goes through the server as service_role
-- (lib/supabaseAdmin.ts); no browser code names them. So the API's player roles keep only the
-- read access they had, limited by the "Users can read own ..." policies.
-- service_role is untouched. Same shape as 20261101150024_pickem_picks_server_only_writes.sql.
-- Kept by tests/player-table-write-lockdown-contract.test.ts.
-- Proof: npm run test:player-write-lockdown-sql.
--
-- Independent of the code deploy, so it can be applied first.

revoke insert, update, delete, truncate, references, trigger
  on table public.live_showdown_answers
  from anon, authenticated;

revoke insert, update, delete, truncate, references, trigger
  on table public.trivia_answers
  from anon, authenticated;

revoke insert, update, delete, truncate, references, trigger
  on table public.user_seen_questions
  from anon, authenticated;

drop policy if exists "Users can insert own live showdown answers" on public.live_showdown_answers;
drop policy if exists "Users can insert own trivia answers" on public.trivia_answers;
drop policy if exists "Users can insert own seen questions" on public.user_seen_questions;
