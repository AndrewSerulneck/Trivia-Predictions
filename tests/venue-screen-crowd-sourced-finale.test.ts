// Crowd Sourced after the rounds on the bar's TV: halftime, Closing Time and the end
// (docs/crowd-sourced-tv-display-plan.md Phase 5). Real engine states, seen as the TV sees them (`tvView`).
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { TvCsClosingAsk, TvCsClosingSign } from "@/components/venue-screen/crowdSourced/TvCsClosing";
import { TvCsClosingReveal } from "@/components/venue-screen/crowdSourced/TvCsClosingReveal";
import { TvCsEnd } from "@/components/venue-screen/crowdSourced/TvCsEnd";
import { TvCsHalftime } from "@/components/venue-screen/crowdSourced/TvCsHalftime";
import { TvCsRematch } from "@/components/venue-screen/crowdSourced/TvCsRematch";
import { CrowdSourcedTvScreen } from "@/components/venue-screen/CrowdSourcedTvScreen";
import { createGame, phaseKey, reduce } from "@/lib/crowdSourced/engine";
import { CROWD_SOURCED_RULES as RULES, CROWD_SOURCED_TV as TV, endGraceMs } from "@/lib/crowdSourced/rules";
import type { CrowdSourcedTvGame } from "@/lib/crowdSourced/tv";
import type { GameEvent, GameState, TeamId, Verdict } from "@/lib/crowdSourced/types";
import { tvView } from "@/lib/crowdSourced/view";
import type { VenueScreenState } from "@/lib/venueScreen";
import {
  askShot, endPlay, endShot, halftimePlay, halftimeShot, revealPlay, revealShot, signShot, tvRunItBack,
} from "@/lib/venueScreenCrowdSourcedFinale";
import { tvShot, type TvPlay } from "@/lib/venueScreenCrowdSourcedRound";
import { applyVenueScreenDebugMode } from "@/lib/venueScreenDebug";
import { CROWD_SOURCED_DEBUG_SCENES } from "@/lib/venueScreenTiming";
import { makeBoard } from "@/tests/helpers/crowdSourcedSim";

const PEOPLE = [40, 25, 15, 10];
const BOARDS = ["b1", "b2", "b3", "b4", "b5"].map((id) => makeBoard(id, PEOPLE));
const CLOSING = ["b6", "b7", "b8", "b9"].map((id) => makeBoard(id, PEOPLE));
const SEATS = [["r1", "regulars"], ["w1", "walk_ins"], ["r2", "regulars"], ["w2", "walk_ins"]] as const;

/** Drives the engine like the server would, everyone present. */
class Game {
  now = 1_000_000;
  state: GameState = createGame({ seed: 1, nowMs: 1_000_000 });
  n = 0;

  constructor() {
    for (const [seatId, team] of SEATS) this.send({ type: "join", seatId, team });
    this.send({ type: "start", seatId: this.state.hostSeatId ?? "", boards: BOARDS, closingBoards: CLOSING });
  }
  send(event: GameEvent): this {
    const seen = Object.fromEntries(this.state.seats.map((s) => [s.id, this.now]));
    this.state = reduce(this.state, { seen, ...event }, this.now).state;
    return this;
  }
  next(): this {
    this.now = Math.max(this.now, (this.state.deadlineAt ?? this.now) + endGraceMs(this.state.phase));
    return this.send({ type: "deadline", phaseKey: phaseKey(this.state) });
  }
  until(phase: GameState["phase"]): this {
    for (let guard = 0; this.state.phase !== phase; guard += 1) {
      if (guard > 200) throw new Error(`never reached ${phase}`);
      this.next();
    }
    return this;
  }
  /** Everyone answers Closing Time: ranks in seat order r1, w1, r2, w2. */
  closing(...ranks: (number | null | "unsafe")[]): this {
    this.until("closing");
    for (const [seatId] of SEATS) {
      this.n += 1;
      this.send({ type: "submit", seatId, phaseKey: phaseKey(this.state), submissionId: `s${this.n}`, text: `word ${this.n}` });
    }
    const j = this.state.judging!;
    const verdicts: Record<string, Verdict> = {};
    j.submissions.forEach((s, i) => {
      const r = ranks[i] ?? null;
      verdicts[s.id] = r === "unsafe" ? { kind: "unsafe" } : r === null ? { kind: "none" } : { kind: "match", answerId: `${j.boardId}-a${r}` };
    });
    return this.send({ type: "verdict", judgingId: j.id, verdicts });
  }
  get view() {
    return tvView(this.state);
  }
  get tv(): CrowdSourcedTvGame {
    const people = Object.fromEntries(SEATS.map(([id]) => [id, { name: `Name ${id}` }]));
    return { kind: "game", gameId: "g", channel: "c", joinCode: null, view: this.view, people, serverNowMs: this.now };
  }
}

/** The picture at each step of a play, settled fields underneath. */
const pictures = <S extends object>(settled: S, play: TvPlay<S>): S[] => {
  let patch: Partial<S> = {};
  return play.steps.map((s) => {
    patch = { ...patch, ...s.patch };
    return { ...settled, ...patch };
  });
};
const inOrder = <S,>(play: TvPlay<S>) => expect(play.steps.map((s) => s.at)).toEqual([...play.steps.map((s) => s.at)].sort((a, b) => a - b));
const text = (html: string) => html.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");
const draw = <P extends object>(component: React.FunctionComponent<P>, props: P): string =>
  renderToStaticMarkup(React.createElement(component, props));

describe("halftime", () => {
  it("pulls the knot toward the leader and says what's left", () => {
    const g = new Game().until("halftime");
    g.state.scores = { regulars: 300, walk_ins: 100 };
    const shot = halftimeShot(g.view)!;
    expect(shot.knot).toBe(0.75);
    expect(shot.left).toBe("2 rounds to go, then Closing Time");
    const play = halftimePlay(g.view)!;
    inOrder(play);
    const all = pictures(shot, play);
    expect(all[0]).toMatchObject({ knot: 0.5, rosters: false, left: null });
    expect(all.at(-1)).toEqual(shot);
    expect(play.lengthMs).toBeLessThan(RULES.ms.halftime);
  });

  it("draws both rosters and both scores", () => {
    const html = draw(TvCsHalftime, { tv: new Game().until("halftime").tv });
    for (const words of ["Halftime", "Regulars", "Walk-Ins", "Name r1", "Name w2", "then Closing Time"]) expect(text(html)).toContain(words);
    expect(halftimeShot(new Game().view)).toBeNull();
  });
});

describe("Closing Time", () => {
  it("lights a lamp a player as they lock in, never their words (D5)", () => {
    const g = new Game().until("closing");
    g.send({ type: "submit", seatId: "w1", phaseKey: phaseKey(g.state), submissionId: "s1", text: "secretword" });
    const shot = askShot(g.view)!;
    expect(shot.lamps.walk_ins.map((l) => [l.seatId, l.on])).toEqual([["w1", true], ["w2", false]]);
    expect(shot.lamps.regulars.every((l) => !l.on)).toBe(true);
    const html = draw(TvCsClosingAsk, { tv: g.tv, updatedAt: g.now, nowMs: g.now });
    expect(html).not.toContain("secretword");
    for (const answer of CLOSING[0].answers) expect(html).not.toContain(answer.label);
    expect(text(html)).toContain("Everybody answers");
    expect(text(html)).toContain("1 of 3");
    expect(html.match(/data-lit/g)).toHaveLength(1);
  });

  it("opens with the sign", () => {
    const g = new Game().until("closing_intro");
    expect(signShot(g.view)).not.toBeNull();
    expect(text(draw(TvCsClosingSign, { tv: g.tv }))).toContain("Closing Time");
  });

  it("reveals both teams' answers, lifts each best and counts its doubled points in", () => {
    // Regulars: 40 and 25. Walk-Ins: nothing, then an unsafe one.
    const g = new Game().closing(1, null, 2, "unsafe");
    expect(g.state.phase).toBe("closing_reveal");
    const shot = revealShot(g.view)!;
    expect(shot.columns.regulars.map((r) => [r.points, r.best])).toEqual([[40, true], [25, false]]);
    expect(shot.columns.walk_ins.map((r) => [r.text === null, r.points, r.best])).toEqual([[false, 0, false], [true, 0, false]]);
    const play = revealPlay(g.view)!;
    inOrder(play);
    const all = pictures(shot, play);
    expect(all[0]).toMatchObject({ shown: 0, lifted: false, chips: null });
    expect(all[0].scores.regulars).toBe(shot.scores.regulars - 40 * RULES.closingMultiplier);
    expect(all.map((s) => s.chips).filter(Boolean)[0]).toEqual({ regulars: 80 });
    expect(all.at(-1)).toEqual(shot);
    expect(play.lengthMs).toBeLessThanOrEqual(RULES.ms.closingReveal - 250);
    const html = draw(TvCsClosingReveal, { tv: g.tv });
    expect(text(html)).toContain("×2");
    expect(text(html)).toContain("Miss");
    expect(html.match(/data-best/g)).toHaveLength(1);
  });
});

/** A finished game, with the given result in place of whatever the engine reached. */
const over = (winners: TeamId[], reason: "played" | "forfeit" = "played"): Game => {
  const g = new Game().closing(1, 2, 3, 4).until("complete");
  g.state.result = { reason, winners };
  g.state.scores = { regulars: 412, walk_ins: winners.length === 2 ? 412 : 377 };
  return g;
};

describe("the end", () => {
  it("names the winner, its players, the MVP and the best answer", () => {
    const g = over(["walk_ins"]);
    const shot = endShot(g.view)!;
    expect(shot).toMatchObject({ title: "Winner: Walk-Ins", winner: "walk_ins", gone: null, score: "377 – 412", roll: ["w1", "w2"], confetti: true });
    expect(shot.mvp).not.toBeNull();
    const play = endPlay(g.view)!;
    inOrder(play);
    const all = pictures(shot, play);
    expect(all[0]).toMatchObject({ flood: false, headline: false, confetti: false, rolled: 0, cards: 0 });
    expect(all.at(-1)).toEqual(shot);
    const html = text(draw(TvCsEnd, { tv: g.tv }));
    for (const words of ["Winner: Walk-Ins", "Name w1", "Name w2", "MVP", "crowd points", "Best answer"]) expect(html).toContain(words);
    expect(html).not.toContain("Name r1 </li>");
  });

  it("gives a tie to both teams, and a forfeit no party", () => {
    const tie = endShot(over(["regulars", "walk_ins"]).view)!;
    expect(tie).toMatchObject({ title: "Both teams win", winner: null });
    expect(tie.roll).toHaveLength(4);
    const forfeit = over(["regulars"], "forfeit");
    expect(endShot(forfeit.view)).toMatchObject({ title: "Winner: Regulars", gone: "Walk-Ins left", confetti: false, mvp: null, best: null });
    const html = text(draw(TvCsEnd, { tv: forfeit.tv }));
    expect(html).toContain("Walk-Ins left");
    expect(html).not.toContain("MVP");
  });

  it("asks to run it back once the winner has had the screen, with one QR (D1, D14)", () => {
    const g = over(["regulars"]);
    const at = g.view.phaseStartedAt;
    expect(tvRunItBack(g.view, at, at + TV.celebrateMs - 1, at)).toBe(false);
    expect(tvRunItBack(g.view, at, at + TV.celebrateMs, at)).toBe(true);
    expect(TV.celebrateMs).toBeLessThan(TV.finalMs);
    const html = draw(TvCsRematch, { tv: g.tv, venueId: "v" });
    expect(text(html)).toContain("Run it back?");
    expect(html.match(/data-testid="tv-cs-join-qr"/g)).toHaveLength(1);
    expect(draw(TvCsEnd, { tv: g.tv })).not.toContain("tv-cs-join-qr");
  });
});

const idle = { mode: "idle", venue: { id: "v", name: "Test Bar" } } as unknown as VenueScreenState;

describe("every screen of a game", () => {
  it("speaks to the room, never to one player", () => {
    const g = new Game();
    const seen = new Set<string>();
    for (let guard = 0; guard < 200 && g.state.phase !== "complete"; guard += 1) {
      seen.add(g.state.phase);
      const html = g.state.phase === "closing" || g.state.phase === "judging"
        ? draw(TvCsClosingAsk, { tv: g.tv, updatedAt: g.now, nowMs: g.now })
        : null;
      if (html) expect(text(html)).not.toMatch(/\b(you|your|You|Your)\b|Locked in/);
      expect(tvShot(g.view) ?? halftimeShot(g.view) ?? signShot(g.view) ?? askShot(g.view) ?? revealShot(g.view), g.state.phase).not.toBeNull();
      if (g.state.phase === "closing") g.closing(1, 2, 3, 4);
      else g.next();
    }
    for (const phase of ["halftime", "closing_intro", "closing", "closing_reveal"]) expect(seen).toContain(phase);
  });

  it("has a fixture for each, drawn by the screen's own route", () => {
    for (const scene of CROWD_SOURCED_DEBUG_SCENES.slice(CROWD_SOURCED_DEBUG_SCENES.indexOf("halftime"))) {
      const state = applyVenueScreenDebugMode(idle, `crowd-sourced-${scene}`, 1_000_000);
      if (state.mode !== "crowd-sourced") throw new Error("not a game");
      const html = draw(CrowdSourcedTvScreen, { state, nowMs: 1_000_000 });
      expect(html, scene).toMatch(/data-testid="tv-cs-(halftime|closing-sign|closing|closing-reveal|end|rematch)"/);
    }
  });
});
