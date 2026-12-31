-- Live Trivia phone plan, phase CR1.7: game, prize, challenge and notification rows are written
-- by the server only.
--
-- Every write to these tables already goes through the server as service_role
-- (lib/supabaseAdmin.ts); no browser code queries them. So the API's player roles keep only the
-- read access they had, limited by the existing read policies. Live updates only need reads.
-- service_role is untouched. Same shape as 20261231150736_trivia_answers_server_only_writes.sql.
-- Kept by tests/player-table-write-lockdown-contract.test.ts.
-- Proof: npm run test:player-write-lockdown-sql.
--
-- Independent of the code deploy, so it can be applied first.

revoke insert, update, delete, truncate, references, trigger
  on table public.sports_bingo_cards
  from anon, authenticated;

revoke insert, update, delete, truncate, references, trigger
  on table public.sports_bingo_squares
  from anon, authenticated;

revoke insert, update, delete, truncate, references, trigger
  on table public.fantasy_entries
  from anon, authenticated;

revoke insert, update, delete, truncate, references, trigger
  on table public.user_predictions
  from anon, authenticated;

revoke insert, update, delete, truncate, references, trigger
  on table public.category_blitz_submissions
  from anon, authenticated;

revoke insert, update, delete, truncate, references, trigger
  on table public.category_blitz_session_participants
  from anon, authenticated;

revoke insert, update, delete, truncate, references, trigger
  on table public.challenge_invites
  from anon, authenticated;

revoke insert, update, delete, truncate, references, trigger
  on table public.prize_wins
  from anon, authenticated;

revoke insert, update, delete, truncate, references, trigger
  on table public.notifications
  from anon, authenticated;

drop policy if exists "Users can insert own sports bingo cards" on public.sports_bingo_cards;
drop policy if exists "Users can update own sports bingo cards" on public.sports_bingo_cards;
drop policy if exists "Users can insert own sports bingo squares" on public.sports_bingo_squares;
drop policy if exists "Users can update own sports bingo squares" on public.sports_bingo_squares;
drop policy if exists "Users can insert own fantasy entries" on public.fantasy_entries;
drop policy if exists "Users can update own fantasy entries" on public.fantasy_entries;
drop policy if exists "Users can insert own predictions" on public.user_predictions;
drop policy if exists "players can insert own submissions" on public.category_blitz_submissions;
drop policy if exists "players can insert own presence" on public.category_blitz_session_participants;
drop policy if exists "Users can create own challenges" on public.challenge_invites;
drop policy if exists "Users can update own challenges" on public.challenge_invites;
drop policy if exists "Users can claim own prize wins" on public.prize_wins;
drop policy if exists "Users can update own notifications" on public.notifications;
