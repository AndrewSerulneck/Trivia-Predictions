-- Expenses page (docs/expenses-plan.md Phase 2): what the business costs each month.
--
--   * expense_groups: the groups on the page. Their labels live here, not in the repo, which is public.
--   * expense_fixed_costs: prices entered by hand. A price change ends one row and starts another.
--   * expense_sources: one row per service read automatically, and how to group and tax it.
--   * expense_actuals: what each service cost, per month and group.
--
-- Server only: nothing for anon or authenticated. New tables only, so the live code is not affected.
--
-- Undo: drop table public.expense_actuals, public.expense_sources, public.expense_fixed_costs, public.expense_groups;

create table public.expense_groups (
  id text primary key,
  label text not null,
  sort integer not null
);

create table public.expense_fixed_costs (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  group_id text not null references public.expense_groups (id),
  -- null = the price isn't known; the page shows Unavailable, never $0
  amount_cents integer,
  cycle text not null,
  -- Whole months only, so a price change can never count a month twice
  starts_on date not null,
  ends_on date,
  constraint expense_fixed_costs_name check (btrim(name) <> ''),
  constraint expense_fixed_costs_amount check (amount_cents >= 0),
  constraint expense_fixed_costs_cycle check (cycle in ('monthly', 'yearly')),
  constraint expense_fixed_costs_starts_first_day check (extract(day from starts_on) = 1),
  constraint expense_fixed_costs_ends_last_day check (extract(day from ends_on + 1) = 1),
  constraint expense_fixed_costs_order check (ends_on > starts_on)
);

create table public.expense_sources (
  provider text primary key,
  label text not null,
  -- Project or repo name -> group id
  group_map jsonb not null default '{}'::jsonb,
  default_group text not null references public.expense_groups (id),
  -- Hundredths of a percent; may be fractional
  tax_bps numeric(8, 3) not null default 0,
  -- Tax only these services; null = tax everything
  taxed_services text[],
  tracked_from date not null,
  -- Taken by one refresh at a time (lib/expenses/store.ts claimRead)
  last_attempt_at timestamptz,
  last_ok_at timestamptz,
  -- Our own short wording only, never a provider's reply
  last_error text,
  constraint expense_sources_group_map_object check (jsonb_typeof(group_map) = 'object'),
  constraint expense_sources_tax check (tax_bps >= 0),
  constraint expense_sources_tracked_first_day check (extract(day from tracked_from) = 1)
);

create table public.expense_actuals (
  provider text not null references public.expense_sources (provider),
  month date not null,
  group_id text not null references public.expense_groups (id),
  -- Can be negative: credits
  amount_cents integer not null,
  is_final boolean not null default false,
  fetched_at timestamptz not null,
  primary key (provider, month, group_id),
  constraint expense_actuals_month_first_day check (extract(day from month) = 1)
);
create index expense_actuals_month_idx on public.expense_actuals (month);

alter table public.expense_groups enable row level security;
alter table public.expense_groups force row level security;
alter table public.expense_fixed_costs enable row level security;
alter table public.expense_fixed_costs force row level security;
alter table public.expense_sources enable row level security;
alter table public.expense_sources force row level security;
alter table public.expense_actuals enable row level security;
alter table public.expense_actuals force row level security;

revoke all on table public.expense_groups from public, anon, authenticated;
revoke all on table public.expense_fixed_costs from public, anon, authenticated;
revoke all on table public.expense_sources from public, anon, authenticated;
revoke all on table public.expense_actuals from public, anon, authenticated;

grant select, insert, update, delete on table public.expense_groups to service_role;
grant select, insert, update, delete on table public.expense_fixed_costs to service_role;
grant select, insert, update, delete on table public.expense_sources to service_role;
grant select, insert, update, delete on table public.expense_actuals to service_role;
