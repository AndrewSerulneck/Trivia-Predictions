-- Crowd Sourced: a partner's change to a game night never costs its players their Prize (docs/crowd-sourced-plan.md CR2.1,
-- findings F14, F15 and F16). Built switched off, like the nights. Needs 20261201150000_crowd_sourced_nights.sql and
-- 20261201170000_crowd_sourced_night_prizes.sql first.
--
--   1. crowd_sourced_schedule_change: the one way a schedule is changed or cancelled. Under the schedule's lock and its
--      open nights', it refuses (with p_protect) while one of them is being played, unless only the title changes, and
--      otherwise writes the schedule and raises every open night's version by one, so a round being started from the old
--      calendar loses its compare-and-swap and reads the new one.
--   2. crowd_sourced_night_open: takes the schedule FOR SHARE first, so no night is opened in the middle of a change. An
--      evening isn't used up by a night that had no game (cancelled, or nobody came): it can be opened again.
--   3. crowd_sourced_night_here: such a night doesn't make its evening "done" until its end has passed.
--
-- Lock order everywhere: the schedule, then its nights. crowd_sourced_night_commit locks only the night, so it can't
-- wait on a change that waits on it. Same number of calls as before: one function for one update.
--
-- Undo: a new migration that drops crowd_sourced_schedule_change and restores 2 and 3 as 20261201150000 has them.

-- ── 1. A change, checked and written in one go ───────────────────────────────────────────────────────────────────

-- p_change: {"title","start_time","timezone","recurring_type","recurring_days","window_minutes"}, or null to cancel.
-- Outcomes: {"outcome":"changed","schedule":{…}}, {"outcome":"under_way"}, {"outcome":"not_found"}.
create function public.crowd_sourced_schedule_change(p_schedule_id uuid, p_change jsonb, p_protect boolean)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_schedule crowd_sourced_schedules%rowtype;
  v_title_only boolean;
begin
  select * into v_schedule from crowd_sourced_schedules s where s.id = p_schedule_id and s.is_active for update;
  if not found then
    return jsonb_build_object('outcome', 'not_found');
  end if;
  perform 1 from crowd_sourced_nights n where n.schedule_id = p_schedule_id and n.ended_at is null order by n.id for update;

  v_title_only := coalesce(
    p_change is not null
    and (p_change ->> 'start_time')::timestamptz is not distinct from v_schedule.start_time
    and p_change ->> 'timezone' is not distinct from v_schedule.timezone
    and p_change ->> 'recurring_type' is not distinct from v_schedule.recurring_type
    and array(select jsonb_array_elements_text(coalesce(p_change -> 'recurring_days', '[]'::jsonb))) is not distinct from v_schedule.recurring_days
    and (p_change ->> 'window_minutes')::integer is not distinct from v_schedule.window_minutes,
    false);
  if coalesce(p_protect, true) and not v_title_only and exists (
    select 1 from crowd_sourced_nights n
    where n.schedule_id = p_schedule_id and n.ended_at is null and n.phase in ('playing', 'break')
  ) then
    return jsonb_build_object('outcome', 'under_way');
  end if;

  if p_change is null then
    update crowd_sourced_schedules s
    set is_active = false, updated_at = clock_timestamp()
    where s.id = p_schedule_id
    returning * into v_schedule;
  else
    update crowd_sourced_schedules s
    set title = p_change ->> 'title',
        start_time = (p_change ->> 'start_time')::timestamptz,
        timezone = p_change ->> 'timezone',
        recurring_type = p_change ->> 'recurring_type',
        recurring_days = array(select jsonb_array_elements_text(coalesce(p_change -> 'recurring_days', '[]'::jsonb))),
        window_minutes = (p_change ->> 'window_minutes')::integer,
        updated_at = clock_timestamp()
    where s.id = p_schedule_id
    returning * into v_schedule;
  end if;

  update crowd_sourced_nights n
  set version = n.version + 1,
      state = jsonb_set(n.state, '{version}', to_jsonb(n.version + 1)),
      updated_at = clock_timestamp()
  where n.schedule_id = p_schedule_id and n.ended_at is null;

  return jsonb_build_object('outcome', 'changed', 'schedule', to_jsonb(v_schedule) - 'reminded_date');
end;
$$;

-- ── 2. Opening a night ───────────────────────────────────────────────────────────────────────────────────────────

-- The first player to walk in opens the night. Whoever comes second gets the same one. Null: the schedule is gone.
create or replace function public.crowd_sourced_night_open(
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
  v_old crowd_sourced_nights%rowtype;
begin
  -- Shared with other phones opening it; a partner's change (crowd_sourced_schedule_change) waits, and is waited for.
  select s.venue_id into v_venue from crowd_sourced_schedules s where s.id = p_schedule_id and s.is_active for share;
  if not found then
    return null;
  end if;
  -- A night that had no game, cancelled or with nobody to play, doesn't use up its evening. One with a game does, for good.
  select * into v_old from crowd_sourced_nights n
  where n.schedule_id = p_schedule_id and n.occurrence_date = p_occurrence_date
  for update;
  if found and v_old.ended_at is not null and v_old.result ->> 'reason' in ('cancelled', 'no_show')
    and not exists (select 1 from crowd_sourced_night_games g where g.night_id = v_old.id) then
    delete from crowd_sourced_nights n where n.id = v_old.id;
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

-- ── 3. What a player's bar has on ────────────────────────────────────────────────────────────────────────────────

-- A player's bar: its schedules, and its nights that aren't over. Marks nobody present.
create or replace function public.crowd_sourced_night_here(p_user_id uuid)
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
    -- Evenings that are over, so a night that ended early isn't offered again. One that had no game counts only once
    -- its end has passed: until then it can be opened again (crowd_sourced_night_open).
    'done', (
      select coalesce(jsonb_agg(jsonb_build_object('schedule_id', n.schedule_id, 'occurrence_date', n.occurrence_date)), '[]'::jsonb)
      from crowd_sourced_nights n
      where n.venue_id = v.id and n.ended_at > clock_timestamp() - interval '2 days'
        and (
          n.ends_at <= clock_timestamp()
          or coalesce(n.result ->> 'reason', '') not in ('cancelled', 'no_show')
          or exists (select 1 from crowd_sourced_night_games g where g.night_id = n.id)
        ))
  )
  from users u join venues v on v.id = u.venue_id
  where u.id = p_user_id;
$$;

-- ── Grants ───────────────────────────────────────────────────────────────────────────────────────────────────────

revoke all on function public.crowd_sourced_schedule_change(uuid, jsonb, boolean) from public, anon, authenticated;
grant execute on function public.crowd_sourced_schedule_change(uuid, jsonb, boolean) to service_role;
-- Replaced functions keep their grants; said again so this file stands alone.
revoke all on function public.crowd_sourced_night_open(uuid, uuid, text, bigint, bigint, text, jsonb) from public, anon, authenticated;
revoke all on function public.crowd_sourced_night_here(uuid) from public, anon, authenticated;
grant execute on function public.crowd_sourced_night_open(uuid, uuid, text, bigint, bigint, text, jsonb) to service_role;
grant execute on function public.crowd_sourced_night_here(uuid) to service_role;
