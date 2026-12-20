-- D131 (docs/crowd-sourced-pace-and-clarity-plan.md Phase 1): a survey question switched off (`crowd_survey_questions.ask
-- = false`) is never a game round, from the next game or night on, and switching it back on restores the round. A round
-- whose question was deleted (D112), or never was a survey question, still plays.
--
-- The one rule is the view below. Both pools read it instead of `crowd_sourced_boards where active`; each function is
-- otherwise copied exactly from its only definition (20261130132017_crowd_sourced_games.sql,
-- 20261201150000_crowd_sourced_nights.sql). Signatures don't change, so the live code works before and after.
-- The lookup is the survey table's primary key: one index probe per active board (~44) per game start.
--
-- Undo: create or replace both functions from those two files again, then drop view public.crowd_sourced_playable_boards.

create view public.crowd_sourced_playable_boards
with (security_invoker = true) as
  select b.*
  from public.crowd_sourced_boards b
  where b.active and not exists (select 1 from public.crowd_survey_questions q where q.id = b.id and not q.ask);

-- Hidden answers: the server only.
revoke all on table public.crowd_sourced_playable_boards from public, anon, authenticated;
grant select on table public.crowd_sourced_playable_boards to service_role;

create or replace function public.crowd_sourced_start_data(p_game_id uuid, p_days integer)
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
  with players as (
    select u.id, u.account_id
    from crowd_sourced_seats s join users u on u.id = s.user_id
    where s.game_id = p_game_id
  ), profiles as (
    select p.id from players p
    union
    select u.id from users u join players p on p.account_id = u.account_id
  ), seen as (
    select b.board_id, max(crowd_sourced_ms(coalesce(g.ended_at, g.updated_at))) as at_ms
    from profiles p
    join crowd_sourced_seats s on s.user_id = p.id
    join crowd_sourced_games g on g.id = s.game_id
      and g.id <> p_game_id
      and g.started_at > clock_timestamp() - make_interval(days => p_days)
    cross join lateral unnest(g.board_ids) as b(board_id)
    group by b.board_id
  )
  select jsonb_build_object(
    'boards', (select coalesce(jsonb_agg(jsonb_build_object(
        'id', b.id, 'question', b.question, 'style', b.style, 'topic', b.topic, 'people', b.people, 'answers', b.answers
      ) order by b.id), '[]'::jsonb) from crowd_sourced_playable_boards b),
    'last_seen', (select coalesce(jsonb_object_agg(s.board_id, s.at_ms), '{}'::jsonb) from seen s)
  );
$$;

create or replace function public.crowd_sourced_night_boards(p_night_id uuid, p_tables jsonb, p_days integer)
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
  with players as (
    select t.n, u.id, u.account_id
    from jsonb_array_elements(p_tables) with ordinality as t(members, n)
    cross join lateral jsonb_array_elements_text(t.members) as x(member_id)
    join crowd_sourced_night_members m on m.night_id = p_night_id and m.member_id = x.member_id
    join users u on u.id = m.user_id
  ), profiles as (
    select p.n, p.id from players p
    union
    select p.n, u.id from users u join players p on p.account_id = u.account_id
  ), seen as (
    select p.n, b.board_id, max(crowd_sourced_ms(coalesce(g.ended_at, g.updated_at))) as at_ms
    from profiles p
    join crowd_sourced_seats s on s.user_id = p.id
    join crowd_sourced_games g on g.id = s.game_id and g.started_at > clock_timestamp() - make_interval(days => p_days)
    cross join lateral unnest(g.board_ids) as b(board_id)
    group by p.n, b.board_id
  )
  select jsonb_build_object(
    'boards', (select coalesce(jsonb_agg(jsonb_build_object(
        'id', b.id, 'question', b.question, 'style', b.style, 'topic', b.topic, 'people', b.people, 'answers', b.answers
      ) order by b.id), '[]'::jsonb) from crowd_sourced_playable_boards b),
    'last_seen', (
      select coalesce(jsonb_agg(
        (select coalesce(jsonb_object_agg(s.board_id, s.at_ms), '{}'::jsonb) from seen s where s.n = t.n) order by t.n), '[]'::jsonb)
      from jsonb_array_elements(p_tables) with ordinality as t(members, n)),
    'shown', (
      select coalesce(jsonb_agg(distinct b.board_id), '[]'::jsonb)
      from crowd_sourced_night_games ng
      join crowd_sourced_games g on g.id = ng.game_id
      cross join lateral unnest(g.board_ids) as b(board_id)
      where ng.night_id = p_night_id)
  );
$$;

-- `create or replace` keeps a function's grants; repeated so this file stands on its own.
revoke all on function public.crowd_sourced_start_data(uuid, integer) from public, anon, authenticated;
revoke all on function public.crowd_sourced_night_boards(uuid, jsonb, integer) from public, anon, authenticated;
grant execute on function public.crowd_sourced_start_data(uuid, integer) to service_role;
grant execute on function public.crowd_sourced_night_boards(uuid, jsonb, integer) to service_role;
