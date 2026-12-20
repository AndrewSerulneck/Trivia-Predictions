import { createGame, isOver, phaseKey, reduce, teamSeats, turnKey } from "@/lib/crowdSourced/engine";
import { seededRandom } from "@/lib/crowdSourced/random";
import { CROWD_SOURCED_RULES as RULES, endGraceMs } from "@/lib/crowdSourced/rules";
import { boardAnswers, boardPoints } from "@/lib/crowdSourced/scoring";
import { addSuggestion, EMPTY_SUGGESTIONS, type SuggestionLog } from "@/lib/crowdSourced/suggestions";
import { publicView, seatView, tvView } from "@/lib/crowdSourced/view";
import { HEARTBEAT_MS } from "@/lib/crowdSourced/live";
import { dueAt } from "@/lib/crowdSourced/seat";
import { TEAM_IDS, type Board, type Effect, type GameEvent, type GameState, type TeamId, type Verdict } from "@/lib/crowdSourced/types";

// Made-up content. Every hidden word starts with "HIDDEN" and every typed word with "TYPED", so a leak is a text search.
export const makeBoard = (id: string, people: number[], extra: Partial<Board> = {}): Board => ({
  id,
  question: `Question ${id}?`,
  style: "standard",
  topic: `topic ${id}`,
  people: 100,
  answers: people.map((n, i) => ({ id: `${id}-a${i + 1}`, label: `HIDDEN ${id} ${i + 1}`, aliases: [`HIDDENALIAS ${id} ${i + 1}`], people: n })),
  ...extra,
});

export const makeGameBoards = (seed: number): { boards: Board[]; closingBoards: Board[] } => {
  const random = seededRandom(seed);
  const all = Array.from({ length: RULES.boardsPerGame + RULES.closingQuestions + 1 }, (_, n) => {
    const count = 4 + Math.floor(random() * 4);
    const asked = 20 + Math.floor(random() * 180);
    const weights = Array.from({ length: count }, (_x, i) => (1 / (i + 1.5)) * (0.7 + random() * 0.6));
    const sum = weights.reduce((a, b) => a + b, 0) * (1.05 + random() * 0.25);
    return makeBoard(`b${n + 1}`, weights.map((w) => Math.max(1, Math.floor((w / sum) * asked))), { people: asked });
  });
  return { boards: all.slice(0, RULES.boardsPerGame), closingBoards: all.slice(RULES.boardsPerGame) };
};

export interface SimOptions {
  seed: number;
  sizes: [number, number];
  skill?: [number, number];
  /** Leaving, dropping, crashed judges, unsafe text, stale and repeated events. */
  chaos?: boolean;
  /** Check every seat's view after every event (slow). Otherwise the public view and one seat. */
  checkAllViews?: boolean;
  /** Average time a player takes to answer; 13 s by default. Over the clock, every clock runs out. */
  thinkMs?: number;
  /** Sees the game after every event that changed it. */
  onState?: (state: GameState, log: SuggestionLog, nowMs: number) => void;
}

export interface SimReport {
  final: GameState;
  minutes: number;
  beforeClosing: Record<TeamId, number> | null;
  events: number;
  problems: string[];
}

interface Found { seatId: string; label: string; points: number }

/** Typed words the TV may show once judged, keyed by round: read by the judge and not unsafe. */
const showableKey = (board: number, text: string): string => `${board} ${text}`;

/** Every string the views may show right now, worked out separately from view.ts. */
const leakProblems = (
  state: GameState,
  log: SuggestionLog,
  seatIds: string[],
  best: Found | null,
  showable: ReadonlySet<string>,
): string[] => {
  const problems: string[] = [];
  const allowed = new Set<string>();
  // The finish names the best answer somebody found, whichever question it was from, and no other.
  if (state.phase === "complete" && best) allowed.add(best.label);
  if (JSON.stringify(publicView(state).best) !== JSON.stringify(state.phase === "complete" ? best : null)) problems.push(`wrong best answer in ${state.phase}`);
  const b = state.board;
  if (b) {
    const content = state.boards[b.index];
    const open = state.phase === "board_reveal" || state.phase === "halftime";
    for (const a of boardAnswers(content)) if (open || b.revealed.some((r) => r.answerId === a.id)) allowed.add(a.label);
  }
  const closingOpen = state.closing && (state.phase === "closing_reveal" || state.phase === "complete") && state.closing.result;
  if (state.closing && closingOpen) for (const a of state.closingBoards[state.closing.index].answers) allowed.add(a.label);
  const typedOk = new Set<string>();
  for (const j of b?.tipOffResult?.judged ?? []) if (!j.unsafe) typedOk.add(j.text);
  if (closingOpen) for (const j of state.closing?.result?.judged ?? []) if (!j.unsafe) typedOk.add(j.text);
  for (const r of [b?.turnResult, b?.swingResult]) if (r?.text) typedOk.add(r.text);

  const scan = (json: string, mine: ReadonlySet<string>, who: string): void => {
    for (const match of json.match(/HIDDEN[^"]*/g) ?? []) if (!allowed.has(match)) problems.push(`${who} saw ${match} in ${state.phase}`);
    for (const match of json.match(/TYPED[^"]*/g) ?? []) if (!typedOk.has(match) && !mine.has(match)) problems.push(`${who} saw ${match} in ${state.phase}`);
    if (/b\d+-a\d/.test(json)) problems.push(`${who} saw an answer id in ${state.phase}`);
    if (json.includes('"seed"')) problems.push(`${who} saw the seed`);
  };
  scan(JSON.stringify(publicView(state)), new Set(), "everyone");
  // The TV also sees the words of every guess of this round once judged, unless unsafe or unread (TV plan D2, D5).
  const tvTyped = new Set<string>();
  for (const x of [...(b?.log ?? [])]) if (x.text && b && showable.has(showableKey(b.index, x.text))) tvTyped.add(x.text);
  scan(JSON.stringify(tvView(state)), tvTyped, "the TV");
  for (const id of seatIds) {
    const seat = state.seats.find((s) => s.id === id);
    const mine = new Set<string>();
    const key = turnKey(state);
    for (const s of log.items) if (key && log.turnKey === key && s.team === seat?.team) mine.add(s.text);
    const own = [...(state.judging?.submissions ?? []), ...(b?.tipOff ?? []), ...(state.closing?.submissions ?? [])];
    for (const x of own) if (x.seatId === id) mine.add(x.text);
    scan(JSON.stringify(seatView(state, id, log)), mine, id);
  }
  return problems;
};

export const playGame = (options: SimOptions): SimReport => {
  const random = seededRandom(options.seed);
  const skill = options.skill ?? [0.5, 0.5];
  let now = 1_000_000;
  let state = createGame({ seed: options.seed, nowMs: now });
  let log = EMPTY_SUGGESTIONS;
  let events = 0;
  let texts = 0;
  let beforeClosing: Record<TeamId, number> | null = null;
  const problems: string[] = [];
  const gone = new Set<string>();
  const verdictFor = new Map<string, Verdict>();
  const paid = new Map<number, string>();
  let best: Found | null = null;
  const bestRound = { regulars: 0, walk_ins: 0 };
  const heard = new Set<string>();
  const showable = new Set<string>();
  /** The MVP's count, from what came out: answers put on the stage, and each team's best Closing Time answer. */
  const found = new Map<string, number>();
  const credited = new Set<string>();
  const credit = (key: string, seatId: string, points: number): void => {
    if (credited.has(key)) return;
    credited.add(key);
    found.set(seatId, (found.get(seatId) ?? 0) + points);
  };

  /** The best answer found, worked out from what came out rather than from the engine's own note of it. */
  const listen = (next: GameState): void => {
    const b = next.board;
    const c = next.closing;
    const content = b ? next.boards[b.index] : c ? next.closingBoards[c.index] : null;
    if (b) for (const r of b.revealed) credit(`${next.boards[b.index].id} ${r.answerId}`, r.seatId, boardPoints(next.boards[b.index])[r.answerId]);
    if (c?.result) {
      const board = next.closingBoards[c.index];
      for (const team of TEAM_IDS) {
        const top = c.result.best[team];
        const by = top && c.result.judged.find((j) => j.id === top.submissionId);
        if (top && by) credit(`${board.id} best ${team}`, by.seatId, boardPoints(board)[top.answerId]);
      }
    }
    const came = b ? b.revealed : (c?.result?.judged ?? []);
    for (const { answerId, seatId } of came) {
      if (!content || !answerId || heard.has(`${content.id} ${answerId} ${seatId}`)) continue;
      heard.add(`${content.id} ${answerId} ${seatId}`);
      const points = boardPoints(content)[answerId];
      if (!best || points > best.points) best = { seatId, label: content.answers.find((a) => a.id === answerId)?.label ?? "", points };
    }
  };

  const seen = (): Record<string, number> =>
    Object.fromEntries(state.seats.filter((s) => !s.left && !gone.has(s.id)).map((s) => [s.id, now]));

  const send = (event: GameEvent): Effect[] => {
    const previous = state;
    const { state: next, effects, reason } = reduce(state, { ...event, seen: seen() }, now);
    events += 1;
    // Judged now: by the judge's verdict, or by the clock after a crash (a "no" nobody read).
    const judging = previous.phase === "judging" && (event.type === "verdict" || event.type === "deadline") ? previous.judging : null;
    if (!reason && judging) {
      for (const x of judging.submissions) {
        const v = event.type === "verdict" ? event.verdicts[x.id] : undefined;
        const read = v !== undefined && (v.kind === "match" || (v.kind === "none" && !v.degraded));
        if (read && previous.board) showable.add(showableKey(previous.board.index, x.text));
      }
    }
    if (reason) {
      if (next !== previous) problems.push(`a rejected ${event.type} changed the state`);
      if (effects.length) problems.push(`a rejected ${event.type} had effects`);
      return [];
    }
    if (next.version !== previous.version + 1) problems.push(`version went ${previous.version} to ${next.version}`);
    if (next.step < previous.step) problems.push("step went down");
    for (const team of ["regulars", "walk_ins"] as const) {
      if (!Number.isInteger(next.scores[team])) problems.push("score is not an integer");
      if (next.scores[team] < previous.scores[team]) problems.push("score went down");
    }
    // The pot moves once per board, all of it, and only when `paid` is stamped.
    const gained = next.scores.regulars + next.scores.walk_ins - previous.scores.regulars - previous.scores.walk_ins;
    if (next.board?.paid && !(previous.board?.index === next.board.index && previous.board.paid)) {
      const key = next.board.index;
      const points = boardPoints(next.boards[key]);
      const pot = next.board.revealed.reduce((sum, r) => sum + points[r.answerId], 0) * RULES.boardMultipliers[key];
      if (paid.has(key)) problems.push(`board ${key + 1} paid twice`);
      if (gained !== pot || next.board.paid.points !== pot) problems.push(`board ${key + 1} paid ${gained}, pot was ${pot}`);
      paid.set(key, next.board.paid.team);
      bestRound[next.board.paid.team] = Math.max(bestRound[next.board.paid.team], pot);
    } else if (gained !== 0 && next.phase !== "closing_reveal") {
      problems.push(`score moved in ${next.phase}`);
    }
    if (next.phase === "closing_intro" && !beforeClosing) beforeClosing = { ...next.scores };
    state = next;
    listen(next);
    options.onState?.(state, log, now);
    const ids = options.checkAllViews ? state.seats.map((s) => s.id) : [];
    if (options.checkAllViews || events % 25 === 0) problems.push(...leakProblems(state, log, ids, best, showable));
    if (options.chaos && random() < 0.02) state = JSON.parse(JSON.stringify(state)) as GameState;
    return effects;
  };

  const skillOf = (team: TeamId): number => skill[team === "regulars" ? 0 : 1];

  const prepareVerdict = (id: string, team: TeamId): void => {
    const ask = state.phase;
    const board = state.board ? state.boards[state.board.index] : state.closingBoards[state.closing?.index ?? 0];
    const answers = boardAnswers(board);
    const revealed = new Set(state.board?.revealed.map((r) => r.answerId) ?? []);
    const left = answers.filter((a) => !revealed.has(a.id));
    const roll = random();
    // Guessed pace, the same shape as docs/crowd-sourced-mockups/tools/sim2.cjs: easier while more is hidden.
    const hitChance = Math.min(0.95, (0.44 + 0.56 * skillOf(team)) * Math.pow(left.length / answers.length, 0.55) * (ask === "turn" || ask === "swing" ? 1 : 0.85));
    if (options.chaos && roll > 0.985) verdictFor.set(id, { kind: "unsafe" });
    else if (options.chaos && roll > 0.97) verdictFor.set(id, { kind: "none", degraded: true });
    else if (options.chaos && roll > 0.96) verdictFor.set(id, { kind: "match", answerId: "not-on-this-board" });
    else if (revealed.size > 0 && roll > 0.93) verdictFor.set(id, { kind: "match", answerId: [...revealed][0] });
    else if (roll < hitChance && left.length > 0) {
      const weights = left.map((a) => a.people);
      let pick = random() * weights.reduce((a, b) => a + b, 0);
      const at = weights.findIndex((w) => (pick -= w) <= 0);
      verdictFor.set(id, { kind: "match", answerId: left[Math.max(0, at)].id });
    } else verdictFor.set(id, { kind: "none" });
  };

  const answer = (seatId: string): Effect[] => {
    const seat = state.seats.find((s) => s.id === seatId);
    const id = `s${(texts += 1)}`;
    if (seat) prepareVerdict(id, seat.team);
    return send({ type: "submit", seatId, phaseKey: phaseKey(state), submissionId: id, text: `TYPED ${texts}` });
  };

  const runEffects = (effects: Effect[]): void => {
    for (const effect of effects) {
      if (effect.type !== "judge") continue;
      if (options.chaos && random() < 0.02) continue; // the judge crashed; a phone's deadline recovers it
      now += 300 + Math.floor(random() * 1500);
      const verdicts = Object.fromEntries(effect.judging.submissions.map((s) => [s.id, verdictFor.get(s.id) ?? { kind: "none" as const }]));
      send({ type: "verdict", judgingId: effect.judging.id, verdicts });
      if (options.chaos && random() < 0.1) send({ type: "verdict", judgingId: effect.judging.id, verdicts });
    }
  };

  const chaosStep = (): void => {
    if (!options.chaos || state.seats.length === 0) return;
    const roll = random();
    const seat = state.seats[Math.floor(random() * state.seats.length)];
    if (roll < 0.01) send({ type: "leave", seatId: seat.id });
    else if (roll < 0.03) gone.add(seat.id);
    else if (roll < 0.06) {
      gone.delete(seat.id);
      send({ type: "join", seatId: seat.id, team: seat.team });
    } else if (roll < 0.08) send({ type: "submit", seatId: seat.id, phaseKey: phaseKey(state), submissionId: `odd${texts}`, text: "TYPED odd" });
    else if (roll < 0.09) send({ type: "deadline", phaseKey: `${state.phase}:${state.step - 1}` });
    else if (roll < 0.1) send({ type: "join", seatId: "stranger", team: "regulars" });
    else if (roll < 0.12) send({ type: "presence", acted: seat.id });
  };

  options.sizes.forEach((size, t) => {
    for (let i = 0; i < size; i += 1) {
      send({ type: "join", seatId: `${t ? "w" : "r"}${i + 1}`, team: t ? "walk_ins" : "regulars" });
    }
  });
  const startedAt = now;
  send({ type: "start", seatId: "r1", ...makeGameBoards(options.seed) });

  const think = (limitMs: number): number => {
    const n = Math.sqrt(-2 * Math.log(1 - random())) * Math.cos(2 * Math.PI * random());
    return options.chaos && random() < 0.04 ? limitMs + 1 : Math.max(2000, Math.min(limitMs + 1, (options.thinkMs ?? 13_000) + 6000 * n));
  };

  for (let guard = 0; guard < 3000 && !isOver(state); guard += 1) {
    chaosStep();
    if (isOver(state)) break;
    const key = phaseKey(state);
    const limit = Math.max(0, (state.deadlineAt ?? now) - now);
    let waiting: string[] = [];
    if (state.phase === "tip_off" && state.board) waiting = [state.board.openers.regulars, state.board.openers.walk_ins];
    else if (state.phase === "turn" && state.board?.turn) waiting = [state.board.turn.seatId];
    else if (state.phase === "swing" && state.board?.swing) waiting = [state.board.swing.seatId];
    else if (state.phase === "closing") waiting = state.seats.filter((s) => !s.left).map((s) => s.id);
    waiting = waiting.filter((id) => !gone.has(id) && !state.seats.find((s) => s.id === id)?.left);

    const turn = turnKey(state);
    const up = state.seats.find((s) => s.id === waiting[0]);
    if (turn && up && random() < 0.5) {
      for (const mate of teamSeats(state, up.team)) {
        log = addSuggestion(state, log, { id: `g${(texts += 1)}`, seatId: mate.id, turnKey: turn, text: `TYPED idea ${texts}` }, now).log;
      }
    }

    const from = now;
    const arrivals = waiting.map((id) => ({ id, at: from + think(limit) })).sort((a, b) => a.at - b.at);
    for (const { id, at } of arrivals) {
      if (phaseKey(state) !== key || at > from + limit) break;
      now = Math.max(now, Math.round(at));
      runEffects(answer(id));
    }
    if (phaseKey(state) !== key || isOver(state)) continue;
    now = Math.max(now, (state.deadlineAt ?? now) + endGraceMs(state.phase));
    const effects = send({ type: "deadline", phaseKey: key });
    if (phaseKey(state) === key && !isOver(state)) problems.push(`stuck in ${key}`);
    runEffects(effects);
    if (problems.length > 20) break;
  }

  if (!isOver(state)) problems.push(`never ended (${state.phase})`);
  if (state.phase === "complete") {
    if (!state.result) problems.push("complete without a result");
    if (state.result?.reason === "played" && paid.size !== RULES.boardsPerGame) problems.push(`${paid.size} boards paid`);
    if (state.boardsFinished !== paid.size) problems.push("boardsFinished is wrong");
  }
  if (JSON.stringify(state.bestRound) !== JSON.stringify(bestRound)) problems.push("bestRound is wrong");
  problems.push(...leakProblems(state, log, state.seats.map((s) => s.id), best, showable));
  // MVP (TV plan D7): whoever found the most, ties sharing it; nobody if nothing was found.
  if (state.phase === "complete") {
    const top = Math.max(0, ...found.values());
    const mvp = top > 0 ? { seatIds: state.seats.map((s) => s.id).filter((id) => found.get(id) === top), points: top } : null;
    if (JSON.stringify(tvView(state).mvp) !== JSON.stringify(mvp)) problems.push(`wrong MVP: ${JSON.stringify(tvView(state).mvp)}, not ${JSON.stringify(mvp)}`);
  }
  return { final: state, minutes: (now - startedAt) / 60_000, beforeClosing, events, problems };
};

/**
 * Everyone's phones lose the network at a random moment of a game nobody is answering, and come back up to five seconds
 * apart. They heartbeat and ask to move on as the real ones do. Says how the game stands 100 s after that.
 */
export const playThroughCutOff = (seed: number, teamSize: number, cutOffMs: number): "playing" | "forfeit" | "abandoned" => {
  const random = seededRandom(seed);
  const upTo = (ms: number): number => Math.floor(random() * ms);
  const start = 1_000_000;
  let now = start;
  let state = createGame({ seed, nowMs: now });
  const phones = Array.from({ length: teamSize * 2 }, (_, i) => ({ id: `p${i}`, seen: start, beatAt: start + upTo(HEARTBEAT_MS), backAt: 0, online: true }));
  const send = (event: GameEvent): void => {
    state = reduce(state, { ...event, seen: Object.fromEntries(phones.map((p) => [p.id, p.seen])) }, now).state;
  };
  const reached = (p: (typeof phones)[number]): void => {
    p.seen = now;
    p.beatAt = now + HEARTBEAT_MS;
  };
  phones.forEach((p, i) => send({ type: "join", seatId: p.id, team: i % 2 ? "walk_ins" : "regulars" }));
  send({ type: "start", seatId: phones[0].id, ...makeGameBoards(seed) });
  const outAt = start + 20_000 + upTo(200_000);
  for (const p of phones) p.backAt = outAt + cutOffMs + 200 + upTo(5_000);
  for (; now < outAt + cutOffMs + 100_000 && !isOver(state); now += 100) {
    for (const p of phones) {
      const back = !p.online && now >= p.backAt;
      p.online = now < outAt || now >= p.backAt;
      if (back || (p.online && now >= p.beatAt)) reached(p);
      if (back) send({ type: "join", seatId: p.id, team: "regulars" });
    }
    const first = phones.find((p) => p.online);
    const due = dueAt(publicView(state));
    if (first && due !== null && now >= due) {
      reached(first);
      send({ type: "deadline", phaseKey: phaseKey(state) });
    }
  }
  return state.phase === "abandoned" ? "abandoned" : state.result ? "forfeit" : "playing";
};
