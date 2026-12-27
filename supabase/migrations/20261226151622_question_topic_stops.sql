-- "Too much of this": topics the question writer must stop writing about, and what it should remember
-- (docs/question-topic-stop-plan.md Phase 1; D1-D7).
--
-- * question_topic_stops: one row per stopped topic, for both games, until Andrew removes it (removed_at).
-- * question_topic_stop: adds the stop and rejects the waiting questions it is given, in one transaction. The server
--   picks the ids with lib/question-variety/topics.cjs; this function decides which of them may be touched:
--     Live   pending_review -> reject, reason 'topic:<stop id>'
--     Speed  undecided waiting rows -> speed_trivia_quick_reject('quality'), mark note 'topic:<stop id>'
--   Never touched: anything kept or published; a Speed question Andrew kept that is queued for the overnight check or
--   needs a look (its status is still pending_review); a Speed -> Live conversion (D7). The one question he pressed the
--   button on (p_source_ref) is rejected even when it needs a look or is a conversion; a queued one never is.
--   The caller picks the new stop's id (p_id), so a press repeated because its reply was lost is recognised and Undo
--   still works (CR1 F7).
-- * question_topic_stop_undo: puts back only rows that still carry this stop's note, so a question decided again since
--   is left alone. question_topic_stop_remove lifts the stop and restores nothing.
-- * question_writer_memory: read only. What the writer's brief and the nightly need to know: stopped topics, Live
--   subjects waiting or kept, subjects Andrew rejected, and subjects the nightly threw out as repeats (30 days).
--
-- A plain Reject clears the note (speed_trivia_quick_reject; liveDecide in lib/liveTriviaReview.ts), so the note always
-- means "rejected by this stop". Those rows are left out of `rejected`: removing the stop must free the subject.
-- Lock order: the control row, the stop, then question rows (the admission RPCs' order).
-- No question content changes. Server only (service_role).

create table public.question_topic_stops (
  id uuid primary key, -- picked by the caller: question_topic_stop
  term text not null check (length(term) between 2 and 80),
  -- subjectKey(term) (lib/question-variety/map.cjs): lower case, no accents or punctuation, no leading "the".
  term_key text not null check (length(term_key) <= 120 and term_key ~ '^[a-z0-9]+( [a-z0-9]+)*$'),
  -- The question Andrew pressed the button on, when there was one.
  source_game text check (source_game in ('speed', 'live')),
  source_ref text check (length(source_ref) between 1 and 200),
  created_by text check (length(created_by) <= 120),
  created_at timestamptz not null default now(),
  removed_at timestamptz,
  check ((source_game is null) = (source_ref is null))
);
create unique index question_topic_stops_active on public.question_topic_stops (term_key) where removed_at is null;
alter table public.question_topic_stops enable row level security;
alter table public.question_topic_stops force row level security;
revoke all on table public.question_topic_stops from public, anon, authenticated;
-- The Stopped list reads it; every write goes through the functions below.
grant select on table public.question_topic_stops to service_role;

-- Returns {stop: {id, term, createdAt}, existed, live: [ids rejected], speed: [ids rejected]}. Stopping a topic that is
-- already stopped keeps that stop (existed = true), rejects whatever is waiting about it now and returns only those.
-- The same p_id again is the same press: existed = false, with everything the stop has rejected, before and now.
-- A p_id that another topic or a removed stop has is refused (duplicate key).
create function public.question_topic_stop(
  p_id uuid, p_term text, p_term_key text, p_live_ids uuid[], p_speed_ids uuid[], p_source_game text, p_source_ref text, p_actor text
) returns jsonb language plpgsql security definer set search_path = pg_catalog, public as $$
declare s public.question_topic_stops; v_live jsonb; v_speed uuid[]; v_done jsonb := '[]'::jsonb;
begin
  if p_id is null or p_term is null or p_term_key is null or p_live_ids is null or p_speed_ids is null
    or cardinality(p_live_ids) > 1000 or cardinality(p_speed_ids) > 1000 then
    raise exception 'invalid-topic-stop';
  end if;
  -- Held to the end: no Keep, admission or overnight settle can change a Speed row between the check and the reject.
  perform 1 from public.speed_trivia_control where singleton for update;

  insert into public.question_topic_stops as t (id, term, term_key, source_game, source_ref, created_by)
  values (p_id, p_term, p_term_key, p_source_game, p_source_ref, left(p_actor, 120))
  -- Changes nothing: it locks and returns the active stop.
  on conflict (term_key) where removed_at is null do update set term = t.term
  returning * into s;

  with rejected as (
    update public.question_candidates c set status = 'reject', reason = 'topic:' || s.id, decided_at = now()
    where c.id = any (p_live_ids) and c.game = 'live' and c.status = 'pending_review'
      and (not c.payload ? 'conversionOf' or (p_source_game = 'live' and c.id::text = p_source_ref))
    returning c.id
  )
  select coalesce(jsonb_agg(id order by id), '[]'::jsonb) into v_live from rejected;

  select coalesce(array_agg(q.id order by q.id), '{}') into v_speed
  from public.trivia_questions q
  left join public.speed_trivia_review_marks m on m.row_id = q.id
  where q.id = any (p_speed_ids) and q.question_pool = 'anytime_blitz' and q.answer_format = 'multiple_choice'
    and q.status = 'pending_review'
    and (m.decision is null or (m.outcome = 'needs_look' and p_source_game = 'speed' and q.id::text = p_source_ref));
  -- speed_trivia_quick_reject takes 1 to 200.
  for i in 1 .. ceil(cardinality(v_speed) / 200.0)::int loop
    v_done := v_done || (public.speed_trivia_quick_reject(v_speed[(i - 1) * 200 + 1 : i * 200], 'quality') -> 'rejected');
  end loop;
  update public.speed_trivia_review_marks set note = 'topic:' || s.id
  where row_id in (select value::uuid from jsonb_array_elements_text(v_done));

  if s.id = p_id then
    -- What undo would restore: a question decided again since no longer carries the note.
    select coalesce(jsonb_agg(c.id order by c.id), '[]'::jsonb) into v_live from public.question_candidates c
    where c.game = 'live' and c.status = 'reject' and c.reason = 'topic:' || p_id;
    select coalesce(jsonb_agg(m.row_id order by m.row_id), '[]'::jsonb) into v_done from public.speed_trivia_review_marks m
    where m.decision = 'reject' and m.note = 'topic:' || p_id;
  end if;

  return jsonb_build_object('stop', jsonb_build_object('id', s.id, 'term', s.term, 'createdAt', s.created_at),
    'existed', s.id <> p_id, 'live', v_live, 'speed', v_done);
end $$;

-- Undo one press of Stop. p_existed: the topic was already stopped before that press, so the stop stays.
-- Returns {live: [ids restored], speed: [ids restored], removed}.
create function public.question_topic_stop_undo(p_id uuid, p_live_ids uuid[], p_speed_ids uuid[], p_existed boolean)
returns jsonb language plpgsql security definer set search_path = pg_catalog, public as $$
declare v_live jsonb; v_speed jsonb := '[]'::jsonb; v_row uuid;
begin
  if p_id is null or p_live_ids is null or p_speed_ids is null or p_existed is null
    or cardinality(p_live_ids) > 1000 or cardinality(p_speed_ids) > 1000 then
    raise exception 'invalid-topic-stop';
  end if;
  perform 1 from public.speed_trivia_control where singleton for update;
  perform 1 from public.question_topic_stops where id = p_id for update;
  if not found then raise exception 'topic-stop-not-found'; end if;

  with restored as (
    update public.question_candidates c set status = 'pending_review', reason = null, decided_at = null
    where c.id = any (p_live_ids) and c.game = 'live' and c.status = 'reject' and c.reason = 'topic:' || p_id
    returning c.id
  )
  select coalesce(jsonb_agg(id order by id), '[]'::jsonb) into v_live from restored;

  for v_row in select m.row_id from public.speed_trivia_review_marks m
    where m.row_id = any (p_speed_ids) and m.decision = 'reject' and m.note = 'topic:' || p_id order by m.row_id
  loop
    begin
      perform public.speed_trivia_quick_undo(v_row);
      v_speed := v_speed || to_jsonb(v_row);
    exception when raise_exception or unique_violation then
      -- Changed since, or its wording is in use again: this one stays rejected, the rest still come back.
      null;
    end;
  end loop;

  if not p_existed then
    update public.question_topic_stops set removed_at = now() where id = p_id and removed_at is null;
  end if;
  return jsonb_build_object('live', v_live, 'speed', v_speed, 'removed', not p_existed);
end $$;

-- Remove from the Stopped list. The questions it rejected stay rejected. False = already removed.
create function public.question_topic_stop_remove(p_id uuid)
returns boolean language plpgsql security definer set search_path = pg_catalog, public as $$
begin
  if p_id is null then raise exception 'invalid-topic-stop'; end if;
  update public.question_topic_stops set removed_at = now() where id = p_id and removed_at is null;
  return found;
end $$;

-- One read per brief and one per nightly run. Returns {stops, waiting, rejected, tried}:
--   stops     [term]: active, newest first
--   waiting   [{subject, category, areaId, era, date}]: Live questions in review or kept, one per question. Empty for
--             Speed, whose waiting questions question_variety_stats already counts.
--   rejected  [{subject, category, date}]: Andrew's rejects in 30 days (D4). Not a question he kept that Publish refused
--             ('publish:'), and not one a topic stop rejected ('topic:').
--   tried     [{subject, category, date}]: subjects the nightly rejected in 30 days as a repeat, a possible repeat or
--             over the star cap (D6).
create function public.question_writer_memory(p_game text)
returns jsonb language plpgsql stable security definer set search_path = pg_catalog, public as $$
declare result jsonb; since timestamptz := now() - interval '30 days';
begin
  if p_game is null or p_game not in ('speed', 'live') then raise exception 'invalid-writer-memory'; end if;
  with rejects as (
    select c.tag->>'subjectKey' subject_key, c.tag->>'subject' subject, c.payload->>'category' category, c.decided_at
    from public.question_candidates c
    where p_game = 'live' and c.game = 'live' and c.status = 'reject' and c.decided_at > since
      and coalesce(c.reason, '') not like 'publish:%' and coalesce(c.reason, '') not like 'topic:%'
      and c.tag->>'subject' is not null
    union all
    select t.subject_key, t.subject, t.category, m.decided_at
    from public.speed_trivia_review_marks m
    join public.question_tags t on t.game = 'speed' and t.question_ref = m.row_id::text
    where p_game = 'speed' and m.decision = 'reject' and m.decided_at > since and coalesce(m.note, '') not like 'topic:%'
  ),
  tries as (
    select btrim(c.payload->>'subject') subject, c.payload->>'category' category, c.created_at
    from public.question_candidates c
    -- run_date: what the question_candidates_day index covers.
    where c.game = p_game and c.run_date >= (since at time zone 'utc')::date and c.status = 'rejected'
      and split_part(c.reason, ':', 1) in ('repeat', 'uncertain', 'star-cap')
      and length(btrim(c.payload->>'subject')) between 1 and 120
  )
  select jsonb_build_object(
    'stops', coalesce((select jsonb_agg(s.term order by s.created_at desc, s.id)
      from public.question_topic_stops s where s.removed_at is null), '[]'::jsonb),
    'waiting', coalesce((select jsonb_agg(jsonb_build_object('subject', c.tag->>'subject', 'category', c.payload->>'category',
        'areaId', c.tag->>'areaId', 'era', c.tag->>'era', 'date', c.created_at) order by c.created_at desc, c.id)
      from public.question_candidates c
      where p_game = 'live' and c.game = 'live' and c.status in ('pending_review', 'keep', 'publishing', 'pr_open')
        and c.tag->>'subject' is not null), '[]'::jsonb),
    'rejected', coalesce((select jsonb_agg(jsonb_build_object('subject', subject, 'category', category, 'date', latest)
        order by latest desc, subject)
      from (select min(subject) subject, category, max(decided_at) latest from rejects group by subject_key, category) r), '[]'::jsonb),
    'tried', coalesce((select jsonb_agg(jsonb_build_object('subject', subject, 'category', category, 'date', latest)
        order by latest desc, subject)
      from (select min(subject) subject, category, max(created_at) latest from tries group by lower(subject), category) t), '[]'::jsonb)
  ) into result;
  return result;
end $$;

revoke all on function public.question_topic_stop(uuid, text, text, uuid[], uuid[], text, text, text) from public, anon, authenticated;
revoke all on function public.question_topic_stop_undo(uuid, uuid[], uuid[], boolean) from public, anon, authenticated;
revoke all on function public.question_topic_stop_remove(uuid) from public, anon, authenticated;
revoke all on function public.question_writer_memory(text) from public, anon, authenticated;
grant execute on function public.question_topic_stop(uuid, text, text, uuid[], uuid[], text, text, text) to service_role;
grant execute on function public.question_topic_stop_undo(uuid, uuid[], uuid[], boolean) to service_role;
grant execute on function public.question_topic_stop_remove(uuid) to service_role;
grant execute on function public.question_writer_memory(text) to service_role;
