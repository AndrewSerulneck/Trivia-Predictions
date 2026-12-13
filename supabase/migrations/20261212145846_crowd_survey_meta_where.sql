-- Fix: the Crowd Survey admin's Add, Edit and Delete all failed with "Couldn't reach the database." (Andrew,
-- 2026-12-12). Production refuses an UPDATE with no WHERE clause (code 21000, "UPDATE requires a WHERE clause", the
-- safeupdate guard on API calls), and each of these functions bumped the one-row crowd_survey_questions_meta with
-- none, so the whole call rolled back. Same functions as 20261211163736_crowd_survey_questions.sql, each meta update
-- now `where only_row` (the table's one-row key). Nothing else changes; grants are restated.
--
-- Undo: re-run the three function bodies from 20261211163736_crowd_survey_questions.sql (they fail again).

create or replace function public.crowd_survey_question_add(p_question text, p_topic text, p_style text, p_tranche integer, p_by text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_question text := btrim(p_question);
  v_topic text := btrim(p_topic);
  v_number integer;
  v_id text;
begin
  if crowd_survey_question_invalid(v_question, v_topic, p_style, p_tranche) then
    return jsonb_build_object('ok', false, 'code', 'invalid');
  end if;
  if exists (select 1 from crowd_survey_questions where lower(question) = lower(v_question)) then
    return jsonb_build_object('ok', false, 'code', 'duplicate');
  end if;
  -- The meta row's lock makes adds wait for each other, so ids and positions can't collide.
  update crowd_survey_questions_meta set last_id = last_id + 1, version = version + 1 where only_row returning last_id into v_number;
  -- last_id starts at 100 or more, so the number always has three digits or more (lpad would cut 1073 to 107).
  v_id := 'cs-' || v_number::text;
  insert into crowd_survey_questions (id, question, topic, style, tranche, ask, position, updated_at, updated_by)
  values (v_id, v_question, v_topic, p_style, p_tranche, true,
          (select coalesce(max(position), 0) + 1 from crowd_survey_questions), clock_timestamp(), p_by);
  return jsonb_build_object('ok', true, 'id', v_id);
end;
$$;

create or replace function public.crowd_survey_question_edit(
  p_id text,
  p_question text,
  p_topic text,
  p_style text,
  p_tranche integer,
  p_ask boolean,
  p_by text
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_question text := btrim(p_question);
  v_topic text := btrim(p_topic);
begin
  if p_ask is null or crowd_survey_question_invalid(v_question, v_topic, p_style, p_tranche) then
    return jsonb_build_object('ok', false, 'code', 'invalid');
  end if;
  if exists (select 1 from crowd_survey_questions where lower(question) = lower(v_question) and id <> p_id) then
    return jsonb_build_object('ok', false, 'code', 'duplicate');
  end if;
  update crowd_survey_questions
  set question = v_question, topic = v_topic, style = p_style, tranche = p_tranche, ask = p_ask,
      updated_at = clock_timestamp(), updated_by = p_by
  where id = p_id;
  if not found then
    return jsonb_build_object('ok', false, 'code', 'not_found');
  end if;
  update crowd_survey_questions_meta set version = version + 1 where only_row;
  return jsonb_build_object('ok', true);
end;
$$;

create or replace function public.crowd_survey_question_delete(p_id text, p_expected_answers integer)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_answers integer;
  v_people integer;
begin
  -- Answers to it wait on this lock (crowd_survey_answer's key share), so the count below is the count deleted.
  perform 1 from crowd_survey_questions where id = p_id for update;
  if not found then
    return jsonb_build_object('ok', false, 'code', 'not_found');
  end if;
  select count(*)::integer into v_answers from crowd_survey_answers where question_id = p_id and not skipped;
  if p_expected_answers is not null and p_expected_answers <> v_answers then
    return jsonb_build_object('ok', false, 'code', 'answers_changed', 'answers', v_answers);
  end if;
  select coalesce((select people from crowd_survey_progress where question_id = p_id), 0) into v_people;
  delete from crowd_survey_questions where id = p_id;
  update crowd_survey_questions_meta set version = version + 1 where only_row;
  return jsonb_build_object('ok', true, 'answers', v_answers, 'people', v_people);
end;
$$;

revoke all on function public.crowd_survey_question_add(text, text, text, integer, text) from public, anon, authenticated;
revoke all on function public.crowd_survey_question_edit(text, text, text, text, integer, boolean, text) from public, anon, authenticated;
revoke all on function public.crowd_survey_question_delete(text, integer) from public, anon, authenticated;
grant execute on function public.crowd_survey_question_add(text, text, text, integer, text) to service_role;
grant execute on function public.crowd_survey_question_edit(text, text, text, text, integer, boolean, text) to service_role;
grant execute on function public.crowd_survey_question_delete(text, integer) to service_role;
