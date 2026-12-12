-- Admin simplification Phase 6 (docs/admin-simplification-plan.md): repeat guard.
-- When a venue exhausts a Live Trivia category, the seeder frees its oldest-seen questions.
-- Count how many of those the venue first saw less than 730 days ago: each is a repeat
-- inside the two-year no-repeat target (D11). The admin Question Inventory page and alert read it.
-- Additive, defaulted column: existing rows read 0; no grant change (table already grants service_role).

alter table public.venue_category_resets
  add column if not exists freed_within_730d_count integer not null default 0;

comment on column public.venue_category_resets.freed_within_730d_count is
  'Freed questions this venue first saw less than 730 days before the reset (repeats inside the two-year target).';
