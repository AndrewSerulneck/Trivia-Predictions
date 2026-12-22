-- Crowd Sourced: report and block (docs/crowd-sourced-plan.md Phase 12.1, D154).
--
--   * crowd_sourced_reports: one row per game, reporter and player reported, with what that player had typed. Kept 90 days
--     (crowd_sourced_reports_expire, called by the hourly cleanup). It goes when either player deletes their account.
--   * crowd_sourced_blocks: whose words a player hid. It holds for every bar profile of both accounts, and goes when
--     either account does.
--   * crowd_sourced_load is copied exactly from 20261205130000_crowd_sourced_tv.sql, adding `blocked`.
--   * crowd_sourced_lobbies is copied exactly from 20261221031020_crowd_sourced_lobbies_team_names.sql, hiding the names a
--     hidden player has or gave.
--
-- Signatures don't change, so the live code works before and after. Server only, like every Crowd Sourced table.
--
-- Undo: create or replace both copied functions from those files, drop the new functions, then the two tables.

create table public.crowd_sourced_reports (
  id uuid primary key default gen_random_uuid(),
  game_id uuid not null references public.crowd_sourced_games (id) on delete cascade,
  venue_id text not null references public.venues (id) on delete cascade,
  reported_user_id uuid not null references public.users (id) on delete cascade,
  reporter_user_id uuid not null references public.users (id) on delete cascade,
  -- {"name", "teamName", "typed": [what the server has], "seen": [what the reporter's phone says it showed]}
  details jsonb not null,
  created_at timestamptz not null default clock_timestamp(),
  constraint crowd_sourced_reports_once unique (game_id, reporter_user_id, reported_user_id),
  constraint crowd_sourced_reports_details_object check (jsonb_typeof(details) = 'object')
);
create index crowd_sourced_reports_created_idx on public.crowd_sourced_reports (created_at);
create index crowd_sourced_reports_reported_idx on public.crowd_sourced_reports (reported_user_id);
create index crowd_sourced_reports_reporter_idx on public.crowd_sourced_reports (reporter_user_id, created_at);
create index crowd_sourced_reports_venue_idx on public.crowd_sourced_reports (venue_id);

create table public.crowd_sourced_blocks (
  blocker_user_id uuid not null references public.users (id) on delete cascade,
  blocked_user_id uuid not null references public.users (id) on delete cascade,
  created_at timestamptz not null default clock_timestamp(),
  primary key (blocker_user_id, blocked_user_id),
  constraint crowd_sourced_blocks_not_self check (blocker_user_id <> blocked_user_id)
);
create index crowd_sourced_blocks_blocked_idx on public.crowd_sourced_blocks (blocked_user_id);

alter table public.crowd_sourced_reports enable row level security;
alter table public.crowd_sourced_reports force row level security;
alter table public.crowd_sourced_blocks enable row level security;
alter table public.crowd_sourced_blocks force row level security;
revoke all on table public.crowd_sourced_reports from public, anon, authenticated;
revoke all on table public.crowd_sourced_blocks from public, anon, authenticated;
grant select, insert, update, delete on table public.crowd_sourced_reports to service_role;
grant select, insert, update, delete on table public.crowd_sourced_blocks to service_role;

-- Every bar profile of everybody this player hid, from any bar profile of their own.
create function public.crowd_sourced_hidden_from(p_user_id uuid)
returns table (user_id uuid)
language sql
stable
security definer
set search_path = public
as $$
  with mine as (
    select u.id from users u where u.id = p_user_id
    union
    select o.id from users u join users o on o.account_id = u.account_id where u.id = p_user_id
  ), hidden as (
    select b.blocked_user_id as id from crowd_sourced_blocks b join mine m on m.id = b.blocker_user_id
  )
  select h.id from hidden h
  union
  select o.id from hidden h join users u on u.id = h.id join users o on o.account_id = u.account_id;
$$;

-- Both players must have a seat in the game. Outcomes: ok, not_found.
create function public.crowd_sourced_block(p_game_id uuid, p_user_id uuid, p_seat_id text, p_block boolean)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  v_other uuid;
begin
  select t.user_id into v_other
  from crowd_sourced_seats t
  join crowd_sourced_seats m on m.game_id = t.game_id and m.user_id = p_user_id
  where t.game_id = p_game_id and t.seat_id = p_seat_id and t.user_id <> p_user_id;
  if not found then
    return 'not_found';
  end if;
  if p_block then
    insert into crowd_sourced_blocks (blocker_user_id, blocked_user_id) values (p_user_id, v_other) on conflict do nothing;
  else
    delete from crowd_sourced_blocks b
    using users mine, users me, users theirs, users them
    where me.id = p_user_id and them.id = v_other
      and (mine.id = me.id or mine.account_id = me.account_id)
      and (theirs.id = them.id or theirs.account_id = them.account_id)
      and b.blocker_user_id = mine.id and b.blocked_user_id = theirs.id;
  end if;
  return 'ok';
end;
$$;

-- Outcomes: saved (once per game and player: this is the one to tell support about), already, limited, not_found.
create function public.crowd_sourced_report(p_game_id uuid, p_user_id uuid, p_seat_id text, p_details jsonb, p_max_per_day integer)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_seat record;
  v_id uuid;
begin
  select t.user_id, t.venue_id, u.username as name, r.username as reporter into v_seat
  from crowd_sourced_seats t
  join crowd_sourced_seats m on m.game_id = t.game_id and m.user_id = p_user_id
  join users u on u.id = t.user_id
  join users r on r.id = p_user_id
  where t.game_id = p_game_id and t.seat_id = p_seat_id and t.user_id <> p_user_id;
  if not found then
    return jsonb_build_object('outcome', 'not_found');
  end if;
  if exists (
    select 1 from crowd_sourced_reports r
    where r.game_id = p_game_id and r.reporter_user_id = p_user_id and r.reported_user_id = v_seat.user_id
  ) then
    return jsonb_build_object('outcome', 'already');
  end if;
  if (select count(*) from crowd_sourced_reports r
      where r.reporter_user_id = p_user_id and r.created_at > clock_timestamp() - interval '1 day') >= p_max_per_day then
    return jsonb_build_object('outcome', 'limited');
  end if;
  insert into crowd_sourced_reports (game_id, venue_id, reported_user_id, reporter_user_id, details)
  values (p_game_id, v_seat.venue_id, v_seat.user_id, p_user_id, p_details || jsonb_build_object('name', v_seat.name))
  on conflict do nothing
  returning id into v_id;
  if v_id is null then
    return jsonb_build_object('outcome', 'already');
  end if;
  return jsonb_build_object('outcome', 'saved', 'id', v_id, 'name', v_seat.name, 'reporter', v_seat.reporter,
    'venue_id', v_seat.venue_id);
end;
$$;

create function public.crowd_sourced_reports_expire()
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_gone integer;
begin
  delete from crowd_sourced_reports r where r.created_at < clock_timestamp() - interval '90 days';
  get diagnostics v_gone = row_count;
  return v_gone;
end;
$$;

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
  v_blocked jsonb;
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

  -- Only for a player reading their own game: whom they hid, and whether they ever hid anybody.
  if p_user_id is not null then
    select jsonb_build_object(
      'any', count(*) > 0,
      'seats', coalesce(jsonb_agg(s.seat_id order by s.seat_id) filter (where s.seat_id is not null), '[]'::jsonb)
    )
    into v_blocked
    from crowd_sourced_hidden_from(p_user_id) h
    left join crowd_sourced_seats s on s.game_id = p_game_id and s.user_id = h.user_id;
  end if;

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
    'show_on_tv', v_game.show_on_tv,
    'blocked', v_blocked
  );
end;
$$;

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
  v_hidden_users uuid[];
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

  select coalesce(array_agg(h.user_id), '{}') into v_hidden_users from crowd_sourced_hidden_from(p_user_id) h;

  with live as (
    select g.id, g.code, g.phase, g.created_at, g.state ->> 'hostSeatId' as host_seat_id,
      -- A name given by somebody this player hid: that side goes by the game's own.
      case when jsonb_typeof(g.state -> 'teamNames') = 'object' then (
        select jsonb_object_agg(n.key, case when exists (
          select 1 from crowd_sourced_seats s
          where s.game_id = g.id and s.seat_id = g.state -> 'teamNamers' ->> n.key and s.user_id = any (v_hidden_users)
        ) then 'null'::jsonb else n.value end)
        from jsonb_each(g.state -> 'teamNames') n
      ) end as team_names,
      coalesce((select max(s.last_seen_at) from crowd_sourced_seats s where s.game_id = g.id), g.updated_at) as seen
    from crowd_sourced_games g
    where g.host_venue_id = v_venue and g.ended_at is null
  )
  select
    (select coalesce(jsonb_agg(jsonb_build_object(
       'code', o.code,
       'names', o.team_names,
       'host', (select u.username from crowd_sourced_seats s join users u on u.id = s.user_id
                where s.game_id = o.id and s.seat_id = o.host_seat_id and not s.user_id = any (v_hidden_users)),
       'regulars', (select count(*) from crowd_sourced_seats s where s.game_id = o.id and s.team = 'regulars'),
       'walk_ins', (select count(*) from crowd_sourced_seats s where s.game_id = o.id and s.team = 'walk_ins'),
       'seats', (select coalesce(jsonb_agg(jsonb_build_object(
                   'name', case when s.user_id = any (v_hidden_users) then 'Player' else u.username end,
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

revoke all on function public.crowd_sourced_hidden_from(uuid) from public, anon, authenticated;
revoke all on function public.crowd_sourced_block(uuid, uuid, text, boolean) from public, anon, authenticated;
revoke all on function public.crowd_sourced_report(uuid, uuid, text, jsonb, integer) from public, anon, authenticated;
revoke all on function public.crowd_sourced_reports_expire() from public, anon, authenticated;
revoke all on function public.crowd_sourced_load(uuid, uuid, integer, integer) from public, anon, authenticated;
revoke all on function public.crowd_sourced_lobbies(uuid, integer, integer) from public, anon, authenticated;
grant execute on function public.crowd_sourced_hidden_from(uuid) to service_role;
grant execute on function public.crowd_sourced_block(uuid, uuid, text, boolean) to service_role;
grant execute on function public.crowd_sourced_report(uuid, uuid, text, jsonb, integer) to service_role;
grant execute on function public.crowd_sourced_reports_expire() to service_role;
grant execute on function public.crowd_sourced_load(uuid, uuid, integer, integer) to service_role;
grant execute on function public.crowd_sourced_lobbies(uuid, integer, integer) to service_role;
