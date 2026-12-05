-- Crowd Sourced survey page (docs/crowd-sourced-plan.md §13, S1): answers from the public page at /ask, saved one at a
-- time, with the count of people per question the question picker reads.
--
-- Nothing here names a person. `respondent_hash` is an HMAC of a random cookie (lib/crowdSourced/server/surveyHttp.ts),
-- `code` the person's own share code, `ref_code` the code they arrived with. No account, name, email or address is kept,
-- so nothing touches auth.users and account deletion has nothing to cover.
--
-- Server only: RLS on and forced, no anon/authenticated grants, every function for service_role alone. Reached only from
-- lib/crowdSourced/server/survey.ts. Each answer is one call: checks, save, count, and the two counts for the match line.
--
-- Undo: drop function public.crowd_survey_answer, public.crowd_survey_start, public.crowd_survey_counts; drop table
-- public.crowd_survey_answers, public.crowd_survey_progress, public.crowd_survey_respondents. Nothing else depends on them.

create table public.crowd_survey_respondents (
  respondent_hash text primary key check (respondent_hash ~ '^[0-9a-f]{64}$'),
  code text not null unique check (code ~ '^[2-9A-HJKMNP-Z]{6}$'),
  source text check (source is null or source ~ '^[a-z0-9][a-z0-9_-]{0,31}$'),
  ref_code text check (ref_code is null or ref_code ~ '^[2-9A-HJKMNP-Z]{6}$'),
  generation integer not null default 0 check (generation >= 0),
  status text not null default 'ok' check (status in ('ok', 'dropped')),
  created_at timestamptz not null default clock_timestamp()
);
create index crowd_survey_respondents_ref_code on public.crowd_survey_respondents (ref_code) where ref_code is not null;

create table public.crowd_survey_answers (
  question_id text not null check (question_id ~ '^cs-[0-9]{3,}$'),
  respondent_hash text not null references public.crowd_survey_respondents (respondent_hash) on delete cascade,
  answer text,
  normalized text,
  flagged boolean not null default false,
  skipped boolean not null default false,
  created_at timestamptz not null default clock_timestamp(),
  primary key (question_id, respondent_hash),
  constraint crowd_survey_answers_shape check (
    (skipped and answer is null and normalized is null and not flagged)
    or (not skipped and char_length(answer) between 1 and 60 and answer = btrim(answer)
        and normalized is not null and char_length(normalized) between 1 and 120)
  )
);
-- The match line's two counts, and S4's grouping.
create index crowd_survey_answers_question_normalized on public.crowd_survey_answers (question_id, normalized);
-- One person's limits and what they've already done.
create index crowd_survey_answers_respondent_time on public.crowd_survey_answers (respondent_hash, created_at);

-- People per question, kept by crowd_survey_answer, so the picker reads about a thousand small rows, never the answers.
create table public.crowd_survey_progress (
  question_id text primary key check (question_id ~ '^cs-[0-9]{3,}$'),
  people integer not null default 0 check (people >= 0)
);

alter table public.crowd_survey_respondents enable row level security;
alter table public.crowd_survey_respondents force row level security;
alter table public.crowd_survey_answers enable row level security;
alter table public.crowd_survey_answers force row level security;
alter table public.crowd_survey_progress enable row level security;
alter table public.crowd_survey_progress force row level security;

revoke all on table public.crowd_survey_respondents from anon, authenticated;
revoke all on table public.crowd_survey_answers from anon, authenticated;
revoke all on table public.crowd_survey_progress from anon, authenticated;
grant select, insert, update, delete on table public.crowd_survey_respondents to service_role;
grant select, insert, update, delete on table public.crowd_survey_answers to service_role;
grant select, insert, update, delete on table public.crowd_survey_progress to service_role;

-- Finds the person, or makes them with the first free code of `p_codes` (none given: never makes one). A known
-- `p_ref_code` sets the generation one past its owner's; an unknown one is dropped. Returns what the picker needs.
create or replace function public.crowd_survey_start(p_respondent_hash text, p_codes text[], p_source text, p_ref_code text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_code text;
  v_found boolean;
  v_created boolean := false;
  v_ref text;
  v_generation integer := 0;
  v_inserted integer;
  v_row public.crowd_survey_respondents%rowtype;
begin
  select * into v_row from crowd_survey_respondents where respondent_hash = p_respondent_hash;
  v_found := found;
  if not v_found then
    if coalesce(cardinality(p_codes), 0) = 0 then
      return jsonb_build_object('ok', false, 'code', 'unknown');
    end if;
    if p_ref_code is not null then
      select r.code, r.generation + 1 into v_ref, v_generation from crowd_survey_respondents r where r.code = p_ref_code;
      if not found then
        v_ref := null;
        v_generation := 0;
      end if;
    end if;
    foreach v_code in array p_codes loop
      insert into crowd_survey_respondents (respondent_hash, code, source, ref_code, generation)
      values (p_respondent_hash, v_code, p_source, v_ref, v_generation)
      on conflict do nothing;
      get diagnostics v_inserted = row_count;
      v_created := v_inserted = 1;
      -- Either it went in, or the same cookie started a moment ago; any other conflict is the code: try the next.
      select * into v_row from crowd_survey_respondents where respondent_hash = p_respondent_hash;
      v_found := found;
      exit when v_found;
    end loop;
    if not v_found then
      return jsonb_build_object('ok', false, 'code', 'code_taken');
    end if;
  end if;

  return jsonb_build_object(
    'ok', true,
    'code', v_row.code,
    'created', v_created,
    'done', (select coalesce(jsonb_agg(a.question_id order by a.question_id), '[]'::jsonb)
             from crowd_survey_answers a where a.respondent_hash = p_respondent_hash),
    'answered', (select count(*)::integer from crowd_survey_answers a where a.respondent_hash = p_respondent_hash and not a.skipped)
  );
end;
$$;

-- One answer or skip. Statuses: saved, repeat (already answered: their first answer's counts, nothing changed),
-- too_fast, limited, unknown (no such person). `same` counts this answer's people, this one included; `total` everyone who
-- answered the question. A skip has neither. A dropped person's answer is saved but not counted toward `people`.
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
  v_normalized text;
begin
  -- One person's calls wait for each other, so the limits below can't be raced.
  select status into v_status from crowd_survey_respondents where respondent_hash = p_respondent_hash for update;
  if not found then
    return jsonb_build_object('status', 'unknown');
  end if;

  select * into v_stored from crowd_survey_answers where question_id = p_question_id and respondent_hash = p_respondent_hash;
  if found then
    if v_stored.skipped then
      return jsonb_build_object('status', 'repeat', 'skipped', true);
    end if;
    v_normalized := v_stored.normalized;
    return jsonb_build_object('status', 'repeat',
      'same', (select count(*)::integer from crowd_survey_answers
               where question_id = p_question_id and normalized = v_normalized),
      'total', (select count(*)::integer from crowd_survey_answers where question_id = p_question_id and not skipped));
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
  return jsonb_build_object('status', 'saved',
    'same', (select count(*)::integer from crowd_survey_answers where question_id = p_question_id and normalized = p_normalized),
    'total', (select count(*)::integer from crowd_survey_answers where question_id = p_question_id and not skipped));
end;
$$;

-- People per question, as one object: the picker's one read, at most once a minute per server instance.
create or replace function public.crowd_survey_counts()
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(jsonb_object_agg(question_id, people), '{}'::jsonb) from crowd_survey_progress;
$$;

revoke all on function public.crowd_survey_start(text, text[], text, text) from public, anon, authenticated;
revoke all on function public.crowd_survey_answer(text, text, text, text, boolean, boolean, integer, integer, integer) from public, anon, authenticated;
revoke all on function public.crowd_survey_counts() from public, anon, authenticated;
grant execute on function public.crowd_survey_start(text, text[], text, text) to service_role;
grant execute on function public.crowd_survey_answer(text, text, text, text, boolean, boolean, integer, integer, integer) to service_role;
grant execute on function public.crowd_survey_counts() to service_role;
