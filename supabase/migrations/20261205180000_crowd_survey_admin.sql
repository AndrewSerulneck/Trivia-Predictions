-- Survey page, admin side (docs/crowd-sourced-plan.md §13, S4): what the admin panel and the export read, and the one
-- thing an admin changes: whether a person's answers count.
--
-- Reads are aggregated here or paged by question, so no caller ever downloads a table. Nothing names a person: a share
-- code is the only handle, and no hash leaves these functions. Flagged text is counted in the grouped read, never sent.
--
-- Server only: every function for service_role alone. Reached only from lib/crowdSourced/server/survey.ts.
--
-- Undo: drop function public.crowd_survey_overview, public.crowd_survey_grouped, public.crowd_survey_question_answers,
-- public.crowd_survey_set_status; drop index public.crowd_survey_answers_recent. No table or row is changed.

-- The pace: answers in the last week, without reading the older ones.
create index crowd_survey_answers_recent on public.crowd_survey_answers (created_at) where not skipped;

-- Everything the panel shows about people: totals, the week's answers, per link tag, per chain step, biggest chains.
-- A chain starts at someone who arrived without a code; its size is everyone it brought in who still counts. A dropped
-- person stays a link: the friends they brought are real people.
create or replace function public.crowd_survey_overview(p_chains integer, p_sources integer)
returns jsonb
language sql
security definer
set search_path = public
as $$
  with recursive tree as (
    select code as root, code, status, 0 as depth from crowd_survey_respondents where ref_code is null
    union all
    select t.root, r.code, r.status, t.depth + 1 from tree t join crowd_survey_respondents r on r.ref_code = t.code
  ), chains as (
    select root,
           (count(*) filter (where depth > 0 and status = 'ok'))::integer as people,
           max(depth) filter (where status = 'ok') as depth
    from tree group by root
    having count(*) filter (where depth > 0 and status = 'ok') > 0
  )
  select jsonb_build_object(
    'ok', (select count(*)::integer from crowd_survey_respondents where status = 'ok'),
    'dropped', (select count(*)::integer from crowd_survey_respondents where status = 'dropped'),
    'firstAt', (select min(created_at) from crowd_survey_respondents),
    'recent', (select count(*)::integer from crowd_survey_answers a
               join crowd_survey_respondents r on r.respondent_hash = a.respondent_hash and r.status = 'ok'
               where not a.skipped and a.created_at > clock_timestamp() - interval '7 days'),
    -- A link tag is public input, so the list is capped: the busiest first.
    'sources', (select coalesce(jsonb_agg(jsonb_build_object('source', s.source, 'ok', s.ok, 'dropped', s.dropped)
                                          order by s.ok + s.dropped desc, s.source), '[]'::jsonb)
                from (select source,
                             (count(*) filter (where status = 'ok'))::integer as ok,
                             (count(*) filter (where status = 'dropped'))::integer as dropped
                      from crowd_survey_respondents group by source
                      order by count(*) desc, source limit p_sources) s),
    'generations', (select coalesce(jsonb_agg(jsonb_build_object('generation', g.generation, 'people', g.people)
                                              order by g.generation), '[]'::jsonb)
                    from (select generation, count(*)::integer as people
                          from crowd_survey_respondents where status = 'ok' group by generation) g),
    'chains', (select coalesce(jsonb_agg(jsonb_build_object('code', c.root, 'source', r.source, 'people', c.people, 'depth', c.depth)
                                         order by c.people desc, c.root), '[]'::jsonb)
               from (select * from chains order by people desc, root limit p_chains) c
               join crowd_survey_respondents r on r.code = c.root)
  );
$$;

-- What counting people said, per question, for at most 100 questions: { "cs-201": { flagged, answers: [[text, n]] } }.
-- The export and the panel's round count. One object, so PostgREST's row limit can't cut it short.
create or replace function public.crowd_survey_grouped(p_question_ids text[])
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
begin
  -- Refused, never cut short: a short answer here would be a short export.
  if coalesce(cardinality(p_question_ids), 0) > 100 then
    raise exception 'crowd_survey_grouped: at most 100 questions at once';
  end if;
  return (
    select coalesce(jsonb_object_agg(q.question_id, q.body), '{}'::jsonb)
    from (
      select g.question_id,
             jsonb_build_object(
               'flagged', coalesce(sum(g.people) filter (where g.flagged), 0)::integer,
               'answers', coalesce(jsonb_agg(jsonb_build_array(g.answer, g.people) order by g.answer collate "C")
                                   filter (where not g.flagged), '[]'::jsonb)
             ) as body
      from (
        select a.question_id, case when a.flagged then null else a.answer end as answer, a.flagged, count(*)::integer as people
        from crowd_survey_answers a
        join crowd_survey_respondents r on r.respondent_hash = a.respondent_hash and r.status = 'ok'
        where a.question_id = any (p_question_ids) and not a.skipped
        group by 1, 2, 3
      ) g
      group by g.question_id
    ) q
  );
end;
$$;

-- One question's answers, newest first, a page at a time, with the share code to drop someone by.
create or replace function public.crowd_survey_question_answers(p_question_id text, p_offset integer, p_limit integer)
returns jsonb
language sql
security definer
set search_path = public
as $$
  select jsonb_build_object(
    'total', (select count(*)::integer from crowd_survey_answers where question_id = p_question_id and not skipped),
    'rows', (select coalesce(jsonb_agg(jsonb_build_object(
                      'answer', x.answer, 'flagged', x.flagged, 'code', x.code, 'source', x.source, 'status', x.status, 'at', x.created_at
                    ) order by x.created_at desc, x.code), '[]'::jsonb)
             from (select a.answer, a.flagged, a.created_at, r.code, r.source, r.status
                   from crowd_survey_answers a join crowd_survey_respondents r on r.respondent_hash = a.respondent_hash
                   where a.question_id = p_question_id and not a.skipped
                   order by a.created_at desc, r.code
                   offset greatest(p_offset, 0) limit least(greatest(p_limit, 1), 100)) x)
  );
$$;

-- Drop or restore one person (p_code) or everyone who came by a link tag (p_by_source; a null p_source is "no tag").
-- Nothing is deleted. `people` moves by exactly what changed, as a difference, so an answer landing at the same moment
-- is never lost.
create or replace function public.crowd_survey_set_status(p_status text, p_code text, p_source text, p_by_source boolean)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_hashes text[];
  v_matched boolean;
begin
  if p_status is null or p_status not in ('ok', 'dropped') then
    raise exception 'crowd_survey_set_status: bad status';
  end if;
  select exists (select 1 from crowd_survey_respondents
                 where case when p_by_source then source is not distinct from p_source else code = p_code end)
  into v_matched;

  -- Takes each person's row lock, the one crowd_survey_answer waits on. The answers are counted afterwards, in a new
  -- statement, so one saved while we waited is included.
  with changed as (
    update crowd_survey_respondents set status = p_status
    where status <> p_status and case when p_by_source then source is not distinct from p_source else code = p_code end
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

  return jsonb_build_object('matched', true, 'changed', cardinality(v_hashes));
end;
$$;

revoke all on function public.crowd_survey_overview(integer, integer) from public, anon, authenticated;
revoke all on function public.crowd_survey_grouped(text[]) from public, anon, authenticated;
revoke all on function public.crowd_survey_question_answers(text, integer, integer) from public, anon, authenticated;
revoke all on function public.crowd_survey_set_status(text, text, text, boolean) from public, anon, authenticated;
grant execute on function public.crowd_survey_overview(integer, integer) to service_role;
grant execute on function public.crowd_survey_grouped(text[]) to service_role;
grant execute on function public.crowd_survey_question_answers(text, integer, integer) to service_role;
grant execute on function public.crowd_survey_set_status(text, text, text, boolean) to service_role;
