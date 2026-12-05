-- Crowd Sourced on the bar's TV (docs/crowd-sourced-plan.md Phase 15, D89–D94).
--
-- 1. `show_on_tv` on each game: on unless whoever opened the lobby turns it off (D90). Existing rows take the default.
-- 2. `crowd_sourced_load` also returns it, so the host's phone shows the setting. Same body as before plus one field.
-- 3. `crowd_sourced_set_tv`: the server sets it, after checking the caller is the host.
-- 4. `crowd_sourced_tv`: the one read a TV makes. A game night first, then the oldest started pick-up game somebody is
--    still at; a finished one keeps the screen for its final moment. Marks nobody present and writes nothing.
-- No new table. Every function is for the server only.

alter table public.crowd_sourced_games
  add column show_on_tv boolean not null default true;

create or replace function public.crowd_sourced_load(
  p_game_id uuid,
  p_user_id uuid,
  p_rate_max integer,
  p_rate_seconds integer
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_game crowd_sourced_games%rowtype;
  v_hidden boolean;
  v_seat record;
  v_seats jsonb;
begin
  select * into v_seat from crowd_sourced_heartbeat(p_game_id, p_user_id, p_rate_max, p_rate_seconds);
  select * into v_game from crowd_sourced_games g where g.id = p_game_id;
  if not found then
    return null;
  end if;
  select coalesce(v.hidden, false) into v_hidden from venues v where v.id = v_game.host_venue_id;

  if p_user_id is not null and v_seat.seat_id is null then
    return jsonb_build_object('now_ms', crowd_sourced_ms(clock_timestamp()), 'hidden', v_hidden, 'member', false);
  end if;

  select coalesce(jsonb_agg(jsonb_build_object(
    'seat_id', s.seat_id,
    'name', u.username,
    'live', s.live,
    'last_seen_ms', crowd_sourced_ms(s.last_seen_at)
  ) order by s.joined_at, s.seat_id), '[]'::jsonb)
  into v_seats
  from crowd_sourced_seats s
  join users u on u.id = s.user_id
  where s.game_id = p_game_id;

  return jsonb_build_object(
    'now_ms', crowd_sourced_ms(clock_timestamp()),
    'hidden', v_hidden,
    'member', true,
    'limited', coalesce(v_seat.limited, false),
    'seat_id', v_seat.seat_id,
    'seat_venue_id', v_seat.seat_venue_id,
    'code', v_game.code,
    'channel_key', v_game.channel_key,
    'team_channel_keys', v_game.team_channel_keys,
    'ended', v_game.ended_at is not null,
    'state', v_game.state,
    'content', v_game.content,
    'suggestions', v_game.suggestions,
    'suggestions_rev', v_game.suggestions_rev,
    'seats', v_seats,
    'show_on_tv', v_game.show_on_tv
  );
end;
$$;

-- False: the game is over or gone. The caller has already checked that the user is the game's host.
create function public.crowd_sourced_set_tv(p_game_id uuid, p_show boolean)
returns boolean
language sql
security definer
set search_path = public
as $$
  with changed as (
    update crowd_sourced_games
    set show_on_tv = p_show, updated_at = clock_timestamp()
    where id = p_game_id and ended_at is null
    returning 1
  )
  select exists (select 1 from changed);
$$;

-- What one bar's TV shows of Crowd Sourced. Null: no such venue. `night` is read only when `p_nights` (the prize switch).
-- A pick-up game counts while somebody in it was seen in the last `p_away_ms`, so a game everyone walked away from
-- doesn't hold the screen; a finished game ('complete', never 'abandoned') holds it for `p_final_ms`. The oldest started
-- holds the screen until it is done (D91). A game night's own games are never shown on their own.
create function public.crowd_sourced_tv(p_venue_id text, p_away_ms integer, p_final_ms integer, p_nights boolean)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_hidden boolean;
  v_night_id uuid;
  v_game crowd_sourced_games%rowtype;
  v_seats jsonb;
  v_away timestamptz := clock_timestamp() - make_interval(secs => p_away_ms / 1000.0);
  v_final timestamptz := clock_timestamp() - make_interval(secs => p_final_ms / 1000.0);
begin
  select coalesce(v.hidden, false) into v_hidden from venues v where v.id = p_venue_id;
  if not found then
    return null;
  end if;

  if p_nights then
    select n.id into v_night_id
    from crowd_sourced_nights n
    where n.venue_id = p_venue_id and (n.ended_at is null or n.ended_at > v_final)
    order by n.starts_at, n.id
    limit 1;
  end if;

  if v_night_id is not null then
    return jsonb_build_object(
      'now_ms', crowd_sourced_ms(clock_timestamp()),
      'hidden', v_hidden,
      'night', crowd_sourced_night_json(v_night_id, null),
      'game', null
    );
  end if;

  select g.* into v_game
  from crowd_sourced_games g
  where g.host_venue_id = p_venue_id
    and g.show_on_tv
    and g.started_at is not null
    and not exists (select 1 from crowd_sourced_night_games ng where ng.game_id = g.id)
    and (
      (g.ended_at is null and exists (
        select 1 from crowd_sourced_seats s where s.game_id = g.id and s.live and s.last_seen_at > v_away))
      or (g.ended_at > v_final and g.phase = 'complete' and g.state is not null)
    )
  order by g.started_at, g.id
  limit 1;

  if not found then
    return jsonb_build_object('now_ms', crowd_sourced_ms(clock_timestamp()), 'hidden', v_hidden, 'night', null, 'game', null);
  end if;

  select coalesce(jsonb_agg(jsonb_build_object('seat_id', s.seat_id, 'name', u.username) order by s.joined_at, s.seat_id), '[]'::jsonb)
  into v_seats
  from crowd_sourced_seats s
  join users u on u.id = s.user_id
  where s.game_id = v_game.id;

  return jsonb_build_object(
    'now_ms', crowd_sourced_ms(clock_timestamp()),
    'hidden', v_hidden,
    'night', null,
    'game', jsonb_build_object('id', v_game.id, 'state', v_game.state, 'content', v_game.content, 'seats', v_seats)
  );
end;
$$;

revoke all on function public.crowd_sourced_load(uuid, uuid, integer, integer) from public, anon, authenticated;
revoke all on function public.crowd_sourced_set_tv(uuid, boolean) from public, anon, authenticated;
revoke all on function public.crowd_sourced_tv(text, integer, integer, boolean) from public, anon, authenticated;
grant execute on function public.crowd_sourced_load(uuid, uuid, integer, integer) to service_role;
grant execute on function public.crowd_sourced_set_tv(uuid, boolean) to service_role;
grant execute on function public.crowd_sourced_tv(text, integer, integer, boolean) to service_role;
