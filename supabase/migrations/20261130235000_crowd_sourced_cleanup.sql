-- Crowd Sourced: what players typed is erased on a schedule, not only when someone next plays at that bar
-- (docs/crowd-sourced-plan.md D68). Called once an hour by /api/cron/signup-sweep.
--
-- Two steps, both only a day after anybody was there:
--   * a game nobody ever finished is closed as 'abandoned', which is what the engine does with a game both teams have
--     left. It pays nobody: pay_crowd_sourced_points pays only a 'complete' game.
--   * an ended game loses its state, content and ideas. Its summary, board_ids, seats and points stay.
--
-- Both read small partial indexes that hold only games still to be dealt with, so a run with nothing to do costs nothing.
-- crowd_sourced_create keeps its own erasing for its bar. New function only, nothing existing is changed.

create function public.crowd_sourced_cleanup()
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_before timestamptz := clock_timestamp() - interval '1 day';
  v_closed uuid[];
  v_erased integer;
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

  return jsonb_build_object('closed', coalesce(array_length(v_closed, 1), 0), 'erased', v_erased);
end;
$$;

revoke all on function public.crowd_sourced_cleanup() from public, anon, authenticated;
grant execute on function public.crowd_sourced_cleanup() to service_role;
