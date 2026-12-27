import "server-only";
import { cleanTopic, matchesTopic } from "@/lib/question-variety/topics.cjs";
import { supabaseAdmin } from "@/lib/supabaseAdmin";
import type { TopicMatch, TopicStop, TopicStopGame, TopicStopResult } from "@/types/questionTopicStops";

// Stopped topics (docs/question-topic-stop-plan.md Phase 3). The server picks which waiting questions a stop rejects
// (topics.cjs); question_topic_stop (migration 20261226151622) decides which of those may be touched. Ids from the
// browser are only ever the clicked question, a new stop's own id and the ids a stop returned. Reads happen only when
// the box is used.

const PAGE = 1000; // PostgREST's row cap
const TAG_CHUNK = 100;
const MAX_IDS = 1000; // question_topic_stop's limit per game
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export class TopicStopError extends Error {
  constructor(message: string, public readonly status = 400) {
    super(message);
  }
}

const admin = () => {
  if (!supabaseAdmin) throw new TopicStopError("Supabase admin client is not configured.", 500);
  return supabaseAdmin;
};

const unavailable = () => new TopicStopError("Couldn't do that. Try again.", 503);

export const isTopicStopId = (value: unknown): value is string => typeof value === "string" && UUID.test(value);
export const isTopicStopIds = (value: unknown): value is string[] =>
  Array.isArray(value) && value.length <= MAX_IDS && value.every(isTopicStopId);
export const isTopicStopGame = (value: unknown): value is TopicStopGame => value === "live" || value === "speed";

const termOf = (value: unknown) => {
  const topic = cleanTopic(value);
  if (!topic) throw new TopicStopError("2 to 80 characters.");
  return topic;
};

const str = (value: unknown) => (typeof value === "string" ? value : "");

/** Every row of a query, ordered by id so pages don't repeat rows. */
const readAll = async <T,>(page: (from: number, to: number) => PromiseLike<{ data: unknown; error: unknown }>): Promise<T[]> => {
  const rows: T[] = [];
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await page(from, from + PAGE - 1);
    if (error || !Array.isArray(data)) throw unavailable();
    rows.push(...(data as T[]));
    if (data.length < PAGE) return rows;
  }
};

type Waiting = TopicMatch & {
  subject: string;
  answer: string;
  /** A stop may reject it: waiting and undecided, not a Speed -> Live conversion (D7, D10). */
  open: boolean;
  /** Rejected only when it is the question the button was pressed on (D10). */
  clickedOnly: boolean;
};

type LiveRow = { id: string; subject: unknown; question: unknown; answer: unknown; edited: unknown; conversion: unknown };

const readLiveWaiting = async (): Promise<Waiting[]> => {
  const rows = await readAll<LiveRow>((from, to) => admin().from("question_candidates")
    .select("id, subject:payload->>subject, question:payload->>question, answer:payload->>answer, edited:edit->>answer, conversion:payload->>conversionOf")
    .eq("game", "live").eq("status", "pending_review").order("id", { ascending: true }).range(from, to));
  return rows.map((row) => ({
    id: row.id, game: "live", question: str(row.question), subject: str(row.subject),
    answer: str(row.edited) || str(row.answer), open: !row.conversion, clickedOnly: Boolean(row.conversion),
  }));
};

type Mark = { decision?: unknown; outcome?: unknown };
type SpeedRow = { id: string; question: unknown; options: unknown; correct_answer: unknown; speed_trivia_review_marks: Mark | Mark[] | null };

const readSpeedSubjects = async (ids: string[]) => {
  const subjects = new Map<string, string>();
  for (let at = 0; at < ids.length; at += TAG_CHUNK) {
    const { data, error } = await admin().from("question_tags").select("question_ref, subject")
      .eq("game", "speed").in("question_ref", ids.slice(at, at + TAG_CHUNK));
    if (error) throw unavailable();
    for (const row of (data ?? []) as { question_ref: string; subject: unknown }[]) subjects.set(row.question_ref, str(row.subject));
  }
  return subjects;
};

const readSpeedWaiting = async (): Promise<Waiting[]> => {
  // The marks table has two foreign keys to trivia_questions, so the embed must name one.
  const rows = await readAll<SpeedRow>((from, to) => admin().from("trivia_questions")
    .select("id, question, options, correct_answer, speed_trivia_review_marks!speed_trivia_review_marks_row_id_fkey(decision, outcome)")
    .eq("question_pool", "anytime_blitz").eq("answer_format", "multiple_choice").eq("status", "pending_review")
    .order("id", { ascending: true }).range(from, to));
  const subjects = await readSpeedSubjects(rows.map((row) => row.id));
  return rows.map((row) => {
    const mark = Array.isArray(row.speed_trivia_review_marks) ? row.speed_trivia_review_marks[0] : row.speed_trivia_review_marks;
    const options = Array.isArray(row.options) ? row.options : [];
    return {
      id: row.id, game: "speed", question: str(row.question), subject: subjects.get(row.id) ?? "",
      answer: str(options[Number(row.correct_answer)]), open: !mark?.decision, clickedOnly: mark?.outcome === "needs_look",
    };
  });
};

type Clicked = { game: TopicStopGame; id: string };

/** The waiting questions, in both games, that stopping `term` would reject. The clicked one comes first. */
export const previewTopicStop = async (term: unknown, clicked: Clicked): Promise<TopicMatch[]> => {
  const topic = termOf(term);
  const [live, speed] = await Promise.all([readLiveWaiting(), readSpeedWaiting()]);
  const isClicked = (row: Waiting) => row.game === clicked.game && row.id === clicked.id;
  return [...live, ...speed]
    .filter((row) => (isClicked(row) ? row.open || row.clickedOnly : row.open && matchesTopic(topic.term, row)))
    .sort((a, b) => Number(isClicked(b)) - Number(isClicked(a)))
    .map(({ id, game, question }) => ({ id, game, question }));
};

const rpc = async <T,>(name: string, args: Record<string, unknown>): Promise<T> => {
  const { data, error } = await admin().rpc(name, args);
  if (error) throw unavailable();
  return data as T;
};

/** Stop a topic: matched again here, plus the clicked question. The same `stopId` again repeats a press whose reply was lost. */
export const stopTopic = async (stopId: string, term: unknown, clicked: Clicked, actor: string): Promise<TopicStopResult> => {
  const topic = termOf(term);
  const matches = await previewTopicStop(topic.term, clicked);
  const ids = (game: TopicStopGame) => {
    const found = matches.filter((match) => match.game === game).map((match) => match.id);
    return [...new Set(clicked.game === game ? [clicked.id, ...found] : found)].slice(0, MAX_IDS);
  };
  return rpc<TopicStopResult>("question_topic_stop", {
    p_id: stopId, p_term: topic.term, p_term_key: topic.key, p_live_ids: ids("live"), p_speed_ids: ids("speed"),
    p_source_game: clicked.game, p_source_ref: clicked.id, p_actor: actor,
  });
};

export const undoTopicStop = (id: string, live: string[], speed: string[], existed: boolean) =>
  rpc<{ live: string[]; speed: string[]; removed: boolean }>("question_topic_stop_undo",
    { p_id: id, p_live_ids: live, p_speed_ids: speed, p_existed: existed });

export const removeTopicStop = (id: string) => rpc<boolean>("question_topic_stop_remove", { p_id: id });

/** Active stops, newest first. */
export const listTopicStops = async (): Promise<TopicStop[]> => {
  const rows = await readAll<{ id: string; term: string; created_at: string }>((from, to) => admin()
    .from("question_topic_stops").select("id, term, created_at").is("removed_at", null)
    .order("created_at", { ascending: false }).order("id", { ascending: true }).range(from, to));
  return rows.map((row) => ({ id: row.id, term: row.term, createdAt: row.created_at }));
};
