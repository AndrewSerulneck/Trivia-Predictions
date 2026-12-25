-- Crowd Sourced's TV channel: the games people are playing at a bar, and the one somebody picked for this TV
-- (docs/tv-channels-plan.md Phase 5, C7–C10, C14, C15).
--
-- A new function; `crowd_sourced_tv` is unchanged, so Auto and the live site read exactly what they read before. It starts
-- from that function's answer: with no pick, or one that no longer counts, the game that came first shows. It adds:
--   games   every game and lobby here a TV may show, oldest first, at most 8. Names only: never a join code, a channel
--           key, content or a user id.
--   picked  whether `game` / `lobby` are the picked group's. The caller says which game that is by the one it shows, so a
--           finished game's result keeps its time before their rematch takes over.
-- A pick counts only for this bar, with "Show on TV" on, and never for a game night's game. Writes nothing.
--
-- Undo: drop function public.crowd_sourced_tv_pick(text, integer, integer, boolean, uuid, integer);

create function public.crowd_sourced_tv_pick(
  p_venue_id text,
  p_away_ms integer,
  p_final_ms integer,
  p_nights boolean,
  p_game_id uuid,
  p_pick_away_ms integer
)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_answer jsonb := crowd_sourced_tv(p_venue_id, p_away_ms, p_final_ms, p_nights);
  v_pick crowd_sourced_games%rowtype;
  v_rematch crowd_sourced_games%rowtype;
  v_game crowd_sourced_games%rowtype;
  v_lobby crowd_sourced_games%rowtype;
  v_kept uuid;
  v_games jsonb;
  v_away timestamptz := clock_timestamp() - make_interval(secs => p_away_ms / 1000.0);
  v_final timestamptz := clock_timestamp() - make_interval(secs => p_final_ms / 1000.0);
  v_pick_away timestamptz := clock_timestamp() - make_interval(secs => p_pick_away_ms / 1000.0);
begin
  if v_answer is null then
    return null;
  end if;
  -- A game night has the screen to itself (C13).
  if jsonb_typeof(v_answer -> 'night') = 'object' then
    return v_answer || jsonb_build_object('games', '[]'::jsonb, 'picked', false);
  end if;

  select g.* into v_pick
  from crowd_sourced_games g
  where g.id = p_game_id
    and g.host_venue_id = p_venue_id
    and g.show_on_tv
    and g.state is not null
    and not exists (select 1 from crowd_sourced_night_games ng where ng.game_id = g.id)
    and (
      (g.ended_at is null and (g.started_at is not null or g.phase = 'lobby') and exists (
        select 1 from crowd_sourced_seats s where s.game_id = g.id and s.live and s.last_seen_at > v_pick_away))
      or (g.ended_at > v_final and g.phase = 'complete')
    );

  if v_pick.id is not null then
    v_kept := v_pick.id;
    if v_pick.ended_at is not null then
      -- The picked group's next game: the oldest one opened here since, with at least one of them in it (C8).
      select g.* into v_rematch
      from crowd_sourced_games g
      where g.host_venue_id = p_venue_id
        and g.show_on_tv
        and g.ended_at is null
        and g.state is not null
        and (g.started_at is not null or g.phase = 'lobby')
        and g.created_at >= v_pick.ended_at
        and not exists (select 1 from crowd_sourced_night_games ng where ng.game_id = g.id)
        and exists (select 1 from crowd_sourced_seats s where s.game_id = g.id and s.live and s.last_seen_at > v_pick_away)
        and exists (
          select 1
          from crowd_sourced_seats s
          join crowd_sourced_seats played on played.game_id = v_pick.id and played.user_id = s.user_id
          where s.game_id = g.id and s.live)
      order by g.created_at, g.id
      limit 1;
      v_kept := coalesce(v_rematch.id, v_pick.id);
    end if;

    -- Started: the rematch, else the pick. A lobby goes beside a result, which has the screen first; a picked lobby shows
    -- even while another group is playing (C10).
    if v_rematch.started_at is not null then
      v_game := v_rematch;
    elsif v_pick.started_at is not null then
      v_game := v_pick;
      v_lobby := v_rematch;
    else
      v_lobby := v_pick;
    end if;

    v_answer := v_answer || jsonb_build_object(
      'game', case when v_game.id is not null then jsonb_build_object(
        'id', v_game.id, 'state', v_game.state, 'content', v_game.content, 'code', null,
        'seats', (select coalesce(jsonb_agg(jsonb_build_object('seat_id', s.seat_id, 'name', u.username) order by s.joined_at, s.seat_id), '[]'::jsonb)
                  from crowd_sourced_seats s join users u on u.id = s.user_id where s.game_id = v_game.id)) end,
      'lobby', case when v_lobby.id is not null then jsonb_build_object(
        'id', v_lobby.id, 'state', v_lobby.state, 'content', null, 'code', v_lobby.code,
        'seats', (select coalesce(jsonb_agg(jsonb_build_object('seat_id', s.seat_id, 'name', u.username) order by s.joined_at, s.seat_id), '[]'::jsonb)
                  from crowd_sourced_seats s join users u on u.id = s.user_id where s.game_id = v_lobby.id)) end
    );
  end if;

  -- Ordered by when it was opened, so a lobby that starts keeps its place in the list (C9).
  select coalesce(jsonb_agg(jsonb_build_object(
    'id', l.id,
    'phase', l.phase,
    'team_names', l.team_names,
    'seats', (select coalesce(jsonb_agg(jsonb_build_object('team', s.team, 'name', u.username) order by s.joined_at, s.seat_id), '[]'::jsonb)
              from crowd_sourced_seats s join users u on u.id = s.user_id where s.game_id = l.id and s.live)
  ) order by l.created_at, l.id), '[]'::jsonb) into v_games
  from (
    select g.id, g.phase, g.state -> 'teamNames' as team_names, g.created_at
    from crowd_sourced_games g
    where g.host_venue_id = p_venue_id
      and g.show_on_tv
      and g.ended_at is null
      and g.state is not null
      and (g.started_at is not null or g.phase = 'lobby')
      and not exists (select 1 from crowd_sourced_night_games ng where ng.game_id = g.id)
      and exists (
        select 1 from crowd_sourced_seats s
        where s.game_id = g.id and s.live and s.last_seen_at > case when g.id = v_kept then v_pick_away else v_away end)
    order by g.created_at, g.id
    limit 8
  ) l;

  return v_answer || jsonb_build_object('games', v_games, 'picked', v_pick.id is not null);
end;
$$;

revoke all on function public.crowd_sourced_tv_pick(text, integer, integer, boolean, uuid, integer) from public, anon, authenticated;
grant execute on function public.crowd_sourced_tv_pick(text, integer, integer, boolean, uuid, integer) to service_role;
