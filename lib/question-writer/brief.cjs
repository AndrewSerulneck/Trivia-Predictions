/* The writer's daily brief (docs/speed-trivia-backlog-and-quality-plan.md Phase 4b, step 3).
 * Served by GET /api/question-writer/brief to the private writer repo, (the nightly's Gemini fallback, deleted in 4f.1 (D40), once built it
 * the same way). Three bounded reads: question_variety_stats, question_writer_memory (optional: a failure is logged and
 * the brief goes out without it) and one page of recently approved rows; Live adds
 * one `limit 1` read per category for when it was last written (CR-B.2), two counts for the keep rate (CR-B.4) and,
 * when queued, the conversion reads.
 */
const map = require('../question-variety/map.cjs');
const slots = require('../question-variety/slots.cjs');
const calendar = require('../question-variety/calendar.cjs');
const { matchesTopic } = require('../question-variety/topics.cjs');
const rules = require('./rules.cjs');
const { EMPTY_MEMORY, readWriterMemory } = require('./memory.cjs');
const { SPEED_CATEGORIES } = require('./speedCategories.cjs');
const { LIVE_CATEGORIES } = require('../live-trivia-quality/categories.cjs');
const speedAudience = require('../speed-trivia-quality/audience.cjs');
const liveAudience = require('../live-trivia-quality/audience.cjs');

// Writer games served today (Live joined in Phase 4c).
const WRITER_GAMES = Object.freeze(['speed', 'live']);
const GAME_CATEGORIES = Object.freeze({ speed: [...SPEED_CATEGORIES], live: [...LIVE_CATEGORIES] });
const EXAMPLE_POOL = 120;
const EXAMPLE_COUNT = 8;
const DAY_MS = 86_400_000;

class BriefError extends Error {
  constructor(code, message) { super(message); this.code = code; }
}

const rpc = async (client, name, args) => {
  const { data, error } = await client.rpc(name, args);
  if (error || data == null) throw new BriefError('unavailable', `Brief read failed (${name}).`);
  return data;
};

/** 6-8 good examples rotated daily from recently approved rows, spread across categories. */
const pickExamples = (rows, today, count = EXAMPLE_COUNT) => {
  const byCategory = new Map();
  for (const row of rows) {
    const answer = Array.isArray(row.options) ? row.options[row.correct_answer] : null;
    if (typeof row.question !== 'string' || typeof answer !== 'string' || !row.category) continue;
    if (!byCategory.has(row.category)) byCategory.set(row.category, []);
    byCategory.get(row.category).push({ category: row.category, question: row.question, answer });
  }
  const categories = [...byCategory.keys()].sort();
  if (!categories.length) return [];
  const day = Math.floor(Date.parse(map.isoDay(today)) / DAY_MS);
  const out = [];
  for (let i = 0; out.length < count && i < count * 3; i++) {
    const list = byCategory.get(categories[(day + i) % categories.length]);
    const pick = list[(day + Math.floor(i / categories.length)) % list.length];
    if (!out.includes(pick)) out.push(pick);
  }
  return out;
};

// Speed: recently approved rows. Live: recently imported Live Trivia rows (the importer stores the answer first).
const readExamples = async (client, game) => {
  const query = client.from('trivia_questions').select('question, options, correct_answer, category')
    .eq('question_pool', game === 'live' ? 'live_showdown' : 'anytime_blitz').eq('status', 'active');
  const { data, error } = await (game === 'live' ? query.order('created_at', { ascending: false }) : query.order('speed_revision', { ascending: false }))
    .limit(EXAMPLE_POOL);
  if (error) throw new BriefError('unavailable', 'Brief read failed (examples).');
  return (data ?? []).filter(row => row.category !== map.CURRENT_EVENTS);
};

// `event` (Phase 7) only shapes the prompt line; the writer echoes the slot and the site keeps n/category/area/era.
const slotView = (slot, n) => ({ n, category: slot.category, area: slot.area, era: slot.era, ...(slot.event ? { event: slot.event.name } : {}) });

/** Phase 4e (D37): conversions sent per night, from QUESTION_WRITER_CONVERSIONS_PER_NIGHT (0 turns them off). */
const conversionsPerNight = (env = process.env) => {
  const raw = env.QUESTION_WRITER_CONVERSIONS_PER_NIGHT;
  const n = raw == null || raw === '' ? rules.MAX_CONVERSIONS : Number(raw);
  return Number.isInteger(n) ? Math.max(0, Math.min(rules.MAX_CONVERSIONS, n)) : rules.MAX_CONVERSIONS;
};

const str = value => (typeof value === 'string' ? value : null);
/** The oldest queued Speed questions whose question is live (one bounded read; the brief never writes). */
const readConversions = async (client, limit) => {
  if (limit < 1) return [];
  const rows = await rpc(client, 'live_conversion_brief', { p_limit: limit });
  return (Array.isArray(rows) ? rows : []).filter(row => typeof row?.requestId === 'string' && typeof row.question === 'string'
    && Array.isArray(row.options) && typeof row.answer === 'string').map(row => ({
    requestId: row.requestId, question: row.question, options: row.options.map(String), answer: row.answer,
    category: str(row.category) ?? '', whyTrue: str(row.whyTrue), era: str(row.era), sourceUrl: str(row.sourceUrl),
  }));
};

/**
 * Phase 7f (R2 #27.2): did the writer already post conversions for this run date? Then a same-day re-run of the brief
 * sends none, so it can't add the next 20 to a day that already has its share. One bounded read (≤ 1 row).
 */
const conversionsReceivedOn = async (client, runDate) => {
  const { data, error } = await client.from('question_candidates').select('id').eq('game', 'live').eq('run_date', runDate)
    .eq('slot->>kind', 'conversion').limit(1);
  if (error) throw new BriefError('unavailable', 'Brief read failed (conversions received).');
  return Array.isArray(data) && data.length > 0;
};

/**
 * Admin simplification Phase 7 (D11): Live nights per category, from the runway's per-category pace and target
 * (lib/liveTriviaRunway.ts). On target: 1. Behind: 1 + round(2 x the share of the target still missing), so 2 or 3;
 * the furthest behind comes up up to three times as often. Anything unreadable counts as 1 (the even rotation).
 */
const liveCategoryWeights = runwayCategories => {
  const out = {};
  for (const row of Array.isArray(runwayCategories) ? runwayCategories : []) {
    const category = typeof row?.category === 'string' ? row.category : null;
    const pace = Number(row?.pace), target = Number(row?.target);
    if (!category || !Number.isFinite(pace) || !Number.isFinite(target) || target <= 0 || pace >= target) continue;
    out[category] = Math.max(1, Math.min(slots.LIVE_MAX_WEIGHT, 1 + Math.round((2 * (target - pace)) / target)));
  }
  return out;
};

/** The brief's copy of the writer's memory: without it the nightly gates still protect the review page. */
const readMemory = async (client, game, warn) => {
  try {
    return await readWriterMemory(client, game);
  } catch (error) {
    warn(`[question-writer] brief: ${error?.message ?? 'writer memory read failed'}; no stopped topics or remembered subjects tonight.`);
    return EMPTY_MEMORY;
  }
};

const LIVE_HISTORY_DAYS = 30;

/**
 * Admin simplification CR-B.2 (F2): when each Live category was last written, from earlier nights' own candidates
 * (conversions excluded), run_date in [today - 30, today). CR-B.4: one `limit 1` read per category (9 tiny reads),
 * because at ~200 a night one newest-first read of the window would stop at PostgREST's 1,000 rows (5 nights) and a
 * category written only before that would look never written. `run_date < today` keeps a second fetch of the same
 * day's brief on the same pick. Returns Map category -> ISO day; on a read error an empty Map (every category
 * "never": list order, heaviest first) and a warning.
 */
const readLiveLastWritten = async (client, today, warn = console.warn, categories = GAME_CATEGORIES.live) => {
  const out = new Map();
  try {
    const todayDay = map.isoDay(today);
    const from = map.isoDay(new Date(Date.parse(todayDay) - LIVE_HISTORY_DAYS * DAY_MS));
    const reads = await Promise.all(categories.map(category => client.from('question_candidates').select('run_date')
      .eq('game', 'live').is('slot->>kind', null).eq('slot->>category', category).gte('run_date', from).lt('run_date', todayDay)
      .order('run_date', { ascending: false }).limit(1)));
    reads.forEach(({ data, error }, i) => {
      if (error) throw new Error(error.message ?? 'read failed');
      const day = Array.isArray(data) && typeof data[0]?.run_date === 'string' ? data[0].run_date.slice(0, 10) : null;
      if (day) out.set(categories[i], day);
    });
  } catch (error) {
    warn(`[question-writer] brief: Live history unavailable (${error?.message ?? 'read failed'}); list order.`);
    out.clear();
  }
  return out;
};

// Keep rate (CR-B.4): Live nights from 17 to 3 days ago (Andrew has usually decided them by then).
const KEEP_RATE_FROM_DAYS = 17;
const KEEP_RATE_TO_DAYS = 3;
const KEEP_RATE_MIN_DECIDED = 50;
const KEPT = Object.freeze(['keep', 'publishing', 'pr_open', 'published']);
const DECIDED = Object.freeze([...KEPT, 'rejected', 'reject']);

/**
 * Share of the writer's own Live candidates that were kept, of those decided (kept, auto-rejected or rejected by
 * Andrew; waiting and skipped ones left out), over 14 nights. Two head counts. null when fewer than 50 were decided
 * or a read fails (the plan then uses LIVE_KEEP_RATE.fallback).
 */
const readLiveKeepRate = async (client, today, warn = console.warn) => {
  try {
    const todayMs = Date.parse(map.isoDay(today));
    const from = map.isoDay(new Date(todayMs - KEEP_RATE_FROM_DAYS * DAY_MS));
    const to = map.isoDay(new Date(todayMs - KEEP_RATE_TO_DAYS * DAY_MS));
    const count = statuses => client.from('question_candidates').select('id', { count: 'exact', head: true })
      .eq('game', 'live').is('slot->>kind', null).gte('run_date', from).lt('run_date', to).in('status', statuses);
    const [kept, decided] = await Promise.all([count([...KEPT]), count([...DECIDED])]);
    if (kept.error || decided.error) throw new Error((kept.error ?? decided.error).message ?? 'read failed');
    if (!(decided.count >= KEEP_RATE_MIN_DECIDED)) return null;
    return (kept.count ?? 0) / decided.count;
  } catch (error) {
    warn(`[question-writer] brief: Live keep rate unavailable (${error?.message ?? 'read failed'}); default.`);
    return null;
  }
};

/**
 * CR-B.4 (D17): the runway as the night plan's input. `runway` = loadLiveTriviaRunway()'s { categories, venues }.
 * Returns { floors, paces, soonest } (category -> a month's questions; soonest = fewest months left at any active
 * venue, null = none), or null when nothing is readable (the night falls back to one category).
 */
const livePaceFromRunway = runway => {
  const floors = {}, paces = {}, soonest = {};
  for (const row of Array.isArray(runway?.categories) ? runway.categories : []) {
    if (typeof row?.category !== 'string') continue;
    const floor = Number(row.floor), pace = Number(row.pace);
    if (!Number.isFinite(floor) || !Number.isFinite(pace)) continue;
    floors[row.category] = floor; paces[row.category] = pace; soonest[row.category] = null;
  }
  if (!Object.keys(floors).length) return null;
  for (const venue of Array.isArray(runway?.venues) ? runway.venues : []) {
    for (const c of Array.isArray(venue?.categories) ? venue.categories : []) {
      const months = c?.monthsLeft;
      if (!(c?.category in soonest) || typeof months !== 'number' || !Number.isFinite(months)) continue;
      if (soonest[c.category] === null || months < soonest[c.category]) soonest[c.category] = months;
    }
  }
  return { floors, paces, soonest };
};

/** Split a prompt's slots by category (first-seen order), then into runs of at most `max`. */
const chunkSlots = (list, max) => {
  const byCategory = new Map();
  for (const slot of list) {
    if (!byCategory.has(slot.category)) byCategory.set(slot.category, []);
    byCategory.get(slot.category).push(slot);
  }
  const out = [];
  for (const group of byCategory.values()) for (let i = 0; i < group.length; i += max) out.push(group.slice(i, i + max));
  return out;
};

/**
 * buildBrief({ client, game, today, env, conversions, seasonalCalendar, warn, liveWeights, livePace }) -> { game, runDate, writerVersion, deliver, ask?, seasonal,
 * prompts:[{kind, webSearch, slots, prompt, schema, grade, conversions?}] }. `seasonal` is the night's calendar event or null
 * (Phase 7, D34). Live adds a `conversion` prompt when Speed questions are queued (Phase 4e;
 * `conversions: false` skips that read). `liveWeights` (liveCategoryWeights) aims Live nights at categories behind target;
 * the pick also reads when each category was last written (readLiveLastWritten, CR-B.2). `livePace`
 * (livePaceFromRunway, CR-B.4) sizes the Live night from the floors and the keep rate (readLiveKeepRate): several
 * categories, one prompt per ≤ 40 slots; null falls back to one category of 40. Live briefs report `ask` (slots sent).
 * Slot numbers are unique across the day's prompts; the writer echoes them back. `grade` is
 * the bar test the writer runs on that prompt's finished items in a separate ChatGPT session (D35, Phase 4d.1).
 */
const buildBrief = async ({ client, game, today = new Date(), env = process.env, conversions = true, seasonalCalendar = calendar.CALENDAR,
  warn = console.warn, liveWeights = null, livePace = null }) => {
  if (!WRITER_GAMES.includes(game)) throw new BriefError('game_not_ready', 'Writer game not available.');
  const [stats, memory] = await Promise.all([
    rpc(client, 'question_variety_stats', { p_game: game, p_cap: slots.STAR_CAP, p_gap_days: slots.GAP_DAYS }),
    readMemory(client, game, warn),
  ]);
  const stopped = question => memory.stops.some(term => matchesTopic(term, question));
  let night;
  if (game === 'live') {
    const [lastWritten, keepRate] = await Promise.all([readLiveLastWritten(client, today, warn),
      livePace ? readLiveKeepRate(client, today, warn) : null]);
    night = slots.nightPlan(game, GAME_CATEGORIES[game], today, liveWeights, lastWritten, livePace ? { ...livePace, keepRate } : null);
  } else {
    night = slots.nightPlan(game, GAME_CATEGORIES[game], today);
  }
  // A stopped event gets no slot, and a stopped topic is never shown as a good example.
  const event = calendar.seasonalFor({ game, categories: night.categories, today, calendar: seasonalCalendar });
  const seasonal = event && !stopped({ subject: event.name }) ? event : null;
  const chosen = slots.chooseSlots({ areas: stats.areas ?? [], cells: slots.withWaiting(stats.cells ?? [], memory.waiting), categories: night.categories, ask: night.ask, today, seasonal });
  const examples = pickExamples((await readExamples(client, game)).filter(row => !memory.stops.length
    || !stopped({ question: row.question, answer: row.options?.[row.correct_answer] })), today);
  const buildPrompt = game === 'live' ? rules.buildLivePrompt : rules.buildSpeedPrompt;
  const schema = game === 'live' ? rules.LIVE_OUTPUT_SCHEMA : rules.SPEED_OUTPUT_SCHEMA;
  const gradeBlock = game === 'live' ? liveAudience.gradeBlock : speedAudience.gradeBlock;
  // Built once per category: a big Live category is split over several prompts.
  const avoid = Object.fromEntries([...new Set([...chosen.regular, ...chosen.currentEvents].map(s => s.category))]
    .map(category => [category, slots.avoidList(stats.subjects ?? [], category, today, { memory,
      onCut: n => warn(`[question-writer] brief: ${game} avoid list for ${category} is full; ${n} left off.`) })]));
  const regular = chosen.regular.map((slot, i) => slotView(slot, i + 1));
  const currentEvents = chosen.currentEvents.map((slot, i) => slotView(slot, regular.length + i + 1));
  const prompts = [];
  // Live (CR-B.4): one prompt per category, at most LIVE_PROMPT_MAX slots each, in the night's order. Speed: one.
  for (const group of game === 'live' ? chunkSlots(regular, slots.LIVE_PROMPT_MAX) : regular.length ? [regular] : []) {
    prompts.push({ kind: 'regular', webSearch: false, slots: group, schema,
      prompt: buildPrompt({ kind: 'regular', slots: group, stops: memory.stops, avoid, examples, today }),
      grade: gradeBlock({ kind: 'regular', today }) });
  }
  if (currentEvents.length) {
    prompts.push({ kind: 'currentEvents', webSearch: true, slots: currentEvents, schema,
      prompt: buildPrompt({ kind: 'currentEvents', slots: currentEvents, stops: memory.stops, avoid, examples, today }),
      grade: gradeBlock({ kind: 'currentEvents', today }) });
  }
  // Phase 4e (D37): queued Speed questions to rewrite as Live ones. `conversions` maps each n to its request; the
  // writer posts them to /api/question-writer/conversions, never with the day's batch.
  // The conversion reads are optional (Phase 7f, R2 #27.4): if either fails, the night's brief goes out without them.
  if (game === 'live' && conversions) {
    let queued = [];
    try {
      const limit = conversionsPerNight(env);
      queued = limit > 0 && !(await conversionsReceivedOn(client, map.isoDay(today))) ? await readConversions(client, limit) : [];
    } catch (error) {
      warn(`[question-writer] brief: conversions skipped (${error instanceof BriefError ? error.message : 'read failed'})`);
    }
    if (queued.length) {
      const numbered = queued.map((row, i) => ({ ...row, n: i + 1 }));
      prompts.push({ kind: 'conversion', webSearch: false, slots: [], schema: rules.LIVE_CONVERSION_SCHEMA,
        conversions: numbered.map(({ n, requestId }) => ({ n, requestId })),
        prompt: rules.buildLiveConversionPrompt({ items: numbered, areas: stats.areas ?? [], today }),
        grade: gradeBlock({ kind: 'regular', today }) });
    }
  }
  return { game, runDate: map.isoDay(today), writerVersion: rules.WRITER_VERSION, deliver: { ...night.deliver },
    ...(game === 'live' ? { ask: regular.length + currentEvents.length } : {}), seasonal: chosen.seasonal, prompts };
};

module.exports = { WRITER_GAMES, GAME_CATEGORIES, BriefError, buildBrief, pickExamples, conversionsPerNight, liveCategoryWeights, readLiveLastWritten,
  readLiveKeepRate, livePaceFromRunway, chunkSlots };
