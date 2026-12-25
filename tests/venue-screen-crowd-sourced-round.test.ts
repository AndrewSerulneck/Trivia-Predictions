// Crowd Sourced's lobby and round on the bar's TV (docs/crowd-sourced-tv-display-plan.md Phase 4). The pictures and the
// plays are worked out from real engine states, seen as the TV sees them (`tvView`).
import { readFileSync } from "node:fs";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { TvCsLobby } from "@/components/venue-screen/crowdSourced/TvCsLobby";
import { TvCsRound } from "@/components/venue-screen/crowdSourced/TvCsRound";
import { createTvCrowd, groupColumns, TV_STAGE, type TvCrowdScene } from "@/components/venue-screen/crowdSourced/tvCrowd";
import { labelBox } from "@/components/venue-screen/crowdSourced/geometry";
import { createGame, phaseKey, reduce } from "@/lib/crowdSourced/engine";
import { CROWD_SOURCED_RULES as RULES, endGraceMs } from "@/lib/crowdSourced/rules";
import type { CrowdSourcedTvGame } from "@/lib/crowdSourced/tv";
import type { GameEvent, GameState, Verdict } from "@/lib/crowdSourced/types";
import { tvView, type TvView } from "@/lib/crowdSourced/view";
import type { VenueScreenState } from "@/lib/venueScreen";
import { fitTvPlay, tvPlay, tvShot, tvWholeScreen, type TvPlay, type TvShot } from "@/lib/venueScreenCrowdSourcedRound";
import { applyVenueScreenDebugMode } from "@/lib/venueScreenDebug";
import { CROWD_SOURCED_DEBUG_SCENES } from "@/lib/venueScreenTiming";
import { makeBoard } from "@/tests/helpers/crowdSourcedSim";

const PEOPLE = [40, 25, 15, 10];
const BOARDS = ["b1", "b2", "b3", "b4", "b5"].map((id) => makeBoard(id, PEOPLE));
const CLOSING = ["b6", "b7", "b8", "b9"].map((id) => makeBoard(id, PEOPLE));

/** Drives the engine like the server would, everyone present. */
class Game {
  now = 1_000_000;
  state: GameState = createGame({ seed: 1, nowMs: 1_000_000 });
  n = 0;

  constructor() {
    for (const [seatId, team] of [["r1", "regulars"], ["w1", "walk_ins"], ["r2", "regulars"], ["w2", "walk_ins"]] as const) {
      this.send({ type: "join", seatId, team });
    }
  }
  send(event: GameEvent): this {
    const seen = Object.fromEntries(this.state.seats.map((s) => [s.id, this.now]));
    this.state = reduce(this.state, { seen, ...event }, this.now).state;
    return this;
  }
  start(): this {
    return this.send({ type: "start", seatId: this.state.hostSeatId ?? "", boards: BOARDS, closingBoards: CLOSING });
  }
  next(): this {
    this.now = Math.max(this.now, (this.state.deadlineAt ?? this.now) + endGraceMs(this.state.phase));
    return this.send({ type: "deadline", phaseKey: phaseKey(this.state) });
  }
  submit(seatId: string): this {
    this.n += 1;
    return this.send({ type: "submit", seatId, phaseKey: phaseKey(this.state), submissionId: `s${this.n}`, text: `word ${this.n}` });
  }
  judge(...ranks: (number | null | "unsafe")[]): this {
    const j = this.state.judging!;
    const verdicts: Record<string, Verdict> = {};
    j.submissions.forEach((s, i) => {
      const r = ranks[i] ?? null;
      verdicts[s.id] = r === "unsafe" ? { kind: "unsafe" } : r === null ? { kind: "none" } : { kind: "match", answerId: `${j.boardId}-a${r}` };
    });
    return this.send({ type: "verdict", judgingId: j.id, verdicts });
  }
  turn(rank: number | null | "unsafe"): this {
    const b = this.state.board!;
    return this.submit((b.swing ?? b.turn)!.seatId).judge(rank);
  }
  /** Both openers answer; ranks are Regulars' then Walk-Ins'. */
  tipOff(regulars: number | null, walkIns: number | null): this {
    const { openers } = this.state.board!;
    return this.submit(openers.regulars).submit(openers.walk_ins).judge(regulars, walkIns);
  }
  get view(): TvView {
    return tvView(this.state);
  }
}

const started = (): Game => new Game().start();
/** Round 1, the Tip-Off won by the Regulars with the second answer, now a turn. */
const onATurn = (): Game => started().next().tipOff(2, null).next();

/** The picture at each step of a play, settled fields underneath. */
const pictures = (view: TvView, play: TvPlay): TvShot[] => {
  let patch: Partial<TvShot> = {};
  return play.steps.map((s) => {
    patch = { ...patch, ...s.patch };
    return { ...tvShot(view)!, ...patch };
  });
};
const playOf = (view: TvView): TvShot[] => pictures(view, tvPlay(view)!);
const shown = (s: TvShot): number => s.slots.filter(Boolean).length;
const inOrder = (play: TvPlay) => expect(play.steps.map((s) => s.at)).toEqual([...play.steps.map((s) => s.at)].sort((a, b) => a - b));

describe("the round's picture", () => {
  it("is drawn only in a round", () => {
    const g = new Game();
    expect(tvShot(g.view)).toBeNull();
    expect(tvWholeScreen(g.view)).toBe(true);
    expect(tvShot(started().view)).not.toBeNull();
    const halftime = started();
    while (halftime.state.phase !== "halftime") halftime.next();
    expect(tvShot(halftime.view)).toBeNull();
    expect(tvWholeScreen(halftime.view)).toBe(true);
  });

  it("never carries a hidden answer", () => {
    const g = onATurn();
    const labels = BOARDS[0].answers.map((a) => a.label);
    const text = JSON.stringify([tvShot(g.view), tvPlay(g.view)]);
    expect(labels.filter((l) => text.includes(l))).toEqual([BOARDS[0].answers[1].label]);
    // Nor how many there are, in words (docs/crowd-sourced-phone-clarity-plan.md P1).
    expect(text).not.toMatch(/\d+ answers?\b/i);
  });

  it("shows the pot at stake, the rails and whoever is up", () => {
    const g = onATurn().turn(null).next();
    const shot = tvShot(g.view)!;
    expect(shot.pot).toBe(25);
    expect(shot.misses).toBe(1);
    expect(shot.rows.map((r) => [r.team, r.outcome])).toEqual([["regulars", "hit"], ["walk_ins", "miss"], ["regulars", "miss"]]);
    expect(shot.activeSeatId).toBe(g.state.board!.turn!.seatId);
    expect(shot.up).toEqual(["regulars"]);
    expect(shot.lean).toBeNull();
  });
});

describe("plays", () => {
  it("counts in the first round, then the question and the spotlights", () => {
    const view = started().view;
    const play = tvPlay(view)!;
    inOrder(play);
    const all = playOf(view);
    expect(all[0]).toMatchObject({ countdown: 3, question: "hidden", lit: 0 });
    expect(all.map((s) => s.countdown).slice(0, 3)).toEqual([3, 2, 1]);
    expect(all.at(-1)).toMatchObject({ countdown: null, question: "slam", lit: 4 });
  });

  it("skips the count after the first round", () => {
    const g = started();
    while (g.state.board?.index !== 1) g.next();
    expect(playOf(g.view)[0].countdown).toBeNull();
  });

  it("turns the Tip-Off cards, tells the winner, then puts the answer on the stage", () => {
    const g = started().next().tipOff(2, null);
    const all = playOf(g.view);
    inOrder(tvPlay(g.view)!);
    expect(all[0].tipOff!.cards.map((c) => c.turned)).toEqual([false, false]);
    expect(all[0]).toMatchObject({ pot: 0, rows: [], up: [] });
    expect(shown(all[0])).toBe(0);
    expect(all[1].tipOff!.cards.every((c) => c.turned && c.won === null)).toBe(true);
    expect(all[2].tipOff!.line).toBe("This round: Regulars");
    expect(all[2].tipOff!.cards.map((c) => c.won)).toEqual([true, false]);
    const end = all.at(-1)!;
    expect(end.tipOff).toBeNull();
    expect(shown(end)).toBe(1);
    expect(end.pot).toBe(25);
    expect(end.rows.map((r) => r.outcome)).toEqual(["hit", "miss"]);
  });

  it("a result's play fits in its phase unhurried, and leaves the words up to be read", () => {
    const { ms } = RULES;
    const tipOffs = [[2, null], [2, 1], [null, null]] as const;
    for (const [r, w] of tipOffs) {
      const play = tvPlay(started().next().tipOff(r, w).view)!;
      expect(fitTvPlay(play, ms.tipOffReveal)).toBe(play);
      // The cards are all that says who plays the round: up for most of the phase, not gone into a bare stage.
      const told = play.steps.find((s) => s.patch.tipOff?.line)!.at;
      const gone = play.steps.find((s) => s.patch.tipOff === null)!.at;
      expect(gone - told).toBeGreaterThanOrEqual(3_000);
      expect(ms.tipOffReveal - gone).toBeLessThanOrEqual(2_000);
    }
    const third = (last: (g: Game) => Game) => last(onATurn().turn(null).next().turn(null).next());
    for (const g of [third((x) => x.turn(null)), third((x) => x.next())]) {
      const play = tvPlay(g.view)!;
      expect(fitTvPlay(play, ms.thirdMiss)).toBe(play);
      const steal = play.steps.find((s) => s.patch.banner)!;
      expect(steal.patch.banner!.text).toContain("Steal!");
      expect(ms.thirdMiss - steal.at).toBeGreaterThanOrEqual(2_500);
      for (const rank of [1, null]) {
        const swung = tvPlay(third((x) => x.turn(null)).next().turn(rank).view)!;
        expect(fitTvPlay(swung, ms.swingResult)).toBe(swung);
      }
    }
  });

  it("shows who is locked in, never what, before the Tip-Off turns", () => {
    const g = started().next();
    g.submit(g.state.board!.openers.walk_ins);
    const cards = tvShot(g.view)!.tipOff!.cards;
    expect(cards.map((c) => [c.locked, c.turned, c.answer])).toEqual([[false, false, ""], [true, false, ""]]);
  });

  it("a hit: the card, the crowd, its points into the pot, then the rail", () => {
    const g = onATurn().turn(1);
    const all = playOf(g.view);
    inOrder(tvPlay(g.view)!);
    expect(all[0]).toMatchObject({ pot: 25, misses: 0 });
    expect(shown(all[0])).toBe(1);
    expect(all[0].rows).toHaveLength(2);
    expect(all[0].card).toMatchObject({ flying: false, to: { kind: "slot", slot: 0 }, team: "regulars" });
    expect(all[1].card!.flying).toBe(true);
    expect(shown(all[2])).toBe(2);
    expect(all[3].chip).toMatchObject({ slot: 0, text: "+40" });
    expect(all.at(-1)).toMatchObject({ card: null, chip: null, pot: 65 });
    expect(all.at(-1)!.rows).toHaveLength(3);
  });

  it("a miss: the card drops to the rail, the crowd shrugs and a light goes out", () => {
    const g = onATurn().turn(null);
    const all = playOf(g.view);
    expect(all[0]).toMatchObject({ misses: 0, pot: 25 });
    expect(all[0].card!.to).toEqual({ kind: "rail", team: "regulars" });
    expect(all[1].shrugId).not.toBeNull();
    expect(all.at(-1)).toMatchObject({ card: null, misses: 1 });
    expect(all.at(-1)!.rows.at(-1)).toMatchObject({ outcome: "miss", team: "regulars" });
  });

  it("a crude answer flies and lands as a dash", () => {
    const g = onATurn().turn("unsafe");
    const all = playOf(g.view);
    expect(all[0].card!.text).toBeNull();
    expect(all.at(-1)!.rows.at(-1)!.text).toBeNull();
  });

  it("out of time: no card, the line and the light", () => {
    const g = onATurn().next();
    const all = playOf(g.view);
    expect(all.every((s) => s.card === null)).toBe(true);
    expect(all.at(-1)).toMatchObject({ misses: 1 });
    expect(all.at(-1)!.rows.at(-1)!.outcome).toBe("timeout");
  });

  it("already said: the card wobbles and fades, and no light is lost", () => {
    const g = onATurn().turn(2);
    expect(g.state.phase).toBe("turn");
    const all = playOf(g.view);
    expect(all[0].card).toMatchObject({ tag: "Already said", to: { kind: "fade" } });
    expect(all.at(-1)).toMatchObject({ card: null, misses: 0 });
    expect(all.at(-1)!.rows).toHaveLength(2);
  });

  it("the third miss tilts the stage only after the light is out", () => {
    const g = onATurn().turn(null).next().turn(null).next().turn(null);
    const all = playOf(g.view);
    expect(all[0]).toMatchObject({ lean: null, dim: null, misses: 2 });
    expect(all.at(-2)!.lean).toBeNull();
    expect(all.at(-1)).toMatchObject({ lean: "walk_ins", dim: "regulars", up: ["walk_ins"], misses: 3 });
  });

  const swinging = (): Game => onATurn().turn(null).next().turn(null).next().turn(null).next();

  it("the Swing leans the stage and says what is at stake", () => {
    expect(tvShot(swinging().view)).toMatchObject({
      lean: "walk_ins", dim: "regulars", up: ["walk_ins"], banner: { team: "walk_ins", text: "Walk-Ins: one answer steals all 25 points" },
    });
  });

  it("a Swing hit takes the pot, that answer included", () => {
    const g = swinging().turn(1);
    const all = playOf(g.view);
    inOrder(tvPlay(g.view)!);
    expect(all[0]).toMatchObject({ pot: 25, lean: "walk_ins", scores: { regulars: 0, walk_ins: 0 } });
    expect(all.find((s) => s.banner?.text === "Stolen! 65 points to Walk-Ins")).toBeTruthy();
    expect(all.find((s) => s.pour)!.pour!.team).toBe("walk_ins");
    expect(all.at(-1)).toMatchObject({ pot: 0, lean: null, dim: null, pour: null, scores: { regulars: 0, walk_ins: 65 } });
  });

  it("a Swing miss leaves the holders the pot", () => {
    const g = swinging().turn(null);
    const all = playOf(g.view);
    expect(all.at(-1)).toMatchObject({ pot: 0, scores: { regulars: 25, walk_ins: 0 }, banner: { team: "regulars", text: "Safe! 25 points stay with Regulars" } });
  });

  it("finding every answer flares the lights and pays at once", () => {
    const g = onATurn().turn(1).next().turn(3).next().turn(4);
    expect(g.state.board!.paid).not.toBeNull();
    const all = playOf(g.view);
    expect(all.find((s) => s.flare)!.banner!.text).toBe("All found");
    expect(all[0].scores.regulars).toBe(0);
    expect(all.at(-1)).toMatchObject({ pot: 0, flare: false, scores: { regulars: 90, walk_ins: 0 } });
  });

  it("the reveal brings out the rest, least popular first", () => {
    const g = swinging().turn(null).next();
    expect(g.state.phase).toBe("board_reveal");
    const all = playOf(g.view);
    const hiddenAt = (s: TvShot) => s.slots.flatMap((x, i) => (x ? [] : [i]));
    expect(all.map(hiddenAt)).toEqual([[0, 2, 3], [0, 2], [0], []]);
  });

  it("is hurried to end with its phase, or dropped when there's no time", () => {
    const play = tvPlay(onATurn().turn(1).view)!;
    expect(fitTvPlay(play, 60_000)).toBe(play);
    const hurried = fitTvPlay(play, 1_500)!;
    expect(hurried.lengthMs).toBe(1_250);
    expect(Math.max(...hurried.steps.map((s) => s.at))).toBeLessThanOrEqual(1_250);
    expect(fitTvPlay(play, 600)).toBeNull();
  });
});

describe("the TV's crowd", () => {
  const scene = (groups: TvCrowdScene["groups"], slots = 4): TvCrowdScene => ({ slots, groups, levels: [] });

  it("sends a found answer's share of the 100 under its light, and calls them back", () => {
    const crowd = createTvCrowd();
    crowd.set(scene([{ slot: 1, count: 29, tint: "walk_ins" }]), 0, true);
    expect(crowd.busy(100)).toBe(true);
    const there = crowd.figures(5_000, false);
    expect(there).toHaveLength(100);
    expect(there.filter((f) => f.tint === "walk_ins")).toHaveLength(29);
    crowd.set(scene([]), 6_000, false);
    expect(crowd.figures(6_001, false).every((f) => f.tint === "crowd")).toBe(true);
    expect(crowd.busy(6_001)).toBe(false);
  });

  it("keeps everyone on the stage, however the whole 100 are shared out", () => {
    const crowd = createTvCrowd();
    crowd.set(scene([40, 25, 12, 8, 6, 5, 4].map((count, slot) => ({ slot, count, tint: "lit" as const })), 7), 0, false);
    for (const f of crowd.figures(1, false)) {
      expect(f.x).toBeGreaterThan(0);
      expect(f.x).toBeLessThan(TV_STAGE.w);
      expect(f.y).toBeGreaterThan(100);
      expect(f.y).toBeLessThanOrEqual(TV_STAGE.h);
    }
    expect(groupColumns(7)).toBeLessThan(groupColumns(4));
  });

  it("gives each of seven answers a label inside the stage that no neighbour covers", () => {
    for (const n of [4, 5, 6, 7]) {
      const boxes = Array.from({ length: n }, (_, i) => labelBox(i, n));
      for (const [i, a] of boxes.entries()) {
        expect(a.left).toBeGreaterThanOrEqual(0);
        expect(a.left + a.width).toBeLessThanOrEqual(TV_STAGE.w);
        for (const b of boxes.slice(i + 1)) if (a.top === b.top) expect(b.left).toBeGreaterThanOrEqual(a.left + a.width);
      }
    }
  });
});

const idle = { mode: "idle", venue: { id: "v", name: "Test Bar" } } as unknown as VenueScreenState;
const fixture = (mode: Parameters<typeof applyVenueScreenDebugMode>[1]): CrowdSourcedTvGame => {
  const state = applyVenueScreenDebugMode(idle, mode, 1_000_000);
  if (state.mode !== "crowd-sourced" || state.crowdSourced.kind !== "game") throw new Error("not a game");
  return state.crowdSourced;
};
const text = (html: string) => html.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");

describe("the screens", () => {
  it("the lobby: both teams, the join QR (never its code, D127) and how to play", () => {
    const tv = fixture("crowd-sourced-lobby");
    const html = renderToStaticMarkup(React.createElement(TvCsLobby, { tv, venueId: "v" }));
    for (const words of ["Crowd Sourced", "Regulars", "Walk-Ins", "Casey", "Ready", "Scan to join", "Guess what most people said"]) {
      expect(text(html)).toContain(words);
    }
    expect(tv.joinCode).toBe("KTRV");
    expect(text(html)).not.toContain("KTRV");
    expect(html).toContain("data-ready");
    expect(html.match(/data-testid="tv-cs-join-qr"/g)).toHaveLength(1);
  });

  it("draws every round fixture, with the question and both teams", () => {
    const rounds = CROWD_SOURCED_DEBUG_SCENES.slice(1, CROWD_SOURCED_DEBUG_SCENES.indexOf("halftime"));
    for (const scene of rounds) {
      const tv = fixture(`crowd-sourced-${scene}`);
      expect(tvShot(tv.view), scene).not.toBeNull();
      const html = renderToStaticMarkup(React.createElement(TvCsRound, { tv, updatedAt: 1_000_000, nowMs: 1_000_000 }));
      expect(text(html), scene).toContain("Round 2 of 5");
      expect(text(html), scene).not.toMatch(/\d+ (people|person)|We asked/);
      expect(html, scene).not.toContain("tv-cs-join-qr");
    }
  });

  it("shows each team's guesses, a miss struck through, and the clock only while somebody answers", () => {
    const render = (tv: CrowdSourcedTvGame) =>
      renderToStaticMarkup(React.createElement(TvCsRound, { tv, updatedAt: 1_000_000, nowMs: 1_000_000 }));
    const turn = render(fixture("crowd-sourced"));
    expect(text(turn)).toContain("Darts");
    expect(turn).toContain("data-struck");
    expect(turn).toMatch(/visibility:visible" data-testid="tv-cs-clock"/);
    expect(render(fixture("crowd-sourced-board-reveal"))).toMatch(/visibility:hidden" data-testid="tv-cs-clock"/);
  });

  it("keeps the stage's words clear: no label under the Tip-Off, the banner below the lit groups", () => {
    const tv = fixture("crowd-sourced-tip-off-reveal");
    const shot = tvShot(tv.view)!;
    expect(shot.tipOff).not.toBeNull();
    expect(shot.slots.some(Boolean)).toBe(true);
    const html = renderToStaticMarkup(React.createElement(TvCsRound, { tv, updatedAt: 1_000_000, nowMs: 1_000_000 }));
    expect(html).not.toContain("data-slot");
    const stage = readFileSync("components/venue-screen/crowdSourced/TvCsStage.tsx", "utf8");
    expect(stage).toContain("const BANNER_TOP = GROUP_FLOOR + 30;");
    expect(stage).toContain("top: BANNER_TOP");
  });

  it("lets reduced motion stop the rolling digits and the sliding beam: no inline transition beats the class", () => {
    for (const file of ["TvCsOdometer", "TvCsDugout"]) {
      const source = readFileSync(`components/venue-screen/crowdSourced/${file}.tsx`, "utf8");
      expect(source, file).toContain("motion-reduce:[transition:none]");
      expect(source, file).not.toMatch(/\btransition: /);
    }
  });

  it("claims each moment through the display's gate, keyed by the game and the moment", () => {
    const hook = readFileSync("components/venue-screen/crowdSourced/useTvCsPlay.ts", "utf8");
    expect(hook).toContain("fx.moment(`cs:${now.gameId}:${moment}`) === \"play\"");
    expect(hook).toContain("fx.tier() !== \"off\"");
  });

  it("takes the whole TV for a game", () => {
    expect(readFileSync("components/venue-screen/VenueScreenClient.tsx", "utf8")).toContain('state.mode !== "idle" && !wholeScreen ? <VenueTitle');
  });
});
