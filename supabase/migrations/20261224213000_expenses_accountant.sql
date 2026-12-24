-- Expenses page (docs/expenses-plan.md Phase A1): what the accountant's spreadsheet needs to say about a cost.
--
--   * purpose: what it's for. The words live here, not in the repo, which is public.
--   * is_estimate: the amount was not taken from a bill.
--
-- Existing rows get '' and false, so the code that is live now keeps working. No new table, so no new grants.
--
-- Undo: alter table public.expense_fixed_costs drop column purpose, drop column is_estimate;
--       alter table public.expense_sources drop column purpose;

alter table public.expense_fixed_costs
  add column purpose text not null default '',
  add column is_estimate boolean not null default false;

alter table public.expense_sources add column purpose text not null default '';
