-- Crowd Sourced: the Prize of a game night (docs/crowd-sourced-plan.md Phase 14). Built switched off: nothing calls this
-- until NEXT_PUBLIC_CROWD_SOURCED_PRIZES_ENABLED is on. Needs 20261201150000_crowd_sourced_nights.sql.
--
-- A Prize is a challenge_campaigns row (game_types ['crowd-sourced'], won by 'game_winner') pinned to one night of a
-- schedule. Who is paid is decided in lib/crowdSourcedPrizes.ts and paid through the existing award_cycle_winner, one
-- call a person, with the partner's maximum as the quota. Nothing here pays anybody.
--
--   1. challenge_campaigns_game_types_valid accepts 'crowd-sourced'. Rebuilt with every value the last version
--      (20261019213121) allowed.
--   2. crowd_sourced_nights.prize_checked_at: set once a finished night has been checked for Prizes (paid or not), so
--      the sweep reads each one once. An index of the ones still to check.
--   3. crowd_sourced_nights_unpaid: those nights with their people, one bounded read.
--   4. crowd_sourced_nights_prize_checked: stamps them.
--   5. crowd_sourced_night_under_way: whether a schedule's night is open now, for a partner's change to it.
--
-- No new table, so no table grants. No users FK, so delete_player_account is unchanged.

-- ── 1. 'crowd-sourced' is a campaign game type ───────────────────────────────────────────────────────────────────

alter table public.challenge_campaigns
  drop constraint if exists challenge_campaigns_game_types_valid;

alter table public.challenge_campaigns
  add constraint challenge_campaigns_game_types_valid
  check (
    array_length(game_types, 1) is null
    or game_types <@ array[
      'pickem', 'fantasy', 'trivia', 'bingo', 'speed-trivia', 'live-trivia', 'nfl-pickem', 'squares', 'bracket',
      'crowd-sourced'
    ]::text[]
  );

-- ── 2. Which nights have been checked ────────────────────────────────────────────────────────────────────────────

alter table public.crowd_sourced_nights add column prize_checked_at timestamptz;

create index crowd_sourced_nights_prize_due_idx on public.crowd_sourced_nights (ended_at)
  where ended_at is not null and prize_checked_at is null;

-- ── 3. The ones still to check, oldest first. A bar's, or everybody's. ───────────────────────────────────────────

create function public.crowd_sourced_nights_unpaid(p_venue_id text, p_limit integer)
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(jsonb_agg(jsonb_build_object(
    'id', n.id,
    'schedule_id', n.schedule_id,
    'occurrence_date', n.occurrence_date,
    'venue_id', n.venue_id,
    'starts_ms', crowd_sourced_ms(n.starts_at),
    'result', n.result,
    'members', (
      select coalesce(jsonb_agg(jsonb_build_object(
        'user_id', m.user_id, 'team_id', m.team_id, 'games', m.games, 'live', m.live, 'joined_ms', crowd_sourced_ms(m.joined_at)
      ) order by m.joined_at, m.member_id), '[]'::jsonb)
      from crowd_sourced_night_members m where m.night_id = n.id)
  ) order by n.ended_at, n.id), '[]'::jsonb)
  from (
    select * from crowd_sourced_nights d
    where d.ended_at is not null and d.prize_checked_at is null and (p_venue_id is null or d.venue_id = p_venue_id)
    order by d.ended_at, d.id
    limit least(greatest(p_limit, 0), 100)
  ) n;
$$;

-- ── 4. Checked ───────────────────────────────────────────────────────────────────────────────────────────────────

create function public.crowd_sourced_nights_prize_checked(p_night_ids uuid[])
returns integer
language sql
security definer
set search_path = public
as $$
  with stamped as (
    update crowd_sourced_nights n
    set prize_checked_at = clock_timestamp()
    where n.id = any(p_night_ids) and n.ended_at is not null and n.prize_checked_at is null
    returning n.id
  )
  select count(*)::integer from stamped;
$$;

-- ── 5. Is one of this schedule's nights open now? ────────────────────────────────────────────────────────────────

create function public.crowd_sourced_night_under_way(p_schedule_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from crowd_sourced_nights n
    where n.schedule_id = p_schedule_id and n.ended_at is null and n.phase <> 'waiting'
  );
$$;

revoke all on function public.crowd_sourced_nights_unpaid(text, integer) from public, anon, authenticated;
revoke all on function public.crowd_sourced_nights_prize_checked(uuid[]) from public, anon, authenticated;
revoke all on function public.crowd_sourced_night_under_way(uuid) from public, anon, authenticated;

grant execute on function public.crowd_sourced_nights_unpaid(text, integer) to service_role;
grant execute on function public.crowd_sourced_nights_prize_checked(uuid[]) to service_role;
grant execute on function public.crowd_sourced_night_under_way(uuid) to service_role;
