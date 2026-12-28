-- Automatic posting to a bar's Instagram and Facebook Page (docs/instagram-growth-plan.md Phase C3).
--
-- Adds:
--   1. social_autopost_rules: what a bar asked us to post, how often and when. The hourly job
--      (/api/cron/social-autopost) reads only the rules that are due.
--   2. social_posts: which rule and which game a post is for, a time after which it must not go out, when it was sent
--      to Meta, and a "skipped" status. The unique index is what stops a double post.
--   3. social_connections.reconnect_emailed_at: one email per broken connection.
--
-- Deploy order: this first, then the code. Everything is additive, so the code that is live now is not affected, but the new
-- code (Post now and Disconnect too, not only the job) reads and writes these columns.
--
-- Undo (nothing else depends on these):
--   drop index public.social_posts_one_per_occurrence, public.social_posts_rule;
--   delete from public.social_posts where status = 'skipped';
--   alter table public.social_posts drop constraint social_posts_status_check, add constraint social_posts_status_check
--     check (status in ('scheduled', 'uploading', 'publishing', 'processing', 'published', 'failed', 'cancelled'));
--   alter table public.social_posts drop column rule_id, drop column occurrence_key, drop column publish_sent_at,
--     drop column publish_before, drop column attempts;
--   alter table public.social_connections drop column reconnect_emailed_at;
--   drop table public.social_autopost_rules;

set local lock_timeout = '5s';

-- ── 1. The rules ─────────────────────────────────────────────────────────────────────────

create table public.social_autopost_rules (
  id uuid primary key default gen_random_uuid(),
  venue_id text not null references public.venues(id) on delete cascade,
  -- schedule = one scheduled game (schedule_id, in any of the three schedule tables); game = a game that is always open;
  -- whats_on = the list of what's on.
  subject text not null check (subject in ('schedule', 'game', 'whats_on')),
  schedule_id text,
  -- lib/promo/promoTemplates.ts PromoGameId.
  game text,
  cadence text not null check (cadence in ('every_game', 'weekly', 'monthly', 'daily_story')),
  timing text check (timing in ('day_before', 'game_day', 'both')),
  -- The hour to post, in the game's own time zone (the venue's, when there is no game).
  post_hour smallint not null check (post_hour between 0 and 23),
  -- 0 = Sunday. Only for a weekly post that no game gives a day.
  post_weekday smallint check (post_weekday between 0 and 6),
  formats text[] not null check (cardinality(formats) > 0 and formats <@ array['post', 'story']),
  providers text[] not null check (cardinality(providers) > 0 and providers <@ array['instagram', 'facebook']),
  show_prize boolean not null default true,
  -- mix = the three styles in turn.
  style text not null default 'mix' check (style in ('mix', 'full-photo', 'bold-color', 'house-card')),
  -- The Instagram account and Page ids the bar turned this on for. We never post to any other.
  account_ids text[] not null check (cardinality(account_ids) > 0),
  -- ended = its game is over or was deleted.
  status text not null default 'active' check (status in ('active', 'paused', 'ended')),
  pause_reason text check (pause_reason in ('partner', 'reconnect', 'not_connected', 'account_changed')),
  -- When the job looks at it next. Also the job's claim: a run moves it on before it does anything, and writes nothing if it
  -- has moved since. So every edit of a rule must set it to now().
  next_run_at timestamptz,
  last_style text,
  last_photo text,
  created_by_owner_id uuid references public.venue_owners(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint social_autopost_rules_subject check (
    case subject
      when 'schedule' then schedule_id is not null and game is not null
      when 'game' then schedule_id is null and game is not null
      else schedule_id is null and game is null
    end
  ),
  constraint social_autopost_rules_cadence check (
    (cadence <> 'every_game' or subject = 'schedule')
    and (timing is not null) = (subject = 'schedule' and cadence <> 'daily_story')
    and (post_weekday is not null) = (subject <> 'schedule' and cadence = 'weekly')
    and (cadence <> 'daily_story' or formats = array['story'])
  ),
  -- A Facebook Page takes no Stories from us.
  constraint social_autopost_rules_story_needs_instagram check ('post' = any(formats) or 'instagram' = any(providers)),
  constraint social_autopost_rules_active_has_next_run check (status <> 'active' or next_run_at is not null),
  constraint social_autopost_rules_paused_has_reason check ((status = 'paused') = (pause_reason is not null))
);

-- The hourly job's one read.
create index social_autopost_rules_due on public.social_autopost_rules (next_run_at) where status = 'active';
create index social_autopost_rules_venue on public.social_autopost_rules (venue_id);
-- Editing or deleting a game looks its rules up.
create index social_autopost_rules_schedule on public.social_autopost_rules (schedule_id) where schedule_id is not null;

alter table public.social_autopost_rules enable row level security;
alter table public.social_autopost_rules force row level security;
revoke all on table public.social_autopost_rules from anon, authenticated;
grant select, insert, update, delete on table public.social_autopost_rules to service_role;

-- ── 2. The posts ─────────────────────────────────────────────────────────────────────────

alter table public.social_posts
  add column rule_id uuid references public.social_autopost_rules(id) on delete set null,
  -- Which post of the rule's subject this is: "schedule:<id>:2027-01-07:day_before". Null on Post now.
  add column occurrence_key text,
  -- When the call Meta can't undo went out (media_publish, the Facebook photo, the Reel finish). Set in the write just
  -- before it, so null = it was never sent.
  add column publish_sent_at timestamptz,
  -- An automatic post is never sent from this time on: the game has started, or it is simply too late.
  add column publish_before timestamptz,
  add column attempts smallint not null default 1 check (attempts between 1 and 5),
  add constraint social_posts_rule_has_occurrence check (rule_id is null or occurrence_key is not null);

-- skipped = an automatic post we, or the bar, decided not to make; `error` says why.
alter table public.social_posts drop constraint social_posts_status_check;
alter table public.social_posts add constraint social_posts_status_check
  check (status in ('scheduled', 'uploading', 'publishing', 'processing', 'published', 'failed', 'cancelled', 'skipped'));

-- One post per game, account and format, whichever rule asks and however many runs overlap. By venue and not by rule, so
-- turning posting off and on again can't repeat one. Post now rows have no key, and nulls never clash.
create unique index social_posts_one_per_occurrence
  on public.social_posts (venue_id, occurrence_key, provider, format);

create index social_posts_rule on public.social_posts (rule_id) where rule_id is not null;

-- ── 3. One email per broken connection ───────────────────────────────────────────────────

-- Cleared when the bar connects again.
alter table public.social_connections add column reconnect_emailed_at timestamptz;
