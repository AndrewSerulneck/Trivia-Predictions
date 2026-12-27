/* The writer's memory (docs/question-topic-stop-plan.md Phase 2): one bounded question_writer_memory read, shared by the
 * brief (which goes on without it) and the nightly gates (which stop and leave the candidates `received`).
 *
 *   stops     topics Andrew stopped, for both games, until he removes them
 *   waiting   Live subjects in review or kept (empty for Speed: question_variety_stats already counts those)
 *   rejected  subjects Andrew rejected in this game in the last 30 days (D4)
 *   tried     subjects the nightly threw out as repeats in the last 30 days: the avoid list only, never enforced (D6)
 */
const map = require('../question-variety/map.cjs');
const { matchesTopic } = require('../question-variety/topics.cjs');

const LISTS = Object.freeze(['stops', 'waiting', 'rejected', 'tried']);
const EMPTY_MEMORY = Object.freeze(Object.fromEntries(LISTS.map(name => [name, Object.freeze([])])));

/** Throws when the read fails or isn't the expected shape: a missing list must never read as "nothing is stopped". */
const readWriterMemory = async (client, game) => {
  const { data, error } = await client.rpc('question_writer_memory', { p_game: game });
  if (error) throw new Error(`writer memory read failed: ${error.message ?? 'unknown'}`);
  if (!LISTS.every(name => Array.isArray(data?.[name]))) throw new Error('writer memory read failed: unexpected result');
  return data;
};

/**
 * The nightly's memory gate: ({ subject, subjectKey, answer, question }) -> a reject reason or null.
 * `answer` is the correct answer only. Conversions never go through it (D7).
 */
const memoryGate = memory => {
  const resting = new Set(memory.rejected.map(row => map.subjectKey(row.subject)));
  return ({ subject, subjectKey, answer, question }) => {
    const stop = memory.stops.find(term => matchesTopic(term, { subject, answer, question }));
    if (stop) return `stopped-topic:${stop}`;
    return resting.has(subjectKey) ? 'resting' : null;
  };
};

module.exports = { EMPTY_MEMORY, readWriterMemory, memoryGate };
