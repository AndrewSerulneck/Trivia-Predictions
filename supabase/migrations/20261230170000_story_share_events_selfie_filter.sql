-- Which selfie filter was on (docs/funny-selfie-filters-plan.md F4): one more column on events already being saved, no new
-- rows. Empty on every older row and on anything that isn't a selfie or a photo. It names the filter only: nothing about a
-- face is ever sent. Grants and RLS are the table's own and don't change.

alter table public.story_share_events
  add column if not exists selfie_filter text;

alter table public.story_share_events
  drop constraint if exists story_share_events_selfie_filter_valid;

alter table public.story_share_events
  add constraint story_share_events_selfie_filter_valid
  check (selfie_filter is null or selfie_filter in (
    'house-lights',
    'champion-card',
    'bar-print',
    'crown',
    'brainiac',
    'nerd',
    'genius',
    'dunce',
    'empty'
  ));
