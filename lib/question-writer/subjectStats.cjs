const runtime = require('../speed-trivia-uniqueness/runtime.cjs');

// The database's own cap: question_subject_stats raises invalid-variety-request above 200 keys
// (migration 20261115220356). Ask in chunks and merge, so a bigger batch never trips it.
const SUBJECT_STATS_MAX_KEYS = 200;

const subjectStats = async (client, game, keys) => {
  const distinct = [...new Set(keys)];
  const rows = [];
  for (let i = 0; i < distinct.length; i += SUBJECT_STATS_MAX_KEYS) {
    const stats = await runtime.rpc(client, 'question_subject_stats', { p_game: game, p_keys: distinct.slice(i, i + SUBJECT_STATS_MAX_KEYS) });
    if (Array.isArray(stats)) rows.push(...stats);
  }
  return rows;
};

module.exports = { SUBJECT_STATS_MAX_KEYS, subjectStats };
