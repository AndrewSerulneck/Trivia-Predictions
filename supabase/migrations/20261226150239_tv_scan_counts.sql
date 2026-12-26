-- How often a TV's "Scan to pick" code is used (docs/tv-pickem-channel-plan.md Phase 4).
--
--   1. tv_scan_counts: one number per bar, day, game and step. No player, device or address.
--   2. count_tv_scan: adds one. Server only; its one caller is lib/tvScanCounts.ts.
--
-- Adds only. Undo: drop function public.count_tv_scan(text, text, text); drop table public.tv_scan_counts;

create table public.tv_scan_counts (
  venue_id text not null references public.venues (id) on delete cascade,
  -- The day in New York, so a bar's evening is one day.
  day date not null,
  -- The app's list (lib/gameScan.ts) decides the names; the check only keeps junk out.
  game text not null,
  step text not null,
  count integer not null default 0,
  primary key (venue_id, day, game, step),
  constraint tv_scan_counts_game_valid check (game ~ '^[a-z][a-z-]{0,31}$'),
  constraint tv_scan_counts_step_valid check (step in ('scan', 'get_app', 'play_now')),
  constraint tv_scan_counts_count_valid check (count >= 0)
);

alter table public.tv_scan_counts enable row level security;
alter table public.tv_scan_counts force row level security;
revoke all on table public.tv_scan_counts from anon, authenticated;
grant select, insert, update, delete on table public.tv_scan_counts to service_role;

create function public.count_tv_scan(p_venue_id text, p_game text, p_step text)
returns void
language sql
-- The caller's own rights (service_role), as claim_signup_attempt: a mistaken grant would still reach nothing.
security invoker
set search_path = public
as $$
  -- Only a real bar has a row to add to.
  insert into tv_scan_counts as c (venue_id, day, game, step, count)
  select v.id, (now() at time zone 'America/New_York')::date, p_game, p_step, 1
  from venues v
  where v.id = p_venue_id
  on conflict (venue_id, day, game, step) do update set count = c.count + 1;
$$;

revoke all on function public.count_tv_scan(text, text, text) from public, anon, authenticated;
grant execute on function public.count_tv_scan(text, text, text) to service_role;
