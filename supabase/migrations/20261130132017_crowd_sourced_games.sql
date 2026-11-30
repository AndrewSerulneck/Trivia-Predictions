-- Crowd Sourced: boards, games and seats (docs/crowd-sourced-plan.md §7 and Phase 4).
--
-- The rules live in lib/crowdSourced/engine.ts. This file only stores what the engine decided, and guards what several
-- phones could break at once: one row per game behind a compare-and-swap, one live seat per player, and team size.
--
--   * crowd_sourced_boards: the questions and their HIDDEN answers. Loaded from data/crowd-sourced/boards.json.
--   * crowd_sourced_games: one row per game. `state` is the engine's state without its boards, which never change after
--     Start and are kept in `content` so each of a game's ~300 commits stays small. A day after a game ends both are
--     emptied (they hold what people typed); `summary` and `board_ids` stay.
--   * crowd_sourced_seats: who is in which seat. The state knows seats by a random id and holds no person, so deleting
--     an account cascades here and the game plays on without them.
--
-- Server only: no browser role can read a table or run a function. Every function takes the player's id from the route,
-- which has already bound it to the signed session. Times are milliseconds from this database's clock: the one clock
-- every server instance agrees on.
--
-- New tables only, nothing existing is changed. users and venues are referenced ON DELETE CASCADE, so
-- delete_player_account and venue deletion need no change.

-- ── Tables ───────────────────────────────────────────────────────────────────────────────────────────────────────

create table public.crowd_sourced_boards (
  id text primary key,
  question text not null,
  style text not null,
  topic text not null,
  people integer not null,
  answers jsonb not null,
  sources text not null default '',
  active boolean not null default true,
  updated_at timestamptz not null default clock_timestamp(),
  constraint crowd_sourced_boards_style_valid check (style in ('standard', 'spicy')),
  constraint crowd_sourced_boards_people_valid check (people > 0),
  constraint crowd_sourced_boards_answers_valid check (jsonb_typeof(answers) = 'array')
);

create table public.crowd_sourced_games (
  id uuid primary key,
  -- Only 'venue' for now. X1 (play across bars) adds another value; nothing may assume a seat's venue is the host's.
  scope text not null default 'venue',
  host_venue_id text not null references public.venues (id) on delete cascade,
  code text not null,
  channel_key text not null,
  team_channel_keys jsonb not null,
  version integer not null,
  phase text not null,
  phase_key text not null,
  deadline_ms bigint null,
  state jsonb null,
  content jsonb null,
  suggestions jsonb null,
  suggestions_rev integer not null default 0,
  board_ids text[] not null default '{}',
  summary jsonb null,
  created_at timestamptz not null default clock_timestamp(),
  started_at timestamptz null,
  ended_at timestamptz null,
  updated_at timestamptz not null default clock_timestamp(),
  constraint crowd_sourced_games_scope_valid check (scope in ('venue')),
  constraint crowd_sourced_games_code_valid check (code ~ '^[BCDFGHJKLMNPQRSTVWXZ]{4}$'),
  constraint crowd_sourced_games_live_has_state check (ended_at is not null or state is not null)
);

create unique index crowd_sourced_games_live_code_key
  on public.crowd_sourced_games (host_venue_id, code) where ended_at is null;
create index crowd_sourced_games_ended_unstripped_idx
  on public.crowd_sourced_games (host_venue_id, ended_at) where ended_at is not null and state is not null;

create table public.crowd_sourced_seats (
  game_id uuid not null references public.crowd_sourced_games (id) on delete cascade,
  seat_id text not null,
  user_id uuid not null references public.users (id) on delete cascade,
  venue_id text not null references public.venues (id) on delete cascade,
  team text not null,
  live boolean not null default true,
  last_seen_at timestamptz not null default clock_timestamp(),
  rate_started_at timestamptz not null default clock_timestamp(),
  rate_calls integer not null default 0,
  joined_at timestamptz not null default clock_timestamp(),
  primary key (game_id, seat_id),
  constraint crowd_sourced_seats_one_per_game unique (game_id, user_id),
  constraint crowd_sourced_seats_team_valid check (team in ('regulars', 'walk_ins'))
);

-- One live seat per player, anywhere.
create unique index crowd_sourced_seats_one_live_key on public.crowd_sourced_seats (user_id) where live;
create index crowd_sourced_seats_user_idx on public.crowd_sourced_seats (user_id);
create index crowd_sourced_seats_venue_idx on public.crowd_sourced_seats (venue_id);

alter table public.crowd_sourced_boards enable row level security;
alter table public.crowd_sourced_boards force row level security;
alter table public.crowd_sourced_games enable row level security;
alter table public.crowd_sourced_games force row level security;
alter table public.crowd_sourced_seats enable row level security;
alter table public.crowd_sourced_seats force row level security;

revoke all on table public.crowd_sourced_boards from anon, authenticated;
revoke all on table public.crowd_sourced_games from anon, authenticated;
revoke all on table public.crowd_sourced_seats from anon, authenticated;
grant select, insert, update, delete on table public.crowd_sourced_boards to service_role;
grant select, insert, update, delete on table public.crowd_sourced_games to service_role;
grant select, insert, update, delete on table public.crowd_sourced_seats to service_role;

-- ── Helpers ──────────────────────────────────────────────────────────────────────────────────────────────────────

create function public.crowd_sourced_ms(p_at timestamptz)
returns bigint
language sql
stable
set search_path = public
as $$
  select floor(extract(epoch from p_at) * 1000)::bigint;
$$;

-- Marks a player present and counts the request. Null when they have no seat in this game.
create function public.crowd_sourced_heartbeat(
  p_game_id uuid,
  p_user_id uuid,
  p_rate_max integer,
  p_rate_seconds integer
)
returns table (seat_id text, seat_venue_id text, limited boolean)
language sql
security definer
set search_path = public
as $$
  update crowd_sourced_seats s
  set last_seen_at = clock_timestamp(),
      rate_calls = case
        when s.rate_started_at < clock_timestamp() - make_interval(secs => p_rate_seconds) then 1
        else s.rate_calls + 1
      end,
      rate_started_at = case
        when s.rate_started_at < clock_timestamp() - make_interval(secs => p_rate_seconds) then clock_timestamp()
        else s.rate_started_at
      end
  where s.game_id = p_game_id and s.user_id = p_user_id
  returning s.seat_id, s.venue_id, s.rate_calls > p_rate_max;
$$;

-- ── Reads ────────────────────────────────────────────────────────────────────────────────────────────────────────

-- What a phone's clock tick needs, without reading the game's state.
create function public.crowd_sourced_touch(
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
  v_seat record;
  v_out jsonb;
begin
  select * into v_seat from crowd_sourced_heartbeat(p_game_id, p_user_id, p_rate_max, p_rate_seconds);
  select jsonb_build_object(
    'now_ms', crowd_sourced_ms(clock_timestamp()),
    'hidden', coalesce(v.hidden, false),
    'seat_id', v_seat.seat_id,
    'limited', coalesce(v_seat.limited, false),
    'version', g.version,
    'phase', g.phase,
    'phase_key', g.phase_key,
    'deadline_ms', g.deadline_ms,
    'ended', g.ended_at is not null
  )
  into v_out
  from crowd_sourced_games g
  join venues v on v.id = g.host_venue_id
  where g.id = p_game_id;
  return v_out;
end;
$$;

-- Everything the engine needs for one game. With p_user_id, also marks that player present, and gives back nothing
-- about the game unless they have a seat in it. Without, it is the server reading for itself (a judge's verdict).
create function public.crowd_sourced_load(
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
    'seats', v_seats
  );
end;
$$;

-- The bar's first screen: open lobbies, the caller's own live game, and games nobody is in any more (for the caller to
-- close through the engine; no cron does it).
create function public.crowd_sourced_lobbies(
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
       'walk_ins', (select count(*) from crowd_sourced_seats s where s.game_id = o.id and s.team = 'walk_ins')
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

-- A join code works only at the caller's own bar.
create function public.crowd_sourced_find(p_user_id uuid, p_code text)
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
  select jsonb_build_object(
    'venue_id', u.venue_id,
    'hidden', coalesce(v.hidden, false),
    'game_id', (select g.id from crowd_sourced_games g
                where g.host_venue_id = u.venue_id and g.code = p_code and g.ended_at is null)
  )
  from users u join venues v on v.id = u.venue_id
  where u.id = p_user_id;
$$;

-- For Start: every playable board, and when anyone in this game last saw each one (at any bar, on the same account).
create function public.crowd_sourced_start_data(p_game_id uuid, p_days integer)
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
  with players as (
    select u.id, u.account_id
    from crowd_sourced_seats s join users u on u.id = s.user_id
    where s.game_id = p_game_id
  ), profiles as (
    select p.id from players p
    union
    select u.id from users u join players p on p.account_id = u.account_id
  ), seen as (
    select b.board_id, max(crowd_sourced_ms(coalesce(g.ended_at, g.updated_at))) as at_ms
    from profiles p
    join crowd_sourced_seats s on s.user_id = p.id
    join crowd_sourced_games g on g.id = s.game_id
      and g.id <> p_game_id
      and g.started_at > clock_timestamp() - make_interval(days => p_days)
    cross join lateral unnest(g.board_ids) as b(board_id)
    group by b.board_id
  )
  select jsonb_build_object(
    'boards', (select coalesce(jsonb_agg(jsonb_build_object(
        'id', b.id, 'question', b.question, 'style', b.style, 'topic', b.topic, 'people', b.people, 'answers', b.answers
      ) order by b.id), '[]'::jsonb) from crowd_sourced_boards b where b.active),
    'last_seen', (select coalesce(jsonb_object_agg(s.board_id, s.at_ms), '{}'::jsonb) from seen s)
  );
$$;

-- ── Writes ───────────────────────────────────────────────────────────────────────────────────────────────────────

-- Outcomes: created, user_not_found, code_taken, in_another_game.
create function public.crowd_sourced_create(
  p_game_id uuid,
  p_user_id uuid,
  p_seat_id text,
  p_team text,
  p_code text,
  p_channel_key text,
  p_team_channel_keys jsonb,
  p_state jsonb,
  p_phase_key text
)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  v_venue text;
  v_constraint text;
begin
  select u.venue_id into v_venue from users u where u.id = p_user_id;
  if not found then
    return 'user_not_found';
  end if;

  begin
    insert into crowd_sourced_games
      (id, host_venue_id, code, channel_key, team_channel_keys, version, phase, phase_key, state)
    values (p_game_id, v_venue, p_code, p_channel_key, p_team_channel_keys, (p_state ->> 'version')::integer,
      p_state ->> 'phase', p_phase_key, p_state);
    insert into crowd_sourced_seats (game_id, seat_id, user_id, venue_id, team)
    values (p_game_id, p_seat_id, p_user_id, v_venue, p_team);
  exception when unique_violation then
    get stacked diagnostics v_constraint = constraint_name;
    if v_constraint = 'crowd_sourced_games_live_code_key' then
      return 'code_taken';
    elsif v_constraint = 'crowd_sourced_seats_one_live_key' then
      return 'in_another_game';
    end if;
    raise;
  end;

  -- Housekeeping for this bar, instead of a cron: what people typed is kept a day.
  update crowd_sourced_games g
  set state = null, content = null, suggestions = null
  where g.host_venue_id = v_venue and g.ended_at < clock_timestamp() - interval '1 day' and g.state is not null;

  return 'created';
end;
$$;

-- The only way a game changes. Nothing is written unless p_expected_version is still the current one, and everything in
-- the call lands together. p_seat, when given: {"op":"join"|"leave","seat_id":…,"user_id":…}.
-- Outcomes: committed, conflict, not_found, over, full, started, user_not_found, wrong_venue, in_another_game, and
-- already_seated (this player got a seat in this game a moment ago, under another id).
create function public.crowd_sourced_commit(
  p_game_id uuid,
  p_expected_version integer,
  p_state jsonb,
  p_phase_key text,
  p_deadline_ms bigint,
  p_content jsonb,
  p_board_ids text[],
  p_summary jsonb,
  p_seat jsonb
)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  -- CROWD_SOURCED_RULES.teamMax in lib/crowdSourced/rules.ts. Pinned equal by tests/crowd-sourced-server-contract.test.ts.
  v_team_max constant integer := 5;
  v_game crowd_sourced_games%rowtype;
  v_user uuid;
  v_seat_id text;
  v_venue text;
  v_existing text;
  v_constraint text;
begin
  select * into v_game from crowd_sourced_games g where g.id = p_game_id for update;
  if not found then
    return 'not_found';
  end if;
  if v_game.ended_at is not null then
    return 'over';
  end if;
  if v_game.version <> p_expected_version then
    return 'conflict';
  end if;
  if (p_state ->> 'version')::integer is distinct from p_expected_version + 1 then
    raise exception 'crowd_sourced_commit: the version must rise by one' using errcode = '22023';
  end if;

  if exists (
    select 1 from jsonb_array_elements(p_state -> 'seats') s group by s ->> 'team' having count(*) > v_team_max
  ) then
    return 'full';
  end if;
  if v_game.phase <> 'lobby'
     and jsonb_array_length(p_state -> 'seats') > jsonb_array_length(v_game.state -> 'seats') then
    return 'started';
  end if;

  if p_seat is not null then
    v_user := (p_seat ->> 'user_id')::uuid;
    v_seat_id := p_seat ->> 'seat_id';
    if p_seat ->> 'op' = 'join' then
      select u.venue_id into v_venue from users u where u.id = v_user;
      if not found then
        return 'user_not_found';
      end if;
      if v_game.scope = 'venue' and v_venue is distinct from v_game.host_venue_id then
        return 'wrong_venue';
      end if;
      select s.seat_id into v_existing from crowd_sourced_seats s where s.game_id = p_game_id and s.user_id = v_user;
      if found and v_existing is distinct from v_seat_id then
        return 'already_seated';
      end if;
      if v_existing is null and v_game.phase <> 'lobby' then
        return 'started';
      end if;
      begin
        insert into crowd_sourced_seats (game_id, seat_id, user_id, venue_id, team)
        select p_game_id, v_seat_id, v_user, v_venue, s ->> 'team'
        from jsonb_array_elements(p_state -> 'seats') s
        where s ->> 'id' = v_seat_id
        on conflict (game_id, user_id) do update set live = true, last_seen_at = clock_timestamp();
      exception when unique_violation then
        get stacked diagnostics v_constraint = constraint_name;
        if v_constraint = 'crowd_sourced_seats_one_live_key' then
          return 'in_another_game';
        end if;
        raise;
      end;
    elsif p_seat ->> 'op' = 'leave' then
      if v_game.phase = 'lobby' then
        delete from crowd_sourced_seats s
        where s.game_id = p_game_id and s.seat_id = v_seat_id and s.user_id = v_user;
      else
        update crowd_sourced_seats s set live = false
        where s.game_id = p_game_id and s.seat_id = v_seat_id and s.user_id = v_user;
      end if;
    else
      raise exception 'crowd_sourced_commit: unknown seat change' using errcode = '22023';
    end if;
  end if;

  if v_game.phase = 'lobby' then
    update crowd_sourced_seats s
    set team = t ->> 'team'
    from jsonb_array_elements(p_state -> 'seats') t
    where s.game_id = p_game_id and s.seat_id = t ->> 'id' and s.team <> t ->> 'team';
  end if;

  update crowd_sourced_games g
  set version = p_expected_version + 1,
      phase = p_state ->> 'phase',
      phase_key = p_phase_key,
      deadline_ms = p_deadline_ms,
      state = p_state,
      content = coalesce(p_content, g.content),
      board_ids = p_board_ids,
      started_at = case when p_content is not null then coalesce(g.started_at, clock_timestamp()) else g.started_at end,
      summary = p_summary,
      ended_at = case when p_state ->> 'phase' in ('complete', 'abandoned') then clock_timestamp() end,
      updated_at = clock_timestamp()
  where g.id = p_game_id;

  if p_state ->> 'phase' in ('complete', 'abandoned') then
    update crowd_sourced_seats s set live = false where s.game_id = p_game_id and s.live;
  end if;
  return 'committed';
end;
$$;

-- Teammates' ideas change often and belong to one turn, so they have their own counter and never race the game's.
create function public.crowd_sourced_save_suggestions(p_game_id uuid, p_expected_rev integer, p_log jsonb)
returns boolean
language sql
security definer
set search_path = public
as $$
  with saved as (
    update crowd_sourced_games g
    set suggestions = p_log, suggestions_rev = g.suggestions_rev + 1
    where g.id = p_game_id and g.suggestions_rev = p_expected_rev and g.ended_at is null
    returning 1
  )
  select exists (select 1 from saved);
$$;

-- boards.json → the table, all or nothing. A board missing from the file is switched off, never deleted.
create function public.crowd_sourced_import_boards(p_boards jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_saved integer;
  v_off integer;
begin
  if jsonb_typeof(p_boards) is distinct from 'array' or jsonb_array_length(p_boards) = 0 then
    raise exception 'crowd_sourced_import_boards: no boards' using errcode = '22023';
  end if;

  insert into crowd_sourced_boards as t (id, question, style, topic, people, answers, sources)
  select b ->> 'id', b ->> 'question', b ->> 'style', b ->> 'topic', (b ->> 'people')::integer, b -> 'answers',
    coalesce(b ->> 'sources', '')
  from jsonb_array_elements(p_boards) b
  on conflict (id) do update
  set question = excluded.question, style = excluded.style, topic = excluded.topic, people = excluded.people,
      answers = excluded.answers, sources = excluded.sources, active = true, updated_at = clock_timestamp();
  get diagnostics v_saved = row_count;

  update crowd_sourced_boards t
  set active = false, updated_at = clock_timestamp()
  where t.active and not exists (select 1 from jsonb_array_elements(p_boards) b where b ->> 'id' = t.id);
  get diagnostics v_off = row_count;

  return jsonb_build_object('saved', v_saved, 'switched_off', v_off);
end;
$$;

-- ── Grants ───────────────────────────────────────────────────────────────────────────────────────────────────────

revoke all on function public.crowd_sourced_ms(timestamptz) from public, anon, authenticated;
revoke all on function public.crowd_sourced_heartbeat(uuid, uuid, integer, integer) from public, anon, authenticated;
revoke all on function public.crowd_sourced_touch(uuid, uuid, integer, integer) from public, anon, authenticated;
revoke all on function public.crowd_sourced_load(uuid, uuid, integer, integer) from public, anon, authenticated;
revoke all on function public.crowd_sourced_lobbies(uuid, integer, integer) from public, anon, authenticated;
revoke all on function public.crowd_sourced_find(uuid, text) from public, anon, authenticated;
revoke all on function public.crowd_sourced_start_data(uuid, integer) from public, anon, authenticated;
revoke all on function public.crowd_sourced_create(uuid, uuid, text, text, text, text, jsonb, jsonb, text) from public, anon, authenticated;
revoke all on function public.crowd_sourced_commit(uuid, integer, jsonb, text, bigint, jsonb, text[], jsonb, jsonb) from public, anon, authenticated;
revoke all on function public.crowd_sourced_save_suggestions(uuid, integer, jsonb) from public, anon, authenticated;
revoke all on function public.crowd_sourced_import_boards(jsonb) from public, anon, authenticated;

grant execute on function public.crowd_sourced_ms(timestamptz) to service_role;
grant execute on function public.crowd_sourced_heartbeat(uuid, uuid, integer, integer) to service_role;
grant execute on function public.crowd_sourced_touch(uuid, uuid, integer, integer) to service_role;
grant execute on function public.crowd_sourced_load(uuid, uuid, integer, integer) to service_role;
grant execute on function public.crowd_sourced_lobbies(uuid, integer, integer) to service_role;
grant execute on function public.crowd_sourced_find(uuid, text) to service_role;
grant execute on function public.crowd_sourced_start_data(uuid, integer) to service_role;
grant execute on function public.crowd_sourced_create(uuid, uuid, text, text, text, text, jsonb, jsonb, text) to service_role;
grant execute on function public.crowd_sourced_commit(uuid, integer, jsonb, text, bigint, jsonb, text[], jsonb, jsonb) to service_role;
grant execute on function public.crowd_sourced_save_suggestions(uuid, integer, jsonb) to service_role;
grant execute on function public.crowd_sourced_import_boards(jsonb) to service_role;
