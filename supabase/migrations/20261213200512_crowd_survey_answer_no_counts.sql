-- No counts on the survey page (docs/crowd-sourced-plan.md S7.2; D116): crowd_survey_answer stops counting. A saved
-- answer returns {status: saved}, a repeat {status: repeat}; neither carries `same` or `total` any more, so no count can
-- reach /ask again by accident, and each answer skips two count(*) reads. Same 9-argument signature and the same body as
-- 20261211163736_crowd_survey_questions.sql otherwise: locks, limits, the asked-question check, skips and people unchanged.
-- No table or row changes; the index crowd_survey_answers_question_normalized stays (the export and /admin use it).
--
-- Undo: re-run crowd_survey_answer and its revoke / grant from 20261211163736_crowd_survey_questions.sql.

create or replace function public.crowd_survey_answer(
  p_respondent_hash text,
  p_question_id text,
  p_answer text,
  p_normalized text,
  p_flagged boolean,
  p_skipped boolean,
  p_min_gap_ms integer,
  p_minute_max integer,
  p_day_max integer
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_now timestamptz := clock_timestamp();
  v_status text;
  v_last timestamptz;
  v_stored public.crowd_survey_answers%rowtype;
begin
  -- One person's calls wait for each other, so the limits below can't be raced.
  select status into v_status from crowd_survey_respondents where respondent_hash = p_respondent_hash for update;
  if not found then
    return jsonb_build_object('status', 'unknown');
  end if;

  -- Held to the end: a delete of this question waits for this answer, or this answer finds it gone.
  perform 1 from crowd_survey_questions where id = p_question_id and ask for key share;
  if not found then
    return jsonb_build_object('status', 'unknown_question');
  end if;

  select * into v_stored from crowd_survey_answers where question_id = p_question_id and respondent_hash = p_respondent_hash;
  if found then
    if v_stored.skipped then
      return jsonb_build_object('status', 'repeat', 'skipped', true);
    end if;
    return jsonb_build_object('status', 'repeat');
  end if;

  if (select count(*) from crowd_survey_answers
      where respondent_hash = p_respondent_hash and created_at > v_now - interval '1 day') >= p_day_max
    or (select count(*) from crowd_survey_answers
        where respondent_hash = p_respondent_hash and created_at > v_now - interval '1 minute') >= p_minute_max then
    return jsonb_build_object('status', 'limited');
  end if;

  if not p_skipped then
    select max(created_at) into v_last from crowd_survey_answers where respondent_hash = p_respondent_hash;
    if v_last is not null and v_now - v_last < make_interval(secs => p_min_gap_ms / 1000.0) then
      return jsonb_build_object('status', 'too_fast');
    end if;
  end if;

  insert into crowd_survey_answers (question_id, respondent_hash, answer, normalized, flagged, skipped, created_at)
  values (
    p_question_id, p_respondent_hash,
    case when p_skipped then null else p_answer end,
    case when p_skipped then null else p_normalized end,
    case when p_skipped then false else coalesce(p_flagged, false) end,
    p_skipped, v_now
  );

  if p_skipped then
    return jsonb_build_object('status', 'saved', 'skipped', true);
  end if;
  if v_status = 'ok' then
    insert into crowd_survey_progress as p (question_id, people) values (p_question_id, 1)
    on conflict (question_id) do update set people = p.people + 1;
  end if;
  return jsonb_build_object('status', 'saved');
end;
$$;

revoke all on function public.crowd_survey_answer(text, text, text, text, boolean, boolean, integer, integer, integer) from public, anon, authenticated;
grant execute on function public.crowd_survey_answer(text, text, text, text, boolean, boolean, integer, integer, integer) to service_role;
