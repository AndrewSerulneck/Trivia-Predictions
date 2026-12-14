-- The survey questions' admin list and the text of every question (docs/crowd-survey-question-admin-plan.md Phase 3).
-- Reads only: no table, row or grant changes. Admin-only, through lib/crowdSourced/server/survey.ts.
--
-- crowd_survey_questions_list: one page (at most 100) of questions, asked or off, in sheet order, filtered by tranche
-- and by text; each with its answers (not skipped, the count a delete checks) and its people (crowd_survey_progress); plus
-- the matching total and every topic and tranche in use (for the admin's pickers).
-- crowd_survey_question_texts: every question's id and text, for the admin's near-duplicate warning (≈1,000 rows, read
-- only when an admin saves).
--
-- Undo: drop function public.crowd_survey_questions_list(integer, text, integer, integer),
-- public.crowd_survey_question_texts().

create or replace function public.crowd_survey_questions_list(p_tranche integer, p_search text, p_offset integer, p_limit integer)
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
  with matching as (
    select q.id, q.question, q.topic, q.style, q.tranche, q.ask, q.position
    from crowd_survey_questions q
    where (p_tranche is null or q.tranche = p_tranche)
      and (nullif(btrim(p_search), '') is null
           or strpos(lower(q.question), lower(btrim(p_search))) > 0
           or strpos(lower(q.topic), lower(btrim(p_search))) > 0
           or lower(q.id) = lower(btrim(p_search)))
  ),
  page as (
    select * from matching
    order by position, id
    offset greatest(coalesce(p_offset, 0), 0)
    limit least(greatest(coalesce(p_limit, 1), 1), 100)
  )
  select jsonb_build_object(
    'total', (select count(*)::integer from matching),
    'questions', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', p.id, 'question', p.question, 'topic', p.topic, 'style', p.style, 'tranche', p.tranche, 'ask', p.ask,
        'answers', (select count(*)::integer from crowd_survey_answers a where a.question_id = p.id and not a.skipped),
        'people', coalesce((select g.people from crowd_survey_progress g where g.question_id = p.id), 0)
      ) order by p.position, p.id)
      from page p), '[]'::jsonb),
    'topics', coalesce((select jsonb_agg(distinct q.topic order by q.topic) from crowd_survey_questions q), '[]'::jsonb),
    'tranches', coalesce((select jsonb_agg(distinct q.tranche order by q.tranche) from crowd_survey_questions q), '[]'::jsonb)
  );
$$;

create or replace function public.crowd_survey_question_texts()
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', q.id, 'question', q.question) order by q.position, q.id), '[]'::jsonb)
  from crowd_survey_questions q;
$$;

revoke all on function public.crowd_survey_questions_list(integer, text, integer, integer) from public, anon, authenticated;
revoke all on function public.crowd_survey_question_texts() from public, anon, authenticated;
grant execute on function public.crowd_survey_questions_list(integer, text, integer, integer) to service_role;
grant execute on function public.crowd_survey_question_texts() to service_role;
