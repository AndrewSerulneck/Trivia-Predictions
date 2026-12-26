-- Partner Dashboard Alerts (docs/partner-dashboard-cleanup-plan.md Phase 7): what the bell lists.
--
--   1. partner_alerts: one row per thing a partner should hear about. Server only.
--   2. venue_owners.alerts_seen_at (the unread count) and alert_emails_enabled (used from Phase 9).
--   3. Two triggers: a new row in the winner ledger is a "prize won" alert, and a coupon's prize_redeemed_at is a "prize
--      redeemed" one. The award functions stay as they are, so any future one is covered too.
--   4. Account deletion takes the player's id out of contest alerts.
--   5. Three server-only functions: a page of alerts, the unread count, and "seen".
--
-- AN ALERT NEVER BLOCKS A PRIZE. Every trigger function here catches its own errors and raises only a warning. A new one
-- must do the same (tests/partner-alerts-sql.test.ts breaks the table and checks the award still commits).
--
-- Contests (kind contest_won) are written by lib/partnerAlerts/contestSweep.ts, never by a trigger. Nothing here loads old
-- wins: the bell starts empty (P15).
--
-- Undo: drop the triggers partner_alert_prize_won, partner_alert_prize_redeemed and partner_alert_forget_player, the six
-- functions, the table and the two columns. No other object uses them.

set local lock_timeout = '5s';

-- ── 1. The alerts ────────────────────────────────────────────────────────────────────────────────────────────────

create table public.partner_alerts (
  id uuid primary key default gen_random_uuid(),
  venue_id text not null references public.venues (id) on delete cascade,
  kind text not null,
  -- What the alert is about, so writing it twice makes one row.
  dedupe_key text not null,
  -- A withdrawn win takes its alert with it.
  cycle_winner_id uuid references public.challenge_cycle_winners (id) on delete cascade,
  redemption_id uuid references public.challenge_campaign_redemptions (id) on delete cascade,
  -- contest_won: {competition_id, game_key, winner_ids: [user id | null], team_names?: [text]}. Payments (Phase 9): amount, date.
  details jsonb not null default '{}'::jsonb,
  emailed_at timestamptz,
  created_at timestamptz not null default clock_timestamp(),
  constraint partner_alerts_dedupe_key_unique unique (dedupe_key),
  constraint partner_alerts_kind_valid check (kind in ('contest_won', 'prize_won', 'prize_redeemed', 'payment_failed', 'access_ending')),
  constraint partner_alerts_prize_won_has_winner check ((kind = 'prize_won') = (cycle_winner_id is not null)),
  constraint partner_alerts_prize_redeemed_has_coupon check ((kind = 'prize_redeemed') = (redemption_id is not null)),
  constraint partner_alerts_details_object check (jsonb_typeof(details) = 'object')
);

create index partner_alerts_venue_idx on public.partner_alerts (venue_id, created_at desc, id desc);
-- The cascades above.
create index partner_alerts_cycle_winner_idx on public.partner_alerts (cycle_winner_id) where cycle_winner_id is not null;
create index partner_alerts_redemption_idx on public.partner_alerts (redemption_id) where redemption_id is not null;

alter table public.partner_alerts enable row level security;
alter table public.partner_alerts force row level security;
revoke all on table public.partner_alerts from anon, authenticated;
grant select, insert, update, delete on table public.partner_alerts to service_role;

-- ── 2. What each partner has seen, and their emails switch ───────────────────────────────────────────────────────

alter table public.venue_owners
  add column alerts_seen_at timestamptz,
  add column alert_emails_enabled boolean not null default true;

-- ── 3. Prizes, won and redeemed ──────────────────────────────────────────────────────────────────────────────────

create function public.partner_alert_on_prize_won()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  -- A venue nobody manages has no bell.
  if exists (select 1 from venue_owner_venues o where o.venue_id = new.venue_id) then
    insert into partner_alerts (venue_id, kind, dedupe_key, cycle_winner_id)
    values (new.venue_id, 'prize_won', 'prize_won:' || new.id, new.id)
    on conflict (dedupe_key) do nothing;
  end if;
  return null;
exception when others then
  raise warning '[PartnerAlerts] prize-won-failed %: %', new.id, sqlerrm;
  return null;
end;
$$;

create trigger partner_alert_prize_won
  after insert on public.challenge_cycle_winners
  for each row execute function public.partner_alert_on_prize_won();

create function public.partner_alert_on_prize_redeemed()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.prize_redeemed_at is null then
    -- Given back (a register that didn't take it).
    delete from partner_alerts a where a.redemption_id = new.id;
  elsif old.prize_redeemed_at is null
    and exists (select 1 from venue_owner_venues o where o.venue_id = new.venue_id) then
    insert into partner_alerts (venue_id, kind, dedupe_key, redemption_id)
    values (new.venue_id, 'prize_redeemed', 'prize_redeemed:' || new.id, new.id)
    on conflict (dedupe_key) do nothing;
  end if;
  return null;
exception when others then
  raise warning '[PartnerAlerts] prize-redeemed-failed %: %', new.id, sqlerrm;
  return null;
end;
$$;

create trigger partner_alert_prize_redeemed
  after update of prize_redeemed_at on public.challenge_campaign_redemptions
  for each row
  when (old.prize_redeemed_at is distinct from new.prize_redeemed_at)
  execute function public.partner_alert_on_prize_redeemed();

-- ── 4. A deleted player leaves no id behind ──────────────────────────────────────────────────────────────────────
-- Prize alerts hold no player: they read the ledger, which delete_player_account blanks. A contest alert names its winners
-- by id, so the id becomes null here ("Deleted player").

create function public.partner_alert_on_player_deleted()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  update partner_alerts a
  set details = jsonb_set(a.details, '{winner_ids}', (
    select jsonb_agg(case when w.value = to_jsonb(old.id::text) then 'null'::jsonb else w.value end order by w.position)
    from jsonb_array_elements(a.details -> 'winner_ids') with ordinality w(value, position)
  ))
  where a.kind = 'contest_won' and a.details -> 'winner_ids' ? old.id::text;
  return null;
exception when others then
  raise warning '[PartnerAlerts] forget-player-failed: %', sqlerrm;
  return null;
end;
$$;

create trigger partner_alert_forget_player
  after delete on public.users
  for each row execute function public.partner_alert_on_player_deleted();

revoke all on function public.partner_alert_on_prize_won() from public, anon, authenticated;
revoke all on function public.partner_alert_on_prize_redeemed() from public, anon, authenticated;
revoke all on function public.partner_alert_on_player_deleted() from public, anon, authenticated;

-- ── 5. Reading ───────────────────────────────────────────────────────────────────────────────────────────────────
-- p_venue_ids is always the signed-in partner's own list (requireOwnerAuth). No player id is ever returned.

-- Newest first, strictly older than the cursor (p_before_at, p_before_id) when given. `prize` is the coupon as it was won;
-- without one (the player deleted their account) it is the reward's own.
create function public.partner_alerts_page(
  p_owner_id uuid, p_venue_ids text[], p_before_at timestamptz, p_before_id uuid, p_limit integer
)
returns table (
  id uuid,
  venue_id text,
  kind text,
  created_at timestamptz,
  is_new boolean,
  details jsonb,
  usernames text[],
  reward_name text,
  prize jsonb
)
language sql
stable
set search_path = public
as $$
  select
    a.id, a.venue_id, a.kind, a.created_at,
    a.created_at > coalesce((select o.alerts_seen_at from venue_owners o where o.id = p_owner_id), '-infinity'::timestamptz),
    a.details - 'winner_ids',
    case
      when a.kind = 'contest_won' then array(
        select u.username
        from jsonb_array_elements_text(coalesce(a.details -> 'winner_ids', '[]'::jsonb)) with ordinality w(user_id, position)
        left join users u on u.id = w.user_id::uuid
        order by w.position)
      when a.kind in ('prize_won', 'prize_redeemed') then
        array[(select u.username from users u where u.id = coalesce(win.winner_user_id, coupon.winner_user_id))]
      else '{}'::text[]
    end,
    coalesce(coupon.reward_name, c.name),
    case
      when coupon.id is not null then jsonb_build_object(
        'prize_type', coupon.prize_type, 'prize_kind', coupon.prize_kind,
        'prize_gift_certificate_amount', coupon.prize_gift_certificate_amount,
        'prize_menu_item', coupon.prize_menu_item, 'prize_menu_item_name', coupon.prize_menu_item_name,
        'prize_discount_kind', coupon.prize_discount_kind, 'prize_discount_value', coupon.prize_discount_value)
      when c.win_condition = 'ranked_places' then (
        select p from jsonb_array_elements(c.place_prizes) p where p ->> 'place' = win.place::text limit 1)
      when c.id is not null then jsonb_build_object(
        'prize_type', c.prize_type, 'prize_kind', c.prize_kind,
        'prize_gift_certificate_amount', c.prize_gift_certificate_amount,
        'prize_menu_item', c.prize_menu_item, 'prize_menu_item_name', c.prize_menu_item_name,
        'prize_discount_kind', c.prize_discount_kind, 'prize_discount_value', c.prize_discount_value)
    end
  from (
    select * from partner_alerts x
    where x.venue_id = any (p_venue_ids)
      and (p_before_at is null or (x.created_at, x.id) < (p_before_at, p_before_id))
    order by x.created_at desc, x.id desc
    limit least(greatest(p_limit, 1), 101)
  ) a
  left join challenge_cycle_winners win on win.id = a.cycle_winner_id
  left join challenge_campaign_redemptions coupon on coupon.id = coalesce(a.redemption_id, (
    select r.id from challenge_campaign_redemptions r
    where r.challenge_id = win.challenge_id and r.winner_user_id = win.winner_user_id and r.cycle_start = win.cycle_start))
  left join challenge_campaigns c on c.id = coalesce(win.challenge_id, coupon.challenge_id)
  order by a.created_at desc, a.id desc;
$$;

-- How many alerts this partner hasn't seen, up to 100 (the bell shows "9+").
create function public.partner_alerts_unread(p_owner_id uuid, p_venue_ids text[])
returns integer
language sql
stable
set search_path = public
as $$
  select count(*)::integer from (
    select 1 from partner_alerts a
    where a.venue_id = any (p_venue_ids)
      and a.created_at > coalesce((select o.alerts_seen_at from venue_owners o where o.id = p_owner_id), '-infinity'::timestamptz)
    limit 100
  ) unread;
$$;

-- Seen up to the newest alert the partner was shown. Never moves back, never past now.
create function public.partner_alerts_mark_seen(p_owner_id uuid, p_seen_at timestamptz)
returns void
language sql
set search_path = public
as $$
  update venue_owners o
  set alerts_seen_at = least(p_seen_at, clock_timestamp())
  where o.id = p_owner_id and (o.alerts_seen_at is null or o.alerts_seen_at < p_seen_at);
$$;

revoke all on function public.partner_alerts_page(uuid, text[], timestamptz, uuid, integer) from public, anon, authenticated;
revoke all on function public.partner_alerts_unread(uuid, text[]) from public, anon, authenticated;
revoke all on function public.partner_alerts_mark_seen(uuid, timestamptz) from public, anon, authenticated;
grant execute on function public.partner_alerts_page(uuid, text[], timestamptz, uuid, integer) to service_role;
grant execute on function public.partner_alerts_unread(uuid, text[]) to service_role;
grant execute on function public.partner_alerts_mark_seen(uuid, timestamptz) to service_role;
