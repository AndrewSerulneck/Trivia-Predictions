-- Hightop Challenge TV: the nearby list for a connect code (docs/tv-remote-control-plan.md Phase 8, D22–D25).
--
-- Anyone who scans a TV's QR sends the phone's location; the server writes the venues players can see within 100 m
-- (names and ids only, nearest first, max 10) onto the TV's pairing row. The TV reads it on its existing status poll and
-- the remote picks one. The phone grants nothing (D23).
--
-- No new table, so no new grants: tv_device_pairings stays service_role only with RLS forced
-- (20261122114719_tv_device_pairings.sql). Rows still live at most 10 minutes.
--
-- Undo: alter table public.tv_device_pairings drop column nearby, drop column nearby_at, drop column nearby_scans;

alter table public.tv_device_pairings
  add column nearby jsonb null,
  add column nearby_at timestamptz null,
  -- Scans recorded for this code; lib/tvNearby.ts caps it (about 5) with a conditional update.
  add column nearby_scans smallint not null default 0,
  add constraint tv_device_pairings_nearby_is_array check (nearby is null or jsonb_typeof(nearby) = 'array'),
  add constraint tv_device_pairings_nearby_scans_range check (nearby_scans between 0 and 100);
