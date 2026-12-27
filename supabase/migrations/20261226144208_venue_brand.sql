-- A bar's own logo, photos and color for the posts it shares (docs/instagram-growth-plan.md Phase B1).
--
--   1. venue_brand: at most one row per venue. Server only; lib/venueBrandStore.ts is its one reader and writer.
--   2. A storage bucket, venue-brand: anyone can open a file by its address, nobody but the server can add one. A partner's
--      browser uploads with a signed, single-file address the server hands out after checking the venue is theirs.
--
-- Files are <venue id>/logo-<uuid>.<ext> and <venue id>/photo-<uuid>.<ext>. A new picture is always a new name, so a file can
-- be cached for a year. Deleting a venue takes the row (cascade); lib/venueBrandStore.ts removes its files.
--
-- Not the TV's brand: that is venues.screen_brand_*.
--
-- Undo: drop table public.venue_brand; then empty and delete the venue-brand bucket in the Supabase dashboard.

set local lock_timeout = '5s';

create table public.venue_brand (
  venue_id text primary key references public.venues (id) on delete cascade,
  logo_path text,
  photo_paths text[] not null default '{}',
  color text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint venue_brand_logo_is_its_own check (starts_with(logo_path, venue_id || '/logo-')),
  constraint venue_brand_three_photos check (cardinality(photo_paths) <= 3 and array_position(photo_paths, null) is null),
  constraint venue_brand_color_format check (color ~ '^#[0-9a-f]{6}$')
);

alter table public.venue_brand enable row level security;
alter table public.venue_brand force row level security;
revoke all on table public.venue_brand from anon, authenticated;
grant select, insert, update, delete on table public.venue_brand to service_role;

-- 3 MB: a 1600 px photo is about 0.5 MB, a 512 px logo at most about 1 MB. No SVG: it can carry scripts.
-- No policy on storage.objects, so the browser roles can neither add, change, list nor delete.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('venue-brand', 'venue-brand', true, 3145728, array['image/png', 'image/jpeg', 'image/webp'])
on conflict (id) do update
  set public = true,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;
