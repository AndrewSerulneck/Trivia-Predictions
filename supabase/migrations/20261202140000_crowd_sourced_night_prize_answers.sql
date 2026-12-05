-- Crowd Sourced: only people who answer count toward a game night's Prize (docs/crowd-sourced-plan.md CR2.2, findings
-- F18, F21 and F22). Built switched off, like the nights. Needs 20261201170000_crowd_sourced_night_prizes.sql first.
--
-- crowd_sourced_nights_unpaid answers two more things, both read from the games' summaries (each seat's `answers`,
-- CR1.2), which keep their seats after an account is deleted:
--   - per member, `answered`: the night's games they answered in at least once, leaving out a game that was an extra one
--     for the team they sat with in it (as `games` does). `games` (seats) stays: Results reads it.
--   - per night, `players`: how many different people answered in any of its games, an extra one included, so a loser who
--     deletes their account afterwards still counts toward the minimum (F22).
-- A seat with no `answers` counts as none. A game closed by the cleanup has no seats and counts for nobody.
-- Same one call per sweep; it now also reads the night's games (at most a dozen a night).
--
-- Undo: a new migration that restores crowd_sourced_nights_unpaid as 20261201170000 has it.

create or replace function public.crowd_sourced_nights_unpaid(p_venue_id text, p_limit integer)
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
  with nights as (
    select * from crowd_sourced_nights d
    where d.ended_at is not null and d.prize_checked_at is null and (p_venue_id is null or d.venue_id = p_venue_id)
    order by d.ended_at, d.id
    limit least(greatest(p_limit, 0), 100)
  ),
  answered as (
    -- One row per seat that answered at least once, with the night team it sat for.
    select ng.night_id, ng.game_id, s ->> 'id' as member_id,
      (ng.extra_for is not null
        and ng.extra_for = case s ->> 'team' when 'regulars' then ng.regulars_team else ng.walk_ins_team end) as extra
    from nights n
    join crowd_sourced_night_games ng on ng.night_id = n.id
    join crowd_sourced_games g on g.id = ng.game_id
    cross join lateral jsonb_array_elements(
      case when jsonb_typeof(g.summary -> 'seats') = 'array' then g.summary -> 'seats' else '[]'::jsonb end) as s
    where jsonb_typeof(s -> 'answers') = 'number' and (s ->> 'answers')::numeric >= 1
  )
  select coalesce(jsonb_agg(jsonb_build_object(
    'id', n.id,
    'schedule_id', n.schedule_id,
    'occurrence_date', n.occurrence_date,
    'venue_id', n.venue_id,
    'starts_ms', crowd_sourced_ms(n.starts_at),
    'result', n.result,
    'players', (select count(distinct a.member_id)::integer from answered a where a.night_id = n.id),
    'members', (
      select coalesce(jsonb_agg(jsonb_build_object(
        'user_id', m.user_id, 'team_id', m.team_id, 'games', m.games, 'live', m.live, 'joined_ms', crowd_sourced_ms(m.joined_at),
        'answered', (select count(distinct a.game_id)::integer from answered a
                     where a.night_id = n.id and a.member_id = m.member_id and not a.extra)
      ) order by m.joined_at, m.member_id), '[]'::jsonb)
      from crowd_sourced_night_members m where m.night_id = n.id)
  ) order by n.ended_at, n.id), '[]'::jsonb)
  from nights n;
$$;

revoke all on function public.crowd_sourced_nights_unpaid(text, integer) from public, anon, authenticated;
grant execute on function public.crowd_sourced_nights_unpaid(text, integer) to service_role;
