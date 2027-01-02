-- When each league's sports feed last answered (docs/tv-live-game-polish-plan.md, Phase CR1.3).
--
-- The venue TV says "No games to pick right now." only when every league has answered lately. due_at can't tell: a claim
-- and a feed that didn't answer move it ahead too. Null = not known to have answered, so the TV doesn't say it.
--
-- Additive: no default and no backfill. The code that is live names its columns, and claim_tv_sports_refresh never
-- touches this one. The table stays server-only and keeps its grants and RLS (20261122174439_tv_sports_snapshot.sql).
-- Written 2027-01-02. The version is earlier on purpose: 20261231204928, on another branch, goes in later and must stay last.
-- Undo: alter table public.tv_sports_refresh drop column answered_at;

alter table public.tv_sports_refresh add column if not exists answered_at timestamptz;
