-- Where a partner came from before signing up (docs/instagram-growth-plan.md, Phase D1).
--
-- `/owner/signup?ref=instagram` is stored on the venue that sign-up created or claimed, so we can count sign-ups from
-- Instagram (Phase E1). NULL means unknown, which is every venue that exists today: no backfill.
--
-- The values are the list in lib/signupSource.ts (tests/signup-source.test.ts pins that they match). text + CHECK, so
-- adding one later is a one-line constraint swap.
--
-- Additive: the code that is live now never names the column. No new table, view, sequence or function, so no grants are
-- needed (supabase/SECURE_TABLE_MIGRATION_CHECKLIST.md). Nothing sensitive: `venues` can be read by players' browsers.
--
-- Undo: alter table public.venues drop column signup_source;  (after the code that writes it is gone)

set local lock_timeout = '5s';

alter table public.venues
  add column if not exists signup_source text null
  constraint venues_signup_source_check check (signup_source is null or signup_source in ('instagram', 'facebook'));

comment on column public.venues.signup_source is
  'Where the partner came from before signing up (?ref= on /owner/signup): instagram | facebook. NULL = unknown. App list: lib/signupSource.ts.';
