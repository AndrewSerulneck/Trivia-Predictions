-- Survey page, admin side (docs/crowd-sourced-plan.md §13, CR3.2, F29): undo a bot flood in one go. Bots arrive with
-- no link tag, like every real person who came by a friend's link, so a flood is found by when it arrived: drop or
-- restore everyone who arrived in a time window (optionally one tag), with a dry run to count them first, and arrivals
-- per hour so the admin can see when it began.
--
-- crowd_survey_set_status (20261205180000_crowd_survey_admin.sql) is unchanged; its locking and counting are copied.
-- Server only: both functions for service_role alone. Reached only from lib/crowdSourced/server/survey.ts.
--
-- Applying this changes no row. Undo: drop function public.crowd_survey_set_status_window(text, timestamptz,
-- timestamptz, text, boolean, boolean), public.crowd_survey_arrivals(integer); drop index
-- public.crowd_survey_respondents_created_at.

-- Both functions read people by arrival time, never the whole table.
create index crowd_survey_respondents_created_at on public.crowd_survey_respondents (created_at);

-- Drop or restore everyone who arrived in [p_from, p_to), at most 7 days, whose link tag is p_source (null = no tag)
-- unless p_any_source. `matched` = who arrived then, `changed` = how many changed (or would, with p_dry_run). Nothing is
-- deleted. `people` moves by exactly what changed, as a difference, so an answer landing at the same moment is never
-- lost or counted twice.
create or replace function public.crowd_survey_set_status_window(
  p_status text,
  p_from timestamptz,
  p_to timestamptz,
  p_source text,
  p_any_source boolean,
  p_dry_run boolean
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_hashes text[];
  v_matched integer;
begin
  if p_status is null or p_status not in ('ok', 'dropped') then
    raise exception 'crowd_survey_set_status_window: bad status';
  end if;
  if p_from is null or p_to is null or p_from >= p_to or p_any_source is null or p_dry_run is null then
    raise exception 'crowd_survey_set_status_window: bad window';
  end if;
  if p_to - p_from > interval '7 days' then
    raise exception 'crowd_survey_set_status_window: at most 7 days at once';
  end if;

  select count(*)::integer into v_matched from crowd_survey_respondents
  where created_at >= p_from and created_at < p_to and (p_any_source or source is not distinct from p_source);

  if p_dry_run then
    return jsonb_build_object('matched', v_matched, 'changed', (
      select count(*)::integer from crowd_survey_respondents
      where created_at >= p_from and created_at < p_to and (p_any_source or source is not distinct from p_source)
        and status <> p_status));
  end if;

  -- Takes each person's row lock, the one crowd_survey_answer waits on. The answers are counted afterwards, in a new
  -- statement, so one saved while we waited is included.
  with changed as (
    update crowd_survey_respondents set status = p_status
    where status <> p_status and created_at >= p_from and created_at < p_to
      and (p_any_source or source is not distinct from p_source)
    returning respondent_hash
  )
  select array_agg(respondent_hash) into v_hashes from changed;

  if v_hashes is null then
    return jsonb_build_object('matched', v_matched, 'changed', 0);
  end if;

  if p_status = 'dropped' then
    update crowd_survey_progress p set people = greatest(0, p.people - d.people)
    from (select question_id, count(*)::integer as people from crowd_survey_answers
          where respondent_hash = any (v_hashes) and not skipped group by question_id) d
    where p.question_id = d.question_id;
  else
    insert into crowd_survey_progress as p (question_id, people)
    select question_id, count(*)::integer from crowd_survey_answers
    where respondent_hash = any (v_hashes) and not skipped group by question_id
    on conflict (question_id) do update set people = p.people + excluded.people;
  end if;

  return jsonb_build_object('matched', greatest(v_matched, cardinality(v_hashes)), 'changed', cardinality(v_hashes));
end;
$$;

-- People who arrived in each whole hour (UTC) of the last p_hours (1 to 168), oldest first, by whether they count now.
-- Hours nobody arrived in are left out.
create or replace function public.crowd_survey_arrivals(p_hours integer)
returns jsonb
language sql
security definer
set search_path = public
as $$
  select coalesce(jsonb_agg(jsonb_build_object('at', h.at, 'ok', h.ok, 'dropped', h.dropped) order by h.at), '[]'::jsonb)
  from (
    select date_trunc('hour', created_at, 'UTC') as at,
           (count(*) filter (where status = 'ok'))::integer as ok,
           (count(*) filter (where status = 'dropped'))::integer as dropped
    from crowd_survey_respondents
    where created_at >= date_trunc('hour', clock_timestamp(), 'UTC')
                        - make_interval(hours => least(greatest(coalesce(p_hours, 48), 1), 168) - 1)
    group by 1
  ) h;
$$;

revoke all on function public.crowd_survey_set_status_window(text, timestamptz, timestamptz, text, boolean, boolean)
  from public, anon, authenticated;
revoke all on function public.crowd_survey_arrivals(integer) from public, anon, authenticated;
grant execute on function public.crowd_survey_set_status_window(text, timestamptz, timestamptz, text, boolean, boolean)
  to service_role;
grant execute on function public.crowd_survey_arrivals(integer) to service_role;
