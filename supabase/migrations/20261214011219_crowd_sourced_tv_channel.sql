-- Crowd Sourced: a bar's TV may listen to the game it shows, and only the server may send
-- (docs/crowd-sourced-tv-display-plan.md Phase 3, D3).
--
-- Every change to a game that is on TV is also sent to `crowd-sourced:tv:<key>`, the key worked out from the game's id
-- (lib/crowdSourced/server/tv.ts). It carries exactly what the TV's own read returns, which anybody can already read
-- from the venue screen, so listening needs no secret. Sending does: on a public channel any visitor could put words on
-- a bar's TV. So the channel is private, and this policy opens listening only, only to broadcasts, and only on that
-- shape. Like crowd_sourced_listen (20261130132019_crowd_sourced_realtime.sql), there is no insert policy, so no browser
-- can send or track presence; the server sends with service_role, which RLS doesn't apply to.
--
-- Undo: drop policy "crowd_sourced_tv_listen" on realtime.messages;  (the TV falls back to its 2 s poll)
-- Proof with real clients: node --env-file=.env.local scripts/test-crowd-sourced-channels.cjs

drop policy if exists "crowd_sourced_tv_listen" on realtime.messages;
create policy "crowd_sourced_tv_listen"
  on realtime.messages
  for select
  to anon, authenticated
  using (
    extension = 'broadcast'
    and (select realtime.topic()) ~ '^crowd-sourced:tv:[A-Za-z0-9_-]{24}$'
  );
