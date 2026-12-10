-- Crowd Sourced: stored verdicts and the AI judge's daily budget (docs/crowd-sourced-plan.md Phase 5).
--
--   * crowd_sourced_verdicts: what the AI judge decided about an answer on one exact board, so the same answer is paid
--     for once and always graded the same way. It holds no player, venue or game. The board hash covers the question,
--     the answers and the judge's instructions, so a changed board starts again.
--   * crowd_sourced_ai_days: one row a day (UTC) for the spending cap, and the id of that day's llm_usage_logs row.
--
-- Server only. Two new tables; nothing existing is changed. The settle function adds to llm_usage_logs, one row a day.

create table public.crowd_sourced_verdicts (
  board_id text not null,
  board_hash text not null,
  text_hash text not null,
  -- What was typed (lower case, no punctuation), for reviewing verdicts. Never kept for an unsafe one.
  answer_text text null,
  kind text not null,
  answer_id text null,
  model text not null,
  created_at timestamptz not null default clock_timestamp(),
  primary key (board_id, board_hash, text_hash),
  constraint crowd_sourced_verdicts_kind_valid check (kind in ('match', 'none', 'unsafe')),
  constraint crowd_sourced_verdicts_match_has_answer check ((kind = 'match') = (answer_id is not null)),
  constraint crowd_sourced_verdicts_unsafe_unwritten check (kind <> 'unsafe' or answer_text is null)
);

create table public.crowd_sourced_ai_days (
  day date primary key,
  -- Settled spend plus money still set aside, in millionths of a dollar.
  spent_micros bigint not null default 0,
  usage_log_id uuid null,
  constraint crowd_sourced_ai_days_spent_valid check (spent_micros >= 0)
);

alter table public.crowd_sourced_verdicts enable row level security;
alter table public.crowd_sourced_verdicts force row level security;
alter table public.crowd_sourced_ai_days enable row level security;
alter table public.crowd_sourced_ai_days force row level security;

revoke all on table public.crowd_sourced_verdicts from anon, authenticated;
revoke all on table public.crowd_sourced_ai_days from anon, authenticated;
grant select, insert, update, delete on table public.crowd_sourced_verdicts to service_role;
grant select, insert, update, delete on table public.crowd_sourced_ai_days to service_role;

create function public.crowd_sourced_verdicts_find(p_board_id text, p_board_hash text, p_text_hashes text[])
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(
    jsonb_object_agg(v.text_hash, jsonb_build_object('kind', v.kind, 'answer_id', v.answer_id)), '{}'::jsonb)
  from crowd_sourced_verdicts v
  where v.board_id = p_board_id and v.board_hash = p_board_hash and v.text_hash = any (p_text_hashes);
$$;

-- Sets money aside for one AI call. Returns the day to settle against, or null when the call would pass today's cap.
create function public.crowd_sourced_ai_claim(p_micros bigint, p_cap_micros bigint)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  v_day date := (clock_timestamp() at time zone 'utc')::date;
begin
  if p_micros is null or p_micros <= 0 or p_cap_micros is null then
    raise exception 'crowd_sourced_ai_claim: no amount' using errcode = '22023';
  end if;
  insert into crowd_sourced_ai_days (day) values (v_day) on conflict (day) do nothing;
  update crowd_sourced_ai_days d
  set spent_micros = d.spent_micros + p_micros
  where d.day = v_day and d.spent_micros + p_micros <= p_cap_micros;
  if not found then
    return null;
  end if;
  return v_day::text;
end;
$$;

-- The money set aside comes back and what was billed goes in. p_usage ({micros, input_tokens, output_tokens}) is null
-- when nothing was billed. p_verdict ({board_id, board_hash, text_hash, answer_text, kind, answer_id}) is null when the
-- call decided nothing. The first verdict stored for an answer stays.
create function public.crowd_sourced_ai_settle(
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
  update crowd_sourced_ai_days d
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
      values ('openai', p_model, 'crowd_sourced_judge', (p_usage ->> 'input_tokens')::integer,
        (p_usage ->> 'output_tokens')::integer, v_micros / 10000.0, jsonb_build_object('calls', 1, 'day', p_day))
      returning id into v_log;
      update crowd_sourced_ai_days d set usage_log_id = v_log where d.day = p_day;
    end if;
  end if;

  if p_verdict is not null then
    insert into crowd_sourced_verdicts (board_id, board_hash, text_hash, answer_text, kind, answer_id, model)
    values (p_verdict ->> 'board_id', p_verdict ->> 'board_hash', p_verdict ->> 'text_hash',
      p_verdict ->> 'answer_text', p_verdict ->> 'kind', p_verdict ->> 'answer_id', p_model)
    on conflict (board_id, board_hash, text_hash) do nothing;
  end if;
end;
$$;

revoke all on function public.crowd_sourced_verdicts_find(text, text, text[]) from public, anon, authenticated;
revoke all on function public.crowd_sourced_ai_claim(bigint, bigint) from public, anon, authenticated;
revoke all on function public.crowd_sourced_ai_settle(date, bigint, jsonb, text, jsonb) from public, anon, authenticated;

grant execute on function public.crowd_sourced_verdicts_find(text, text, text[]) to service_role;
grant execute on function public.crowd_sourced_ai_claim(bigint, bigint) to service_role;
grant execute on function public.crowd_sourced_ai_settle(date, bigint, jsonb, text, jsonb) to service_role;
