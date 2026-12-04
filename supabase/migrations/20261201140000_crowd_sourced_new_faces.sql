-- Crowd Sourced: the same people can't be paid again by seating an extra phone, and a game whose payment failed is paid
-- (docs/crowd-sourced-plan.md CR1.2, findings F5 and F6).
--
--   * pay_crowd_sourced_points: "the same opponents" now means somebody over there has been met today, and nobody new over
--     there answered. summary.seats[].answers says who answered; a summary without it is judged as before.
--   * crowd_sourced_cleanup: also names up to 20 finished games of the last week with a player who has no ledger row.
--
-- Nothing else in either function changes: locks, ledger key, grants, what is erased and when. The code running before
-- this ignores the new field. Needs no other migration of its day: the game nights' can come before or after.
--
-- Undo: a new migration holding the two functions of 20261130210400 and 20261130235000, and dropping the index.

create index crowd_sourced_games_complete_idx on public.crowd_sourced_games (ended_at) where phase = 'complete';

create or replace function public.pay_crowd_sourced_points(p_game_id uuid, p_user_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  -- CROWD_SOURCED_POINTS in lib/crowdSourced/points.ts. Pinned equal by tests/crowd-sourced-server-contract.test.ts.
  v_win constant integer := 20;
  v_finish constant integer := 5;
  v_paid_games_per_day constant integer := 3;
  v_game record;
  v_seat record;
  v_zone text;
  v_day date;
  v_profiles uuid[];
  v_counted boolean;
  v_won boolean;
  v_points integer;
  v_reason text;
  v_out jsonb;
begin
  -- Almost every call: already done, nothing to lock.
  select jsonb_build_object('points', l.points, 'reason', l.reason) into v_out
  from crowd_sourced_points_ledger l
  where l.game_id = p_game_id and l.user_id = p_user_id;
  if found then
    return v_out;
  end if;

  select g.ended_at, g.summary into v_game from crowd_sourced_games g where g.id = p_game_id for update;
  if not found or v_game.ended_at is null or v_game.summary ->> 'phase' is distinct from 'complete' then
    return null;
  end if;

  -- Games that ended before answers were counted are judged as they were then: anybody counts as a new face.
  v_counted := jsonb_path_exists(v_game.summary, '$.seats[*].answers');

  -- One payment at a time per player, always taken in the same order: two bars could finish the same account's games at
  -- once, and each must see the other's row before counting.
  perform pg_advisory_xact_lock(hashtextextended('crowd_sourced_points:' || k.player, 0))
  from (
    select distinct coalesce(u.account_id, u.id)::text as player
    from crowd_sourced_seats s join users u on u.id = s.user_id
    where s.game_id = p_game_id
    order by 1
  ) k;

  -- Whoever deletes their account now waits for this, or is already gone from what follows.
  perform 1
  from users u
  where u.id in (select s.user_id from crowd_sourced_seats s where s.game_id = p_game_id)
  order by u.id
  for update;

  for v_seat in
    select s.user_id, s.venue_id, s.team, u.account_id,
      coalesce((t.seat ->> 'left')::boolean, true) or coalesce((t.seat ->> 'away')::boolean, false) as gone,
      coalesce((v_game.summary -> 'bestRound' ->> s.team)::integer, 0) as best_round
    from crowd_sourced_seats s
    join users u on u.id = s.user_id
    left join lateral (
      select e as seat from jsonb_array_elements(v_game.summary -> 'seats') e where e ->> 'id' = s.seat_id
    ) t on true
    where s.game_id = p_game_id
      and not exists (select 1 from crowd_sourced_points_ledger l where l.game_id = p_game_id and l.user_id = s.user_id)
    order by s.user_id
  loop
    select coalesce(nullif(v.timezone, ''), 'America/New_York') into v_zone from venues v where v.id = v_seat.venue_id;
    begin
      v_day := (v_game.ended_at at time zone v_zone)::date;
    exception when invalid_parameter_value then
      -- A venue with a time zone nobody knows must not keep its players unpaid.
      v_day := (v_game.ended_at at time zone 'America/New_York')::date;
    end;
    select array_agg(u.id) into v_profiles
    from users u
    where u.id = v_seat.user_id or u.account_id = v_seat.account_id;

    v_won := v_game.summary -> 'winners' ? v_seat.team and not v_seat.gone;
    v_points := 0;
    if v_seat.gone then
      v_reason := 'left';
    elsif coalesce((v_game.summary ->> 'boardsFinished')::integer, 0) < 1 then
      v_reason := 'no_round';
      v_won := false;
    elsif (
      select count(*) from crowd_sourced_points_ledger l
      where l.user_id = any (v_profiles) and l.day = v_day and l.points > 0
    ) >= v_paid_games_per_day then
      v_reason := 'daily_limit';
    elsif (
      -- They have already been paid today for playing somebody over there, and nobody new over there answered anything:
      -- an extra phone that only sits in the game doesn't make it a different one.
      select coalesce(bool_or(f.met), false) and not coalesce(bool_or(not f.met and f.answered), false)
      from (
        select
          exists (
            select 1
            from crowd_sourced_points_ledger l
            join crowd_sourced_seats mine on mine.game_id = l.game_id and mine.user_id = l.user_id
            join crowd_sourced_seats theirs on theirs.game_id = l.game_id and theirs.team <> mine.team
            join users tu on tu.id = theirs.user_id
            where l.user_id = any (v_profiles) and l.day = v_day and l.points > 0
              and coalesce(tu.account_id, tu.id) = coalesce(ou.account_id, ou.id)
          ) as met,
          not v_counted or coalesce((
            select (e ->> 'answers')::integer from jsonb_array_elements(v_game.summary -> 'seats') e where e ->> 'id' = o.seat_id
          ), 0) > 0 as answered
        from crowd_sourced_seats o join users ou on ou.id = o.user_id
        where o.game_id = p_game_id and o.team <> v_seat.team
      ) f
    ) then
      v_reason := 'same_opponents';
    elsif v_won then
      v_reason := 'win';
      v_points := v_win;
    else
      v_reason := 'finish';
      v_points := v_finish;
    end if;

    insert into crowd_sourced_points_ledger (game_id, user_id, venue_id, day, points, reason, won, best_round, ended_at)
    values (p_game_id, v_seat.user_id, v_seat.venue_id, v_day, v_points, v_reason, v_won, v_seat.best_round, v_game.ended_at);

    if v_points > 0 then
      update users u set points = coalesce(u.points, 0) + v_points where u.id = v_seat.user_id;
      -- Their activity list. Already marked as pushed: the phone in their hand has just told them.
      insert into notifications (user_id, message, type, link_url, created_at, pushed_at)
      values (
        v_seat.user_id,
        case when v_won then 'You won Crowd Sourced. +' else 'You finished Crowd Sourced. +' end || v_points || ' pts.',
        'success', '/crowd-sourced', clock_timestamp(), clock_timestamp()
      );
    end if;
  end loop;

  select jsonb_build_object('points', l.points, 'reason', l.reason) into v_out
  from crowd_sourced_points_ledger l
  where l.game_id = p_game_id and l.user_id = p_user_id;
  return v_out;
end;
$$;

create or replace function public.crowd_sourced_cleanup()
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_before timestamptz := clock_timestamp() - interval '1 day';
  v_closed uuid[];
  v_erased integer;
  v_unpaid uuid[];
begin
  with closed as (
    update crowd_sourced_games g
    set version = g.version + 1,
        phase = 'abandoned',
        phase_key = 'abandoned:0',
        deadline_ms = null,
        summary = jsonb_build_object('phase', 'abandoned'),
        ended_at = clock_timestamp(),
        updated_at = clock_timestamp(),
        state = null,
        content = null,
        suggestions = null
    where g.ended_at is null
      and g.updated_at < v_before
      and not exists (select 1 from crowd_sourced_seats s where s.game_id = g.id and s.last_seen_at >= v_before)
    returning g.id
  )
  select coalesce(array_agg(c.id), '{}') into v_closed from closed c;

  -- Their players may sit down somewhere else.
  update crowd_sourced_seats s set live = false where s.game_id = any (v_closed) and s.live;

  update crowd_sourced_games g
  set state = null, content = null, suggestions = null
  where g.ended_at is not null and g.ended_at < v_before and g.state is not null;
  get diagnostics v_erased = row_count;

  -- Games of the last week whose payment failed, oldest first. Only named here: each is paid in a transaction of its own,
  -- because a payment locks its players and two in one transaction could deadlock. Erasing takes nothing paying needs.
  select coalesce(array_agg(u.id order by u.ended_at, u.id), '{}') into v_unpaid
  from (
    select g.id, g.ended_at
    from crowd_sourced_games g
    where g.phase = 'complete'
      and g.ended_at > clock_timestamp() - interval '7 days'
      and exists (
        select 1 from crowd_sourced_seats s
        where s.game_id = g.id
          and not exists (select 1 from crowd_sourced_points_ledger l where l.game_id = s.game_id and l.user_id = s.user_id)
      )
    order by g.ended_at, g.id
    limit 20
  ) u;

  return jsonb_build_object('closed', coalesce(array_length(v_closed, 1), 0), 'erased', v_erased, 'unpaid', to_jsonb(v_unpaid));
end;
$$;

revoke all on function public.pay_crowd_sourced_points(uuid, uuid) from public, anon, authenticated;
revoke all on function public.crowd_sourced_cleanup() from public, anon, authenticated;
grant execute on function public.pay_crowd_sourced_points(uuid, uuid) to service_role;
grant execute on function public.crowd_sourced_cleanup() to service_role;
