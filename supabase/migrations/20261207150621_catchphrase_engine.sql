-- Catchphrase engine (docs/catchphrase-plan.md Phase 2). Builds on 20261207144209_catchphrase.sql; both ship together in
-- Phase 7, so the bank is empty when this runs (the NOT NULL layout column below relies on that).
--
--   1. catchphrase_bank.layout     — the board (lib/catchphraseNormalize.ts buildLayout), written by the sync script, so
--                                    the database never has to re-derive a board from a phrase.
--   2. catchphrase_pick_bank       — the next puzzle for a venue: one not shown there in 30 days, else the one shown
--                                    there longest ago.
--   3. catchphrase_snapshot_at     — one venue's latest match, its puzzles (WITH their secrets), the winners' names and
--                                    the viewer's own attempts, as one JSON value. Server only: lib/catchphrasePublic.ts
--                                    is the only code that turns it into anything a phone or TV sees.
--   4. catchphrase_peek            — that snapshot, read only. For the TV, venue home and look-only polls (D1).
--   5. catchphrase_drive           — moves a venue's game along on the DATABASE's clock, at most one step per call, and
--                                    says which events this call (and only this call) should broadcast (D15).
--
-- Why the driver is SQL: every step is read-then-write, and the clock that decides a solve (now() in
-- catchphrase_submit_guess) must be the same clock that starts puzzles and reveals letters. One call per request also
-- keeps a kick to one database round trip. Concurrent drivers of one venue queue on a transaction-scoped advisory lock;
-- solves don't take it (they lock the puzzle row, which the driver also locks, briefly).
--
-- Lock order (no cycles): catchphrase_submit_guess takes users → puzzle; catchphrase_credit_points users → puzzle;
-- the driver takes advisory → puzzle and never locks users. Credit repair is therefore NOT done in here: the driver
-- only lists overdue solves, and lib/catchphrase.ts calls catchphrase_credit_points for each.
--
-- Timing constants mirror lib/catchphraseShared.ts and are pinned equal by tests/lib.catchphrase-engine.test.ts:
-- REVEAL_INTERVAL_MS 10 s, SOLVED_HOLD_MS 8 s, MATCH_STANDINGS_MS 30 s, PUZZLES_PER_MATCH 5, STALE_MATCH_MS 10 min,
-- NO_REPEAT_DAYS 30, MAX_LETTERS 20.
--
-- Additive only: one column (on an empty table), one CHECK, five functions. No data changes.

-- ── 1. Bank layout ───────────────────────────────────────────────────────────────────────────────────────────────

-- How many letter tiles a layout has (lib/catchphraseNormalize.ts layoutLetterCount), or -1 if it isn't a layout.
create function public.catchphrase_layout_letters(p_layout jsonb)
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

revoke all on function public.catchphrase_layout_letters(jsonb) from public, anon, authenticated;
grant execute on function public.catchphrase_layout_letters(jsonb) to service_role;

alter table public.catchphrase_bank add column layout jsonb not null;

alter table public.catchphrase_bank
  add constraint catchphrase_bank_layout_valid check (public.catchphrase_layout_letters(layout) = letter_count);

-- ── 2. Bank pick ─────────────────────────────────────────────────────────────────────────────────────────────────
-- A random active puzzle not shown at this venue in the last 30 days (NO_REPEAT_DAYS): one range read of the venue's
-- recent puzzles (catchphrase_puzzles_venue_started_idx), hashed against the bank. When the venue has seen them all,
-- the active puzzle it saw longest ago. Null only when the bank has no active puzzle.

create function public.catchphrase_pick_bank(p_venue_id text, p_now timestamptz)
returns uuid
language sql
volatile
set search_path = public
as $$
  select coalesce(
    (
      select b.id
      from catchphrase_bank b
      where b.status = 'active'
        and b.id not in (
          select p.bank_id
          from catchphrase_puzzles p
          where p.venue_id = p_venue_id
            and p.started_at > p_now - interval '30 days'
            and p.bank_id is not null
        )
      order by random()
      limit 1
    ),
    (
      select b.id
      from catchphrase_bank b
      left join (
        select p.bank_id, max(p.started_at) as last_at
        from catchphrase_puzzles p
        where p.venue_id = p_venue_id and p.bank_id is not null
        group by p.bank_id
      ) h on h.bank_id = b.id
      where b.status = 'active'
      order by h.last_at asc nulls first, random()
      limit 1
    )
  )
$$;

revoke all on function public.catchphrase_pick_bank(text, timestamptz) from public, anon, authenticated;
grant execute on function public.catchphrase_pick_bank(text, timestamptz) to service_role;

-- ── 3. Snapshot ──────────────────────────────────────────────────────────────────────────────────────────────────
-- Times are whole epoch milliseconds (floored), so TypeScript reads numbers, not timestamp strings.

create function public.catchphrase_epoch_ms(p_at timestamptz)
returns bigint
language sql
immutable
set search_path = public
as $$
  select floor(extract(epoch from p_at) * 1000)::bigint
$$;

revoke all on function public.catchphrase_epoch_ms(timestamptz) from public, anon, authenticated;
grant execute on function public.catchphrase_epoch_ms(timestamptz) to service_role;

-- The venue's most recent match (any status) and its puzzles in order. p_user_id may be null (the TV): then
-- viewer_attempt is always null. Holds answers: never return this to a client.
create function public.catchphrase_snapshot_at(p_venue_id text, p_user_id uuid, p_now timestamptz)
returns jsonb
language sql
stable
set search_path = public
as $$
  with m as (
    select m.id, m.status, m.started_at, m.last_driven_at, m.completed_at
    from catchphrase_matches m
    where m.venue_id = p_venue_id
    order by m.started_at desc
    limit 1
  )
  select jsonb_build_object(
    'now_ms', catchphrase_epoch_ms(p_now),
    'match', (
      select jsonb_build_object(
        'id', m.id,
        'status', m.status,
        'started_at_ms', catchphrase_epoch_ms(m.started_at),
        'last_driven_at_ms', catchphrase_epoch_ms(m.last_driven_at),
        'completed_at_ms', catchphrase_epoch_ms(m.completed_at)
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
        'started_at_ms', catchphrase_epoch_ms(p.started_at),
        'ends_at_ms', catchphrase_epoch_ms(p.ends_at),
        'broadcast_step', p.broadcast_step,
        'status', p.status,
        'solved_at_ms', catchphrase_epoch_ms(p.solved_at),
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
      join catchphrase_puzzles p on p.match_id = m.id
      join catchphrase_puzzle_secrets s on s.puzzle_id = p.id
      left join users u on u.id = p.winner_user_id
      left join catchphrase_attempts a on a.puzzle_id = p.id and a.user_id = p_user_id
    ), '[]'::jsonb)
  )
$$;

revoke all on function public.catchphrase_snapshot_at(text, uuid, timestamptz) from public, anon, authenticated;
grant execute on function public.catchphrase_snapshot_at(text, uuid, timestamptz) to service_role;

-- ── 4. Peek ──────────────────────────────────────────────────────────────────────────────────────────────────────
-- Look only: never creates, starts, advances or broadcasts anything (D1). The TV and venue home use this.

create function public.catchphrase_peek(p_venue_id text, p_user_id uuid)
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
  select public.catchphrase_snapshot_at(p_venue_id, p_user_id, now())
$$;

revoke all on function public.catchphrase_peek(text, uuid) from public, anon, authenticated;
grant execute on function public.catchphrase_peek(text, uuid) to service_role;

-- ── 5. Drive ─────────────────────────────────────────────────────────────────────────────────────────────────────
-- Called only by the open game page (GET /api/catchphrase/state without peek, and POST /api/catchphrase/kick).
-- Only a player whose users.venue_id is p_venue_id drives; for anyone else (or a null p_user_id) it is a peek: the
-- snapshot with no events or repair, and nothing written.
-- p_shuffle is a crypto-random permutation of 0..19 from lib/catchphrase.ts; a new puzzle's reveal order is its
-- entries below the puzzle's letter count, in order (the relative order of a subset of a uniform permutation is
-- uniform). Returns the snapshot plus:
--   events — what THIS call changed, in order; lib/catchphrase.ts broadcasts each (no other caller will):
--     match_abandoned {match_id}    the active match went 10 min undriven; a fresh one starts (not broadcast)
--     match_started {match_id}      (not broadcast; puzzle_started follows)
--     puzzle_started {puzzle_id}
--     letters_revealed {puzzle_id, step}
--     puzzle_ended {puzzle_id}      the last letter's moment passed unsolved
--     match_complete {match_id}     puzzle 5's card is over; standings begin
--   repair — up to 5 solves at this venue still unpaid 30 s after the solve: [{puzzle_id, base_points}]
--   error  — 'not_found' (no such venue; nothing else returned) or 'empty_bank' (nothing to play; nothing started)
--
-- Lifecycle, all on now() (lib/catchphraseClock.ts derives the same phases for display):
--   no active match → start one (puzzle 1 starts now), unless the last match's card + standings are still up
--   open puzzle     → bump broadcast_step to the letters now due (letters_revealed, once per step)
--   past ends_at    → bump broadcast_step to letter_count (puzzle_ended, once); status stays 'open' until the card ends,
--                     so a guess that reached the database before ends_at but waited on the row lock is still judged
--                     by its own now() in catchphrase_submit_guess
--   card over       → mark it unsolved if it wasn't solved; start the next puzzle now, or after puzzle 5 complete the
--                     match (completed_at = when puzzle 5 closed) and, if the standings are also over, start a new one

create function public.catchphrase_drive(p_venue_id text, p_user_id uuid, p_shuffle integer[])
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
  v_match catchphrase_matches%rowtype;
  v_last catchphrase_matches%rowtype;
  v_puzzle catchphrase_puzzles%rowtype;
  v_bank catchphrase_bank%rowtype;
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
  if not public.catchphrase_is_reveal_order(p_shuffle, v_max_letters) then
    raise exception 'catchphrase_drive: p_shuffle must be a permutation of 0..%', v_max_letters - 1;
  end if;

  -- Driving is playing: only a player of this venue moves its room (the check catchphrase_submit_guess makes).
  -- Anyone else, and no player (the TV), gets the read-only snapshot, as catchphrase_peek would give.
  if p_user_id is null or not exists (select 1 from users u where u.id = p_user_id and u.venue_id = p_venue_id) then
    return public.catchphrase_snapshot_at(p_venue_id, p_user_id, v_now);
  end if;

  perform pg_advisory_xact_lock(hashtextextended('catchphrase:' || p_venue_id, 0));

  select * into v_match from catchphrase_matches m where m.venue_id = p_venue_id and m.status = 'active';

  -- Nobody has driven this room for 10 minutes: whatever was showing is long over. Close it and start fresh.
  if v_match.id is not null and v_match.last_driven_at < v_now - v_stale then
    update catchphrase_puzzles set status = 'unsolved'
    where match_id = v_match.id and status = 'open' and ends_at <= v_now;
    update catchphrase_matches set status = 'abandoned', completed_at = v_now where id = v_match.id;
    v_events := v_events || jsonb_build_object('type', 'match_abandoned', 'match_id', v_match.id);
    v_match := null;
  end if;

  if v_match.id is null then
    select * into v_last from catchphrase_matches m
    where m.venue_id = p_venue_id
    order by m.started_at desc
    limit 1;
    v_start_match := not (
      v_last.id is not null and v_last.status = 'complete' and v_now < v_last.completed_at + v_hold + v_standings
    );
  else
    update catchphrase_matches set last_driven_at = v_now
    where id = v_match.id and last_driven_at < v_now - v_touch;

    select * into v_puzzle from catchphrase_puzzles p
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
        -- lib/catchphraseClock.ts revealedCount; now < ends_at, so due < letter_count.
        v_due := least(
          v_puzzle.letter_count,
          greatest(0, floor(extract(epoch from (v_now - v_puzzle.started_at)) * 1000 / v_interval_ms)::integer)
        );
        if v_due > v_puzzle.broadcast_step then
          update catchphrase_puzzles set broadcast_step = v_due where id = v_puzzle.id;
          v_events := v_events || jsonb_build_object('type', 'letters_revealed', 'puzzle_id', v_puzzle.id, 'step', v_due);
        end if;
      else
        if v_puzzle.status = 'open' and v_puzzle.broadcast_step < v_puzzle.letter_count then
          update catchphrase_puzzles set broadcast_step = letter_count where id = v_puzzle.id;
          v_events := v_events || jsonb_build_object('type', 'puzzle_ended', 'puzzle_id', v_puzzle.id);
        end if;

        if v_now >= v_closed_at + v_hold then
          if v_puzzle.status = 'open' then
            update catchphrase_puzzles set status = 'unsolved' where id = v_puzzle.id;
          end if;
          if v_puzzle.puzzle_index < v_puzzles_per_match then
            v_next_index := v_puzzle.puzzle_index + 1;
          else
            update catchphrase_matches set status = 'complete', completed_at = v_closed_at where id = v_match.id;
            v_events := v_events || jsonb_build_object('type', 'match_complete', 'match_id', v_match.id);
            v_start_match := v_now >= v_closed_at + v_hold + v_standings;
            v_match := null;
          end if;
        end if;
      end if;
    end if;
  end if;

  if v_start_match or v_next_index is not null then
    v_bank_id := public.catchphrase_pick_bank(p_venue_id, v_now);
    if v_bank_id is null then
      return public.catchphrase_snapshot_at(p_venue_id, p_user_id, v_now)
        || jsonb_build_object('events', v_events, 'repair', '[]'::jsonb, 'error', 'empty_bank');
    end if;
    select * into v_bank from catchphrase_bank b where b.id = v_bank_id;

    if v_start_match then
      insert into catchphrase_matches (venue_id, started_at, last_driven_at)
      values (p_venue_id, v_now, v_now)
      returning * into v_match;
      v_events := v_events || jsonb_build_object('type', 'match_started', 'match_id', v_match.id);
      v_next_index := 1;
    end if;

    insert into catchphrase_puzzles (
      match_id, venue_id, puzzle_index, bank_id, category, layout, letter_count, started_at, ends_at
    )
    values (
      v_match.id, p_venue_id, v_next_index, v_bank.id, v_bank.category, v_bank.layout, v_bank.letter_count,
      v_now, v_now + v_bank.letter_count * v_interval
    )
    returning id into v_new_puzzle;

    insert into catchphrase_puzzle_secrets (puzzle_id, phrase, answer_normalized, reveal_order)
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
    from catchphrase_puzzles p
    where p.status = 'solved'
      and p.points_credited_at is null
      and p.venue_id = p_venue_id
      and p.solved_at < v_now - v_credit_overdue
    order by p.solved_at
    limit 5
  ) r;

  return public.catchphrase_snapshot_at(p_venue_id, p_user_id, v_now)
    || jsonb_build_object('events', v_events, 'repair', v_repair);
end;
$$;

revoke all on function public.catchphrase_drive(text, uuid, integer[]) from public, anon, authenticated;
grant execute on function public.catchphrase_drive(text, uuid, integer[]) to service_role;
