-- Crowd Sourced on the bar's TV: once a rematch starts, the last game's result is over
-- (docs/crowd-sourced-tv-display-plan.md Phase 5, D14).
--
-- `crowd_sourced_tv` is replaced in place, same arguments, grants and answer. The one change: a finished game no longer
-- qualifies when a game created after it ended has started here. Before, the oldest game won for its 60 s of result, so
-- a TV showing the rematch's lobby went back to the old result when the rematch started. A game that was already being
-- played when this one finished still waits its turn. Writes nothing.
--
-- Undo: re-run the function from 20261214011217_crowd_sourced_tv_lobby.sql as a new migration.

create or replace function public.crowd_sourced_tv(p_venue_id text, p_away_ms integer, p_final_ms integer, p_nights boolean)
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
  v_lobby crowd_sourced_games%rowtype;
  v_game_json jsonb;
  v_lobby_json jsonb;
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
      'game', null,
      'lobby', null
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
      or (g.ended_at > v_final and g.phase = 'complete' and g.state is not null
        -- A newer game has started here (a rematch): the old result is over, so the TV never goes back to it.
        and not exists (
          select 1 from crowd_sourced_games n
          where n.host_venue_id = p_venue_id and n.ended_at is null and n.show_on_tv and n.started_at is not null
            and n.created_at >= g.ended_at))
    )
  order by g.started_at, g.id
  limit 1;

  if found then
    v_game_json := jsonb_build_object(
      'id', v_game.id, 'state', v_game.state, 'content', v_game.content, 'code', null,
      'seats', (select coalesce(jsonb_agg(jsonb_build_object('seat_id', s.seat_id, 'name', u.username) order by s.joined_at, s.seat_id), '[]'::jsonb)
                from crowd_sourced_seats s join users u on u.id = s.user_id where s.game_id = v_game.id)
    );
  end if;

  -- Only while nothing is being played here: a game in play keeps the screen (D8).
  if v_game.id is null or v_game.ended_at is not null then
    select g.* into v_lobby
    from crowd_sourced_games g
    where g.host_venue_id = p_venue_id
      and g.show_on_tv
      and g.phase = 'lobby'
      and g.started_at is null
      and g.ended_at is null
      and g.state is not null
      and not exists (select 1 from crowd_sourced_night_games ng where ng.game_id = g.id)
      and exists (select 1 from crowd_sourced_seats s where s.game_id = g.id and s.live and s.last_seen_at > v_away)
    order by g.created_at, g.id
    limit 1;

    if found then
      v_lobby_json := jsonb_build_object(
        'id', v_lobby.id, 'state', v_lobby.state, 'content', null, 'code', v_lobby.code,
        'seats', (select coalesce(jsonb_agg(jsonb_build_object('seat_id', s.seat_id, 'name', u.username) order by s.joined_at, s.seat_id), '[]'::jsonb)
                  from crowd_sourced_seats s join users u on u.id = s.user_id where s.game_id = v_lobby.id)
      );
    end if;
  end if;

  return jsonb_build_object(
    'now_ms', crowd_sourced_ms(clock_timestamp()),
    'hidden', v_hidden,
    'night', null,
    'game', v_game_json,
    'lobby', v_lobby_json
  );
end;
$$;

revoke all on function public.crowd_sourced_tv(text, integer, integer, boolean) from public, anon, authenticated;
grant execute on function public.crowd_sourced_tv(text, integer, integer, boolean) to service_role;
