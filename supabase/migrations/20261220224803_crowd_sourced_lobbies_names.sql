-- D133 (docs/crowd-sourced-pace-and-clarity-plan.md Phase 6): a player who opens a game sees who is on each side before
-- picking one. Replaces D32's "before sitting down a side shows how many are on it, not who".
--
-- `crowd_sourced_lobbies` is copied exactly from its only definition (20261130132017_crowd_sourced_games.sql), adding per
-- open game `seats`: each seat's name, team and whether it's away, in the order they sat down. The name is the one the
-- seated lobby and the TV show (`users.username`, as in `crowd_sourced_load` and `crowd_sourced_tv`); the order is theirs
-- (`joined_at, seat_id`); `away` is the engine's rule (last seen more than `p_away_ms` ago). No seat or account id. Only
-- the players this read already serves see it: this bar's, and only games someone is still at. The counts stay.
-- Bounded: at most 20 open games × 10 seats. The signature doesn't change, so the live code works before and after.
--
-- Undo: create or replace the function from 20261130132017_crowd_sourced_games.sql again (the code reads `seats` as
-- optional and falls back to the counts).

create or replace function public.crowd_sourced_lobbies(
  p_user_id uuid,
  p_lobby_idle_ms integer,
  p_away_ms integer
)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_venue text;
  v_hidden boolean;
  v_now timestamptz := clock_timestamp();
  v_lobbies jsonb;
  v_mine jsonb;
  v_stale jsonb;
begin
  select u.venue_id, coalesce(v.hidden, false) into v_venue, v_hidden
  from users u join venues v on v.id = u.venue_id
  where u.id = p_user_id;
  if not found then
    return null;
  end if;

  select jsonb_build_object('id', g.id, 'code', g.code, 'phase', g.phase) into v_mine
  from crowd_sourced_seats s join crowd_sourced_games g on g.id = s.game_id
  where s.user_id = p_user_id and s.live and g.ended_at is null;

  with live as (
    select g.id, g.code, g.phase, g.created_at, g.state ->> 'hostSeatId' as host_seat_id,
      coalesce((select max(s.last_seen_at) from crowd_sourced_seats s where s.game_id = g.id), g.updated_at) as seen
    from crowd_sourced_games g
    where g.host_venue_id = v_venue and g.ended_at is null
  )
  select
    (select coalesce(jsonb_agg(jsonb_build_object(
       'code', o.code,
       'host', (select u.username from crowd_sourced_seats s join users u on u.id = s.user_id
                where s.game_id = o.id and s.seat_id = o.host_seat_id),
       'regulars', (select count(*) from crowd_sourced_seats s where s.game_id = o.id and s.team = 'regulars'),
       'walk_ins', (select count(*) from crowd_sourced_seats s where s.game_id = o.id and s.team = 'walk_ins'),
       'seats', (select coalesce(jsonb_agg(jsonb_build_object(
                   'name', u.username,
                   'team', s.team,
                   'away', s.last_seen_at < v_now - make_interval(secs => p_away_ms / 1000.0)
                 ) order by s.joined_at, s.seat_id), '[]'::jsonb)
                 from crowd_sourced_seats s join users u on u.id = s.user_id
                 where s.game_id = o.id)
     ) order by o.created_at), '[]'::jsonb)
     from (select * from live l
           where l.phase = 'lobby' and l.seen > v_now - make_interval(secs => p_away_ms / 1000.0)
           order by l.created_at limit 20) o),
    (select coalesce(jsonb_agg(d.id), '[]'::jsonb)
     from (select l.id from live l
           where l.seen <= v_now - make_interval(
             secs => (case when l.phase = 'lobby' then p_lobby_idle_ms else p_away_ms end) / 1000.0)
           order by l.seen limit 5) d)
  into v_lobbies, v_stale;

  return jsonb_build_object(
    'now_ms', crowd_sourced_ms(v_now),
    'venue_id', v_venue,
    'hidden', v_hidden,
    'mine', v_mine,
    'lobbies', v_lobbies,
    'stale', v_stale
  );
end;
$$;

-- Unchanged: the server only.
revoke all on function public.crowd_sourced_lobbies(uuid, integer, integer) from public, anon, authenticated;
grant execute on function public.crowd_sourced_lobbies(uuid, integer, integer) to service_role;
