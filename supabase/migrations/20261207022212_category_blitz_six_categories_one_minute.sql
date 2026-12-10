-- Category Blitz: 6 categories in 1 minute, 2-minute break
-- (docs/category-blitz-six-categories-tv-plan.md, D1 + D2).
-- Apply only AFTER the code that draws 6 categories is live (Phase 4): this row
-- sets the shared room's round length, and a 60 s round must never get 12.
-- No new table, so no grants.
--
-- Undo:
--   alter table public.category_blitz_continuous_config
--     alter column round_duration_seconds set default 180,
--     alter column intermission_seconds set default 180;
--   update public.category_blitz_continuous_config
--     set round_duration_seconds = 180, intermission_seconds = 180, updated_at = now()
--     where venue_id = 'hc-cbz-live' and round_duration_seconds = 60 and intermission_seconds = 120;

-- Defaults for future override rows match code
-- (CONTINUOUS_DEFAULT_ROUND_DURATION_SECONDS / _INTERMISSION_SECONDS).
alter table public.category_blitz_continuous_config
  alter column round_duration_seconds set default 60,
  alter column intermission_seconds set default 120;

-- The global room's override row (180 / 180 today). Guarded so a value someone
-- chose by hand is left alone.
update public.category_blitz_continuous_config
  set round_duration_seconds = 60,
      intermission_seconds = 120,
      updated_at = now()
  where venue_id = 'hc-cbz-live'
    and round_duration_seconds = 180
    and intermission_seconds = 180;
