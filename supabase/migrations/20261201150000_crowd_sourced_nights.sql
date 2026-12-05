-- Crowd Sourced: scheduled game nights (docs/crowd-sourced-plan.md §9 and Phase 13). Built switched off: nothing calls
-- this until NEXT_PUBLIC_CROWD_SOURCED_PRIZES_ENABLED is on.
--
-- The rules live in lib/crowdSourced/nights/. This file stores what they decided, and guards what several phones could
-- break at once. A night's games are ordinary games: same tables, same commits, same points.
--
--   * crowd_sourced_schedules: what a partner scheduled, once or repeating.
--   * crowd_sourced_nights: one evening of a schedule, keyed (schedule_id, occurrence_date). `state` holds the teams and
--     the pairings by random member id, never a person, so deleting an account never edits a night. `result` is set once,
--     when the night is over. Nothing in either was typed by a player: team names come from a fixed list.
--   * crowd_sourced_night_members: who is who. `games` counts the games they had a seat in that counted for their
--     team; `won` is set with the result.
--   * crowd_sourced_night_games: which game was whose. A seat in a night's game has its member's id.
--
-- Server only: no browser role can read a table or run a function. Every function takes the player's id from the route,
-- which has already bound it to the signed session. Times are milliseconds from this database's clock.
--
-- New tables and functions only, nothing existing is changed. users and venues are referenced ON DELETE CASCADE, so
-- delete_player_account and venue deletion need no change.

-- ── Tables ───────────────────────────────────────────────────────────────────────────────────────────────────────

create table public.crowd_sourced_schedules (
  id uuid primary key default gen_random_uuid(),
  venue_id text not null references public.venues (id) on delete cascade,
  title text not null,
  start_time timestamptz not null,
  timezone text not null default 'America/New_York',
  recurring_type text not null default 'none',
  recurring_days text[] not null default '{}',
  window_minutes integer not null,
  is_active boolean not null default true,
  -- The last evening whose "starts soon" push was claimed, so it is sent once.
  reminded_date text null,
  created_at timestamptz not null default clock_timestamp(),
  updated_at timestamptz not null default clock_timestamp(),
  constraint crowd_sourced_schedules_recurring_valid check (recurring_type in ('none', 'daily', 'weekly')),
  constraint crowd_sourced_schedules_window_valid check (window_minutes between 1 and 1440)
);
create index crowd_sourced_schedules_venue_idx on public.crowd_sourced_schedules (venue_id) where is_active;

create table public.crowd_sourced_nights (
  id uuid primary key,
  schedule_id uuid not null references public.crowd_sourced_schedules (id) on delete cascade,
  venue_id text not null references public.venues (id) on delete cascade,
  -- The evening's date in the schedule's own time zone, from its start: a night past midnight keeps the date it began on.
  occurrence_date text not null,
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  channel_key text not null,
  version integer not null,
  phase text not null,
  deadline_ms bigint null,
  state jsonb not null,
  result jsonb null,
  created_at timestamptz not null default clock_timestamp(),
  updated_at timestamptz not null default clock_timestamp(),
  ended_at timestamptz null,
  constraint crowd_sourced_nights_one_per_evening unique (schedule_id, occurrence_date),
  constraint crowd_sourced_nights_date_format check (occurrence_date ~ '^\d{4}-\d{2}-\d{2}$'),
  constraint crowd_sourced_nights_phase_valid check (phase in ('waiting', 'playing', 'break', 'over')),
  constraint crowd_sourced_nights_over_is_ended check ((phase = 'over') = (ended_at is not null)),
  constraint crowd_sourced_nights_over_has_result check ((phase = 'over') = (result is not null))
);
create index crowd_sourced_nights_open_idx on public.crowd_sourced_nights (venue_id) where ended_at is null;
create index crowd_sourced_nights_due_idx on public.crowd_sourced_nights (ends_at) where ended_at is null;

create table public.crowd_sourced_night_members (
  night_id uuid not null references public.crowd_sourced_nights (id) on delete cascade,
  member_id text not null,
  user_id uuid not null references public.users (id) on delete cascade,
  venue_id text not null references public.venues (id) on delete cascade,
  team_id text not null,
  live boolean not null default true,
  games integer not null default 0,
  won boolean not null default false,
  last_seen_at timestamptz not null default clock_timestamp(),
  rate_started_at timestamptz not null default clock_timestamp(),
  rate_calls integer not null default 0,
  joined_at timestamptz not null default clock_timestamp(),
  primary key (night_id, member_id),
  constraint crowd_sourced_night_members_one_per_night unique (night_id, user_id)
);
create index crowd_sourced_night_members_user_idx on public.crowd_sourced_night_members (user_id);
create index crowd_sourced_night_members_venue_idx on public.crowd_sourced_night_members (venue_id);

create table public.crowd_sourced_night_games (
  game_id uuid primary key references public.crowd_sourced_games (id) on delete cascade,
  night_id uuid not null references public.crowd_sourced_nights (id) on delete cascade,
  round integer not null,
  regulars_team text not null,
  walk_ins_team text not null,
  -- The team this was an extra game for: it counted only for the other.
  extra_for text null,
  constraint crowd_sourced_night_games_two_teams check (regulars_team <> walk_ins_team),
  constraint crowd_sourced_night_games_extra_for_one check (extra_for is null or extra_for in (regulars_team, walk_ins_team))
);
create index crowd_sourced_night_games_night_idx on public.crowd_sourced_night_games (night_id, round);

alter table public.crowd_sourced_schedules enable row level security;
alter table public.crowd_sourced_schedules force row level security;
alter table public.crowd_sourced_nights enable row level security;
alter table public.crowd_sourced_nights force row level security;
alter table public.crowd_sourced_night_members enable row level security;
alter table public.crowd_sourced_night_members force row level security;
alter table public.crowd_sourced_night_games enable row level security;
alter table public.crowd_sourced_night_games force row level security;

revoke all on table public.crowd_sourced_schedules from anon, authenticated;
revoke all on table public.crowd_sourced_nights from anon, authenticated;
revoke all on table public.crowd_sourced_night_members from anon, authenticated;
revoke all on table public.crowd_sourced_night_games from anon, authenticated;
grant select, insert, update, delete on table public.crowd_sourced_schedules to service_role;
grant select, insert, update, delete on table public.crowd_sourced_nights to service_role;
grant select, insert, update, delete on table public.crowd_sourced_night_members to service_role;
grant select, insert, update, delete on table public.crowd_sourced_night_games to service_role;

-- ── Reads ────────────────────────────────────────────────────────────────────────────────────────────────────────

create function public.crowd_sourced_schedule_json(p_schedule public.crowd_sourced_schedules)
returns jsonb
language sql
stable
set search_path = public
as $$
  select jsonb_build_object(
    'id', p_schedule.id, 'title', p_schedule.title, 'start_ms', crowd_sourced_ms(p_schedule.start_time),
    'timezone', p_schedule.timezone, 'recurring_type', p_schedule.recurring_type,
    'recurring_days', to_jsonb(p_schedule.recurring_days), 'window_minutes', p_schedule.window_minutes
  );
$$;

-- One night as the rules need it. `schedule` is the schedule as it is NOW (null once cancelled), so an edit or a
-- cancellation reaches a night that has already been opened.
create function public.crowd_sourced_night_json(p_night_id uuid, p_user_id uuid)
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
  select jsonb_build_object(
    'id', n.id,
    'schedule_id', n.schedule_id,
    'occurrence_date', n.occurrence_date,
    'venue_id', n.venue_id,
    'channel_key', n.channel_key,
    'state', n.state,
    'ended', n.ended_at is not null,
    'member_id', (select m.member_id from crowd_sourced_night_members m where m.night_id = n.id and m.user_id = p_user_id),
    'schedule', (select crowd_sourced_schedule_json(s) from crowd_sourced_schedules s where s.id = n.schedule_id and s.is_active),
    'members', (
      select coalesce(jsonb_agg(jsonb_build_object(
        'member_id', m.member_id,
        'name', u.username,
        'live', m.live,
        -- Heartbeats go to whichever of the two a phone has open.
        'last_seen_ms', crowd_sourced_ms(greatest(m.last_seen_at, (
          select max(s.last_seen_at)
          from crowd_sourced_night_games ng join crowd_sourced_seats s on s.game_id = ng.game_id
          where ng.night_id = n.id and s.user_id = m.user_id))),
        -- In a game that isn't this night's.
        'busy', exists (
          select 1 from crowd_sourced_seats s
          where s.user_id = m.user_id and s.live
            and not exists (select 1 from crowd_sourced_night_games ng where ng.game_id = s.game_id and ng.night_id = n.id))
      ) order by m.joined_at, m.member_id), '[]'::jsonb)
      from crowd_sourced_night_members m join users u on u.id = m.user_id
      where m.night_id = n.id
    ),
    'games', (
      select coalesce(jsonb_agg(jsonb_build_object(
        'id', g.id, 'phase', g.phase, 'ended', g.ended_at is not null, 'summary', g.summary,
        'last_seen_ms', coalesce((select crowd_sourced_ms(max(s.last_seen_at)) from crowd_sourced_seats s where s.game_id = g.id), 0)
      )), '[]'::jsonb)
      from crowd_sourced_night_games ng join crowd_sourced_games g on g.id = ng.game_id
      where ng.night_id = n.id
    )
  )
  from crowd_sourced_nights n
  where n.id = p_night_id;
$$;

-- A player's bar: its schedules, and its nights that aren't over. Marks nobody present.
create function public.crowd_sourced_night_here(p_user_id uuid)
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
  select jsonb_build_object(
    'now_ms', crowd_sourced_ms(clock_timestamp()),
    'venue_id', v.id,
    'hidden', coalesce(v.hidden, false),
    'schedules', (
      select coalesce(jsonb_agg(crowd_sourced_schedule_json(s) order by s.start_time, s.id), '[]'::jsonb)
      from crowd_sourced_schedules s where s.venue_id = v.id and s.is_active),
    'nights', (
      select coalesce(jsonb_agg(crowd_sourced_night_json(n.id, u.id) order by n.starts_at, n.id), '[]'::jsonb)
      from crowd_sourced_nights n where n.venue_id = v.id and n.ended_at is null),
    -- Evenings that are over, so a night that ended early isn't offered again.
    'done', (
      select coalesce(jsonb_agg(jsonb_build_object('schedule_id', n.schedule_id, 'occurrence_date', n.occurrence_date)), '[]'::jsonb)
      from crowd_sourced_nights n
      where n.venue_id = v.id and n.ended_at > clock_timestamp() - interval '2 days')
  )
  from users u join venues v on v.id = u.venue_id
  where u.id = p_user_id;
$$;

-- One night, marking the caller present. Without a player, the server reading for itself. A player who isn't in it gets
-- `member_id` null.
create function public.crowd_sourced_night_load(
  p_night_id uuid,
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
  v_limited boolean;
  v_night jsonb;
begin
  update crowd_sourced_night_members m
  set last_seen_at = clock_timestamp(),
      rate_calls = case
        when m.rate_started_at < clock_timestamp() - make_interval(secs => p_rate_seconds) then 1
        else m.rate_calls + 1
      end,
      rate_started_at = case
        when m.rate_started_at < clock_timestamp() - make_interval(secs => p_rate_seconds) then clock_timestamp()
        else m.rate_started_at
      end
  where m.night_id = p_night_id and m.user_id = p_user_id
  returning m.rate_calls > p_rate_max into v_limited;

  v_night := crowd_sourced_night_json(p_night_id, p_user_id);
  if v_night is null then
    return null;
  end if;
  return jsonb_build_object(
    'now_ms', crowd_sourced_ms(clock_timestamp()),
    'limited', coalesce(v_limited, false),
    'hidden', (select coalesce(v.hidden, false) from venues v where v.id = v_night ->> 'venue_id'),
    'night', v_night
  );
end;
$$;

-- For a round: every playable board, when anyone at each table last saw each one (any bar, same account), and the boards
-- this night has already shown, which the rest of the room may have overheard. p_tables: [["member", …], …].
create function public.crowd_sourced_night_boards(p_night_id uuid, p_tables jsonb, p_days integer)
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
  with players as (
    select t.n, u.id, u.account_id
    from jsonb_array_elements(p_tables) with ordinality as t(members, n)
    cross join lateral jsonb_array_elements_text(t.members) as x(member_id)
    join crowd_sourced_night_members m on m.night_id = p_night_id and m.member_id = x.member_id
    join users u on u.id = m.user_id
  ), profiles as (
    select p.n, p.id from players p
    union
    select p.n, u.id from users u join players p on p.account_id = u.account_id
  ), seen as (
    select p.n, b.board_id, max(crowd_sourced_ms(coalesce(g.ended_at, g.updated_at))) as at_ms
    from profiles p
    join crowd_sourced_seats s on s.user_id = p.id
    join crowd_sourced_games g on g.id = s.game_id and g.started_at > clock_timestamp() - make_interval(days => p_days)
    cross join lateral unnest(g.board_ids) as b(board_id)
    group by p.n, b.board_id
  )
  select jsonb_build_object(
    'boards', (select coalesce(jsonb_agg(jsonb_build_object(
        'id', b.id, 'question', b.question, 'style', b.style, 'topic', b.topic, 'people', b.people, 'answers', b.answers
      ) order by b.id), '[]'::jsonb) from crowd_sourced_boards b where b.active),
    'last_seen', (
      select coalesce(jsonb_agg(
        (select coalesce(jsonb_object_agg(s.board_id, s.at_ms), '{}'::jsonb) from seen s where s.n = t.n) order by t.n), '[]'::jsonb)
      from jsonb_array_elements(p_tables) with ordinality as t(members, n)),
    'shown', (
      select coalesce(jsonb_agg(distinct b.board_id), '[]'::jsonb)
      from crowd_sourced_night_games ng
      join crowd_sourced_games g on g.id = ng.game_id
      cross join lateral unnest(g.board_ids) as b(board_id)
      where ng.night_id = p_night_id)
  );
$$;

-- Nights long past their end that nobody's phone has closed, oldest first.
create function public.crowd_sourced_nights_due(p_overdue_minutes integer, p_limit integer)
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(jsonb_agg(d.id order by d.ends_at), '[]'::jsonb)
  from (
    select n.id, n.ends_at from crowd_sourced_nights n
    where n.ended_at is null and n.ends_at < clock_timestamp() - make_interval(mins => p_overdue_minutes)
    order by n.ends_at limit p_limit
  ) d;
$$;

-- ── Writes ───────────────────────────────────────────────────────────────────────────────────────────────────────

-- The first player to walk in opens the night. Whoever comes second gets the same one. Null: the schedule is gone.
create function public.crowd_sourced_night_open(
  p_night_id uuid,
  p_schedule_id uuid,
  p_occurrence_date text,
  p_starts_ms bigint,
  p_ends_ms bigint,
  p_channel_key text,
  p_state jsonb
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_venue text;
  v_id uuid;
begin
  select s.venue_id into v_venue from crowd_sourced_schedules s where s.id = p_schedule_id and s.is_active;
  if not found then
    return null;
  end if;
  insert into crowd_sourced_nights
    (id, schedule_id, venue_id, occurrence_date, starts_at, ends_at, channel_key, version, phase, deadline_ms, state)
  values (p_night_id, p_schedule_id, v_venue, p_occurrence_date, to_timestamp(p_starts_ms / 1000.0),
    to_timestamp(p_ends_ms / 1000.0), p_channel_key, (p_state ->> 'version')::integer, 'waiting', p_starts_ms, p_state)
  on conflict (schedule_id, occurrence_date) do nothing;
  select n.id into v_id from crowd_sourced_nights n
  where n.schedule_id = p_schedule_id and n.occurrence_date = p_occurrence_date;
  return v_id;
end;
$$;

-- The only way a night changes. Nothing is written unless p_expected_version is still the current one, and everything in
-- the call lands together: who sat down or left, the round's games with their seats, the result.
--   p_member: {"op":"sit"|"leave","member_id":…,"user_id":…}
--   p_games:  [{"id","round","code","channel_key","team_channel_keys","state","content","phase_key","board_ids",
--               "regulars_team","walk_ins_team","extra_for"}]. A seat's id in the game's state is its member's id.
-- Outcomes: committed, conflict, not_found, over, full, user_not_found, wrong_venue, already_seated, in_another_game,
-- code_taken, and stale_member (somebody in p_games is no longer there).
create function public.crowd_sourced_night_commit(
  p_night_id uuid,
  p_expected_version integer,
  p_state jsonb,
  p_result jsonb,
  p_member jsonb,
  p_games jsonb
)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  -- CROWD_SOURCED_RULES.teamMax and CROWD_SOURCED_NIGHT.teamsMax in lib/crowdSourced/rules.ts. Pinned equal by
  -- tests/crowd-sourced-nights-contract.test.ts.
  v_team_max constant integer := 5;
  v_teams_max constant integer := 12;
  v_night crowd_sourced_nights%rowtype;
  v_user uuid;
  v_member text;
  v_venue text;
  v_existing text;
  v_game jsonb;
  v_seats integer;
  v_constraint text;
begin
  select * into v_night from crowd_sourced_nights n where n.id = p_night_id for update;
  if not found then
    return 'not_found';
  end if;
  if v_night.ended_at is not null then
    return 'over';
  end if;
  if v_night.version <> p_expected_version then
    return 'conflict';
  end if;
  if (p_state ->> 'version')::integer is distinct from p_expected_version + 1 then
    raise exception 'crowd_sourced_night_commit: the version must rise by one' using errcode = '22023';
  end if;
  if jsonb_array_length(p_state -> 'teams') > v_teams_max or exists (
    select 1 from jsonb_array_elements(p_state -> 'members') m
    where not (m ->> 'left')::boolean
    group by m ->> 'team' having count(*) > v_team_max
  ) then
    return 'full';
  end if;

  begin
    if p_member is not null then
      v_user := (p_member ->> 'user_id')::uuid;
      v_member := p_member ->> 'member_id';
      if p_member ->> 'op' = 'sit' then
        select u.venue_id into v_venue from users u where u.id = v_user;
        if not found then
          return 'user_not_found';
        end if;
        if v_venue is distinct from v_night.venue_id then
          return 'wrong_venue';
        end if;
        if exists (
          select 1 from crowd_sourced_seats s
          where s.user_id = v_user and s.live
            and not exists (select 1 from crowd_sourced_night_games ng where ng.game_id = s.game_id and ng.night_id = p_night_id)
        ) then
          return 'in_another_game';
        end if;
        select m.member_id into v_existing from crowd_sourced_night_members m
        where m.night_id = p_night_id and m.user_id = v_user;
        if found and v_existing is distinct from v_member then
          return 'already_seated';
        end if;
        insert into crowd_sourced_night_members (night_id, member_id, user_id, venue_id, team_id)
        select p_night_id, v_member, v_user, v_venue, m ->> 'team'
        from jsonb_array_elements(p_state -> 'members') m
        where m ->> 'id' = v_member
        on conflict (night_id, user_id) do update set live = true, last_seen_at = clock_timestamp();
      elsif p_member ->> 'op' = 'leave' then
        update crowd_sourced_night_members m set live = false
        where m.night_id = p_night_id and m.member_id = v_member and m.user_id = v_user;
      else
        raise exception 'crowd_sourced_night_commit: unknown member change' using errcode = '22023';
      end if;
    end if;

    update crowd_sourced_night_members m
    set team_id = t ->> 'team'
    from jsonb_array_elements(p_state -> 'members') t
    where m.night_id = p_night_id and m.member_id = t ->> 'id' and m.team_id <> t ->> 'team';

    for v_game in select g from jsonb_array_elements(coalesce(p_games, '[]'::jsonb)) g loop
      insert into crowd_sourced_games (id, host_venue_id, code, channel_key, team_channel_keys, version, phase, phase_key,
        deadline_ms, state, content, board_ids, started_at)
      values ((v_game ->> 'id')::uuid, v_night.venue_id, v_game ->> 'code', v_game ->> 'channel_key',
        v_game -> 'team_channel_keys', (v_game -> 'state' ->> 'version')::integer, v_game -> 'state' ->> 'phase',
        v_game ->> 'phase_key', (v_game -> 'state' ->> 'deadlineAt')::bigint, v_game -> 'state', v_game -> 'content',
        array(select jsonb_array_elements_text(v_game -> 'board_ids')), clock_timestamp());
      insert into crowd_sourced_night_games (game_id, night_id, round, regulars_team, walk_ins_team, extra_for)
      values ((v_game ->> 'id')::uuid, p_night_id, (v_game ->> 'round')::integer, v_game ->> 'regulars_team',
        v_game ->> 'walk_ins_team', v_game ->> 'extra_for');
      insert into crowd_sourced_seats (game_id, seat_id, user_id, venue_id, team, last_seen_at)
      select (v_game ->> 'id')::uuid, m.member_id, m.user_id, m.venue_id, s ->> 'team', m.last_seen_at
      from jsonb_array_elements(v_game -> 'state' -> 'seats') s
      join crowd_sourced_night_members m
        on m.night_id = p_night_id and m.member_id = s ->> 'id' and m.live
        and m.team_id = case s ->> 'team' when 'regulars' then v_game ->> 'regulars_team' else v_game ->> 'walk_ins_team' end;
      get diagnostics v_seats = row_count;
      if v_seats <> jsonb_array_length(v_game -> 'state' -> 'seats') then
        raise exception 'stale member' using errcode = 'P0004';
      end if;
      update crowd_sourced_night_members m
      set games = m.games + 1
      from jsonb_array_elements(v_game -> 'state' -> 'seats') s
      where m.night_id = p_night_id and m.member_id = s ->> 'id'
        and m.team_id is distinct from v_game ->> 'extra_for';
    end loop;
  exception
    when unique_violation then
      get stacked diagnostics v_constraint = constraint_name;
      if v_constraint = 'crowd_sourced_seats_one_live_key' then
        return 'in_another_game';
      elsif v_constraint = 'crowd_sourced_games_live_code_key' then
        return 'code_taken';
      end if;
      raise;
    when assert_failure then
      return 'stale_member';
  end;

  update crowd_sourced_nights n
  set version = p_expected_version + 1,
      phase = p_state ->> 'phase',
      deadline_ms = (p_state ->> 'deadlineAt')::bigint,
      starts_at = to_timestamp((p_state ->> 'startsAt')::bigint / 1000.0),
      ends_at = to_timestamp((p_state ->> 'endsAt')::bigint / 1000.0),
      state = p_state,
      result = p_result,
      ended_at = case when p_state ->> 'phase' = 'over' then clock_timestamp() end,
      updated_at = clock_timestamp()
  where n.id = p_night_id;

  if p_result is not null then
    update crowd_sourced_night_members m
    set won = true
    where m.night_id = p_night_id and m.games > 0 and p_result -> 'winners' ? m.team_id;
  end if;
  return 'committed';
end;
$$;

-- "Starts soon": answers the schedules whose evening hadn't been claimed, and claims it.
create function public.crowd_sourced_claim_reminders(p_ids uuid[], p_dates text[])
returns jsonb
language sql
security definer
set search_path = public
as $$
  with claimed as (
    update crowd_sourced_schedules s
    set reminded_date = t.day
    from unnest(p_ids, p_dates) as t(id, day)
    where s.id = t.id and s.is_active and s.reminded_date is distinct from t.day
    returning s.id
  )
  select coalesce(jsonb_agg(c.id), '[]'::jsonb) from claimed c;
$$;

-- ── Grants ───────────────────────────────────────────────────────────────────────────────────────────────────────

revoke all on function public.crowd_sourced_schedule_json(public.crowd_sourced_schedules) from public, anon, authenticated;
revoke all on function public.crowd_sourced_night_json(uuid, uuid) from public, anon, authenticated;
revoke all on function public.crowd_sourced_night_here(uuid) from public, anon, authenticated;
revoke all on function public.crowd_sourced_night_load(uuid, uuid, integer, integer) from public, anon, authenticated;
revoke all on function public.crowd_sourced_night_boards(uuid, jsonb, integer) from public, anon, authenticated;
revoke all on function public.crowd_sourced_nights_due(integer, integer) from public, anon, authenticated;
revoke all on function public.crowd_sourced_night_open(uuid, uuid, text, bigint, bigint, text, jsonb) from public, anon, authenticated;
revoke all on function public.crowd_sourced_night_commit(uuid, integer, jsonb, jsonb, jsonb, jsonb) from public, anon, authenticated;
revoke all on function public.crowd_sourced_claim_reminders(uuid[], text[]) from public, anon, authenticated;

grant execute on function public.crowd_sourced_schedule_json(public.crowd_sourced_schedules) to service_role;
grant execute on function public.crowd_sourced_night_json(uuid, uuid) to service_role;
grant execute on function public.crowd_sourced_night_here(uuid) to service_role;
grant execute on function public.crowd_sourced_night_load(uuid, uuid, integer, integer) to service_role;
grant execute on function public.crowd_sourced_night_boards(uuid, jsonb, integer) to service_role;
grant execute on function public.crowd_sourced_nights_due(integer, integer) to service_role;
grant execute on function public.crowd_sourced_night_open(uuid, uuid, text, bigint, bigint, text, jsonb) to service_role;
grant execute on function public.crowd_sourced_night_commit(uuid, integer, jsonb, jsonb, jsonb, jsonb) to service_role;
grant execute on function public.crowd_sourced_claim_reminders(uuid[], text[]) to service_role;
