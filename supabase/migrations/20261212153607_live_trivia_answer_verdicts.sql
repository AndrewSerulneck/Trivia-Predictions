-- Live Trivia: saved answer verdicts and the AI judge's daily budget (docs/admin-simplification-plan.md Phase 12).
--
--   * live_trivia_answer_verdicts: whether a typed answer (normalized as the grader stores it) is right for one
--     question, so the same answer is judged once and always graded the same way. It holds no player, venue or game.
--     key_hash covers the question text and its official answer, so a reworded or re-keyed question starts again;
--     prompt_version is the judge's (LIVE_AI_JUDGE.promptVersion), so new instructions ask again.
--     source: 'ai' (the runtime judge), 'admin' (Andrew, Phase 13), 'fold' (folded into the key, Phase 13).
--   * live_trivia_judge_days: one row a day (UTC) for the $1/day cap, and the id of that day's llm_usage_logs row.
--
-- Server only. Two new tables; nothing existing is changed. The settle function adds to llm_usage_logs, one row a day
-- (feature live_trivia_answer_judge). Every UPDATE has a WHERE (production's safeupdate; 20261212145846).

create table public.live_trivia_answer_verdicts (
  question_slug text not null,
  key_hash text not null,
  normalized_answer text not null,
  prompt_version integer not null,
  verdict text not null,
  source text not null default 'ai',
  model text null,
  created_at timestamptz not null default clock_timestamp(),
  primary key (question_slug, key_hash, normalized_answer, prompt_version),
  constraint live_trivia_answer_verdicts_verdict_valid check (verdict in ('correct', 'incorrect')),
  constraint live_trivia_answer_verdicts_source_valid check (source in ('ai', 'admin', 'fold')),
  constraint live_trivia_answer_verdicts_answer_short check (char_length(normalized_answer) between 1 and 200)
);

create table public.live_trivia_judge_days (
  day date primary key,
  -- Settled spend plus money still set aside, in millionths of a dollar.
  spent_micros bigint not null default 0,
  usage_log_id uuid null,
  constraint live_trivia_judge_days_spent_valid check (spent_micros >= 0)
);

alter table public.live_trivia_answer_verdicts enable row level security;
alter table public.live_trivia_answer_verdicts force row level security;
alter table public.live_trivia_judge_days enable row level security;
alter table public.live_trivia_judge_days force row level security;

revoke all on table public.live_trivia_answer_verdicts from anon, authenticated;
revoke all on table public.live_trivia_judge_days from anon, authenticated;
grant select, insert, update, delete on table public.live_trivia_answer_verdicts to service_role;
grant select, insert, update, delete on table public.live_trivia_judge_days to service_role;

-- Sets money aside for one AI call. Returns the day to settle against, or null when the call would pass today's cap.
create function public.live_trivia_judge_claim(p_micros bigint, p_cap_micros bigint)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  v_day date := (clock_timestamp() at time zone 'utc')::date;
begin
  if p_micros is null or p_micros <= 0 or p_cap_micros is null then
    raise exception 'live_trivia_judge_claim: no amount' using errcode = '22023';
  end if;
  insert into live_trivia_judge_days (day) values (v_day) on conflict (day) do nothing;
  update live_trivia_judge_days d
  set spent_micros = d.spent_micros + p_micros
  where d.day = v_day and d.spent_micros + p_micros <= p_cap_micros;
  if not found then
    return null;
  end if;
  return v_day::text;
end;
$$;

-- The money set aside comes back and what was billed goes in. p_usage ({micros, input_tokens, output_tokens}) is null
-- when nothing was billed. p_verdict ({question_slug, key_hash, normalized_answer, prompt_version, verdict}) is null
-- when the call decided nothing. The first verdict saved for an answer stays.
create function public.live_trivia_judge_settle(
  p_day date,
  p_hold_micros bigint,
  p_usage jsonb,
  p_model text,
  p_verdict jsonb
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_micros bigint := coalesce((p_usage ->> 'micros')::bigint, 0);
  v_log uuid;
begin
  -- The day's row stays locked to the end, so calls settling at once add to one ledger row.
  update live_trivia_judge_days d
  set spent_micros = greatest(0, d.spent_micros - p_hold_micros + v_micros)
  where d.day = p_day
  returning d.usage_log_id into v_log;
  if not found then
    return;
  end if;

  -- One llm_usage_logs row a day, so the ledger stays small. The admin cost summary reads metadata.calls.
  if p_usage is not null then
    update llm_usage_logs l
    set input_tokens = l.input_tokens + (p_usage ->> 'input_tokens')::integer,
        output_tokens = l.output_tokens + (p_usage ->> 'output_tokens')::integer,
        cost_cents = l.cost_cents + v_micros / 10000.0,
        metadata = jsonb_set(l.metadata, '{calls}', to_jsonb((l.metadata ->> 'calls')::integer + 1))
    where l.id = v_log and l.model = p_model;
    if not found then
      insert into llm_usage_logs (provider, model, feature, input_tokens, output_tokens, cost_cents, metadata)
      values ('openai', p_model, 'live_trivia_answer_judge', (p_usage ->> 'input_tokens')::integer,
        (p_usage ->> 'output_tokens')::integer, v_micros / 10000.0, jsonb_build_object('calls', 1, 'day', p_day))
      returning id into v_log;
      update live_trivia_judge_days d set usage_log_id = v_log where d.day = p_day;
    end if;
  end if;

  if p_verdict is not null then
    insert into live_trivia_answer_verdicts (question_slug, key_hash, normalized_answer, prompt_version, verdict, source, model)
    values (p_verdict ->> 'question_slug', p_verdict ->> 'key_hash', p_verdict ->> 'normalized_answer',
      (p_verdict ->> 'prompt_version')::integer, p_verdict ->> 'verdict', 'ai', p_model)
    on conflict (question_slug, key_hash, normalized_answer, prompt_version) do nothing;
  end if;
end;
$$;

revoke all on function public.live_trivia_judge_claim(bigint, bigint) from public, anon, authenticated;
revoke all on function public.live_trivia_judge_settle(date, bigint, jsonb, text, jsonb) from public, anon, authenticated;

grant execute on function public.live_trivia_judge_claim(bigint, bigint) to service_role;
grant execute on function public.live_trivia_judge_settle(date, bigint, jsonb, text, jsonb) to service_role;
