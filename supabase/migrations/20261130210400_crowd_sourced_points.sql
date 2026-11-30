-- Crowd Sourced: venue points, and what career stats and leaderboards read (docs/crowd-sourced-plan.md D18 and Phase 10).
--
--   * crowd_sourced_points_ledger: one row per player per finished game, paid or not. Its key (game_id, user_id) is the
--     once-only guarantee: points move only together with the row's insert, in pay_crowd_sourced_points.
--   * pay_crowd_sourced_points: pays every seat of one finished game. Safe to call any number of times, by anyone, at once.
--
-- The result it pays comes from the game's own `summary`, written by crowd_sourced_commit, never from the caller.
--
-- A player is an account: the caps follow it across bars. The day is the date where the player sat when the game ended,
-- so a late retry pays what paying on time would have.
--
-- Deleting an account removes its rows by cascade, so delete_player_account needs no change. A row names only its own
-- player: who they played against is read from the seats, which cascade too.
--
-- New table and function only, nothing existing is changed.

create table public.crowd_sourced_points_ledger (
  game_id uuid not null references public.crowd_sourced_games (id) on delete cascade,
  user_id uuid not null references public.users (id) on delete cascade,
  venue_id text not null references public.venues (id) on delete cascade,
  day date not null,
  points integer not null,
  reason text not null,
  won boolean not null,
  -- The most points this player's team took in one round.
  best_round integer not null default 0,
  ended_at timestamptz not null,
  primary key (game_id, user_id),
  constraint crowd_sourced_points_ledger_reason_valid
    check (reason in ('win', 'finish', 'left', 'no_round', 'daily_limit', 'same_opponents')),
  constraint crowd_sourced_points_ledger_points_valid check (points between 0 and 1000),
  constraint crowd_sourced_points_ledger_paid_when_earned check ((points > 0) = (reason in ('win', 'finish')))
);

create index crowd_sourced_points_ledger_user_day_idx on public.crowd_sourced_points_ledger (user_id, day);
create index crowd_sourced_points_ledger_venue_ended_idx on public.crowd_sourced_points_ledger (venue_id, ended_at);

alter table public.crowd_sourced_points_ledger enable row level security;
alter table public.crowd_sourced_points_ledger force row level security;
revoke all on table public.crowd_sourced_points_ledger from anon, authenticated;
grant select, insert, update, delete on table public.crowd_sourced_points_ledger to service_role;

-- Returns what p_user_id got: {"points": 20, "reason": "win"}, or null when they have no seat or nothing is owed (the
-- game isn't finished, or was abandoned). p_user_id null: pay everyone, answer nothing.
create function public.pay_crowd_sourced_points(p_game_id uuid, p_user_id uuid)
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
    elsif exists (
      select 1 from crowd_sourced_seats o where o.game_id = p_game_id and o.team <> v_seat.team
    ) and not exists (
      -- Somebody on the other side they haven't been paid for playing today.
      select 1
      from crowd_sourced_seats o join users ou on ou.id = o.user_id
      where o.game_id = p_game_id and o.team <> v_seat.team
        and not exists (
          select 1
          from crowd_sourced_points_ledger l
          join crowd_sourced_seats mine on mine.game_id = l.game_id and mine.user_id = l.user_id
          join crowd_sourced_seats theirs on theirs.game_id = l.game_id and theirs.team <> mine.team
          join users tu on tu.id = theirs.user_id
          where l.user_id = any (v_profiles) and l.day = v_day and l.points > 0
            and coalesce(tu.account_id, tu.id) = coalesce(ou.account_id, ou.id)
        )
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

-- What the career page shows, for one profile. Read from the ledger alone: games are emptied after a day.
create function public.crowd_sourced_career(p_user_id uuid)
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
  select jsonb_build_object(
    'games', count(*),
    'wins', count(*) filter (where l.won),
    'best_round', coalesce(max(l.best_round), 0),
    'points', coalesce(sum(l.points), 0)
  )
  from crowd_sourced_points_ledger l
  where l.user_id = p_user_id;
$$;

revoke all on function public.pay_crowd_sourced_points(uuid, uuid) from public, anon, authenticated;
revoke all on function public.crowd_sourced_career(uuid) from public, anon, authenticated;
grant execute on function public.pay_crowd_sourced_points(uuid, uuid) to service_role;
grant execute on function public.crowd_sourced_career(uuid) to service_role;
