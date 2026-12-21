-- Rename Catchphrase → Snatchphrase in the database (docs/snatchphrase-rename-plan.md Phase 1).
--
-- Why: "Catchphrase" is a trademark (Andrew, 2026-12-21, decision D1: the new name everywhere). This migration renames
-- every database object and stored id; Phase 2 renames the code. The two 2026-12-07 migrations that created the game
-- (20261207144209_catchphrase.sql, 20261207150621_catchphrase_engine.sql) stay as they are: history is read-only.
--
--   1. Tables      catchphrase_{bank,matches,puzzles,puzzle_secrets,attempts} → snatchphrase_*. Rows, RLS (on and
--                  forced, no policies) and grants move with each table; both are re-stated below anyway.
--   2. Constraints and indexes named catchphrase_* → snatchphrase_* (every one the five tables carry, found by name).
--   3. Functions   all nine recreated as snatchphrase_*, bodies unchanged except for the new names (the advisory-lock
--                  key prefix is now 'snatchphrase:'). The two CHECKs that call a helper function are re-pointed at
--                  the new helper.
--   4. Old names kept working until the new code is live (D4, zero downtime). The site live today calls
--      catchphrase_drive / _peek / _submit_guess / _credit_points and reads catchphrase_puzzles (lib/leaderboard.ts);
--      the puzzle sync script reads and upserts catchphrase_bank. So those four functions become one-line wrappers
--      around the new ones, and those two names become plain views over the new tables. The internal helpers
--      (_is_reveal_order, _layout_letters, _epoch_ms, _pick_bank, _snapshot_at) are dropped: nothing outside the
--      database calls them.
--   5. Stored ids  game_sessions.game_type and challenge_campaigns.game_types 'catchphrase' → 'snatchphrase';
--                  challenge_campaigns.reward_definition_id 'catchphrase_challenge' → 'snatchphrase_challenge'. Until
--                  the new code ships, live code still writes the old values, so both CHECKs accept both ids.
--                  (Production before this migration: 2 game_sessions rows, 0 campaigns.) The analytics rollup
--                  history tables are not touched: they held no 'catchphrase' rows, and every refresh rebuilds their
--                  last 90 days from game_sessions.
--   6. A final check fails the whole migration if any catchphrase-named object is left besides those in step 4.
--
-- Cleanup C1 (≥ 2 days after the new code ships) drops the 4 wrappers and 2 views, re-runs the step-5 updates for rows
-- written in the meantime, and drops 'catchphrase' from both CHECKs.
--
-- Undo (before C1): drop the 9 snatchphrase_* functions and the 2 views; rename the tables, constraints and indexes back
-- (snatchphrase_* → catchphrase_*); recreate the 9 catchphrase_* functions from the two 2026-12-07 migrations; put the
-- step-5 ids back; restore both CHECKs to their 20261207144209 lists.
--
-- No data is copied (renames happen in place), nothing is deleted, and no grant is widened.

set local lock_timeout = '5s';

-- ── 1. Tables ────────────────────────────────────────────────────────────────────────────────────────────────────

alter table public.catchphrase_bank rename to snatchphrase_bank;
alter table public.catchphrase_matches rename to snatchphrase_matches;
alter table public.catchphrase_puzzles rename to snatchphrase_puzzles;
alter table public.catchphrase_puzzle_secrets rename to snatchphrase_puzzle_secrets;
alter table public.catchphrase_attempts rename to snatchphrase_attempts;

alter table public.snatchphrase_bank enable row level security;
alter table public.snatchphrase_bank force row level security;
revoke all on table public.snatchphrase_bank from public, anon, authenticated;
grant select, insert, update, delete on table public.snatchphrase_bank to service_role;

alter table public.snatchphrase_matches enable row level security;
alter table public.snatchphrase_matches force row level security;
revoke all on table public.snatchphrase_matches from public, anon, authenticated;
grant select, insert, update, delete on table public.snatchphrase_matches to service_role;

alter table public.snatchphrase_puzzles enable row level security;
alter table public.snatchphrase_puzzles force row level security;
revoke all on table public.snatchphrase_puzzles from public, anon, authenticated;
grant select, insert, update, delete on table public.snatchphrase_puzzles to service_role;

alter table public.snatchphrase_puzzle_secrets enable row level security;
alter table public.snatchphrase_puzzle_secrets force row level security;
revoke all on table public.snatchphrase_puzzle_secrets from public, anon, authenticated;
grant select, insert, update, delete on table public.snatchphrase_puzzle_secrets to service_role;

alter table public.snatchphrase_attempts enable row level security;
alter table public.snatchphrase_attempts force row level security;
revoke all on table public.snatchphrase_attempts from public, anon, authenticated;
grant select, insert, update, delete on table public.snatchphrase_attempts to service_role;

-- ── 2. Constraints and indexes ───────────────────────────────────────────────────────────────────────────────────
-- Found by name rather than listed, so the implicit ones (…_pkey, …_slug_key, …_fkey) and anything added outside a
-- migration are caught too. Renaming a primary-key or unique constraint renames its index; the second loop renames the
-- indexes left over. 'catchphrase' is 11 characters, so substr(name, 12) is the rest of the name ('_bank_pkey', …).

do $$
declare
  v_tables constant regclass[] := array[
    'public.snatchphrase_bank'::regclass,
    'public.snatchphrase_matches'::regclass,
    'public.snatchphrase_puzzles'::regclass,
    'public.snatchphrase_puzzle_secrets'::regclass,
    'public.snatchphrase_attempts'::regclass
  ];
  r record;
begin
  for r in
    select c.conrelid::regclass as tbl, c.conname::text as name
    from pg_constraint c
    where c.conrelid = any (v_tables) and c.conname like 'catchphrase\_%'
  loop
    execute format('alter table %s rename constraint %I to %I', r.tbl, r.name, 'snatchphrase' || substr(r.name, 12));
  end loop;

  for r in
    select i.indexrelid::regclass as idx, ic.relname::text as name
    from pg_index i
    join pg_class ic on ic.oid = i.indexrelid
    where i.indrelid = any (v_tables) and ic.relname like 'catchphrase\_%'
  loop
    execute format('alter index %s rename to %I', r.idx, 'snatchphrase' || substr(r.name, 12));
  end loop;
end;
$$;

-- ── 3. Functions under the new names ─────────────────────────────────────────────────────────────────────────────
-- Same bodies, attributes and grants as 20261207144209 / 20261207150621 (which also carry each one's full comment),
-- with every name changed. Helpers first: a SQL function's body is checked when it is created.

create function public.snatchphrase_is_reveal_order(p_order integer[], p_len integer)
returns boolean
language sql
immutable
set search_path = public
as $$
  select p_order is not null
    and p_len is not null
    and cardinality(p_order) = p_len
    and coalesce(array_ndims(p_order), 1) = 1
    and (select count(distinct x) = p_len and coalesce(min(x), 0) = 0 and coalesce(max(x), -1) = p_len - 1
         from unnest(p_order) as x)
$$;

revoke all on function public.snatchphrase_is_reveal_order(integer[], integer) from public, anon, authenticated;
grant execute on function public.snatchphrase_is_reveal_order(integer[], integer) to service_role;

create function public.snatchphrase_layout_letters(p_layout jsonb)
returns integer
language sql
immutable
set search_path = public
as $$
  select case
    when p_layout is null or jsonb_typeof(p_layout) <> 'array' then -1
    when exists (
      select 1 from jsonb_array_elements(p_layout) w
      where jsonb_typeof(w) <> 'object' or jsonb_typeof(w -> 'word') is distinct from 'array'
    ) then -1
    else (
      select count(*)::integer
      from jsonb_array_elements(p_layout) w
      cross join lateral jsonb_array_elements(w -> 'word') c
      where c ->> 'kind' = 'letter'
    )
  end
$$;

revoke all on function public.snatchphrase_layout_letters(jsonb) from public, anon, authenticated;
grant execute on function public.snatchphrase_layout_letters(jsonb) to service_role;

create function public.snatchphrase_epoch_ms(p_at timestamptz)
returns bigint
language sql
immutable
set search_path = public
as $$
  select floor(extract(epoch from p_at) * 1000)::bigint
$$;

revoke all on function public.snatchphrase_epoch_ms(timestamptz) from public, anon, authenticated;
grant execute on function public.snatchphrase_epoch_ms(timestamptz) to service_role;

create function public.snatchphrase_pick_bank(p_venue_id text, p_now timestamptz)
returns uuid
language sql
volatile
set search_path = public
as $$
  select coalesce(
    (
      select b.id
      from snatchphrase_bank b
      where b.status = 'active'
        and b.id not in (
          select p.bank_id
          from snatchphrase_puzzles p
          where p.venue_id = p_venue_id
            and p.started_at > p_now - interval '30 days'
            and p.bank_id is not null
        )
      order by random()
      limit 1
    ),
    (
      select b.id
      from snatchphrase_bank b
      left join (
        select p.bank_id, max(p.started_at) as last_at
        from snatchphrase_puzzles p
        where p.venue_id = p_venue_id and p.bank_id is not null
        group by p.bank_id
      ) h on h.bank_id = b.id
      where b.status = 'active'
      order by h.last_at asc nulls first, random()
      limit 1
    )
  )
$$;

revoke all on function public.snatchphrase_pick_bank(text, timestamptz) from public, anon, authenticated;
grant execute on function public.snatchphrase_pick_bank(text, timestamptz) to service_role;

create function public.snatchphrase_snapshot_at(p_venue_id text, p_user_id uuid, p_now timestamptz)
returns jsonb
language sql
stable
set search_path = public
as $$
  with m as (
    select m.id, m.status, m.started_at, m.last_driven_at, m.completed_at
    from snatchphrase_matches m
    where m.venue_id = p_venue_id
    order by m.started_at desc
    limit 1
  )
  select jsonb_build_object(
    'now_ms', snatchphrase_epoch_ms(p_now),
    'match', (
      select jsonb_build_object(
        'id', m.id,
        'status', m.status,
        'started_at_ms', snatchphrase_epoch_ms(m.started_at),
        'last_driven_at_ms', snatchphrase_epoch_ms(m.last_driven_at),
        'completed_at_ms', snatchphrase_epoch_ms(m.completed_at)
      )
      from m
    ),
    'puzzles', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', p.id,
        'puzzle_index', p.puzzle_index,
        'category', p.category,
        'layout', p.layout,
        'letter_count', p.letter_count,
        'started_at_ms', snatchphrase_epoch_ms(p.started_at),
        'ends_at_ms', snatchphrase_epoch_ms(p.ends_at),
        'broadcast_step', p.broadcast_step,
        'status', p.status,
        'solved_at_ms', snatchphrase_epoch_ms(p.solved_at),
        'hidden_at_solve', p.hidden_at_solve,
        'base_points', p.base_points,
        'points_awarded', p.points_awarded,
        'winner_user_id', p.winner_user_id,
        'winner_username', u.username,
        'phrase', s.phrase,
        'answer_normalized', s.answer_normalized,
        'reveal_order', to_jsonb(s.reveal_order),
        'viewer_attempt', a.is_correct
      ) order by p.puzzle_index)
      from m
      join snatchphrase_puzzles p on p.match_id = m.id
      join snatchphrase_puzzle_secrets s on s.puzzle_id = p.id
      left join users u on u.id = p.winner_user_id
      left join snatchphrase_attempts a on a.puzzle_id = p.id and a.user_id = p_user_id
    ), '[]'::jsonb)
  )
$$;

revoke all on function public.snatchphrase_snapshot_at(text, uuid, timestamptz) from public, anon, authenticated;
grant execute on function public.snatchphrase_snapshot_at(text, uuid, timestamptz) to service_role;

create function public.snatchphrase_peek(p_venue_id text, p_user_id uuid)
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
  select public.snatchphrase_snapshot_at(p_venue_id, p_user_id, now())
$$;

revoke all on function public.snatchphrase_peek(text, uuid) from public, anon, authenticated;
grant execute on function public.snatchphrase_peek(text, uuid) to service_role;

create function public.snatchphrase_submit_guess(
  p_puzzle_id uuid,
  p_user_id uuid,
  p_venue_id text,
  p_guess_normalized text
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  -- BASE_POINTS, POINTS_PER_HIDDEN (lib/snatchphraseScoring.ts) and REVEAL_INTERVAL_MS (lib/snatchphraseShared.ts).
  -- Pinned equal by tests/lib.snatchphrase-shared.test.ts.
  v_base constant integer := 10;
  v_per_hidden constant integer := 1;
  v_interval_ms constant numeric := 10000;
  v_now timestamptz := now();
  v_user_venue text;
  v_puzzle record;
  v_answer text;
  v_attempt record;
  v_revealed integer;
  v_hidden integer;
  v_points integer;
begin
  if p_puzzle_id is null or p_user_id is null or p_venue_id is null then
    return jsonb_build_object('outcome', 'not_found');
  end if;
  if p_guess_normalized is null or p_guess_normalized !~ '^[A-Z]+$' then
    return jsonb_build_object('outcome', 'invalid');
  end if;

  -- Player first, then puzzle: the order delete_player_account takes them in (users, then the SET NULL on puzzles).
  select u.venue_id into v_user_venue from users u where u.id = p_user_id for key share;
  if not found or v_user_venue is distinct from p_venue_id then
    return jsonb_build_object('outcome', 'not_found');
  end if;

  select p.id, p.venue_id, p.status, p.letter_count, p.started_at, p.ends_at, p.winner_user_id
  into v_puzzle
  from snatchphrase_puzzles p
  where p.id = p_puzzle_id
  for update;
  if not found or v_puzzle.venue_id is distinct from p_venue_id then
    return jsonb_build_object('outcome', 'not_found');
  end if;

  -- A retry (same request after a timeout) gets what it got the first time; a second try gets no second strike.
  select a.guess_normalized, a.is_correct into v_attempt
  from snatchphrase_attempts a
  where a.puzzle_id = p_puzzle_id and a.user_id = p_user_id;
  if found then
    if v_attempt.is_correct then
      return (
        select jsonb_build_object('outcome', 'solved', 'base_points', p.base_points,
          'hidden_at_solve', p.hidden_at_solve, 'solved_at', p.solved_at, 'repeat', true)
        from snatchphrase_puzzles p where p.id = p_puzzle_id
      );
    end if;
    if v_attempt.guess_normalized = p_guess_normalized then
      return jsonb_build_object('outcome', 'wrong', 'repeat', true);
    end if;
    return jsonb_build_object('outcome', 'eliminated');
  end if;

  if v_puzzle.status = 'solved' then
    return jsonb_build_object(
      'outcome', 'already_solved',
      'winner_user_id', v_puzzle.winner_user_id,
      'winner_username', (select u.username from users u where u.id = v_puzzle.winner_user_id)
    );
  end if;
  if v_puzzle.status <> 'open' then
    return jsonb_build_object('outcome', 'closed');
  end if;
  if v_now < v_puzzle.started_at then
    return jsonb_build_object('outcome', 'not_started');
  end if;
  -- Answer only: snatchphrase_drive ends the puzzle (and broadcasts puzzle_ended) on its own schedule.
  if v_now >= v_puzzle.ends_at then
    return jsonb_build_object('outcome', 'closed');
  end if;

  select s.answer_normalized into v_answer from snatchphrase_puzzle_secrets s where s.puzzle_id = p_puzzle_id;
  if v_answer is null then
    raise exception 'snatchphrase puzzle % has no secrets row', p_puzzle_id;
  end if;
  if char_length(p_guess_normalized) <> char_length(v_answer) then
    return jsonb_build_object('outcome', 'invalid');
  end if;

  if p_guess_normalized <> v_answer then
    insert into snatchphrase_attempts (puzzle_id, user_id, venue_id, guess_normalized, is_correct)
    values (p_puzzle_id, p_user_id, p_venue_id, p_guess_normalized, false);
    return jsonb_build_object('outcome', 'wrong');
  end if;

  -- lib/snatchphraseClock.ts revealedCount: floor(elapsed / interval), clamped to [0, L]. now < ends_at, so < L.
  v_revealed := least(
    v_puzzle.letter_count,
    greatest(0, floor(extract(epoch from (v_now - v_puzzle.started_at)) * 1000 / v_interval_ms)::integer)
  );
  v_hidden := v_puzzle.letter_count - v_revealed;
  v_points := v_base + v_per_hidden * v_hidden;

  insert into snatchphrase_attempts (puzzle_id, user_id, venue_id, guess_normalized, is_correct)
  values (p_puzzle_id, p_user_id, p_venue_id, p_guess_normalized, true);

  update snatchphrase_puzzles
  set status = 'solved', winner_user_id = p_user_id, solved_at = v_now, hidden_at_solve = v_hidden,
    base_points = v_points
  where id = p_puzzle_id;

  return jsonb_build_object('outcome', 'solved', 'base_points', v_points, 'hidden_at_solve', v_hidden,
    'solved_at', v_now);
end;
$$;

revoke all on function public.snatchphrase_submit_guess(uuid, uuid, text, text) from public, anon, authenticated;
grant execute on function public.snatchphrase_submit_guess(uuid, uuid, text, text) to service_role;

create function public.snatchphrase_credit_points(p_puzzle_id uuid, p_final_points integer)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_winner uuid;
  v_puzzle record;
begin
  if p_final_points is null or p_final_points < 0 or p_final_points > 1000 then
    raise exception 'snatchphrase_credit_points: points must be 0..1000, got %', p_final_points;
  end if;

  select p.winner_user_id into v_winner from snatchphrase_puzzles p where p.id = p_puzzle_id;
  if not found then
    return jsonb_build_object('outcome', 'not_found');
  end if;

  -- Player first, then puzzle (the order delete_player_account takes them in), so the two can't deadlock.
  if v_winner is not null then
    perform 1 from users u where u.id = v_winner for update;
  end if;

  select p.status, p.winner_user_id, p.points_awarded, p.points_credited_at into v_puzzle
  from snatchphrase_puzzles p
  where p.id = p_puzzle_id
  for update;
  if not found then
    return jsonb_build_object('outcome', 'not_found');
  end if;
  if v_puzzle.status <> 'solved' then
    return jsonb_build_object('outcome', 'not_solved');
  end if;
  if v_puzzle.points_credited_at is not null then
    return jsonb_build_object('outcome', 'already_credited', 'points', v_puzzle.points_awarded);
  end if;

  -- The winner was deleted (SET NULL) between the two reads, or before this call.
  if v_puzzle.winner_user_id is null or v_puzzle.winner_user_id is distinct from v_winner then
    update snatchphrase_puzzles set points_awarded = 0, points_credited_at = now() where id = p_puzzle_id;
    return jsonb_build_object('outcome', 'no_winner', 'points', 0);
  end if;

  update users set points = points + p_final_points where id = v_puzzle.winner_user_id;
  update snatchphrase_puzzles set points_awarded = p_final_points, points_credited_at = now() where id = p_puzzle_id;
  return jsonb_build_object('outcome', 'credited', 'points', p_final_points);
end;
$$;

revoke all on function public.snatchphrase_credit_points(uuid, integer) from public, anon, authenticated;
grant execute on function public.snatchphrase_credit_points(uuid, integer) to service_role;

create function public.snatchphrase_drive(p_venue_id text, p_user_id uuid, p_shuffle integer[])
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_interval_ms constant numeric := 10000;
  v_interval constant interval := interval '10 seconds';
  v_hold constant interval := interval '8 seconds';
  v_standings constant interval := interval '30 seconds';
  v_stale constant interval := interval '10 minutes';
  -- last_driven_at is only rewritten when this much older, so most drives write nothing to the match.
  v_touch constant interval := interval '30 seconds';
  v_credit_overdue constant interval := interval '30 seconds';
  v_puzzles_per_match constant integer := 5;
  v_max_letters constant integer := 20;
  v_now timestamptz := now();
  v_match snatchphrase_matches%rowtype;
  v_last snatchphrase_matches%rowtype;
  v_puzzle snatchphrase_puzzles%rowtype;
  v_bank snatchphrase_bank%rowtype;
  v_bank_id uuid;
  v_closed_at timestamptz;
  v_due integer;
  v_next_index integer;
  v_start_match boolean := false;
  v_new_puzzle uuid;
  v_events jsonb := '[]'::jsonb;
  v_repair jsonb;
begin
  if p_venue_id is null or not exists (select 1 from venues v where v.id = p_venue_id) then
    return jsonb_build_object('error', 'not_found');
  end if;
  if not public.snatchphrase_is_reveal_order(p_shuffle, v_max_letters) then
    raise exception 'snatchphrase_drive: p_shuffle must be a permutation of 0..%', v_max_letters - 1;
  end if;

  -- Driving is playing: only a player of this venue moves its room (the check snatchphrase_submit_guess makes).
  -- Anyone else, and no player (the TV), gets the read-only snapshot, as snatchphrase_peek would give.
  if p_user_id is null or not exists (select 1 from users u where u.id = p_user_id and u.venue_id = p_venue_id) then
    return public.snatchphrase_snapshot_at(p_venue_id, p_user_id, v_now);
  end if;

  perform pg_advisory_xact_lock(hashtextextended('snatchphrase:' || p_venue_id, 0));

  select * into v_match from snatchphrase_matches m where m.venue_id = p_venue_id and m.status = 'active';

  -- Nobody has driven this room for 10 minutes: whatever was showing is long over. Close it and start fresh.
  if v_match.id is not null and v_match.last_driven_at < v_now - v_stale then
    update snatchphrase_puzzles set status = 'unsolved'
    where match_id = v_match.id and status = 'open' and ends_at <= v_now;
    update snatchphrase_matches set status = 'abandoned', completed_at = v_now where id = v_match.id;
    v_events := v_events || jsonb_build_object('type', 'match_abandoned', 'match_id', v_match.id);
    v_match := null;
  end if;

  if v_match.id is null then
    select * into v_last from snatchphrase_matches m
    where m.venue_id = p_venue_id
    order by m.started_at desc
    limit 1;
    v_start_match := not (
      v_last.id is not null and v_last.status = 'complete' and v_now < v_last.completed_at + v_hold + v_standings
    );
  else
    update snatchphrase_matches set last_driven_at = v_now
    where id = v_match.id and last_driven_at < v_now - v_touch;

    select * into v_puzzle from snatchphrase_puzzles p
    where p.match_id = v_match.id
    order by p.puzzle_index desc
    limit 1
    for update;

    if v_puzzle.id is null then
      -- A match is created with its first puzzle in one transaction, so this is only a guard.
      v_next_index := 1;
    else
      v_closed_at := case
        when v_puzzle.status = 'solved' then v_puzzle.solved_at
        when v_puzzle.status = 'unsolved' or v_now >= v_puzzle.ends_at then v_puzzle.ends_at
      end;

      if v_closed_at is null then
        -- lib/snatchphraseClock.ts revealedCount; now < ends_at, so due < letter_count.
        v_due := least(
          v_puzzle.letter_count,
          greatest(0, floor(extract(epoch from (v_now - v_puzzle.started_at)) * 1000 / v_interval_ms)::integer)
        );
        if v_due > v_puzzle.broadcast_step then
          update snatchphrase_puzzles set broadcast_step = v_due where id = v_puzzle.id;
          v_events := v_events || jsonb_build_object('type', 'letters_revealed', 'puzzle_id', v_puzzle.id, 'step', v_due);
        end if;
      else
        if v_puzzle.status = 'open' and v_puzzle.broadcast_step < v_puzzle.letter_count then
          update snatchphrase_puzzles set broadcast_step = letter_count where id = v_puzzle.id;
          v_events := v_events || jsonb_build_object('type', 'puzzle_ended', 'puzzle_id', v_puzzle.id);
        end if;

        if v_now >= v_closed_at + v_hold then
          if v_puzzle.status = 'open' then
            update snatchphrase_puzzles set status = 'unsolved' where id = v_puzzle.id;
          end if;
          if v_puzzle.puzzle_index < v_puzzles_per_match then
            v_next_index := v_puzzle.puzzle_index + 1;
          else
            update snatchphrase_matches set status = 'complete', completed_at = v_closed_at where id = v_match.id;
            v_events := v_events || jsonb_build_object('type', 'match_complete', 'match_id', v_match.id);
            v_start_match := v_now >= v_closed_at + v_hold + v_standings;
            v_match := null;
          end if;
        end if;
      end if;
    end if;
  end if;

  if v_start_match or v_next_index is not null then
    v_bank_id := public.snatchphrase_pick_bank(p_venue_id, v_now);
    if v_bank_id is null then
      return public.snatchphrase_snapshot_at(p_venue_id, p_user_id, v_now)
        || jsonb_build_object('events', v_events, 'repair', '[]'::jsonb, 'error', 'empty_bank');
    end if;
    select * into v_bank from snatchphrase_bank b where b.id = v_bank_id;

    if v_start_match then
      insert into snatchphrase_matches (venue_id, started_at, last_driven_at)
      values (p_venue_id, v_now, v_now)
      returning * into v_match;
      v_events := v_events || jsonb_build_object('type', 'match_started', 'match_id', v_match.id);
      v_next_index := 1;
    end if;

    insert into snatchphrase_puzzles (
      match_id, venue_id, puzzle_index, bank_id, category, layout, letter_count, started_at, ends_at
    )
    values (
      v_match.id, p_venue_id, v_next_index, v_bank.id, v_bank.category, v_bank.layout, v_bank.letter_count,
      v_now, v_now + v_bank.letter_count * v_interval
    )
    returning id into v_new_puzzle;

    insert into snatchphrase_puzzle_secrets (puzzle_id, phrase, answer_normalized, reveal_order)
    values (
      v_new_puzzle,
      v_bank.phrase,
      v_bank.answer_normalized,
      array(
        select t.x from unnest(p_shuffle) with ordinality as t(x, o)
        where t.x < v_bank.letter_count
        order by t.o
      )
    );
    v_events := v_events || jsonb_build_object('type', 'puzzle_started', 'puzzle_id', v_new_puzzle);
  end if;

  select coalesce(jsonb_agg(jsonb_build_object('puzzle_id', r.id, 'base_points', r.base_points)), '[]'::jsonb)
  into v_repair
  from (
    select p.id, p.base_points
    from snatchphrase_puzzles p
    where p.status = 'solved'
      and p.points_credited_at is null
      and p.venue_id = p_venue_id
      and p.solved_at < v_now - v_credit_overdue
    order by p.solved_at
    limit 5
  ) r;

  return public.snatchphrase_snapshot_at(p_venue_id, p_user_id, v_now)
    || jsonb_build_object('events', v_events, 'repair', v_repair);
end;
$$;

revoke all on function public.snatchphrase_drive(text, uuid, integer[]) from public, anon, authenticated;
grant execute on function public.snatchphrase_drive(text, uuid, integer[]) to service_role;

-- The two CHECKs that call a helper: re-pointed at the new helper (step 2 already renamed them).
alter table public.snatchphrase_puzzle_secrets
  drop constraint snatchphrase_puzzle_secrets_order_valid,
  add constraint snatchphrase_puzzle_secrets_order_valid
    check (public.snatchphrase_is_reveal_order(reveal_order, char_length(answer_normalized)));

alter table public.snatchphrase_bank
  drop constraint snatchphrase_bank_layout_valid,
  add constraint snatchphrase_bank_layout_valid check (public.snatchphrase_layout_letters(layout) = letter_count);

-- ── 4. Old names, kept working until Cleanup C1 ──────────────────────────────────────────────────────────────────
-- Same signatures (and parameter names) as before, so `create or replace` keeps every caller working. Each wrapper runs
-- as its caller (service_role, the only role allowed to call it or the function it wraps); the work, and the SECURITY
-- DEFINER, are the new function's.

create or replace function public.catchphrase_peek(p_venue_id text, p_user_id uuid)
returns jsonb
language sql
stable
security invoker
set search_path = public
as $$
  select public.snatchphrase_peek(p_venue_id, p_user_id)
$$;

revoke all on function public.catchphrase_peek(text, uuid) from public, anon, authenticated;
grant execute on function public.catchphrase_peek(text, uuid) to service_role;

create or replace function public.catchphrase_drive(p_venue_id text, p_user_id uuid, p_shuffle integer[])
returns jsonb
language sql
volatile
security invoker
set search_path = public
as $$
  select public.snatchphrase_drive(p_venue_id, p_user_id, p_shuffle)
$$;

revoke all on function public.catchphrase_drive(text, uuid, integer[]) from public, anon, authenticated;
grant execute on function public.catchphrase_drive(text, uuid, integer[]) to service_role;

create or replace function public.catchphrase_submit_guess(
  p_puzzle_id uuid,
  p_user_id uuid,
  p_venue_id text,
  p_guess_normalized text
)
returns jsonb
language sql
volatile
security invoker
set search_path = public
as $$
  select public.snatchphrase_submit_guess(p_puzzle_id, p_user_id, p_venue_id, p_guess_normalized)
$$;

revoke all on function public.catchphrase_submit_guess(uuid, uuid, text, text) from public, anon, authenticated;
grant execute on function public.catchphrase_submit_guess(uuid, uuid, text, text) to service_role;

create or replace function public.catchphrase_credit_points(p_puzzle_id uuid, p_final_points integer)
returns jsonb
language sql
volatile
security invoker
set search_path = public
as $$
  select public.snatchphrase_credit_points(p_puzzle_id, p_final_points)
$$;

revoke all on function public.catchphrase_credit_points(uuid, integer) from public, anon, authenticated;
grant execute on function public.catchphrase_credit_points(uuid, integer) to service_role;

-- Internal helpers: only the database called them, and it now calls the new ones.
drop function public.catchphrase_snapshot_at(text, uuid, timestamptz);
drop function public.catchphrase_pick_bank(text, timestamptz);
drop function public.catchphrase_epoch_ms(timestamptz);
drop function public.catchphrase_layout_letters(jsonb);
drop function public.catchphrase_is_reveal_order(integer[], integer);

-- Plain views (automatically updatable, so the sync script's upsert on slug still works). security_invoker: a view
-- reads the table as its caller, so the table's RLS and grants still decide. Server only, like the tables.
create view public.catchphrase_puzzles with (security_invoker = true) as
  select * from public.snatchphrase_puzzles;

revoke all on table public.catchphrase_puzzles from public, anon, authenticated;
grant select, insert, update, delete on table public.catchphrase_puzzles to service_role;

create view public.catchphrase_bank with (security_invoker = true) as
  select * from public.snatchphrase_bank;

revoke all on table public.catchphrase_bank from public, anon, authenticated;
grant select, insert, update, delete on table public.catchphrase_bank to service_role;

-- ── 5. Stored ids ────────────────────────────────────────────────────────────────────────────────────────────────
-- Each CHECK rebuilt with every value its last version (20261207144209_catchphrase.sql) allowed, plus 'snatchphrase'.
-- 'catchphrase' leaves in C1.

alter table public.game_sessions
  drop constraint if exists game_sessions_type_valid;

alter table public.game_sessions
  add constraint game_sessions_type_valid
  check (game_type in (
    'trivia',
    'bingo',
    'pickem',
    'fantasy',
    'speed-trivia',
    'live-trivia',
    'category-blitz',
    'nfl-pickem',
    'squares',
    'bracket',
    'crowd-sourced',
    'catchphrase',
    'snatchphrase'
  ));

alter table public.challenge_campaigns
  drop constraint if exists challenge_campaigns_game_types_valid;

alter table public.challenge_campaigns
  add constraint challenge_campaigns_game_types_valid
  check (
    array_length(game_types, 1) is null
    or game_types <@ array[
      'pickem', 'fantasy', 'trivia', 'bingo', 'speed-trivia', 'live-trivia', 'nfl-pickem', 'squares', 'bracket',
      'crowd-sourced', 'catchphrase', 'snatchphrase'
    ]::text[]
  );

update public.game_sessions set game_type = 'snatchphrase' where game_type = 'catchphrase';

update public.challenge_campaigns
set game_types = array_replace(game_types, 'catchphrase', 'snatchphrase')
where 'catchphrase' = any (game_types);

update public.challenge_campaigns
set reward_definition_id = 'snatchphrase_challenge'
where reward_definition_id = 'catchphrase_challenge';

-- ── 6. Nothing else is left under the old name ───────────────────────────────────────────────────────────────────

do $$
declare
  v_left text;
begin
  select string_agg(name, ', ' order by name) into v_left
  from (
    select c.relname::text as name
    from pg_class c
    where c.relnamespace = 'public'::regnamespace and c.relname like 'catchphrase%'
      and not (c.relkind = 'v' and c.relname in ('catchphrase_puzzles', 'catchphrase_bank'))
    union all
    select p.proname || '(' || pg_get_function_identity_arguments(p.oid) || ')'
    from pg_proc p
    where p.pronamespace = 'public'::regnamespace and p.proname like 'catchphrase%'
      and p.oid not in (
        'public.catchphrase_peek(text, uuid)'::regprocedure,
        'public.catchphrase_drive(text, uuid, integer[])'::regprocedure,
        'public.catchphrase_submit_guess(uuid, uuid, text, text)'::regprocedure,
        'public.catchphrase_credit_points(uuid, integer)'::regprocedure
      )
    union all
    select conname::text from pg_constraint where connamespace = 'public'::regnamespace and conname like 'catchphrase%'
    union all
    select polname::text from pg_policy where polname like 'catchphrase%'
    union all
    select tgname::text from pg_trigger where tgname like 'catchphrase%'
  ) s;
  if v_left is not null then
    raise exception 'snatchphrase rename: still named catchphrase: %', v_left;
  end if;
end;
$$;
