-- Crowd Sourced: players may listen to a game's private channel, and only the server may send
-- (docs/crowd-sourced-plan.md §7 and Phase 4).
--
-- A public Realtime channel lets any visitor send, so a player could forge the game. A private channel is closed until
-- a policy on realtime.messages opens it: this one opens listening only, only to broadcasts, and only on Crowd Sourced
-- names. There is deliberately no insert policy, so no browser can send or track presence. The server sends with
-- service_role, which RLS doesn't apply to.
--
-- The name is the key: it ends in 18 random bytes the API gives to that game's players, or that team's. Matching the
-- whole shape (not a prefix) means a name with a wildcard in it can't be joined.
--
-- Every other game uses public channels, which never consult this table. Proof with real clients:
--   node --env-file=.env.local scripts/test-crowd-sourced-channels.cjs

drop policy if exists "crowd_sourced_listen" on realtime.messages;
create policy "crowd_sourced_listen"
  on realtime.messages
  for select
  to anon, authenticated
  using (
    extension = 'broadcast'
    and (select realtime.topic()) ~ '^crowd-sourced:(game|team):[A-Za-z0-9_-]{24}$'
  );
