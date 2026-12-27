/* Daily slot choice and the star cap (docs/speed-trivia-backlog-and-quality-plan.md Phase 4a, steps 5-6; D15).
 * Pure functions: the caller passes one bounded read (question_variety_stats) and today's date.
 *
 * Slots: Current Events gets ~5 asked (3 delivered); the rest ~11 asked (7 delivered) rotate evenly through the other
 * categories. Within a category the least-covered cells go first, ties broken by least recently written. At least a
 * third of regular slots fall in 2000-present. A category with fewer cells than slots reuses its cells; only a category
 * with no areas at all gets category-only slots.
 */
const map = require('./map.cjs');

const ASK = Object.freeze({ regular: 11, currentEvents: 5 });
const DELIVER = Object.freeze({ regular: 7, currentEvents: 3 });
// Live. A Live round is 15 questions from one category (QUESTIONS_PER_ROUND, lib/liveShowdownEngine.ts).
// Admin simplification CR-B.4 (D17): the night's ask follows the no-repeat floor (the busiest venue's use of each
// category, from the runway): ask = ceil(sum of floors / 30 / keep rate), capped at LIVE_MAX_ASK, split across the
// categories in proportion to each one's need (its floor plus how far its pace is under it), below-floor categories
// first. Each Codex prompt holds at most LIVE_PROMPT_MAX (the old one-call batch size). Current Events (no floor: not
// offered yet) keeps its old average, LIVE_CE_ASK a night. Up to LIVE_DAILY_REVIEW wait for Andrew a night (§8 Q5:
// he approves every one, ~100-150). Without floors (runway unreadable) the night falls back to one category of
// LIVE_ASK (Phase 7 / CR-B.2's plan).
// Measured 2026-12-11 (CR-B.4 handoff): ~1.7k Codex tokens and ~7.5 s a Live question (write + grade); 14 nights'
// keep rate 46% (kept / decided).
const LIVE_ROUND = 15;
const LIVE_ASK = 40;
const LIVE_PROMPT_MAX = 40;
const LIVE_MAX_ASK = 240;
const LIVE_CE_ASK = 5;
const LIVE_DAILY_REVIEW = 150;
const LIVE_DELIVER = Object.freeze({ regular: LIVE_DAILY_REVIEW, currentEvents: LIVE_DAILY_REVIEW });
const LIVE_MAX_WEIGHT = 3;
const LIVE_KEEP_RATE = Object.freeze({ fallback: 0.45, min: 0.2, max: 0.9 });
const STAR_CAP = 5; // D15: at most 5 questions per subject in a game's bank (active + waiting)
const GAP_DAYS = 30; // D15: nothing new about a subject written in the last 30 days
const AVOID_LIMIT = 300; // subjects per category on the brief's avoid list (question-topic-stop Phase 2; was 80)
const DAY_MS = 86_400_000;

const cellKey = (areaId, era) => `${areaId}|${era}`;
const time = value => (value ? Date.parse(value) : Number.NEGATIVE_INFINITY);

/**
 * The cell counts with the waiting questions added (question-topic-stop Phase 2). question_variety_stats counts a Live
 * question only once it is published, so a cell full of waiting questions looked empty and was chosen again every night.
 *   waiting  [{ areaId, era, date }] from question_writer_memory; empty for Speed, whose waiting rows are counted
 */
const withWaiting = (cells, waiting) => {
  const out = new Map(cells.map(c => [cellKey(c.areaId, c.era), { ...c }]));
  for (const { areaId, era, date } of waiting) {
    if (!areaId || !era) continue;
    const key = cellKey(areaId, era);
    const cell = out.get(key) ?? { areaId, era, count: 0, lastWritten: null };
    cell.count++;
    if (date && time(date) > time(cell.lastWritten)) cell.lastWritten = date;
    out.set(key, cell);
  }
  return [...out.values()];
};

/** Cells for one category: every active area x each of its eras (Current Events: x each writing month). */
const cellsFor = (category, areas, stats, today) => {
  const months = category === map.CURRENT_EVENTS ? map.writingMonths(today) : null;
  const out = [];
  for (const area of areas) {
    if (area.category !== category || area.active === false) continue;
    for (const era of months ?? area.eras) {
      const stat = stats.get(cellKey(area.id, era));
      out.push({ category, areaId: area.id, area: area.name, era, count: stat?.count ?? 0, lastWritten: stat?.lastWritten ?? null });
    }
  }
  if (!out.length) return out;
  const share = out.reduce((n, c) => n + c.count, 0) / out.length;
  const eraOrder = new Map((months ?? []).map((m, i) => [m, i]));
  return out
    .map(c => ({ ...c, deficit: Number((c.count - share).toFixed(2)) }))
    .sort((a, b) => a.count - b.count || time(a.lastWritten) - time(b.lastWritten)
      || a.area.localeCompare(b.area) || (eraOrder.get(a.era) ?? 0) - (eraOrder.get(b.era) ?? 0) || a.era.localeCompare(b.era));
};

/**
 * Take k cells from a sorted list, spreading across areas (and, when `spreadEra`, eras) before reusing one.
 * Falls back to plain order once every area has been used, then reuses cells once every cell has been used.
 */
const spread = (cells, k, { spreadEra = false } = {}) => {
  const picked = [], used = new Set();
  const usedAreas = new Set(), usedEras = new Set();
  const pass = test => {
    for (const cell of cells) {
      if (picked.length >= k) return;
      const key = cellKey(cell.areaId, cell.era);
      if (used.has(key) || !test(cell)) continue;
      picked.push(cell); used.add(key); usedAreas.add(cell.areaId); usedEras.add(cell.era);
    }
  };
  if (spreadEra) pass(c => !usedAreas.has(c.areaId) && !usedEras.has(c.era));
  pass(c => !usedAreas.has(c.areaId));
  if (spreadEra) pass(c => !usedEras.has(c.era));
  pass(() => true);
  // Fewer cells than slots: reuse them, least covered first, rather than send a slot out with no area, which
  // processing always rejects (2026-11-20: a Live Science & Tech night had 5 cells for 24 slots and lost 19).
  for (let i = 0; picked.length < k && cells.length; i++) picked.push(cells[i % cells.length]);
  return picked;
};

const fallbackSlot = (category, era = null) => ({ category, areaId: null, area: null, era, count: 0, lastWritten: null, deficit: 0 });

/**
 * chooseSlots({ areas, cells, categories, today, ask })
 *   ask         { regular, currentEvents, byCategory? } (byCategory: category -> regular count, replaces the rotation)
 *   areas       [{ id, category, name, eras, active }] for one game
 *   cells       [{ areaId, era, count, lastWritten }] from question_variety_stats
 *   categories  the game's categories in a fixed order (Current Events may be among them)
 *   seasonal    optional { id, name, date, category, area } (calendar.seasonalFor): one of that category's slots
 *               becomes the event's slot, in that area's least-covered cell, chosen before the others so no slot
 *               reuses its cell and the modern rule still holds (Phase 7, D34; 7a). Same total. Skipped when the
 *               category has no slot tonight or the area isn't switched on.
 * Returns { regular: Slot[], currentEvents: Slot[], modern: { required, actual }, seasonal: event | null }.
 */
const chooseSlots = ({ areas = [], cells = [], categories, today = new Date(), ask = ASK, seasonal = null }) => {
  if (!Array.isArray(categories) || !categories.length) throw new Error('categories-required');
  const stats = new Map(cells.map(c => [cellKey(c.areaId, c.era), c]));
  const regularCategories = categories.filter(c => c !== map.CURRENT_EVENTS);
  const day = Math.floor(Date.parse(map.isoDay(today)) / DAY_MS);

  // Even rotation: consecutive categories starting at a different one each day. `ask.byCategory` (Live, CR-B.4) sets
  // each category's count instead, in the list's order.
  const perCategory = new Map(regularCategories.map(c => [c, 0]));
  if (ask.byCategory) {
    for (const c of regularCategories) perCategory.set(c, Math.max(0, Math.floor(Number(ask.byCategory[c]) || 0)));
  } else {
    for (let i = 0; i < ask.regular && regularCategories.length; i++) {
      const category = regularCategories[(day + i) % regularCategories.length];
      perCategory.set(category, perCategory.get(category) + 1);
    }
  }
  const sorted = new Map(regularCategories.map(c => [c, cellsFor(c, areas, stats, today)]));

  // Phase 7 (D34), 7a: the seasonal cell is chosen first, so the spread and the modern rule below still hold and no
  // other slot reuses it. It is the event area's least-covered cell, and it replaces one of the category's regular
  // slots, so the day's total is unchanged. No slot in that category tonight, or no active area: no seasonal slot.
  let seasonalCell = null;
  if (seasonal && typeof seasonal.name === 'string' && (perCategory.get(seasonal.category) ?? 0) > 0) {
    const area = areas.find(a => a.category === seasonal.category && a.active !== false && map.areaKey(a.name) === map.areaKey(seasonal.area));
    const cell = area ? (sorted.get(seasonal.category) ?? []).find(c => c.areaId === area.id) : undefined;
    if (cell) seasonalCell = { ...cell, event: { id: seasonal.id, name: seasonal.name, date: seasonal.date } };
  }
  const seasonalKey = seasonalCell ? cellKey(seasonalCell.areaId, seasonalCell.era) : null;

  const regular = [];
  for (const [category, k] of perCategory) {
    if (!k) continue;
    const isSeasonal = seasonalCell?.category === category;
    const n = isSeasonal ? k - 1 : k;
    const cellList = isSeasonal ? sorted.get(category).filter(c => cellKey(c.areaId, c.era) !== seasonalKey) : sorted.get(category);
    // Only the seasonal cell left: reuse it (without its event) before falling back to an area-less slot.
    const pool = cellList.length ? cellList : sorted.get(category);
    const picked = pool.length ? spread(pool, n) : [];
    regular.push(...picked);
    for (let i = picked.length; i < n; i++) regular.push(fallbackSlot(category));
    if (isSeasonal) regular.push(seasonalCell); // the category's last slot; fallback slots go before it
  }

  // At least a third of regular slots in 2000-present: swap the lowest-priority older slots for the best unused
  // modern cell in the same category. The seasonal slot may swap only within its event's area, and keeps its event.
  const required = Math.ceil(regular.length / 3);
  const taken = new Set(regular.map(s => cellKey(s.areaId, s.era)));
  let actual = regular.filter(s => s.era && map.isModernEra(s.era)).length;
  for (let i = regular.length - 1; i >= 0 && actual < required; i--) {
    const slot = regular[i];
    if (slot.era && map.isModernEra(slot.era)) continue;
    const swap = (sorted.get(slot.category) ?? []).find(c => map.isModernEra(c.era) && !taken.has(cellKey(c.areaId, c.era))
      && (!slot.event || c.areaId === slot.areaId));
    if (!swap) continue;
    taken.delete(cellKey(slot.areaId, slot.era));
    taken.add(cellKey(swap.areaId, swap.era));
    regular[i] = slot.event ? { ...swap, event: slot.event } : swap;
    actual++;
  }

  const event = seasonalCell?.event ?? null;

  // Current Events: spread across areas and months.
  let currentEvents = [];
  if (categories.includes(map.CURRENT_EVENTS) && ask.currentEvents > 0) {
    const ce = cellsFor(map.CURRENT_EVENTS, areas, stats, today);
    if (ce.length) currentEvents = spread(ce, ask.currentEvents, { spreadEra: true });
    const months = map.writingMonths(today);
    for (let n = currentEvents.length; n < ask.currentEvents && months.length; n++) {
      currentEvents.push(fallbackSlot(map.CURRENT_EVENTS, months[n % months.length]));
    }
  }

  const strip = s => ({ category: s.category, areaId: s.areaId, area: s.area, era: s.era, count: s.count, deficit: s.deficit,
    ...(s.event ? { event: s.event } : {}) });
  return { regular: regular.map(strip), currentEvents: currentEvents.map(strip), modern: { required, actual }, seasonal: event };
};

const NEVER_WRITTEN_DAYS = 10_000;

/** A category's Live weight: an integer 1..LIVE_MAX_WEIGHT; missing or unreadable = 1. */
const weightOf = (weights, category) => {
  const w = Number(weights?.[category]);
  return Number.isFinite(w) ? Math.max(1, Math.min(LIVE_MAX_WEIGHT, Math.round(w))) : 1;
};

/**
 * The night's Live category (admin simplification CR-B.2, F2). Score = weight x whole days since the category was last
 * written (`lastWritten`: category -> ISO day, from earlier nights' candidates; missing = never = 10,000 days). Highest
 * wins, ties by list order. A category of weight w comes up about every (sum of weights) / w nights, so every
 * category gets a night within 3 x (number of categories) nights, and a weight change only shifts the scores instead of
 * jumping to an unrelated spot in a rotation. All weights 1 = least recently written = the plain rotation. Pure:
 * the same inputs on the same day give the same pick. `lastWritten` may be a Map or a plain object.
 */
const pickLiveCategory = (categories, weights = null, lastWritten = null, today = new Date()) => {
  const todayDay = Math.floor(Date.parse(map.isoDay(today)) / DAY_MS);
  const lastOf = c => (lastWritten instanceof Map ? lastWritten.get(c) : lastWritten?.[c]);
  let best = null;
  let bestScore = -Infinity;
  for (const category of categories) {
    const last = Date.parse(String(lastOf(category) ?? ''));
    const days = Number.isFinite(last) ? Math.max(0, todayDay - Math.floor(last / DAY_MS)) : NEVER_WRITTEN_DAYS;
    const score = weightOf(weights, category) * days;
    if (score > bestScore) { best = category; bestScore = score; }
  }
  return best;
};

/** The keep rate the ask is sized by: a number in [min, max], or the fallback when unknown. */
const liveKeepRate = rate => {
  const r = Number(rate);
  return Number.isFinite(r) && r > 0 ? Math.max(LIVE_KEEP_RATE.min, Math.min(LIVE_KEEP_RATE.max, r)) : LIVE_KEEP_RATE.fallback;
};

const num = value => { const n = Number(value); return Number.isFinite(n) && n > 0 ? n : 0; };

/**
 * The night's Live ask from the floors (CR-B.4, D17). `pace` = { floors, paces, soonest?, keepRate } (category -> a
 * month's questions; `soonest` = the fewest months any active venue has left, null = none). Returns null when no
 * category has a floor (nothing to aim at), else { total, byCategory, order }:
 *   total       ceil(sum of floors / 30 / keepRate), at most `max`
 *   byCategory  category -> asked, in proportion to need = floor + max(0, floor - pace), largest remainder; >= 1 each
 *               while there is room, so no category with a floor goes a night unwritten
 *   order       the categories with an ask: below floor first, then the soonest to run out, then pickLiveCategory's score
 * Current Events is never part of it (no floor; see LIVE_CE_ASK).
 */
const liveAskPlan = ({ categories, pace, weights = null, lastWritten = null, today = new Date(), max = LIVE_MAX_ASK }) => {
  const regular = categories.filter(c => c !== map.CURRENT_EVENTS);
  const floors = pace?.floors ?? {}, paces = pace?.paces ?? {}, soonest = pace?.soonest ?? {};
  const need = new Map(regular.map(c => [c, num(floors[c]) + Math.max(0, num(floors[c]) - num(paces[c]))]).filter(([, n]) => n > 0));
  const floorTotal = [...need.keys()].reduce((sum, c) => sum + num(floors[c]), 0);
  if (!floorTotal) return null;
  const total = Math.min(max, Math.ceil(floorTotal / 30 / liveKeepRate(pace?.keepRate)));
  const needTotal = [...need.values()].reduce((a, b) => a + b, 0);
  const byCategory = {};
  const remainders = [];
  for (const [c, n] of need) {
    const exact = (total * n) / needTotal;
    byCategory[c] = Math.floor(exact);
    remainders.push([c, exact - byCategory[c], n]);
  }
  // What rounding left over (fewer than the number of categories): categories still at 0 first, then the largest
  // remainders, then the largest need.
  const left = total - Object.values(byCategory).reduce((a, b) => a + b, 0);
  remainders.sort((a, b) => (byCategory[a[0]] ? 1 : 0) - (byCategory[b[0]] ? 1 : 0) || b[1] - a[1] || b[2] - a[2]);
  for (let i = 0; i < left && i < remainders.length; i++) byCategory[remainders[i][0]]++;
  for (const c of Object.keys(byCategory)) if (!byCategory[c]) delete byCategory[c];
  const months = c => (Number.isFinite(Number(soonest[c])) && soonest[c] !== null ? Number(soonest[c]) : Infinity);
  const below = c => num(paces[c]) < num(floors[c]);
  const rank = new Map(orderLiveCategories(regular, weights, lastWritten, today).map((c, i) => [c, i]));
  const order = Object.keys(byCategory).sort((a, b) => Number(below(b)) - Number(below(a)) || months(a) - months(b) || rank.get(a) - rank.get(b));
  return { total, byCategory, order };
};

/** Every category by pickLiveCategory's score, best first (ties by list order). */
const orderLiveCategories = (categories, weights = null, lastWritten = null, today = new Date()) => {
  const rest = [...categories], out = [];
  while (rest.length) {
    const best = pickLiveCategory(rest, weights, lastWritten, today);
    out.push(best); rest.splice(rest.indexOf(best), 1);
  }
  return out;
};

/**
 * The night's writing plan for one game. Speed: every category, ASK / DELIVER. Live with `pace` (CR-B.4): liveAskPlan's
 * categories in order (+ Current Events, LIVE_CE_ASK), `ask.byCategory`, up to LIVE_DAILY_REVIEW waiting. Live
 * without floors: one category (`pickLiveCategory`: `weights` category -> 1..3 from the runway, null = even;
 * `lastWritten` category -> ISO day from earlier nights), LIVE_ASK asked. Returns { categories, ask, deliver,
 * deliverTotal }; deliverTotal = what may wait for Andrew tonight (never more than asked).
 */
const nightPlan = (game, categories, today = new Date(), weights = null, lastWritten = null, pace = null) => {
  if (game !== 'live') return { categories: [...categories], ask: ASK, deliver: DELIVER, deliverTotal: DELIVER.regular + DELIVER.currentEvents };
  const plan = pace ? liveAskPlan({ categories, pace, weights, lastWritten, today }) : null;
  if (plan) {
    const ce = categories.includes(map.CURRENT_EVENTS) ? LIVE_CE_ASK : 0;
    return { categories: [...plan.order, ...(ce ? [map.CURRENT_EVENTS] : [])],
      ask: { regular: plan.total, currentEvents: ce, byCategory: plan.byCategory },
      deliver: LIVE_DELIVER, deliverTotal: Math.min(LIVE_DAILY_REVIEW, plan.total + ce) };
  }
  const category = pickLiveCategory(categories, weights, lastWritten, today);
  const ce = category === map.CURRENT_EVENTS;
  return { categories: [category], ask: { regular: ce ? 0 : LIVE_ASK, currentEvents: ce ? LIVE_ASK : 0 },
    deliver: LIVE_DELIVER, deliverTotal: Math.min(LIVE_DAILY_REVIEW, LIVE_ASK) };
};

/**
 * Star cap (D15). `stats` maps subjectKey -> { count, lastWritten } for the game's bank (active + waiting).
 * Candidates are checked in order; an accepted one counts against later ones in the same batch.
 * Returns one result per candidate: { ok:true } or { ok:false, reason:'star-cap', detail:'cap'|'gap' }.
 */
const checkStarCap = (candidates, stats, now = new Date(), { cap = STAR_CAP, gapDays = GAP_DAYS } = {}) => {
  const cutoff = new Date(now).getTime() - gapDays * DAY_MS;
  const accepted = new Map();
  return candidates.map(candidate => {
    const key = candidate?.subjectKey;
    if (!key) return { ok: false, reason: 'star-cap', detail: 'missing-subject' };
    const stat = stats.get(key);
    const count = (stat?.count ?? 0) + (accepted.get(key) ?? 0);
    if (count >= cap) return { ok: false, reason: 'star-cap', detail: 'cap' };
    if (accepted.has(key) || (stat?.lastWritten && Date.parse(stat.lastWritten) > cutoff)) return { ok: false, reason: 'star-cap', detail: 'gap' };
    accepted.set(key, (accepted.get(key) ?? 0) + 1);
    return { ok: true };
  });
};

/**
 * The brief's avoid list for one category, one entry per subjectKey. Order, so a cut at `limit` never drops the ones that
 * matter most: Andrew's rejects, subjects waiting or kept, subjects at the cap (most used first), then the rest (inside
 * the gap, or thrown out as a repeat), newest first.
 * `subjects` rows come from question_variety_stats: { subjectKey, subject, categories, count, lastWritten }.
 * `memory` { rejected, waiting, tried } from question_writer_memory: rows of { subject, category, date }.
 * `onCut(n)` is called when n subjects didn't fit.
 */
const avoidList = (subjects, category, now = new Date(), { cap = STAR_CAP, gapDays = GAP_DAYS, limit = AVOID_LIMIT, memory = null, onCut = null } = {}) => {
  const cutoff = new Date(now).getTime() - gapDays * DAY_MS;
  const newest = rows => [...rows].sort((a, b) => time(b.date) - time(a.date) || a.subject.localeCompare(b.subject));
  const remembered = name => (memory?.[name] ?? []).filter(row => row.category === category && typeof row.subject === 'string');
  const bank = subjects.filter(s => (s.categories ?? []).includes(category));
  const capped = bank.filter(s => s.count >= cap).sort((a, b) => b.count - a.count || a.subject.localeCompare(b.subject));
  const recent = bank.filter(s => s.count < cap && s.lastWritten && Date.parse(s.lastWritten) > cutoff)
    .map(s => ({ subject: s.subject, date: s.lastWritten }));
  const out = new Map();
  for (const { subject } of [...newest(remembered('rejected')), ...newest(remembered('waiting')), ...capped,
    ...newest([...recent, ...remembered('tried')])]) {
    const key = map.subjectKey(subject);
    if (key && !out.has(key)) out.set(key, subject);
  }
  if (out.size > limit) onCut?.(out.size - limit);
  return [...out.values()].slice(0, limit);
};

module.exports = { ASK, DELIVER, LIVE_ROUND, LIVE_ASK, LIVE_PROMPT_MAX, LIVE_MAX_ASK, LIVE_CE_ASK, LIVE_DAILY_REVIEW, LIVE_DELIVER, LIVE_MAX_WEIGHT,
  LIVE_KEEP_RATE, liveKeepRate, liveAskPlan, orderLiveCategories, pickLiveCategory, nightPlan, STAR_CAP, GAP_DAYS, AVOID_LIMIT, withWaiting,
  chooseSlots, checkStarCap, avoidList, cellsFor };
