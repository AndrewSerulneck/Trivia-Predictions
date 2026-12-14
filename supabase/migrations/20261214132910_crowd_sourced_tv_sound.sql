-- Crowd Sourced on the bar's TV: game sounds (docs/crowd-sourced-tv-display-plan.md Phase 6, D10).
-- The partner's switch on /owner/display. Off until they turn it on. An existing table: its grants are unchanged.
alter table public.venues
  add column if not exists screen_sound_enabled boolean not null default false;

comment on column public.venues.screen_sound_enabled is
  'Venue display plays Crowd Sourced game sounds. Partner switch on /owner/display; off by default.';
