-- The victory selfie (docs/instagram-growth-plan.md Phase A2). Two changes to story_share_events, one table and no data change:
-- 1. game_type also takes Snatchphrase (events for a game it doesn't know are dropped silently).
-- 2. picture_kind: what was shared (a selfie, a photo from the phone, or a ready-made design). Empty on every older row,
--    and until Phase A3 starts sending it. Grants and RLS are the table's own and don't change.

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
    'snatchphrase',
    'prize'
  ));

alter table public.story_share_events
  add column if not exists picture_kind text;

alter table public.story_share_events
  drop constraint if exists story_share_events_picture_kind_valid;

alter table public.story_share_events
  add constraint story_share_events_picture_kind_valid
  check (picture_kind is null or picture_kind in ('selfie', 'photo', 'design'));
