-- CR-LT1 (docs/rewards-system-plan.md): progress toward a prize is added in one statement.
--
-- The server used to read points_earned, add to it and write it back, so two games paying one
-- player at the same moment both started from the same number and one payment was lost.
-- This adds to the row (or creates it) under Postgres's own row lock and returns the new total.
--
-- Relies on challenge_campaign_progress_unique (challenge_id, user_id, venue_id, cycle_start).
-- Not idempotent: each call adds. Null = p_points was not positive, nothing written.
--
-- Independent of the code deploy, so it can be applied first. Undo: drop the function (after
-- the code that calls it is gone).

create or replace function public.add_challenge_campaign_progress(
  p_challenge_id uuid,
  p_user_id uuid,
  p_venue_id text,
  p_cycle_start timestamptz,
  p_points integer
)
returns integer
language sql
security invoker
set search_path = ''
as $$
  insert into public.challenge_campaign_progress as progress
    (challenge_id, user_id, venue_id, cycle_start, points_earned)
  select p_challenge_id, p_user_id, p_venue_id, p_cycle_start, p_points
  where p_points > 0
  on conflict (challenge_id, user_id, venue_id, cycle_start)
    do update set points_earned = progress.points_earned + excluded.points_earned
  returning progress.points_earned;
$$;

revoke all on function public.add_challenge_campaign_progress(uuid, uuid, text, timestamptz, integer)
  from public, anon, authenticated;
grant execute on function public.add_challenge_campaign_progress(uuid, uuid, text, timestamptz, integer)
  to service_role;
