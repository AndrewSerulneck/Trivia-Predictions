-- Crowd Sourced: what the daily round update needs to know (docs/crowd-sourced-plan.md D152).
--
--   * crowd_sourced_round_rules: one row per question whose round may be updated from new survey answers. `rule` is what
--     a person approved (the merges, the answers left off, the wordings read), saved with each import. `found` is what the
--     update decided since then: new wordings that mean a listed answer, and new wordings waiting for a person.
--
-- It holds hidden answers, so it is server only, like crowd_sourced_boards. One new table and three functions; nothing
-- existing is changed, and the live code doesn't use them until it is deployed.
--
-- Undo: drop the three functions, then the table. The rounds stay as they last were.

create table public.crowd_sourced_round_rules (
  question_id text primary key,
  rule jsonb not null,
  found jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default clock_timestamp(),
  constraint crowd_sourced_round_rules_rule_object check (jsonb_typeof(rule) = 'object'),
  constraint crowd_sourced_round_rules_found_object check (jsonb_typeof(found) = 'object')
);

alter table public.crowd_sourced_round_rules enable row level security;
alter table public.crowd_sourced_round_rules force row level security;
revoke all on table public.crowd_sourced_round_rules from public, anon, authenticated;
grant select, insert, update, delete on table public.crowd_sourced_round_rules to service_role;

create function public.crowd_sourced_rules_read()
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(jsonb_object_agg(r.question_id, jsonb_build_object('rule', r.rule, 'found', r.found)), '{}'::jsonb)
  from crowd_sourced_round_rules r;
$$;

-- The whole approved set, `{question id: rule}`. What the update found is part of what was just approved, so it starts
-- again. A question left out is no longer updated.
create function public.crowd_sourced_rules_save(p_rules jsonb)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_saved integer;
begin
  if jsonb_typeof(p_rules) is distinct from 'object' or p_rules = '{}'::jsonb then
    raise exception 'crowd_sourced_rules_save: no rules' using errcode = '22023';
  end if;

  insert into crowd_sourced_round_rules as t (question_id, rule)
  select r.key, r.value from jsonb_each(p_rules) r
  on conflict (question_id) do update
  set rule = excluded.rule, found = '{}'::jsonb, updated_at = clock_timestamp();
  get diagnostics v_saved = row_count;

  delete from crowd_sourced_round_rules t where not (p_rules ? t.question_id);
  return v_saved;
end;
$$;

-- What the update found, `{question id: found}`. A question with no rule is skipped.
create function public.crowd_sourced_found_save(p_found jsonb)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_saved integer;
begin
  update crowd_sourced_round_rules t
  set found = f.value, updated_at = clock_timestamp()
  from jsonb_each(p_found) f
  where t.question_id = f.key;
  get diagnostics v_saved = row_count;
  return v_saved;
end;
$$;

revoke all on function public.crowd_sourced_rules_read() from public, anon, authenticated;
revoke all on function public.crowd_sourced_rules_save(jsonb) from public, anon, authenticated;
revoke all on function public.crowd_sourced_found_save(jsonb) from public, anon, authenticated;
grant execute on function public.crowd_sourced_rules_read() to service_role;
grant execute on function public.crowd_sourced_rules_save(jsonb) to service_role;
grant execute on function public.crowd_sourced_found_save(jsonb) to service_role;
