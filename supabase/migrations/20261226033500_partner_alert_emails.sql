-- Partner Dashboard Alerts (docs/partner-dashboard-cleanup-plan.md Phase 9): which alerts to email, and to whom.
--
-- partner_alert_emails_claim() stamps `emailed_at` on every unsent prize-won, payment-failed and access-ending alert of the
-- last hour, then returns one row per partner to email: everyone linked to the venue who has alert emails on.
--
-- NEVER TWICE: the stamp is written BEFORE anything is sent, and an alert is stamped whether or not anybody wants the
-- email. So two runs at once can't both send it, turning emails on never sends old ones, and an email that fails is not
-- tried again (the alert is still in the bell). Called every five minutes by lib/partnerAlerts/alertEmails.ts.
--
-- Undo: drop the function and the index. Nothing else uses them.

set local lock_timeout = '5s';

create index partner_alerts_to_email_idx on public.partner_alerts (created_at)
  where emailed_at is null and kind in ('prize_won', 'payment_failed', 'access_ending');

create function public.partner_alert_emails_claim()
returns table (owner_id uuid, email text, venue_ids text[], alert_ids uuid[])
language sql
volatile
set search_path = public
as $$
  with claimed as (
    update partner_alerts a
    set emailed_at = clock_timestamp()
    where a.emailed_at is null
      and a.kind in ('prize_won', 'payment_failed', 'access_ending')
      and a.created_at > now() - interval '1 hour'
    returning a.id, a.venue_id
  )
  select o.id, o.email,
    -- All the partner's venues, not only these: an alert names its venue when they have more than one (P13).
    array(select v.venue_id from venue_owner_venues v where v.owner_id = o.id order by v.venue_id),
    array_agg(c.id)
  from claimed c
  join venue_owner_venues l on l.venue_id = c.venue_id
  join venue_owners o on o.id = l.owner_id
  where o.alert_emails_enabled
  group by o.id, o.email;
$$;

revoke all on function public.partner_alert_emails_claim() from public, anon, authenticated;
grant execute on function public.partner_alert_emails_claim() to service_role;
