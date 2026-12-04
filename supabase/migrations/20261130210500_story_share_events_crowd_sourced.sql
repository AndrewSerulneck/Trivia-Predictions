-- Share analytics accept Crowd Sourced (docs/crowd-sourced-plan.md Phase 10): story_share_events.game_type only takes the
-- share games it knows, and drops the rest silently. Widens the CHECK only: no new table, no data change, no grant change.

alter table public.story_share_events
  drop constraint if exists story_share_events_game_type_valid;

alter table public.story_share_events
  add constraint story_share_events_game_type_valid
  check (game_type in (
    'live-trivia',
    'category-blitz',
    'bingo',
    'pickem',
    'nfl-pickem',
    'fantasy',
    'squares',
    'bracket',
    'crowd-sourced',
    'prize'
  ));
