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
// Live (Andrew, 2026-11-16): each night writes one category, rotating through all of them (Current Events included).
// A Live round is 15 questions from one category (QUESTIONS_PER_ROUND, lib/liveShowdownEngine.ts).
// Admin simplification Phase 7 (D11): 40 asked and up to 25 waiting for Andrew a night (was 24 / 15), ~1.6x for
// rejects, so about 1.5x as many get published. Categories behind their runway target come up more often (weights).
const LIVE_ROUND = 15;
const LIVE_ASK = 40;
const LIVE_DAILY_REVIEW = 25;
const LIVE_DELIVER = Object.freeze({ regular: LIVE_DAILY_REVIEW, currentEvents: LIVE_DAILY_REVIEW });
const LIVE_MAX_WEIGHT = 3;
const STAR_CAP = 5; // D15: at most 5 questions per subject in a game's bank (active + waiting)
const GAP_DAYS = 30; // D15: nothing new about a subject written in the last 30 days
const DAY_MS = 86_400_000;

const cellKey = (areaId, era) => `${areaId}|${era}`;
const time = value => (value ? Date.parse(value) : Number.NEGATIVE_INFINITY);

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

  // Even rotation: consecutive categories starting at a different one each day.
  const perCategory = new Map(regularCategories.map(c => [c, 0]));
  for (let i = 0; i < ask.regular && regularCategories.length; i++) {
    const category = regularCategories[(day + i) % regularCategories.length];
    perCategory.set(category, perCategory.get(category) + 1);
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

/**
 * The night's writing plan for one game. Speed: every category, ASK / DELIVER. Live: one category (`pickLiveCategory`:
 * `weights` category -> 1..3 from the runway, null = even; `lastWritten` category -> ISO day from earlier nights),
 * LIVE_ASK asked and up to LIVE_DAILY_REVIEW waiting for review. Returns { categories, ask, deliver, deliverTotal }.
 */
const nightPlan = (game, categories, today = new Date(), weights = null, lastWritten = null) => {
  if (game !== 'live') return { categories: [...categories], ask: ASK, deliver: DELIVER, deliverTotal: DELIVER.regular + DELIVER.currentEvents };
  const category = pickLiveCategory(categories, weights, lastWritten, today);
  const ce = category === map.CURRENT_EVENTS;
  return { categories: [category], ask: { regular: ce ? 0 : LIVE_ASK, currentEvents: ce ? LIVE_ASK : 0 },
    deliver: LIVE_DELIVER, deliverTotal: LIVE_DAILY_REVIEW };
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
 * The brief's avoid list for one category: subjects at the cap or inside the gap, most used first.
 * `subjects` rows come from question_variety_stats: { subjectKey, subject, categories, count, lastWritten }.
 */
const avoidList = (subjects, category, now = new Date(), { cap = STAR_CAP, gapDays = GAP_DAYS, limit = 80 } = {}) => {
  const cutoff = new Date(now).getTime() - gapDays * DAY_MS;
  return subjects
    .filter(s => (s.categories ?? []).includes(category) && (s.count >= cap || (s.lastWritten && Date.parse(s.lastWritten) > cutoff)))
    .sort((a, b) => b.count - a.count || a.subject.localeCompare(b.subject))
    .slice(0, limit)
    .map(s => s.subject);
};

module.exports = { ASK, DELIVER, LIVE_ROUND, LIVE_ASK, LIVE_DAILY_REVIEW, LIVE_DELIVER, LIVE_MAX_WEIGHT, pickLiveCategory, nightPlan, STAR_CAP, GAP_DAYS, chooseSlots, checkStarCap, avoidList, cellsFor };
