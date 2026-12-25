import { describe, expect, it } from "vitest";
import { createGame, phaseKey, reduce, turnKey } from "@/lib/crowdSourced/engine";
import { CROWD_SOURCED_RULES as RULES, endGraceMs } from "@/lib/crowdSourced/rules";
import { addSuggestion, EMPTY_SUGGESTIONS, suggestionsFor } from "@/lib/crowdSourced/suggestions";
import { mvpOf, publicView, seatView, tvView } from "@/lib/crowdSourced/view";
import type { Board, Effect, GameEvent, GameState, Phase, Verdict } from "@/lib/crowdSourced/types";
import { makeBoard } from "@/tests/helpers/crowdSourcedSim";

const T0 = 1_000_000;
const PEOPLE = [40, 25, 15, 10]; // points 40, 25, 15, 10
const BOARDS = ["b1", "b2", "b3", "b4", "b5"].map((id) => makeBoard(id, PEOPLE));
const CLOSING = ["b6", "b7", "b8", "b9"].map((id) => makeBoard(id, PEOPLE));

/** Drives the engine like the server would. Everyone is present unless listed in `gone`. */
class Game {
  now = T0;
  state: GameState;
  reason: string | undefined;
  effects: Effect[] = [];
  gone = new Set<string>();
  n = 0;

  constructor(r = 2, w = 2, seed = 1) {
    this.state = createGame({ seed, nowMs: T0 });
    for (let i = 1; i <= Math.max(r, w); i += 1) {
      if (i <= r) this.send({ type: "join", seatId: `r${i}`, team: "regulars" });
      if (i <= w) this.send({ type: "join", seatId: `w${i}`, team: "walk_ins" });
    }
  }
  send(event: GameEvent): this {
    const seen = Object.fromEntries(this.state.seats.filter((s) => !s.left && !this.gone.has(s.id)).map((s) => [s.id, this.now]));
    const out = reduce(this.state, { seen, ...event }, this.now);
    this.state = out.state;
    this.reason = out.reason;
    this.effects = out.effects;
    return this;
  }
  start(boards: Board[] = BOARDS, closingBoards: Board[] = CLOSING): this {
    return this.send({ type: "start", seatId: this.state.hostSeatId ?? "", boards, closingBoards });
  }
  wait(ms: number): this {
    this.now += ms;
    return this;
  }
  /** Lets the clock run out. */
  next(): this {
    this.now = Math.max(this.now, (this.state.deadlineAt ?? this.now) + endGraceMs(this.state.phase));
    return this.send({ type: "deadline", phaseKey: phaseKey(this.state) });
  }
  /** Time passes with somebody there to move the game on, as opposed to `wait`, where nobody does. */
  playOn(ms: number): this {
    const end = this.now + ms;
    const due = (): number => (this.state.deadlineAt ?? Infinity) + endGraceMs(this.state.phase);
    while (due() <= end) {
      this.now = due();
      this.send({ type: "deadline", phaseKey: phaseKey(this.state) });
    }
    this.now = end;
    return this;
  }
  submit(seatId: string, text = "guess", key = phaseKey(this.state)): this {
    this.n += 1;
    return this.send({ type: "submit", seatId, phaseKey: key, submissionId: `s${this.n}`, text });
  }
  /** One verdict per pending answer, in order. A number is an answer's rank on the board. */
  judge(...verdicts: (number | null | Verdict)[]): this {
    const j = this.state.judging;
    if (!j) throw new Error(`not judging: ${this.state.phase}`);
    const map: Record<string, Verdict> = {};
    j.submissions.forEach((s, i) => {
      const v = verdicts[i] ?? null;
      map[s.id] = typeof v === "number" ? { kind: "match", answerId: `${j.boardId}-a${v}` } : (v ?? { kind: "none" });
    });
    return this.send({ type: "verdict", judgingId: j.id, verdicts: map });
  }
  turn(v: number | null | Verdict): this {
    const b = this.state.board;
    const seat = (b?.swing ?? b?.turn)?.seatId ?? "";
    return this.submit(seat).judge(v);
  }
  toTipOff(): this {
    while (this.state.phase !== "tip_off") this.next();
    return this;
  }
  /** First openers answer; the Regulars win with the 3rd answer unless told otherwise. */
  tipOff(regulars: number | null = 3, walkIns: number | null = null): this {
    this.toTipOff();
    const o = this.board.openers;
    return this.submit(o.regulars).submit(o.walk_ins).judge(regulars, walkIns);
  }
  toTurn(): this {
    return this.tipOff().next();
  }
  miss(): this {
    return this.turn(null).next();
  }
  toSwing(): this {
    return this.toTurn().miss().miss().miss();
  }
  get board() {
    if (!this.state.board) throw new Error("no board");
    return this.state.board;
  }
  get phase(): Phase {
    return this.state.phase;
  }
  /** Unlike comparing `phase`, doesn't make TypeScript think the phase can't change again. */
  is(phase: Phase): boolean {
    return this.state.phase === phase;
  }
  get up(): string | undefined {
    return (this.board.swing ?? this.board.turn)?.seatId;
  }
  get pub() {
    return publicView(this.state);
  }
}
const started = (r = 2, w = 2, seed = 1): Game => new Game(r, w, seed).start();
/** Plays all five boards with nobody scoring after the Tip-Off, so the Regulars win every 15-point pot. */
const toClosing = (g: Game): Game => {
  for (let i = 0; i < RULES.boardsPerGame; i += 1) {
    g.toSwing().turn(null);
    while (g.phase !== "board_reveal") g.next();
    g.next();
    if (g.is("halftime")) g.next();
  }
  return g;
};
const closingRound = (g: Game, verdicts: Record<string, number | null>): Game => {
  g.next();
  const ids = Object.keys(verdicts);
  for (const id of ids) g.submit(id);
  return g.judge(...ids.map((id) => verdicts[id]));
};

describe("the order answers join the stage", () => {
  const orders = (g: Game) => g.pub.board?.answers.map((a) => a.shown?.order ?? null);
  it("is the order they were found, then least popular first", () => {
    const g = started().toTurn();
    expect(orders(g)).toEqual([null, null, 0, null]);
    g.turn(1).next();
    expect(orders(g)).toEqual([1, null, 0, null]);
    g.miss().miss().miss().turn(null);
    while (!g.is("board_reveal")) g.next();
    expect(orders(g)).toEqual([1, 3, 0, 2]);
  });
});

describe("lobby", () => {
  it.each([1, 2, 3, 4, 5].flatMap((r) => [1, 2, 3, 4, 5].map((w) => [r, w])))("starts %i against %i", (r, w) => {
    const g = started(r, w);
    expect(g.phase).toBe("board_intro");
    expect(g.state.deadlineAt).toBe(T0 + RULES.ms.boardIntro);
  });

  it("needs a player on each team", () => {
    expect(new Game(2, 0).start().reason).toBe("team_empty");
    expect(new Game(0, 1).start().reason).toBe("team_empty");
  });

  it("doesn't count an away player toward the start", () => {
    const g = new Game(1, 1);
    g.gone.add("w1");
    g.wait(RULES.awayAfterMs + 1);
    expect(g.start().reason).toBe("team_empty");
  });

  it("seats five a team, lets people switch sides, and refuses both when full", () => {
    const g = new Game(5, 4);
    expect(g.send({ type: "join", seatId: "x", team: "regulars" }).reason).toBe("full");
    expect(g.send({ type: "switch_team", seatId: "w1", team: "regulars" }).reason).toBe("full");
    expect(g.send({ type: "switch_team", seatId: "r1", team: "walk_ins" }).reason).toBeUndefined();
    expect(g.state.seats.filter((s) => s.team === "walk_ins").map((s) => s.id)).toEqual(["w1", "w2", "w3", "w4", "r1"]);
    expect(g.send({ type: "switch_team", seatId: "r1", team: "walk_ins" }).reason).toBe("no_change");
  });

  it("only the host starts, and the host passes on when they leave or go away", () => {
    const g = new Game(2, 2);
    expect(g.state.hostSeatId).toBe("r1");
    expect(g.send({ type: "start", seatId: "w1", boards: BOARDS, closingBoards: CLOSING }).reason).toBe("not_host");
    g.send({ type: "leave", seatId: "r1" });
    expect(g.state.hostSeatId).toBe("w1");
    g.gone.add("w1");
    g.wait(RULES.awayAfterMs + 1).send({ type: "presence" });
    expect(g.state.hostSeatId).toBe("r2");
  });

  it("closes when the last player leaves, and when everyone has been gone a while", () => {
    const g = new Game(1, 0).send({ type: "leave", seatId: "r1" });
    expect(g.phase).toBe("abandoned");
    const h = new Game(1, 1);
    h.gone.add("r1").add("w1");
    expect(h.wait(RULES.staleLobbyAfterMs - 1).send({ type: "presence" }).phase).toBe("lobby");
    expect(h.wait(1).send({ type: "presence" }).phase).toBe("abandoned");
  });

  it("is closed to new players once the first board starts, and nobody can switch", () => {
    const g = started();
    expect(g.send({ type: "join", seatId: "new", team: "regulars" }).reason).toBe("started");
    expect(g.send({ type: "switch_team", seatId: "r1", team: "walk_ins" }).reason).toBe("started");
    expect(g.start().reason).toBe("started");
  });

  it.each<[string, Board[], Board[]]>([
    ["too few boards", BOARDS.slice(1), CLOSING],
    ["too few closing questions", BOARDS, CLOSING.slice(0, 2)],
    ["a repeated board", BOARDS, [...CLOSING.slice(0, 3), BOARDS[0]]],
    ["a three-answer board", [makeBoard("x", [5, 4, 3]), ...BOARDS.slice(1)], CLOSING],
    ["more people on the board than were asked", [makeBoard("x", [50, 40, 30, 20]), ...BOARDS.slice(1)], CLOSING],
  ])("refuses to start with %s", (_, boards, closing) => {
    expect(new Game().start(boards, closing).reason).toBe("bad_boards");
  });
});

describe("Tip-Off", () => {
  it("runs intro 4 s, then 60 s for one opener a team", () => {
    const g = started().next();
    expect(g.phase).toBe("tip_off");
    expect(g.state.deadlineAt).toBe(g.now + 60_000);
    expect(g.board.openers).toEqual({ regulars: "r1", walk_ins: "w1" });
    expect(g.submit("r2").reason).toBe("not_your_turn");
    expect(g.submit("r1").phase).toBe("tip_off");
    expect(g.submit("r1").reason).toBe("already_answered");
    expect(g.pub.board?.answered).toEqual(["regulars"]);
    expect(g.submit("w1").phase).toBe("judging");
  });

  it("the more popular answer wins, and both join the stage and the pot", () => {
    const g = started().tipOff(2, 1);
    expect(g.phase).toBe("tip_off_reveal");
    expect(g.board.tipOffResult?.winner).toBe("walk_ins");
    expect(g.board.pot).toBe(65);
    expect(g.next().board.holder).toBe("walk_ins");
  });

  it("level answers go to whichever reached the server first", () => {
    const g = started().toTipOff();
    g.submit("w1").wait(1).submit("r1").judge(2, 2);
    expect(g.board.tipOffResult?.winner).toBe("walk_ins");
    expect(g.board.revealed).toHaveLength(1);
    expect(g.board.pot).toBe(25);
  });

  it("goes by popularity", () => {
    const close = makeBoard("b1", [404, 403, 100, 50], { people: 1000 });
    const g = new Game().start([close, ...BOARDS.slice(1)]).toTipOff();
    g.submit("r1").submit("w1").judge(2, 1);
    expect(g.board.tipOffResult?.winner).toBe("walk_ins");
  });

  it("one timeout and one hit: the hit wins", () => {
    const g = started().toTipOff().submit("w1").next();
    expect(g.phase).toBe("judging");
    expect(g.judge(4).board.tipOffResult?.winner).toBe("walk_ins");
  });

  it("both miss: the next pair goes", () => {
    const g = started(3, 3).tipOff(null, null).next();
    expect(g.phase).toBe("tip_off");
    expect(g.board.pair).toBe(1);
    expect(g.board.openers).toEqual({ regulars: "r2", walk_ins: "w2" });
  });

  it("two pairs miss at the start: a seeded coin decides, the same way every time", () => {
    const holder = (seed: number) => started(2, 2, seed).tipOff(null, null).next().tipOff(null, null).next().board.holder;
    expect(holder(1)).toBe(holder(1));
    expect(new Set(Array.from({ length: 20 }, (_, i) => holder(i)))).toEqual(new Set(["regulars", "walk_ins"]));
  });

  it("two pairs miss later: the trailing team gets the board", () => {
    const g = started().toSwing().turn(null);
    expect(g.state.scores).toEqual({ regulars: 15, walk_ins: 0 });
    g.next().next().tipOff(null, null).next().tipOff(null, null).next();
    expect(g.board.holder).toBe("walk_ins");
  });

  it("two pairs miss while level later: the team that didn't hold the last board", () => {
    const g = started().tipOff(null, null).next().tipOff(null, null).next();
    const first = g.board.holder;
    g.miss().miss().miss().turn(null).next().next().tipOff(null, null).next().tipOff(null, null).next();
    expect(g.state.scores).toEqual({ regulars: 0, walk_ins: 0 });
    expect(g.board.holder).not.toBe(first);
  });

  it("both time out: no judging, straight to the reveal", () => {
    expect(started().toTipOff().next().phase).toBe("tip_off_reveal");
  });

  it("each member of a full team opens once over five boards", () => {
    const g = started(5, 5);
    const openers: string[] = [];
    for (let i = 0; i < 5; i += 1) {
      g.toTipOff();
      openers.push(g.board.openers.regulars);
      g.toSwing().turn(null).next().next();
    }
    expect(openers).toEqual(["r1", "r2", "r3", "r4", "r5"]);
  });
});

describe("turns", () => {
  it("go in order after the opener, 60 s each, and wrap", () => {
    const g = started(3, 1).toTurn();
    expect(g.state.deadlineAt).toBe(g.now + 60_000);
    const order = [g.up];
    g.turn(1).next();
    order.push(g.up);
    g.turn(2).next();
    order.push(g.up);
    expect(order).toEqual(["r2", "r3", "r1"]);
  });

  it("a one-player team takes every turn", () => {
    const g = started(1, 1).toTurn();
    expect(g.up).toBe("r1");
    expect(g.turn(1).next().up).toBe("r1");
  });

  it("only the active player's answer counts", () => {
    const g = started().toTurn();
    expect(g.up).toBe("r2");
    expect(g.submit("r1").reason).toBe("not_your_turn");
    expect(g.submit("w1").reason).toBe("not_your_turn");
  });

  it("a hit joins the stage and adds to the pot; scores don't move yet", () => {
    const g = started().toTurn().turn(1);
    expect(g.board.pot).toBe(55);
    expect(g.state.scores).toEqual({ regulars: 0, walk_ins: 0 });
    expect(g.effects).toContainEqual({ type: "moment", key: "board:1:answer:2" });
  });

  it("running out of time is a miss", () => {
    const g = started().toTurn().next();
    expect(g.phase).toBe("turn_result");
    expect(g.board.turnResult?.outcome).toBe("timeout");
    expect(g.board.misses).toBe(1);
  });

  it("three misses bring the Swing; two don't", () => {
    const g = started().toTurn().miss().miss();
    expect(g.phase).toBe("turn");
    expect(g.miss().phase).toBe("swing");
  });

  // docs/crowd-sourced-phone-clarity-plan.md Phase 4: the big banners need time to be read.
  it("the miss that hands over the Steal stays up longer than any other result", () => {
    const left = (g: Game): number => (g.state.deadlineAt ?? 0) - g.now;
    const g = started().toTurn();
    expect(left(g.turn(null))).toBe(3_000);
    expect(left(g.next().turn(1))).toBe(3_000);
    expect(left(g.next().turn(null))).toBe(3_000);
    expect(left(g.next().turn(null))).toBe(5_000);
    expect(left(g.next().turn(null))).toBe(6_000);
    expect(g.phase).toBe("swing_result");
    // Run out by the clock, it is the same hand-over. Clearing the round on two misses hands nothing over.
    const late = started().toTurn().miss().miss().next();
    expect([late.board.misses, late.phase, left(late)]).toEqual([3, "turn_result", 5_000]);
    const cleared = started().toTurn().miss().miss().turn(1).next().turn(2).next().turn(4);
    expect(left(cleared)).toBe(3_000);
    expect(left(started().tipOff())).toBe(6_000);
  });

  it("an answer already on the stage is free, on the same clock, twice; the third time is a miss", () => {
    const g = started().toTurn().wait(10_000);
    const turn = g.board.turn?.id;
    for (let i = 0; i < RULES.duplicateRetries; i += 1) {
      g.submit("r2").wait(2_000).judge(3);
      expect(g.phase).toBe("turn");
      expect(g.board.misses).toBe(0);
      expect(g.board.turn).toMatchObject({ id: turn, seatId: "r2", retry: "duplicate" });
      expect((g.state.deadlineAt ?? 0) - g.now).toBe(RULES.ms.turn - 10_000); // judging time isn't charged
    }
    expect(g.turn(3).board.turnResult?.outcome).toBe("miss");
    expect(g.board.misses).toBe(1);
  });

  it("clearing the board wins the pot at once, even with two misses", () => {
    const g = started().toTurn().miss().miss().turn(1).next().turn(2).next().turn(4);
    expect(g.board.turnResult?.cleared).toBe(true);
    expect(g.state.scores).toEqual({ regulars: 90, walk_ins: 0 });
    expect(g.next().phase).toBe("board_reveal");
  });

  it("an id from another board, or a made-up one, is a miss", () => {
    const g = started().toTurn().turn({ kind: "match", answerId: "b2-a1" });
    expect(g.board.turnResult?.outcome).toBe("miss");
  });

  it("unsafe text is a miss nobody sees", () => {
    const g = started().toTurn().submit("r2", "TYPED awful").judge({ kind: "unsafe" });
    expect(g.board.turnResult).toMatchObject({ outcome: "miss", text: null });
    expect(JSON.stringify(g.pub)).not.toContain("awful");
  });

  it("text isn't shown to anyone until it's judged", () => {
    const g = started().toTurn().submit("r2", "TYPED pending");
    expect(JSON.stringify(g.pub)).not.toContain("pending");
    expect(JSON.stringify(seatView(g.state, "r1", EMPTY_SUGGESTIONS))).not.toContain("pending");
    expect(seatView(g.state, "r2", EMPTY_SUGGESTIONS)?.myAnswer).toBe("TYPED pending");
  });

  it("a 'no' without the AI gives one retry with at least ten seconds, once", () => {
    const g = started().toTurn().wait(RULES.ms.turn - 2_000).turn({ kind: "none", degraded: true });
    expect(g.phase).toBe("turn");
    expect(g.board.turn?.retry).toBe("unavailable");
    expect((g.state.deadlineAt ?? 0) - g.now).toBe(RULES.freeRetryMinMs);
    expect(g.turn({ kind: "none", degraded: true }).board.misses).toBe(1);
  });

  describe("an answer nobody could check is shown to nobody else (CR1.3, F8)", () => {
    const UNREAD: Verdict = { kind: "none", degraded: true };

    it("a turn's miss", () => {
      const g = started().toTurn();
      const up = g.up ?? "";
      g.submit(up, "TYPED first").judge(UNREAD).submit(up, "TYPED second").judge(UNREAD);
      expect(g.board.turnResult).toMatchObject({ outcome: "miss", text: "TYPED second", unchecked: true });
      expect(g.pub.board?.turnResult).toMatchObject({ outcome: "miss", text: null });
      expect(JSON.stringify(g.pub)).not.toContain("TYPED");
    });

    it("but a 'no' the AI gave is shown", () => {
      const g = started().toTurn();
      g.submit(g.up ?? "", "TYPED seen").judge({ kind: "none" });
      expect(g.pub.board?.turnResult).toMatchObject({ outcome: "miss", text: "TYPED seen" });
    });

    it("the Swing's miss", () => {
      const g = started(3, 3).toSwing();
      const up = g.up ?? "";
      g.submit(up, "TYPED first").judge(UNREAD).submit(up, "TYPED second").judge(UNREAD);
      expect(g.pub.board?.swingResult).toMatchObject({ outcome: "miss", text: null });
      expect(JSON.stringify(g.pub)).not.toContain("TYPED");
    });

    it("the Tip-Off and Closing Time", () => {
      const g = started().toTipOff();
      const o = g.board.openers;
      g.submit(o.regulars, "TYPED tip").submit(o.walk_ins, "TYPED off").judge(UNREAD, { kind: "none" });
      expect(g.pub.board?.tipOffResult?.judged.map((j) => j.text)).toEqual([null, "TYPED off"]);
      const c = toClosing(started()).next();
      c.submit("r1", "TYPED unread").submit("w1", "TYPED read").submit("r2", "TYPED hit").submit("w2", "TYPED gone").judge(UNREAD, { kind: "none" }, 1, { kind: "unsafe" });
      expect(c.pub.closing?.result?.judged.map((j) => j.text)).toEqual([null, "TYPED read", "TYPED hit", null]);
    });
  });
});

describe("Swing", () => {
  it("goes to the other team's next opener for 60 s", () => {
    const g = started(3, 3).toSwing();
    expect(g.up).toBe("w2");
    expect(g.state.deadlineAt).toBe(g.now + 60_000);
    expect(g.submit("w1").reason).toBe("not_your_turn");
    expect(g.submit("r1").reason).toBe("not_your_turn");
  });

  it("a hit takes the whole pot, that answer included", () => {
    const g = started().toSwing().turn(1);
    expect(g.phase).toBe("swing_result");
    expect(g.state.scores).toEqual({ regulars: 0, walk_ins: 55 });
  });

  it.each<[string, (g: Game) => Game]>([
    ["a miss", (g) => g.turn(null)],
    ["a timeout", (g) => g.next()],
  ])("%s leaves the pot with the team holding the board", (_, act) => {
    const g = act(started().toSwing());
    expect(g.state.scores).toEqual({ regulars: 15, walk_ins: 0 });
    expect(g.board.misses).toBe(3);
  });

  it("an answer already on the stage can be retried", () => {
    const g = started().toSwing().turn(3);
    expect(g.phase).toBe("swing");
    expect(g.turn(1).state.scores.walk_ins).toBe(55);
  });
});

describe("boards and halftime", () => {
  it("reveals the rest, then moves on", () => {
    const g = started().toSwing().turn(null).next();
    expect(g.phase).toBe("board_reveal");
    expect(g.pub.board?.answers.map((a) => a.shown?.points)).toEqual([40, 25, 15, 10]);
    expect(g.pub.board?.answers.map((a) => a.shown?.by)).toEqual([null, null, "regulars", null]);
    expect(g.next().board.index).toBe(1);
  });

  it("boards are worth ×1 ×1 ×2 ×2 ×3 with halftime after the third", () => {
    const g = started();
    const scores: number[] = [];
    const halftimes: number[] = [];
    for (let i = 0; i < 5; i += 1) {
      g.toSwing().turn(null);
      scores.push(g.state.scores.regulars);
      g.next().next();
      if (g.phase === "halftime") {
        halftimes.push(i + 1);
        expect(g.state.deadlineAt).toBe(g.now + 20_000);
        g.next();
      }
    }
    expect(scores).toEqual([15, 30, 60, 90, 135]);
    expect(halftimes).toEqual([3]);
    expect(g.phase).toBe("closing_intro");
  });

  it("hides ranks' contents, aliases, ids and the seed, but says how many there are", () => {
    const json = JSON.stringify(started().next().pub);
    expect(json).not.toMatch(/HIDDEN|b1-a1|seed|"b1"/);
    expect(started().pub.board).toMatchObject({ answers: [1, 2, 3, 4].map((rank) => ({ rank, shown: null })) });
    expect(json).not.toMatch(/"people"/);
    expect(JSON.stringify(toClosing(started()).next().pub)).not.toMatch(/"people"/);
  });
});

describe("Closing Time", () => {
  it("explains itself for 6 s, once; the questions after it get 4 s, a tiebreaker too", () => {
    const g = toClosing(started());
    const intros: number[] = [];
    const scores = { regulars: 0, walk_ins: 0 };
    for (let i = 0; i <= RULES.closingQuestions; i += 1) {
      expect(g.phase).toBe("closing_intro");
      intros.push((g.state.deadlineAt ?? 0) - g.now);
      g.state = { ...g.state, scores };
      closingRound(g, { r1: null, r2: null, w1: null, w2: null }).next();
    }
    expect(intros).toEqual([6_000, 4_000, 4_000, 4_000]);
  });

  it("asks everyone, 60 s, and ends early once everyone present has answered", () => {
    const g = toClosing(started()).next();
    expect(g.phase).toBe("closing");
    expect(g.state.deadlineAt).toBe(g.now + 60_000);
    g.submit("r1").submit("r2").submit("w1");
    expect(g.phase).toBe("closing");
    expect(g.submit("r1").reason).toBe("already_answered");
    expect(g.submit("w2").phase).toBe("judging");
  });

  it("scores only a team's single best answer, doubled", () => {
    const g = closingRound(toClosing(started()), { r1: 4, r2: 2, w1: 1, w2: 1 });
    expect(g.state.scores).toEqual({ regulars: 135 + 50, walk_ins: 80 });
    expect(g.pub.closing?.result?.best.regulars).toMatchObject({ seatId: "r2", points: 50 });
  });

  it("keeps the best answer whatever order they arrive in", () => {
    const g = closingRound(toClosing(started()), { r1: 1, r2: 4, w1: 2, w2: null });
    expect(g.state.scores).toEqual({ regulars: 135 + 80, walk_ins: 50 });
  });

  it("shows a player only their own answer until the reveal", () => {
    const g = toClosing(started()).next();
    g.submit("r1", "TYPED mine");
    expect(JSON.stringify(g.pub)).not.toContain("TYPED");
    expect(JSON.stringify(seatView(g.state, "r2", EMPTY_SUGGESTIONS))).not.toContain("TYPED");
    expect(seatView(g.state, "r1", EMPTY_SUGGESTIONS)).toMatchObject({ myAnswer: "TYPED mine", canSubmit: false });
  });

  describe("a made-up answer id (CR1.3, F7)", () => {
    const closingWith = (ids: Record<string, string>): Game => {
      const g = toClosing(started()).next();
      for (const [seatId, submissionId] of Object.entries(ids)) {
        g.send({ type: "submit", seatId, phaseKey: phaseKey(g.state), submissionId, text: `TYPED ${seatId}` });
      }
      return g;
    };
    const IDS = { r1: "__proto__", r2: "constructor", w1: "toString", w2: "plain" };
    const VERDICTS: [string, Verdict][] = [
      ["__proto__", { kind: "none" }], ["constructor", { kind: "match", answerId: "b6-a4" }],
      ["toString", { kind: "match", answerId: "b6-a1" }], ["plain", { kind: "none" }],
    ];

    it("judges every answer by its own verdict", () => {
      const g = closingWith(IDS);
      g.send({ type: "verdict", judgingId: g.state.judging?.id ?? "", verdicts: Object.fromEntries(VERDICTS) });
      expect(g.reason).toBeUndefined();
      expect(g.state.scores).toEqual({ regulars: 135 + 20, walk_ins: 80 });
    });

    it("and by the fallback when the judge never answered", () => {
      const g = closingWith(IDS);
      g.now = (g.state.deadlineAt ?? 0) + endGraceMs(g.phase);
      g.send({ type: "deadline", phaseKey: phaseKey(g.state), fallback: Object.fromEntries(VERDICTS) });
      expect(g.phase).toBe("closing_reveal");
      expect(g.state.scores).toEqual({ regulars: 135 + 20, walk_ins: 80 });
    });

    it("an id the fallback leaves out is a 'no' nobody checked, and takes nobody else's verdict", () => {
      const g = closingWith(IDS);
      g.now = (g.state.deadlineAt ?? 0) + endGraceMs(g.phase);
      g.send({ type: "deadline", phaseKey: phaseKey(g.state), fallback: Object.fromEntries(VERDICTS.slice(1)) });
      expect(g.state.scores).toEqual({ regulars: 135 + 20, walk_ins: 80 });
      expect(g.state.closing?.result?.judged.find((j) => j.id === "__proto__")).toMatchObject({ answerId: null, unchecked: true });
    });
  });

  it("nobody answers: no points, and it still moves on", () => {
    const g = toClosing(started()).next().next();
    expect(g.phase).toBe("closing_reveal");
    expect(g.state.scores).toEqual({ regulars: 135, walk_ins: 0 });
  });

  it("three questions, then the winner", () => {
    const g = toClosing(started());
    for (let i = 0; i < 3; i += 1) closingRound(g, { r1: null, r2: null, w1: 4, w2: null }).next();
    expect(g.phase).toBe("complete");
    expect(g.state.result).toEqual({ reason: "played", winners: ["regulars"] });
  });

  const level = (closing: Board[]): Game => {
    // 135 to 0, made up in three questions: 80 + 50 + 20 against 10 + 5 can't land level, so give the gap exactly.
    const g = toClosing(new Game().start(BOARDS, closing));
    g.state = { ...g.state, scores: { regulars: 80, walk_ins: 0 } };
    closingRound(g, { r1: null, r2: null, w1: 1, w2: null }).next();
    closingRound(g, { r1: 1, r2: null, w1: 1, w2: null }).next();
    return closingRound(g, { r1: 1, r2: null, w1: null, w2: 1 }).next();
  };

  it("a tie brings one more question", () => {
    const g = level(CLOSING);
    expect(g.phase).toBe("closing_intro");
    expect(g.pub.closing).toMatchObject({ tiebreaker: true, number: 4, of: 4 });
    closingRound(g, { r1: 2, r2: null, w1: 1, w2: null }).next();
    expect(g.state.result?.winners).toEqual(["walk_ins"]);
  });

  it("still tied: both teams win", () => {
    const g = level(CLOSING);
    closingRound(g, { r1: 2, r2: null, w1: 2, w2: null }).next();
    expect(g.phase).toBe("complete");
    expect(g.state.result?.winners).toEqual(["regulars", "walk_ins"]);
  });

  it("with no ninth board, a tie ends the game and both win", () => {
    expect(level(CLOSING.slice(0, 3)).state.result?.winners).toEqual(["regulars", "walk_ins"]);
  });
});

describe("timeouts, leaving and forfeits", () => {
  it("two timeouts in a row skip a player until they act", () => {
    const g = started(2, 1).toTurn();
    expect(g.up).toBe("r2");
    g.next().next(); // r2 times out; r1 is up
    g.turn(1).next();
    expect(g.up).toBe("r2");
    g.next().next(); // again
    g.turn(2).next();
    expect(g.up).toBe("r1"); // r2 skipped
    expect(g.pub.seats.find((s) => s.id === "r2")?.skipped).toBe(true);
    g.send({ type: "presence", acted: "r2" });
    expect(g.turn(4).phase).toBe("turn_result");
    expect(g.state.seats.find((s) => s.id === "r2")?.timeouts).toBe(0);
  });

  it("an answer in between resets the count", () => {
    const g = started(1, 1).toTurn().next().next().turn(1).next().next();
    expect(g.state.seats.find((s) => s.id === "r1")?.timeouts).toBe(1);
  });

  it("if everyone on a team is being skipped, someone is still up", () => {
    const g = started(1, 1).toTurn().next().next().next().next();
    expect(g.phase).toBe("turn");
    expect(g.up).toBe("r1");
  });

  it("no heartbeat for 45 s makes a player away, and skipped", () => {
    const g = started(3, 1);
    g.gone.add("r2");
    g.playOn(RULES.awayAfterMs + 1).send({ type: "presence" });
    expect(g.pub.seats.find((s) => s.id === "r2")?.here).toBe(false);
    while (!g.is("turn")) g.next();
    while (g.state.board?.holder !== "regulars") g.next();
    expect(g.up).not.toBe("r2");
  });

  it("a heartbeat from the future doesn't keep anyone in", () => {
    const g = started(3, 1).send({ type: "presence", acted: "r1", seen: { r2: T0 + 999_999_999 } });
    g.send({ type: "leave", seatId: "r3", seen: { r2: T0 + 999_999_999 } });
    g.gone.add("r2");
    g.playOn(RULES.awayAfterMs + 1).send({ type: "presence" });
    expect(g.pub.seats.find((s) => s.id === "r2")?.here).toBe(false);
  });

  it("a player who was away and says they're back is here for everyone, and no longer skipped", () => {
    const g = started(3, 1);
    g.gone.add("r2");
    g.playOn(RULES.awayAfterMs + 1).send({ type: "presence" });
    const { version } = g.state;
    // The request that brings them back is itself a heartbeat, so `seen` already has them.
    g.gone.delete("r2");
    g.send({ type: "join", seatId: "r2", team: "walk_ins" });
    expect(g.reason).toBeUndefined();
    expect(g.state.version).toBe(version + 1);
    expect(g.state.seats.find((s) => s.id === "r2")).toMatchObject({ team: "regulars", away: false, timeouts: 0 });
    expect(g.send({ type: "join", seatId: "r2", team: "regulars" }).reason).toBe("no_change");
  });

  it("exactly 45 s is not away yet", () => {
    const g = started(3, 1);
    g.gone.add("r2");
    expect(g.playOn(RULES.awayAfterMs).send({ type: "presence" }).reason).toBe("no_change");
    expect(g.pub.seats.find((s) => s.id === "r2")?.here).toBe(true);
  });

  it("when the active player leaves, a teammate takes over on the same clock and the leaver's answer is refused", () => {
    const g = started().toTurn();
    const { deadlineAt } = g.state;
    const key = phaseKey(g.state);
    g.wait(10_000).send({ type: "leave", seatId: "r2" });
    expect(g.up).toBe("r1");
    expect(g.state.deadlineAt).toBe(deadlineAt);
    expect(g.submit("r2", "late", key).reason).toBe("not_in_game");
    expect(g.submit("r1").phase).toBe("judging");
  });

  it("leaving doesn't refresh the retries", () => {
    const g = started().toTurn().turn(3).turn(3).send({ type: "leave", seatId: "r2" });
    expect(g.board.turn).toMatchObject({ seatId: "r1", duplicates: 2 });
    expect(g.turn(3).board.misses).toBe(1);
  });

  it("an opener who leaves is replaced; an answer already given stands", () => {
    const g = started().toTipOff().submit("r1").send({ type: "leave", seatId: "r1" }).send({ type: "leave", seatId: "w1" });
    expect(g.board.openers).toEqual({ regulars: "r1", walk_ins: "w2" });
    expect(g.submit("w2").judge(1, null).board.tipOffResult?.winner).toBe("regulars");
  });

  it("a player who left comes back to the same seat and team", () => {
    const g = started().send({ type: "leave", seatId: "r2" });
    g.send({ type: "join", seatId: "r2", team: "walk_ins" });
    expect(g.reason).toBeUndefined();
    expect(g.state.seats.find((s) => s.id === "r2")).toMatchObject({ team: "regulars", left: false });
  });

  it("Closing Time stops waiting for someone who leaves", () => {
    const g = toClosing(started()).next().submit("r1").submit("r2").submit("w1").send({ type: "leave", seatId: "w2" });
    expect(g.phase).toBe("judging");
  });

  it("a team with nobody present for 45 s forfeits", () => {
    const g = started(1, 2).send({ type: "leave", seatId: "r1" });
    expect(g.wait(RULES.forfeitAfterMs - 1).send({ type: "presence" }).phase).not.toBe("complete");
    g.wait(1).send({ type: "presence" });
    expect(g.phase).toBe("complete");
    expect(g.state.result).toEqual({ reason: "forfeit", winners: ["walk_ins"] });
    expect(g.state.boardsFinished).toBe(0);
  });

  it("coming back in time stops the forfeit", () => {
    const g = started(1, 1).send({ type: "leave", seatId: "r1" });
    g.wait(RULES.forfeitAfterMs - 1).send({ type: "join", seatId: "r1", team: "regulars" });
    expect(g.wait(5_000).send({ type: "presence" }).phase).not.toBe("complete");
  });

  it("one teammate still here keeps the team in", () => {
    const g = started(2, 1).send({ type: "leave", seatId: "r1" });
    g.playOn(RULES.forfeitAfterMs * 3).send({ type: "presence" });
    expect(g.state.result).toBeNull();
    expect(["complete", "abandoned"]).not.toContain(g.phase);
  });

  it("a forfeit mid-board pays no pot and reveals nothing", () => {
    const g = started(1, 1).toTurn().turn(1).send({ type: "leave", seatId: "w1" }).wait(RULES.forfeitAfterMs).send({ type: "presence" });
    expect(g.phase).toBe("complete");
    expect(g.state.scores).toEqual({ regulars: 0, walk_ins: 0 });
    expect(JSON.stringify(g.pub)).not.toContain("HIDDEN b1 2");
  });

  it("everyone gone abandons the game with no winner", () => {
    const g = started(1, 1);
    g.gone.add("r1").add("w1");
    g.wait(RULES.forfeitAfterMs * 2).send({ type: "presence" });
    expect(g.phase).toBe("abandoned");
    expect(g.state.result).toBeNull();
  });
});

describe("a game nobody was there to move on", () => {
  const inRoundTwo = (r = 1, w = 1): Game => {
    const g = started(r, w).toSwing().turn(null);
    while (!g.is("board_intro")) g.next();
    return g;
  };
  /** Everyone's phones are cut off for `ms`; then only those in `back` are heard from. */
  const cutOff = (g: Game, ms: number, ...back: string[]): Game => {
    const seen = g.now;
    g.wait(ms);
    const heard = Object.fromEntries(g.state.seats.map((s) => [s.id, back.includes(s.id) ? g.now : seen]));
    return g.send({ type: "deadline", phaseKey: phaseKey(g.state), seen: heard });
  };
  const overdue = (g: Game, ms: number): number => (g.state.deadlineAt ?? 0) - g.now + ms;

  it("is called off once it's two minutes overdue, whoever comes back and whatever they do", () => {
    const events = (g: Game): GameEvent[] => [
      { type: "deadline", phaseKey: phaseKey(g.state) },
      { type: "presence" },
      { type: "presence", acted: "w1" },
      { type: "join", seatId: "w1", team: "walk_ins" },
      { type: "leave", seatId: "w1" },
      { type: "submit", seatId: "w1", phaseKey: phaseKey(g.state), submissionId: "x", text: "x" },
      { type: "verdict", judgingId: "j1", verdicts: {} },
    ];
    for (let i = 0; i < events(inRoundTwo()).length; i += 1) {
      const g = inRoundTwo();
      const { version, scores, boardsFinished } = g.state;
      g.gone.add("r1");
      g.wait(overdue(g, RULES.abandonAfterMs + 1)).send(events(g)[i]);
      expect(g.phase, events(g)[i].type).toBe("abandoned");
      expect(g.state).toMatchObject({ version: version + 1, scores, boardsFinished, result: null, deadlineAt: null });
      expect(g.effects).toEqual([{ type: "moment", key: "abandoned" }]);
    }
  });

  it("is not called off a moment before that", () => {
    const g = inRoundTwo();
    g.wait(overdue(g, RULES.abandonAfterMs)).send({ type: "deadline", phaseKey: phaseKey(g.state) });
    expect(g.phase).toBe("tip_off");
  });

  it("is called off in the middle of judging too, and the late verdict changes nothing", () => {
    const g = started(1, 1).toTurn().submit("r1");
    const id = g.state.judging?.id ?? "";
    const answer = g.state.judging?.submissions[0].id ?? "";
    g.wait(overdue(g, RULES.abandonAfterMs + 1));
    g.send({ type: "verdict", judgingId: id, verdicts: { [answer]: { kind: "match", answerId: "b1-a1" } } });
    expect(g.phase).toBe("abandoned");
    expect(g.state.judging).toBeNull();
    expect(g.state.scores).toEqual({ regulars: 0, walk_ins: 0 });
  });

  it("never applies to a lobby, which has no clock", () => {
    const g = new Game(1, 1);
    g.wait(RULES.staleLobbyAfterMs * 2).send({ type: "presence" });
    expect(g.phase).toBe("lobby");
  });

  it.each([["regulars", "r1"], ["walk_ins", "w1"]])("after a cut-off the first phone back doesn't win (%s)", (_, first) => {
    const g = cutOff(inRoundTwo(), RULES.ms.tipOff + 20_000, first);
    expect(g.phase).toBe("tip_off");
    expect(g.pub.seats.map((s) => s.here)).toEqual([true, true]);
  });

  it("and the other, back within the time it is given, plays on", () => {
    const g = cutOff(inRoundTwo(), RULES.ms.tipOff + 20_000, "r1");
    g.gone.add("w1");
    g.playOn(RULES.returnGraceMs).send({ type: "presence" });
    expect(g.pub.seats.find((s) => s.id === "w1")?.here).toBe(true);
    g.gone.delete("w1");
    g.playOn(RULES.forfeitAfterMs * 2);
    expect(g.state.result).toBeNull();
  });

  it("or doesn't come back, and forfeits: the time is given once, not at every phase", () => {
    const g = cutOff(inRoundTwo(), RULES.ms.tipOff + 20_000, "r1");
    const back = g.now;
    g.gone.add("w1");
    while (!g.is("complete") && !g.is("abandoned")) g.next();
    expect(g.state.result).toEqual({ reason: "forfeit", winners: ["regulars"] });
    expect(g.now - back).toBeGreaterThan(RULES.returnGraceMs);
    expect(g.now - back).toBeLessThanOrEqual(RULES.returnGraceMs + RULES.forfeitAfterMs);
  });

  it("nobody's teammates are dropped either: the turn stays with whoever had it", () => {
    const g = started(3, 1).toTurn();
    const { up } = g;
    cutOff(g, RULES.ms.turn + 20_000, "w1");
    expect(g.phase).toBe("turn_result");
    expect(g.board.turnResult).toMatchObject({ seatId: up, outcome: "timeout" });
    expect(g.pub.seats.every((s) => s.here)).toBe(true);
  });

  it("a team that walked out still forfeits", () => {
    const g = inRoundTwo(1, 2).send({ type: "leave", seatId: "w1" }).send({ type: "leave", seatId: "w2" });
    cutOff(g, RULES.ms.turn + 20_000, "r1");
    expect(g.state.result).toEqual({ reason: "forfeit", winners: ["regulars"] });
  });

  it("with nobody back it is called off as before, so tidying up can't keep a dead game going", () => {
    const g = cutOff(inRoundTwo(), RULES.ms.tipOff + 20_000);
    expect(g.phase).toBe("abandoned");
    const left = inRoundTwo().send({ type: "leave", seatId: "w1" });
    expect(cutOff(left, RULES.ms.tipOff + 20_000, "w1").phase).toBe("abandoned");
  });

  it("no time is given when the game was never left alone", () => {
    const g = inRoundTwo();
    g.gone.add("w1");
    g.playOn(RULES.forfeitAfterMs);
    while (!g.is("complete") && !g.is("abandoned")) g.next();
    expect(g.state.result).toEqual({ reason: "forfeit", winners: ["regulars"] });
    const short = inRoundTwo();
    const seen = short.now - RULES.forfeitAfterMs;
    short.state = { ...short.state, seats: short.state.seats.map((s) => ({ ...s, lastSeenAt: seen })) };
    short.wait(overdue(short, RULES.unattendedAfterMs));
    short.send({ type: "deadline", phaseKey: phaseKey(short.state), seen: { r1: short.now } });
    // Seen missing once: marked away for everyone to see, not yet beaten (CR1.5).
    expect(short.state.result).toBeNull();
    expect(short.pub.seats.find((s) => s.id === "w1")?.here).toBe(false);
    short.send({ type: "presence", seen: { r1: short.now } });
    expect(short.state.result).toEqual({ reason: "forfeit", winners: ["regulars"] });
  });

  it("a phase that may still be answered isn't unattended until that much later", () => {
    const forfeitsAt = (ms: number): boolean => {
      const g = started(1, 1).toTurn();
      g.state = { ...g.state, seats: g.state.seats.map((s) => ({ ...s, lastSeenAt: g.now - RULES.awayAfterMs })) };
      g.wait(overdue(g, ms)).send({ type: "deadline", phaseKey: phaseKey(g.state), seen: { r1: g.now } });
      // A team loses on the second event that finds it gone (CR1.5); the time given decides whether it is gone.
      g.send({ type: "presence", seen: { r1: g.now } });
      return g.state.result?.reason === "forfeit";
    };
    expect(forfeitsAt(RULES.unattendedAfterMs + RULES.submitGraceMs)).toBe(true);
    expect(forfeitsAt(RULES.unattendedAfterMs + RULES.submitGraceMs + 1)).toBe(false);
  });

  it("the time given never makes anyone's last heartbeat older than it was", () => {
    const g = inRoundTwo(2, 1);
    g.wait(overdue(g, RULES.unattendedAfterMs + 1));
    const recent = g.now - 1_000;
    g.state = { ...g.state, seats: g.state.seats.map((s) => ({ ...s, lastSeenAt: recent })) };
    g.send({ type: "deadline", phaseKey: phaseKey(g.state), seen: { r1: g.now } });
    expect(g.reason).toBeUndefined();
    expect(g.state.seats.filter((s) => s.id !== "r1").map((s) => s.lastSeenAt)).toEqual([recent, recent]);
  });

  it("never moves anyone's last heartbeat back, and junk in `seen` brings nobody back", () => {
    const g = inRoundTwo(2, 1);
    g.wait(overdue(g, RULES.unattendedAfterMs + 1));
    g.send({ type: "deadline", phaseKey: phaseKey(g.state), seen: { r1: g.now, w1: g.now - 1_000, r2: g.now - 5_000 } });
    const at = (id: string): number => g.now - (g.state.seats.find((s) => s.id === id)?.lastSeenAt ?? 0);
    expect([at("r1"), at("w1"), at("r2")]).toEqual([0, 1_000, 5_000]);
    for (const seen of [undefined, {}, { r1: Number.NaN }, { r1: "x" }, { stranger: 9e15 }, { __proto__: { r1: 9e15 } }]) {
      const dead = inRoundTwo();
      dead.wait(overdue(dead, RULES.forfeitAfterMs + 5_000)).send({ type: "deadline", phaseKey: phaseKey(dead.state), seen: seen as never });
      expect(dead.phase).toBe("abandoned");
    }
  });

  it("no cut-off that leaves a phase unattended ever decides a game, whatever was on screen and however long it lasts", () => {
    // The second phone is a second behind the first, and neither had been heard from for a while when it began.
    for (let steps = 0; steps < 12; steps += 1) {
      for (let late = RULES.unattendedAfterMs + RULES.collectGraceMs + 1; late <= RULES.abandonAfterMs; late += 13_000) {
        const g = started(1, 1);
        for (let i = 0; i < steps; i += 1) g.next();
        g.state = { ...g.state, seats: g.state.seats.map((s) => ({ ...s, lastSeenAt: s.lastSeenAt - 20_000 })) };
        cutOff(g, overdue(g, late), "r1");
        g.wait(1_000).send({ type: "join", seatId: "w1", team: "walk_ins" });
        g.playOn(60_000);
        expect(g.state.result, `${steps} ${late}`).toBeNull();
        expect(g.phase).not.toBe("abandoned");
      }
    }
  });
});

describe("a team loses by absence only when it was seen missing twice (CR1.5)", () => {
  /** A 60 s turn has just begun; both phones were last heard 20 s ago, and then the bar was cut off. */
  const cutOffInATurn = (): Game => {
    const g = started(1, 1).toTurn();
    g.state = { ...g.state, seats: g.state.seats.map((s) => ({ ...s, lastSeenAt: g.now - 20_000 })) };
    return g;
  };

  it("a cut-off the question's clock covers doesn't give the game to the first phone back (F13)", () => {
    const g = cutOffInATurn();
    const lastBeat = g.now - 20_000;
    g.wait(RULES.ms.turn);
    expect(g.now).toBeLessThan((g.state.deadlineAt ?? 0) + endGraceMs("turn"));
    // r1 is back; w1's last heartbeat is 50 s old. Its phone is told it looks away, and comes back.
    g.send({ type: "presence", acted: "r1", seen: { r1: g.now, w1: lastBeat } });
    expect(g.state.result).toBeNull();
    expect(g.pub.seats.find((s) => s.id === "w1")?.here).toBe(false);
    g.wait(2_000).send({ type: "join", seatId: "w1", team: "walk_ins" });
    expect(g.pub.seats.every((s) => s.here)).toBe(true);
    g.playOn(RULES.forfeitAfterMs * 3);
    expect(g.state.result).toBeNull();
  });

  it("but a team that stays missing loses on the next event", () => {
    const g = cutOffInATurn();
    const lastBeat = g.now - 20_000;
    g.wait(RULES.ms.turn).send({ type: "presence", acted: "r1", seen: { r1: g.now, w1: lastBeat } });
    g.wait(1_000).send({ type: "presence", seen: { r1: g.now, w1: lastBeat } });
    expect(g.state.result).toEqual({ reason: "forfeit", winners: ["regulars"] });
  });

  it("a team that walked out with Leave loses on the first event, as before", () => {
    const g = started(1, 1).toTurn().send({ type: "leave", seatId: "w1" });
    g.wait(RULES.forfeitAfterMs).send({ type: "presence" });
    expect(g.state.result).toEqual({ reason: "forfeit", winners: ["regulars"] });
  });

  it("both teams gone is still called off at once", () => {
    const g = started(1, 1).toTurn();
    g.gone.add("r1").add("w1");
    g.wait(RULES.forfeitAfterMs + 1).send({ type: "presence" });
    expect(g.phase).toBe("abandoned");
  });

  it("two phones on a team, one away long ago and one just missing: not a forfeit until both were seen missing", () => {
    const g = started(1, 2).toTurn();
    g.state = {
      ...g.state,
      seats: g.state.seats.map((s) =>
        s.id === "w1"
          ? { ...s, away: true, lastSeenAt: g.now - 10 * RULES.awayAfterMs }
          : s.id === "w2"
            ? { ...s, away: false, lastSeenAt: g.now - RULES.forfeitAfterMs - 1 }
            : s,
      ),
    };
    g.gone.add("w1").add("w2");
    g.send({ type: "presence" });
    expect(g.state.result).toBeNull();
    expect(g.pub.seats.filter((s) => s.team === "walk_ins").map((s) => s.here)).toEqual([false, false]);
    g.wait(1_000).send({ type: "presence" });
    expect(g.state.result).toEqual({ reason: "forfeit", winners: ["regulars"] });
  });

  it("a phone shut for good still loses, at most one phase (60 s + 10 s) after it was first seen missing", () => {
    let longest = 0;
    for (let steps = 0; steps < 60; steps += 1) {
      const g = started(1, 1);
      for (let i = 0; i < steps && !g.is("complete"); i += 1) g.next();
      g.gone.add("w1");
      let seenMissingAt: number | null = null;
      for (let guard = 0; guard < 200 && !g.is("complete") && !g.is("abandoned"); guard += 1) {
        g.next();
        if (seenMissingAt === null && !g.is("complete") && g.state.seats.find((s) => s.id === "w1")?.away) seenMissingAt = g.now;
      }
      expect(g.state.result, `step ${steps}`).toEqual({ reason: "forfeit", winners: ["regulars"] });
      longest = Math.max(longest, g.now - (seenMissingAt ?? g.now));
    }
    expect(longest).toBeGreaterThan(0);
    expect(longest).toBeLessThanOrEqual(RULES.ms.turn + 10_000);
    if (process.env.CROWD_SOURCED_SIM_REPORT) console.log(`CR1.5 longest extra wait: ${longest} ms`);
  });
});

describe("the best answer and each team's best round", () => {
  it("the first to find the most popular answer keeps it, in a round or in Closing Time", () => {
    const g = started().tipOff(3, 2);
    expect(g.state.bestAnswer).toEqual({ boardId: "b1", answerId: "b1-a2", seatId: "w1", points: 25 });
    g.next().turn(1);
    expect(g.state.bestAnswer).toMatchObject({ answerId: "b1-a1", seatId: "w2", points: 40 });
    // As good, later: not better. And Closing Time's doubling doesn't make it better.
    g.next();
    while (!g.is("closing_intro")) g.next();
    closingRound(g, { r1: 1, r2: null, w1: 2, w2: null });
    expect(g.state.bestAnswer).toMatchObject({ boardId: "b1", seatId: "w2" });
    const late = closingRound(toClosing(started()), { r2: 3, w2: 2, r1: 1, w1: 1 });
    expect(late.state.bestAnswer).toEqual({ boardId: "b6", answerId: "b6-a1", seatId: "r1", points: 40 });
  });

  it("is shown only when the game is over, and nothing is shown when nobody found anything", () => {
    const g = started(1, 1).toTurn().turn(1);
    expect(g.pub.best).toBeNull();
    g.send({ type: "leave", seatId: "w1" }).wait(RULES.forfeitAfterMs).send({ type: "presence" });
    expect(g.pub.best).toEqual({ seatId: "r1", label: "HIDDEN b1 1", points: 40 });
    const none = started(1, 1).send({ type: "leave", seatId: "w1" });
    none.wait(RULES.forfeitAfterMs).send({ type: "presence" });
    expect(none.phase).toBe("complete");
    expect(none.pub.best).toBeNull();
  });

  it("a round that pays never changes the state it came from", () => {
    const g = started().toSwing();
    const before = g.state;
    g.turn(1);
    expect(g.state.bestRound.walk_ins).toBe(55);
    expect(before.bestRound).toEqual({ regulars: 0, walk_ins: 0 });
  });

  it("a round counts what it paid, multiplied, for the team it paid", () => {
    const g = started();
    expect(g.state.bestRound).toEqual({ regulars: 0, walk_ins: 0 });
    g.toSwing().turn(1);
    expect(g.state.bestRound).toEqual({ regulars: 0, walk_ins: 55 });
    const all = toClosing(started());
    expect(all.state.bestRound).toEqual({ regulars: 45, walk_ins: 0 });
    closingRound(all, { r1: 1, r2: null, w1: null, w2: null });
    expect(all.state.bestRound).toEqual({ regulars: 45, walk_ins: 0 });
  });
});

describe("clock and stale events", () => {
  it("accepts an answer up to 750 ms late, and nobody can end the turn before then", () => {
    const g = started().toTurn().wait(RULES.ms.turn + RULES.submitGraceMs - 1);
    expect(g.send({ type: "deadline", phaseKey: phaseKey(g.state) }).reason).toBe("not_due");
    g.wait(1);
    expect(reduce(g.state, { type: "submit", seatId: "r2", phaseKey: phaseKey(g.state), submissionId: "z", text: "x" }, g.now + 1).reason).toBe("too_late");
    expect(g.submit("r2").phase).toBe("judging");
  });

  it("a question many answer at once waits longer to end, but not for an answer that arrives later", () => {
    const tipOff = started().toTipOff();
    const closing = toClosing(started()).next();
    for (const g of [tipOff, closing]) {
      const key = phaseKey(g.state);
      const { deadlineAt } = g.state;
      g.now = (deadlineAt ?? 0) + RULES.collectGraceMs - 1;
      expect(g.send({ type: "deadline", phaseKey: key }).reason).toBe("not_due");
      // It reached the server in time, and this is the try that gets saved.
      const submit = (id: string, receivedAtMs: unknown): string | undefined =>
        reduce(g.state, { type: "submit", seatId: id, phaseKey: key, submissionId: "s", text: "x", receivedAtMs: receivedAtMs as number }, g.now).reason;
      expect(submit("r1", (deadlineAt ?? 0) + RULES.submitGraceMs)).toBeUndefined();
      expect(submit("r1", (deadlineAt ?? 0) + RULES.submitGraceMs + 1)).toBe("too_late");
      for (const junk of [undefined, null, "1", Number.NaN, Infinity, {}]) expect(submit("r1", junk), String(junk)).toBe("too_late");
      g.wait(1);
      expect(g.send({ type: "deadline", phaseKey: key }).reason).toBeUndefined();
    }
  });

  it("an answer can't have arrived in the future", () => {
    const g = started().toTipOff();
    g.send({ type: "submit", seatId: "r1", phaseKey: phaseKey(g.state), submissionId: "s", text: "x", receivedAtMs: g.now + 1 });
    expect(g.board.tipOff[0].receivedAt).toBe(g.now);
  });

  it("a level Tip-Off goes to the answer that arrived first, though it was saved second", () => {
    const g = started().toTipOff().wait(1_000);
    const submit = (seatId: string, receivedAtMs: number): Game =>
      g.send({ type: "submit", seatId, phaseKey: phaseKey(g.state), submissionId: seatId, text: "x", receivedAtMs });
    submit("w1", g.now - 10);
    submit("r1", g.now - 20).judge(2, 2);
    expect(g.board.tipOffResult?.winner).toBe("regulars");
    expect(g.board.revealed).toEqual([{ answerId: "b1-a2", team: "regulars", seatId: "r1" }]);
    const saved = started().toTipOff().submit("w1").submit("r1").judge(2, 2);
    expect(saved.board.tipOffResult?.winner).toBe("walk_ins");
  });

  it("an answer that took several tries to save is judged for the full time, and a retry gets back the clock it had", () => {
    const g = started().toTurn().wait(10_000);
    const receivedAtMs = g.now;
    g.wait(3_000).send({ type: "submit", seatId: "r2", phaseKey: phaseKey(g.state), submissionId: "s", text: "x", receivedAtMs });
    expect(g.state.deadlineAt).toBe(g.now + RULES.ms.judging);
    expect(g.state.seats.find((s) => s.id === "r2")?.lastSeenAt).toBe(g.now);
    g.judge(3);
    expect((g.state.deadlineAt ?? 0) - g.now).toBe(RULES.ms.turn - 10_000);
  });

  it("two phones advancing at once move the game once", () => {
    const g = started();
    const key = phaseKey(g.state);
    g.next();
    expect(g.phase).toBe("tip_off");
    expect(g.send({ type: "deadline", phaseKey: key }).reason).toBe("stale");
    expect(g.phase).toBe("tip_off");
  });

  it("an answer for an earlier turn is refused", () => {
    const g = started(1, 1).toTurn();
    const key = phaseKey(g.state);
    g.next().next();
    expect(g.up).toBe("r1");
    expect(g.submit("r1", "late", key).reason).toBe("stale");
  });

  it("a second verdict, a verdict for another question or half a verdict changes nothing", () => {
    const g = started().toTipOff().submit("r1").submit("w1");
    const id = g.state.judging?.id ?? "";
    expect(g.send({ type: "verdict", judgingId: id, verdicts: { s1: { kind: "none" } } }).reason).toBe("bad_event");
    expect(g.send({ type: "verdict", judgingId: "j0", verdicts: {} }).reason).toBe("stale");
    g.judge(1, null);
    expect(g.send({ type: "verdict", judgingId: id, verdicts: {} }).reason).toBe("stale");
  });

  it("a crashed judge is recovered after 6 s with local matches", () => {
    const g = started().toTurn().submit("r2");
    const id = g.state.judging?.submissions[0].id ?? "";
    const due = (g.state.deadlineAt ?? 0);
    expect(due - g.now).toBe(6_000);
    g.now = due;
    g.send({ type: "deadline", phaseKey: phaseKey(g.state), fallback: { [id]: { kind: "match", answerId: "b1-a1" } } });
    expect(g.board.turnResult?.outcome).toBe("hit");
  });

  it("a crashed judge with no local match is our failure: the player gets the retry", () => {
    const g = started().toTurn().submit("r2").next();
    expect(g.phase).toBe("turn");
    expect(g.board.turn?.retry).toBe("unavailable");
  });

  it("cleans and caps text, and refuses an empty answer", () => {
    const g = started().toTurn();
    expect(g.submit("r2", " \n​ ").reason).toBe("empty");
    g.submit("r2", `  two \n words ${"x".repeat(100)}`);
    const text = g.state.judging?.submissions[0].text ?? "";
    expect(text.startsWith("two words x")).toBe(true);
    expect([...text].length).toBe(RULES.answerMaxChars);
  });

  it("never throws and never changes on a malformed event, in any phase", () => {
    const g = started().toTurn();
    const bad: unknown[] = [
      null, 3, "x", {}, [], { type: "nope" }, { type: "join" }, { type: "join", seatId: 4, team: "regulars" },
      { type: "join", seatId: "z", team: "toString" }, { type: "leave" }, { type: "switch_team", seatId: "r1" },
      { type: "start", seatId: "r1" }, { type: "submit" }, { type: "submit", seatId: "r2" }, { type: "verdict" },
      { type: "submit", seatId: "r2", phaseKey: phaseKey(g.state), submissionId: "q", text: 5 },
      { type: "submit", seatId: "__proto__", phaseKey: phaseKey(g.state), submissionId: "q", text: "x" },
      { type: "verdict", judgingId: "j1", verdicts: null }, { type: "deadline" }, { type: "presence", acted: "nobody" },
      { type: "presence", seen: "x" }, { type: "presence", seen: { r1: "x", __proto__: 1 } },
    ];
    const lobby = new Game().state;
    const judging = started().toTurn().submit("r2").state;
    for (const state of [lobby, g.state, judging]) {
      const before = JSON.stringify(state);
      for (const event of bad) {
        const out = reduce(state, event as GameEvent, g.now);
        expect(out.reason, JSON.stringify(event)).toBeTruthy();
        expect(out.state).toBe(state);
        expect(out.effects).toEqual([]);
      }
      expect(JSON.stringify(state)).toBe(before);
    }
    const odd = { type: "start", seatId: "r1", boards: [null, 1, {}, [], "x"], closingBoards: [{ answers: [null] }, 1, 2] };
    expect(reduce(lobby, odd as unknown as GameEvent, T0).reason).toBe("bad_boards");
    expect(reduce(g.state, { type: "presence" }, Number.NaN).reason).toBe("bad_event");
  });

  it("never changes the state it was given", () => {
    const g = started().toTurn();
    const frozen = JSON.parse(JSON.stringify(g.state)) as GameState;
    const before = g.state;
    g.turn(1);
    expect(before).toEqual(frozen);
  });

  it("ignores everything once it's over", () => {
    const g = started(1, 1).send({ type: "leave", seatId: "r1" }).wait(RULES.forfeitAfterMs).send({ type: "presence" });
    expect(g.send({ type: "join", seatId: "r1", team: "regulars" }).reason).toBe("over");
  });
});

describe("suggestions", () => {
  const add = (g: Game, seatId: string, log = EMPTY_SUGGESTIONS, text = "idea", key = turnKey(g.state) ?? "") =>
    addSuggestion(g.state, log, { id: `${seatId}${log.items.length}`, seatId, turnKey: key, text }, g.now);

  it("come from teammates of whoever is up, three each, and only they see them", () => {
    const g = started(3, 2).toTurn();
    let { log } = add(g, "r1");
    for (let i = 1; i < RULES.suggestionsPerTurn; i += 1) ({ log } = add(g, "r1", log));
    expect(add(g, "r1", log).reason).toBe("full");
    expect(add(g, "r3", log).reason).toBeUndefined();
    expect(add(g, "r2", log).reason).toBe("not_your_turn"); // the player who is up
    expect(add(g, "w1", log).reason).toBe("not_your_turn");
    expect(suggestionsFor(g.state, log, "r2")).toHaveLength(3);
    expect(suggestionsFor(g.state, log, "w1")).toEqual([]);
    expect(seatView(g.state, "r1", log)).toMatchObject({ suggestionsLeft: 0, canSubmit: false });
    expect(seatView(g.state, "w1", log)).toMatchObject({ suggestionsLeft: 0, suggestions: [] });
  });

  it("every teammate can suggest in the Swing", () => {
    const g = started(1, 3).toSwing();
    expect(g.up).toBe("w2");
    expect(add(g, "w1").reason).toBeUndefined();
    expect(add(g, "w3").reason).toBeUndefined();
    expect(add(g, "r1").reason).toBe("not_your_turn");
  });

  it("survive a retry and are dropped on the next turn", () => {
    const g = started(3, 1).toTurn();
    const { log } = add(g, "r1");
    g.turn(3);
    expect(suggestionsFor(g.state, log, "r2")).toHaveLength(1);
    const old = turnKey(g.state) ?? "";
    g.turn(1).next();
    expect(suggestionsFor(g.state, log, "r2")).toEqual([]);
    expect(add(g, "r1", log, "idea", old).reason).toBe("stale");
    expect(add(g, "r1", log).log.items).toHaveLength(1);
  });

  it("aren't taken outside a turn, after the clock, or when empty", () => {
    const g = started(2, 1);
    expect(add(g, "r1").reason).toBe("wrong_phase");
    g.toTurn();
    expect(add(g, "r1", EMPTY_SUGGESTIONS, "  ").reason).toBe("empty");
    g.wait(RULES.ms.turn + 1);
    expect(add(g, "r1").reason).toBe("too_late");
  });
});

describe("the round's guesses and the MVP, for the TV only (TV plan Phase 2)", () => {
  /** The player up says `text`; the judge answers `v`. */
  const say = (g: Game, text: string, v: number | null | Verdict): Game => g.submit(g.up ?? "", text).judge(v);
  const rail = (g: Game) => tvView(g.state).log.map(({ seatId, kind, outcome, text, label, points }) => [seatId, kind, outcome, text, label, points]);
  /** As the state would be without anything Phase 2 added. */
  const withoutPhase2 = (state: GameState): GameState => ({
    ...state,
    seats: state.seats.map(({ found: _found, ...seat }) => seat),
    board: state.board ? (({ log: _log, ...b }) => b)(state.board) : null,
  });

  it("keeps every guess of the round in order: Tip-Offs, a hit, misses, a repeat, a timeout and the Swing", () => {
    const g = started();
    g.toTipOff();
    let o = g.board.openers;
    g.submit(o.regulars, "TYPED tip r").submit(o.walk_ins, "TYPED tip w").judge(null, null).next();
    o = g.board.openers;
    g.submit(o.walk_ins, "TYPED tip w2").submit(o.regulars, "TYPED tip r2").judge(null, 3).next();
    const up = g.up;
    say(g, "TYPED first", 1).next();
    const second = g.up;
    say(g, "TYPED nope", null).next();
    const third = g.up;
    say(g, "TYPED nope again", null).next();
    const fourth = g.up;
    say(g, "TYPED first again", 1);
    expect(g.phase).toBe("turn");
    expect(g.up).toBe(fourth);
    g.next().next();
    expect(g.phase).toBe("swing");
    const swing = g.up;
    say(g, "TYPED swing", 2);
    expect(g.phase).toBe("swing_result");
    expect(rail(g)).toEqual([
      ["r1", "tip_off", "miss", "TYPED tip r", null, 0],
      ["w1", "tip_off", "miss", "TYPED tip w", null, 0],
      [o.walk_ins, "tip_off", "miss", "TYPED tip w2", null, 0],
      [o.regulars, "tip_off", "hit", "TYPED tip r2", "HIDDEN b1 3", 15],
      [up, "turn", "hit", "TYPED first", "HIDDEN b1 1", 40],
      [second, "turn", "miss", "TYPED nope", null, 0],
      [third, "turn", "miss", "TYPED nope again", null, 0],
      [fourth, "turn", "repeat", "TYPED first again", "HIDDEN b1 1", 0],
      [fourth, "turn", "timeout", null, null, 0],
      [swing, "swing", "hit", "TYPED swing", "HIDDEN b1 2", 25],
    ]);
    expect(tvView(g.state).log.filter((x) => x.team === "walk_ins").map((x) => x.kind)).toEqual(["tip_off", "tip_off", "swing"]);
  });

  it("shows a dash, never the words, for an unsafe answer or a no nobody could check", () => {
    const g = started().toTurn();
    say(g, "TYPED awful", { kind: "unsafe" }).next();
    say(g, "TYPED unread", { kind: "none", degraded: true });
    // The judge was down: a retry, not a guess.
    expect(g.phase).toBe("turn");
    expect(rail(g).slice(2)).toEqual([[expect.any(String), "turn", "miss", null, null, 0]]);
    say(g, "TYPED unread twice", { kind: "none", degraded: true });
    expect(rail(g).slice(2).map((x) => x.slice(2, 4))).toEqual([["miss", null], ["miss", null]]);
    expect(JSON.stringify(tvView(g.state))).not.toMatch(/TYPED (awful|unread)/);
  });

  it("an answer already on the stage is a repeat twice, then a miss with its words", () => {
    const g = started().toTurn();
    say(g, "TYPED one", 3);
    say(g, "TYPED two", 3);
    say(g, "TYPED three", 3);
    expect(rail(g).slice(2).map((x) => x.slice(2, 5))).toEqual([
      ["repeat", "TYPED one", "HIDDEN b1 3"],
      ["repeat", "TYPED two", "HIDDEN b1 3"],
      ["miss", "TYPED three", null],
    ]);
    expect(g.board.misses).toBe(1);
  });

  it("names an answer only once it is on the stage, and starts again each round", () => {
    const g = started().toSwing();
    expect(tvView(g.state).log.every((x) => x.label === null || x.outcome !== "miss")).toBe(true);
    g.turn(null);
    while (!g.is("board_reveal")) g.next();
    expect(tvView(g.state).log.length).toBeGreaterThan(0);
    g.next();
    expect(g.phase).toBe("board_intro");
    expect(tvView(g.state).log).toEqual([]);
  });

  it("never names an answer that isn't on the stage, even if the log points at one", () => {
    const g = started().toTurn();
    const b = g.board;
    const hidden = `${b.boardId}-a1`;
    expect(b.revealed.some((r) => r.answerId === hidden)).toBe(false);
    const odd: GameState = {
      ...g.state,
      board: { ...b, log: [{ seatId: "r2", team: "regulars", kind: "turn", outcome: "hit", text: "TYPED x", answerId: hidden }] },
    };
    expect(tvView(odd).log[0]).toMatchObject({ label: null, points: 0 });
    expect(JSON.stringify(tvView(odd))).not.toContain("HIDDEN b1 1");
  });

  it("reads a round from before the log was kept as empty", () => {
    const g = started().toTurn();
    const old = withoutPhase2(g.state);
    expect(tvView(old).log).toEqual([]);
    g.state = old;
    g.next();
    expect(g.board.log?.map((x) => x.outcome)).toEqual(["timeout"]);
  });

  it("leaves the public view exactly as it was, and the TV view is the public view plus the log and MVP", () => {
    const g = started().toSwing();
    for (const state of [g.state, toClosing(started()).state]) {
      expect(publicView(state)).toEqual(publicView(withoutPhase2(state)));
      const { log: _log, mvp: _mvp, ...rest } = tvView(state);
      expect(rest).toEqual(publicView(state));
      expect(JSON.stringify(publicView(state))).not.toMatch(/"log"|"found"|"mvp"/);
    }
  });

  it("MVP: the most crowd found, hits plus a team's best Closing Time answer, before multipliers", () => {
    const g = toClosing(started(1, 1));
    // r1 opened every round and found the 15 in each Tip-Off.
    expect(g.state.seats.find((s) => s.id === "r1")?.found).toBe(75);
    expect(mvpOf(g.state)).toBeNull();
    closingRound(g, { r1: null, w1: 1 }).next();
    closingRound(g, { r1: 4, w1: 2 }).next();
    closingRound(g, { r1: null, w1: 1 }).next();
    expect(g.phase).toBe("complete");
    expect(tvView(g.state).mvp).toEqual({ seatIds: ["w1"], points: 105 });
    expect(g.state.seats.find((s) => s.id === "r1")?.found).toBe(85);
  });

  it("MVP: a tie shares it; nothing found, nobody", () => {
    const g = toClosing(started(1, 1));
    closingRound(g, { r1: null, w1: 1 }).next();
    closingRound(g, { r1: null, w1: 2 }).next();
    closingRound(g, { r1: null, w1: 4 }).next();
    expect(g.phase).toBe("complete");
    expect(mvpOf(g.state)).toEqual({ seatIds: ["r1", "w1"], points: 75 });

    const nobody = started(1, 1).state;
    expect(mvpOf({ ...nobody, phase: "complete" })).toBeNull();
  });

  it("MVP counts only a team's best Closing Time answer, for whoever gave it", () => {
    const g = toClosing(started());
    closingRound(g, { r1: 4, r2: 2, w1: 3, w2: 1 });
    const found = Object.fromEntries(g.state.seats.map((s) => [s.id, s.found ?? 0]));
    const before = Object.fromEntries(toClosing(started()).state.seats.map((s) => [s.id, s.found ?? 0]));
    expect({ r1: found.r1 - before.r1, r2: found.r2 - before.r2, w1: found.w1 - before.w1, w2: found.w2 - before.w2 }).toEqual({
      r1: 0, r2: 25, w1: 0, w2: 40,
    });
  });
});
