-- Catchphrase: race-to-solve phrase game (docs/catchphrase-plan.md Phase 1, "Database").
--
--   1. catchphrase_bank            — the puzzle bank, synced from the PRIVATE writer repo. Holds answers: server only.
--   2. catchphrase_matches         — one match = 5 puzzles at one venue (room). One active match per venue.
--   3. catchphrase_puzzles         — public-safe puzzle state: layout, timing, winner. No answer, no reveal order.
--   4. catchphrase_puzzle_secrets  — the phrase, its normalized answer and the reveal order. Server only, and split from
--                                    the puzzle row so a careless `select *` on puzzles can't leak an answer.
--   5. catchphrase_attempts        — one guess per player per puzzle; its unique key IS the one-strike rule (D3).
--   6. catchphrase_submit_guess    — the only way a puzzle is solved. Row-locked, on the database's clock.
--   7. catchphrase_credit_points   — the only way a solve's points reach users.points. Pays once.
--   8. 'catchphrase' joins the game_sessions and challenge_campaigns game-type checks.
--
-- Every table: RLS on and forced, no policies, nothing granted to anon/authenticated (the browser never reads these;
-- lib/catchphrasePublic.ts builds every client payload). service_role gets what the server needs.
--
-- Timing (lib/catchphraseShared.ts REVEAL_INTERVAL_MS = 10 000): letter k (1-based) of a puzzle with L letters appears
-- at started_at + k × 10 s; the puzzle ends unsolved at ends_at = started_at + L × 10 s. The checks below hold ends_at
-- to that, so the engine can't store a timeline the solve RPC disagrees with.
--
-- Player deletion (delete_player_account, 20261008044524): catchphrase_attempts.user_id CASCADEs (the player's guesses
-- go). catchphrase_puzzles.winner_user_id is SET NULL on purpose — the puzzle is the room's shared record and stays
-- solved with its winner blanked ("keep the slot, lose the name", Andrew's 2026-10-08 rule for
-- challenge_cycle_winners); deleting it would break a live match's puzzle sequence. It holds nothing else personal.
-- tests/account-deletion-contract.test.ts records that handling. venue_id FKs cascade
-- (tests/lib.venue-fk-cascade-guard.test.ts). No auth.users FK.
--
-- Additive only: new tables and functions, and two widened CHECKs. No data changes.

-- ── 1. Bank ──────────────────────────────────────────────────────────────────────────────────────────────────────

create table public.catchphrase_bank (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  category text not null,
  phrase text not null,
  answer_normalized text not null,
  letter_count integer not null,
  word_count integer not null,
  status text not null default 'active',
  source text not null default 'writer-repo',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint catchphrase_bank_slug_valid check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and char_length(slug) <= 80),
  constraint catchphrase_bank_status_valid check (status in ('active', 'retired')),
  -- MIN_LETTERS..MAX_LETTERS and MAX_WORDS in lib/catchphraseShared.ts.
  constraint catchphrase_bank_letters_valid check (letter_count between 8 and 20),
  constraint catchphrase_bank_words_valid check (word_count between 1 and 5),
  constraint catchphrase_bank_answer_valid
    check (answer_normalized ~ '^[A-Z]+$' and char_length(answer_normalized) = letter_count)
);

-- Two live puzzles with the same answer are the same puzzle to a player.
create unique index catchphrase_bank_active_answer_key on public.catchphrase_bank (answer_normalized)
  where status = 'active';

alter table public.catchphrase_bank enable row level security;
alter table public.catchphrase_bank force row level security;
revoke all on table public.catchphrase_bank from anon, authenticated;
grant select, insert, update, delete on table public.catchphrase_bank to service_role;

-- ── 2. Matches ───────────────────────────────────────────────────────────────────────────────────────────────────

create table public.catchphrase_matches (
  id uuid primary key default gen_random_uuid(),
  venue_id text not null references public.venues (id) on delete cascade,
  status text not null default 'active',
  started_at timestamptz not null default now(),
  last_driven_at timestamptz not null default now(),
  completed_at timestamptz,
  constraint catchphrase_matches_status_valid check (status in ('active', 'complete', 'abandoned')),
  constraint catchphrase_matches_completed_when_done check ((status = 'active') = (completed_at is null))
);

-- One active match per venue: concurrent drivers that both try to open one can't both succeed.
create unique index catchphrase_matches_one_active_per_venue on public.catchphrase_matches (venue_id)
  where status = 'active';
create index catchphrase_matches_venue_started_idx on public.catchphrase_matches (venue_id, started_at desc);

alter table public.catchphrase_matches enable row level security;
alter table public.catchphrase_matches force row level security;
revoke all on table public.catchphrase_matches from anon, authenticated;
grant select, insert, update, delete on table public.catchphrase_matches to service_role;

-- ── 3. Puzzles (public-safe columns only) ────────────────────────────────────────────────────────────────────────

create table public.catchphrase_puzzles (
  id uuid primary key default gen_random_uuid(),
  match_id uuid not null references public.catchphrase_matches (id) on delete cascade,
  venue_id text not null references public.venues (id) on delete cascade,
  puzzle_index integer not null,
  bank_id uuid references public.catchphrase_bank (id) on delete set null,
  category text not null,
  -- lib/catchphraseNormalize.ts buildLayout: word lengths and punctuation, never a letter.
  layout jsonb not null,
  letter_count integer not null,
  started_at timestamptz not null,
  ends_at timestamptz not null,
  -- Highest reveal step already broadcast; the conditional bump decides which kick broadcasts (D15).
  broadcast_step integer not null default 0,
  status text not null default 'open',
  winner_user_id uuid references public.users (id) on delete set null,
  solved_at timestamptz,
  hidden_at_solve integer,
  base_points integer,
  points_awarded integer,
  points_credited_at timestamptz,
  created_at timestamptz not null default now(),
  constraint catchphrase_puzzles_match_index_key unique (match_id, puzzle_index),
  -- PUZZLES_PER_MATCH in lib/catchphraseShared.ts.
  constraint catchphrase_puzzles_index_valid check (puzzle_index between 1 and 5),
  constraint catchphrase_puzzles_letters_valid check (letter_count between 1 and 20),
  constraint catchphrase_puzzles_layout_valid check (jsonb_typeof(layout) = 'array'),
  -- REVEAL_INTERVAL_MS in lib/catchphraseShared.ts.
  constraint catchphrase_puzzles_ends_valid check (ends_at = started_at + letter_count * interval '10 seconds'),
  constraint catchphrase_puzzles_step_valid check (broadcast_step between 0 and letter_count),
  constraint catchphrase_puzzles_status_valid check (status in ('open', 'solved', 'unsolved')),
  -- A solve carries its clock and points; anything else carries none. The winner may later be blanked by deletion.
  constraint catchphrase_puzzles_solve_shape check (
    case when status = 'solved'
      then solved_at is not null and hidden_at_solve is not null and base_points is not null
      else winner_user_id is null and solved_at is null and hidden_at_solve is null and base_points is null
        and points_awarded is null and points_credited_at is null
    end
  ),
  constraint catchphrase_puzzles_hidden_valid check (hidden_at_solve is null or hidden_at_solve between 0 and letter_count),
  constraint catchphrase_puzzles_credit_shape check ((points_credited_at is null) = (points_awarded is null)),
  constraint catchphrase_puzzles_points_valid check (points_awarded is null or points_awarded between 0 and 1000)
);

-- The 30-day no-repeat read: one venue's recent puzzles.
create index catchphrase_puzzles_venue_started_idx on public.catchphrase_puzzles (venue_id, started_at desc)
  include (bank_id);
-- Credit repair: solved puzzles still unpaid.
create index catchphrase_puzzles_uncredited_idx on public.catchphrase_puzzles (solved_at)
  where status = 'solved' and points_credited_at is null;
-- The SET NULL on player deletion.
create index catchphrase_puzzles_winner_idx on public.catchphrase_puzzles (winner_user_id)
  where winner_user_id is not null;
-- The today / week / month / year leaderboards (lib/leaderboard.ts): one venue's solves in a time range.
create index catchphrase_puzzles_venue_solved_idx on public.catchphrase_puzzles (venue_id, solved_at)
  where status = 'solved';

alter table public.catchphrase_puzzles enable row level security;
alter table public.catchphrase_puzzles force row level security;
revoke all on table public.catchphrase_puzzles from anon, authenticated;
grant select, insert, update, delete on table public.catchphrase_puzzles to service_role;

-- ── 4. Secrets ───────────────────────────────────────────────────────────────────────────────────────────────────

-- True when p_order holds each of 0 .. p_len-1 exactly once. Used by the check below.
create function public.catchphrase_is_reveal_order(p_order integer[], p_len integer)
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

revoke all on function public.catchphrase_is_reveal_order(integer[], integer) from public, anon, authenticated;
grant execute on function public.catchphrase_is_reveal_order(integer[], integer) to service_role;

create table public.catchphrase_puzzle_secrets (
  puzzle_id uuid primary key references public.catchphrase_puzzles (id) on delete cascade,
  phrase text not null,
  answer_normalized text not null,
  -- reveal_order[k] (0-based) is the letter position revealed at step k + 1.
  reveal_order integer[] not null,
  constraint catchphrase_puzzle_secrets_answer_valid check (answer_normalized ~ '^[A-Z]+$'),
  constraint catchphrase_puzzle_secrets_order_valid
    check (public.catchphrase_is_reveal_order(reveal_order, char_length(answer_normalized)))
);

alter table public.catchphrase_puzzle_secrets enable row level security;
alter table public.catchphrase_puzzle_secrets force row level security;
revoke all on table public.catchphrase_puzzle_secrets from anon, authenticated;
grant select, insert, update, delete on table public.catchphrase_puzzle_secrets to service_role;

-- ── 5. Attempts ──────────────────────────────────────────────────────────────────────────────────────────────────

create table public.catchphrase_attempts (
  id uuid primary key default gen_random_uuid(),
  puzzle_id uuid not null references public.catchphrase_puzzles (id) on delete cascade,
  user_id uuid not null references public.users (id) on delete cascade,
  venue_id text not null references public.venues (id) on delete cascade,
  guess_normalized text not null,
  is_correct boolean not null,
  created_at timestamptz not null default now(),
  -- One attempt per player per puzzle: the one-strike rule (D3).
  constraint catchphrase_attempts_one_per_player unique (puzzle_id, user_id),
  constraint catchphrase_attempts_guess_valid check (guess_normalized ~ '^[A-Z]+$')
);

create index catchphrase_attempts_user_idx on public.catchphrase_attempts (user_id);

alter table public.catchphrase_attempts enable row level security;
alter table public.catchphrase_attempts force row level security;
revoke all on table public.catchphrase_attempts from anon, authenticated;
grant select, insert, update, delete on table public.catchphrase_attempts to service_role;

-- ── 6. Solve ─────────────────────────────────────────────────────────────────────────────────────────────────────
-- p_guess_normalized is lib/catchphraseNormalize.ts normalizeGuess(guess). Returns {"outcome": …} plus:
--   solved          — this guess won: base_points, hidden_at_solve, solved_at.
--   wrong           — this guess was wrong; the player is out of this puzzle (D3).
--   (A player's later call gets their stored solved/wrong again with "repeat": true. Only the call WITHOUT repeat may
--   apply Prize campaign points, which are not idempotent; catchphrase_credit_points is.)
--   eliminated      — the player already guessed wrong on this puzzle; nothing recorded.
--   already_solved  — someone else won first: winner_user_id, winner_username (null if since deleted).
--   closed          — the puzzle ended unsolved (the last letter appeared). A late guess changes nothing: the
--                     driver marks it unsolved when its card is over.
--   not_started     — the puzzle's clock hasn't started (it is queued behind the previous puzzle's card).
--   invalid         — not A–Z, or the wrong number of letters. No strike: a full board is the client's job.
--   not_found       — no such puzzle or player at this venue.
-- Simultaneous guesses serialize on the puzzle row lock; the first to commit a right answer wins.

create function public.catchphrase_submit_guess(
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
  -- BASE_POINTS, POINTS_PER_HIDDEN (lib/catchphraseScoring.ts) and REVEAL_INTERVAL_MS (lib/catchphraseShared.ts).
  -- Pinned equal by tests/lib.catchphrase-shared.test.ts.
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
  from catchphrase_puzzles p
  where p.id = p_puzzle_id
  for update;
  if not found or v_puzzle.venue_id is distinct from p_venue_id then
    return jsonb_build_object('outcome', 'not_found');
  end if;

  -- A retry (same request after a timeout) gets what it got the first time; a second try gets no second strike.
  select a.guess_normalized, a.is_correct into v_attempt
  from catchphrase_attempts a
  where a.puzzle_id = p_puzzle_id and a.user_id = p_user_id;
  if found then
    if v_attempt.is_correct then
      return (
        select jsonb_build_object('outcome', 'solved', 'base_points', p.base_points,
          'hidden_at_solve', p.hidden_at_solve, 'solved_at', p.solved_at, 'repeat', true)
        from catchphrase_puzzles p where p.id = p_puzzle_id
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
  -- Answer only: catchphrase_drive ends the puzzle (and broadcasts puzzle_ended) on its own schedule.
  if v_now >= v_puzzle.ends_at then
    return jsonb_build_object('outcome', 'closed');
  end if;

  select s.answer_normalized into v_answer from catchphrase_puzzle_secrets s where s.puzzle_id = p_puzzle_id;
  if v_answer is null then
    raise exception 'catchphrase puzzle % has no secrets row', p_puzzle_id;
  end if;
  if char_length(p_guess_normalized) <> char_length(v_answer) then
    return jsonb_build_object('outcome', 'invalid');
  end if;

  if p_guess_normalized <> v_answer then
    insert into catchphrase_attempts (puzzle_id, user_id, venue_id, guess_normalized, is_correct)
    values (p_puzzle_id, p_user_id, p_venue_id, p_guess_normalized, false);
    return jsonb_build_object('outcome', 'wrong');
  end if;

  -- lib/catchphraseClock.ts revealedCount: floor(elapsed / interval), clamped to [0, L]. now < ends_at, so < L.
  v_revealed := least(
    v_puzzle.letter_count,
    greatest(0, floor(extract(epoch from (v_now - v_puzzle.started_at)) * 1000 / v_interval_ms)::integer)
  );
  v_hidden := v_puzzle.letter_count - v_revealed;
  v_points := v_base + v_per_hidden * v_hidden;

  insert into catchphrase_attempts (puzzle_id, user_id, venue_id, guess_normalized, is_correct)
  values (p_puzzle_id, p_user_id, p_venue_id, p_guess_normalized, true);

  update catchphrase_puzzles
  set status = 'solved', winner_user_id = p_user_id, solved_at = v_now, hidden_at_solve = v_hidden,
    base_points = v_points
  where id = p_puzzle_id;

  return jsonb_build_object('outcome', 'solved', 'base_points', v_points, 'hidden_at_solve', v_hidden,
    'solved_at', v_now);
end;
$$;

revoke all on function public.catchphrase_submit_guess(uuid, uuid, text, text) from public, anon, authenticated;
grant execute on function public.catchphrase_submit_guess(uuid, uuid, text, text) to service_role;

-- ── 7. Points ────────────────────────────────────────────────────────────────────────────────────────────────────
-- Pays a solved puzzle's winner p_final_points (base_points after any Prize campaign multiplier) once. Safe to call any
-- number of times, by anyone, at once. Returns {"outcome": …, "points": …}:
--   credited          — paid now.
--   already_credited  — paid before; points = what was paid.
--   no_winner         — the winner was deleted before payment; marked paid with 0 so repair stops.
--   not_solved        — the puzzle isn't solved.
--   not_found         — no such puzzle.

create function public.catchphrase_credit_points(p_puzzle_id uuid, p_final_points integer)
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
    raise exception 'catchphrase_credit_points: points must be 0..1000, got %', p_final_points;
  end if;

  select p.winner_user_id into v_winner from catchphrase_puzzles p where p.id = p_puzzle_id;
  if not found then
    return jsonb_build_object('outcome', 'not_found');
  end if;

  -- Player first, then puzzle (the order delete_player_account takes them in), so the two can't deadlock.
  if v_winner is not null then
    perform 1 from users u where u.id = v_winner for update;
  end if;

  select p.status, p.winner_user_id, p.points_awarded, p.points_credited_at into v_puzzle
  from catchphrase_puzzles p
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
    update catchphrase_puzzles set points_awarded = 0, points_credited_at = now() where id = p_puzzle_id;
    return jsonb_build_object('outcome', 'no_winner', 'points', 0);
  end if;

  update users set points = points + p_final_points where id = v_puzzle.winner_user_id;
  update catchphrase_puzzles set points_awarded = p_final_points, points_credited_at = now() where id = p_puzzle_id;
  return jsonb_build_object('outcome', 'credited', 'points', p_final_points);
end;
$$;

revoke all on function public.catchphrase_credit_points(uuid, integer) from public, anon, authenticated;
grant execute on function public.catchphrase_credit_points(uuid, integer) to service_role;

-- ── 8. Game-type checks ──────────────────────────────────────────────────────────────────────────────────────────
-- Each rebuilt with every value its last version allowed, plus 'catchphrase':
--   game_sessions_type_valid             ← 20261130233000_game_sessions_crowd_sourced.sql
--   challenge_campaigns_game_types_valid ← 20261201170000_crowd_sourced_night_prizes.sql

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
    'catchphrase'
  ));

alter table public.challenge_campaigns
  drop constraint if exists challenge_campaigns_game_types_valid;

alter table public.challenge_campaigns
  add constraint challenge_campaigns_game_types_valid
  check (
    array_length(game_types, 1) is null
    or game_types <@ array[
      'pickem', 'fantasy', 'trivia', 'bingo', 'speed-trivia', 'live-trivia', 'nfl-pickem', 'squares', 'bracket',
      'crowd-sourced', 'catchphrase'
    ]::text[]
  );
