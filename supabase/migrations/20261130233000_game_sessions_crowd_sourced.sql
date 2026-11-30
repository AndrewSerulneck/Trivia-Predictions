-- Play-session analytics accept Crowd Sourced (docs/crowd-sourced-plan.md Phase 11): game_sessions.game_type only takes
-- the games it lists, and one it doesn't fails the phone's whole analytics batch. Widens the CHECK only (the list of
-- 20261019045030_seasonal_points_credits.sql plus 'crowd-sourced'): no new table, no data change, no grant change.

alter table public.game_sessions
  drop constraint if exists game_sessions_type_valid;

alter table public.game_sessions
  add constraint game_sessions_type_valid
  check (game_type in (
    'trivia',
    'bingo',
    'pickem',
    'fantasy',
    'speed-trivia',
    'live-trivia',
    'category-blitz',
    'nfl-pickem',
    'squares',
    'bracket',
    'crowd-sourced'
  ));
