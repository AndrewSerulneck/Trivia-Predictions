-- Expenses page (docs/expenses-plan.md Phase 4.1): one cost can't be counted twice.
--
-- A price change ends one row and starts another. series_id ties the rows of one cost together, and no two of them may
-- cover the same month. Existing rows with the same name in the same group are one cost.
--
-- No released code uses this table yet. No new table, so no new grants.
--
-- Undo: alter table public.expense_fixed_costs drop column series_id; (this also drops the constraint)

-- Lets the constraint compare uuids and date ranges together.
create extension if not exists btree_gist with schema extensions;

alter table public.expense_fixed_costs add column series_id uuid;

update public.expense_fixed_costs as cost
set series_id = first_rows.series_id
from (
  select id, first_value(id) over (partition by group_id, lower(btrim(name)) order by starts_on, id) as series_id
  from public.expense_fixed_costs
) as first_rows
where first_rows.id = cost.id;

alter table public.expense_fixed_costs alter column series_id set not null;

-- Checked at the end of each statement, so one upsert can shorten the old row and add the new one in any order.
alter table public.expense_fixed_costs
  add constraint expense_fixed_costs_no_overlap
  exclude using gist (series_id with =, daterange(starts_on, ends_on, '[]') with &&)
  deferrable initially immediate;
