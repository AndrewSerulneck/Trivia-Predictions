import { describe, expect, it } from "vitest";
import { NIGHT_TEAM_NAMES } from "@/lib/crowdSourced/nights/names";
import { openNight, reduceNight, seatedIn, type NightEvent, type NightFacts } from "@/lib/crowdSourced/nights/night";
import type { NightGame, NightGameResult, NightState } from "@/lib/crowdSourced/nights/shapes";
import { owedGames, standings } from "@/lib/crowdSourced/nights/standings";
import { seededRandom } from "@/lib/crowdSourced/random";
import { CROWD_SOURCED_NIGHT as NIGHT, CROWD_SOURCED_RULES as RULES } from "@/lib/crowdSourced/rules";
import { playGame } from "./helpers/crowdSourcedSim";

// A whole game night (docs/crowd-sourced-plan.md §9, Phase 13), without a server.
const START = 10_000_000;
const END = START + NIGHT.windowMinutes * 60_000;

/** Phones and games around one night. Everyone in `open` has the page on screen. */
const evening = (seed = 5) => {
  const w = {
    state: openNight({ seed, startsAt: START, endsAt: END, nowMs: START - NIGHT.opensBeforeMs }),
    now: START - NIGHT.opensBeforeMs,
    open: new Set<string>(),
    seen: {} as Record<string, number>,
    busy: new Set<string>(),
    ended: {} as Record<string, NightGameResult>,
    window: { startsAt: START, endsAt: END } as NightFacts["window"],
    started: [] as NightGame[],
    ids: 0,
    facts: (): NightFacts => {
      for (const id of w.open) w.seen[id] = w.now;
      return {
        nowMs: w.now, window: w.window, ended: w.ended, gameIds: Array.from({ length: 6 }, (_, i) => `g${w.ids + i + 1}`),
        members: Object.fromEntries(Object.entries(w.seen).map(([id, seenAt]) => [id, { seenAt, busy: w.busy.has(id) }])),
      };
    },
    send: (event: NightEvent): string | undefined => {
      const before = JSON.stringify(w.state);
      const was = w.state.version;
      const out = reduceNight(w.state, event, w.facts());
      expect(JSON.stringify(w.state), "the state passed in is never changed").toBe(before);
      expect(out.state.version).toBe(out.reason ? was : was + 1);
      w.state = out.state;
      w.ids += out.started.length;
      w.started = out.started;
      return out.reason;
    },
    tick: (ms = 0) => { w.now += ms; return w.send({ type: "tick" }); },
    sit: (id: string, team: string | null = null) => { w.open.add(id); return w.send({ type: "sit", memberId: id, team }); },
    leave: (id: string) => { w.open.delete(id); return w.send({ type: "leave", memberId: id }); },
    team: (id: string) => w.state.members.find((m) => m.id === id)?.team ?? "",
    end: (game: NightGame, a: number, b: number, more: Partial<NightGameResult> = {}) => {
      w.ended[game.id] = { reason: "played", scores: [a, b], closing: [0, 0], stayed: null, ...more };
    },
    /** Ends the round, each game as `score` says. */
    endRound: (score: (g: NightGame) => [number, number] = () => [100, 50]) => {
      for (const g of w.state.games.filter((x) => !x.result)) w.end(g, ...score(g));
      w.tick(1000);
    },
    /** To the next round, with everyone's phone open. */
    next: () => { for (let i = 0; i < 12 && w.state.phase !== "playing" && w.state.phase !== "over"; i += 1) w.tick(15_000); },
    toStart: () => { w.now = START; w.tick(); w.next(); },
  };
  return w;
};

/** `n` teams of one, each called by its player. */
const seated = (n: number, seed?: number) => {
  const w = evening(seed);
  for (let i = 1; i <= n; i += 1) w.sit(`p${i}`);
  return w;
};

describe("sitting down", () => {
  it("makes teams with names from the list, never two alike, in an order of the night's own", () => {
    const w = seated(NIGHT.teamsMax);
    expect(new Set(w.state.teams.map((t) => t.name)).size).toBe(NIGHT_TEAM_NAMES.length);
    expect(w.sit("late")).toBe("full");
    const first = new Set(Array.from({ length: 30 }, (_, seed) => seated(1, seed).state.teams[0].name));
    expect(first.size).toBeGreaterThan(3);
    expect(NIGHT_TEAM_NAMES).toHaveLength(NIGHT.teamsMax);
  });

  it("five to a team, and nobody picks for anyone", () => {
    const w = seated(2);
    for (let i = 3; i <= 6; i += 1) expect(w.sit(`p${i}`, w.team("p1"))).toBeUndefined();
    expect(w.sit("p7", w.team("p1"))).toBe("full");
    expect(w.sit("p7", "t99")).toBe("no_team");
    expect(w.sit("p3", w.team("p1"))).toBe("no_change");
    expect(w.state.members.filter((m) => m.team === w.team("p1"))).toHaveLength(RULES.teamMax);
  });

  it("switching is free until the first game, and an empty team goes away", () => {
    const w = seated(2);
    const old = w.team("p1");
    expect(w.sit("p1", w.team("p2"))).toBeUndefined();
    expect(w.state.teams.map((t) => t.id)).not.toContain(old);
    expect(w.sit("p1")).toBeUndefined();
    expect(w.sit("p1"), "alone on a team of their own already").toBe("no_change");
    expect(w.leave("p1")).toBeUndefined();
    expect(w.leave("p1")).toBe("not_in_night");
    expect(w.state.teams).toHaveLength(1);
    expect(w.state.members.map((m) => m.id), "a team that never was leaves nobody behind").toEqual(["p2"]);
  });

  it("after a game, nobody moves to another team, but they can come back to their own", () => {
    const w = seated(2);
    w.toStart();
    w.endRound();
    expect(w.sit("p1", w.team("p2"))).toBe("already_played");
    expect(w.sit("p1")).toBe("already_played");
    expect(w.leave("p1")).toBeUndefined();
    expect(w.sit("p1", w.team("p2"))).toBe("already_played");
    expect(w.sit("p1", w.team("p1"))).toBeUndefined();
  });
});

describe("the start", () => {
  it("waits for the time, then goes on somebody's request", () => {
    const w = seated(2);
    expect(w.tick()).toBe("no_change");
    w.now = START - 1;
    w.tick();
    expect(w.state).toMatchObject({ phase: "waiting", deadlineAt: START });
    w.tick(1);
    expect(w.state).toMatchObject({ phase: "playing", round: 1, deadlineAt: null });
    expect(w.started).toHaveLength(1);
    expect(w.started[0].teams.slice().sort()).toEqual([w.team("p1"), w.team("p2")].sort());
  });

  it("with one team waits, and gives the second one's friends a moment", () => {
    const w = seated(1);
    w.now = START + 60_000;
    w.tick();
    expect(w.state).toMatchObject({ phase: "waiting", deadlineAt: null });
    w.sit("p2");
    expect(w.state).toMatchObject({ phase: "waiting", deadlineAt: w.now + NIGHT.settleMs });
    w.tick(NIGHT.settleMs - 1);
    expect(w.sit("p3", w.team("p2"))).toBeUndefined();
    w.tick(1);
    expect(w.state.phase).toBe("playing");
    expect(seatedIn(w.state, w.facts(), w.started[0]).map((m) => m.id).sort()).toEqual(["p1", "p2", "p3"]);
  });

  it("leaves out a team whose phones are all away, and a player who is in another game", () => {
    const w = seated(3);
    w.sit("p4", w.team("p1"));
    w.open.delete("p3");
    w.busy.add("p4");
    w.now = START + RULES.awayAfterMs + 1;
    w.tick();
    w.next();
    expect(w.state.games[0].teams).not.toContain(w.team("p3"));
    expect(seatedIn(w.state, w.facts(), w.state.games[0]).map((m) => m.id).sort()).toEqual(["p1", "p2"]);
    expect(w.state.members.find((m) => m.id === "p4")?.played).toBe(false);
  });

  it("a trip to the bar doesn't cost a seat; being gone does", () => {
    const w = seated(2);
    w.sit("p3", w.team("p1"));
    w.sit("p4", w.team("p1"));
    w.now = START - NIGHT.seatWithinMs + 1000;
    w.tick();
    w.open.delete("p3");
    w.now = START - NIGHT.seatWithinMs - 1;
    w.seen.p4 = w.now;
    w.open.delete("p4");
    w.now = START;
    w.tick();
    expect(seatedIn(w.state, w.facts(), w.state.games[0]).map((m) => m.id)).toEqual(["p1", "p2", "p3"]);
  });

  it("never more games than there are ids for", () => {
    const w = seated(4);
    w.now = START;
    const out = reduceNight(w.state, { type: "tick" }, { ...w.facts(), gameIds: ["only"] });
    expect(out.started).toEqual([]);
    expect(out.state.phase).toBe("waiting");
  });

  it("nobody comes: over at the end, with no winner", () => {
    const w = seated(1);
    w.now = END;
    w.tick();
    expect(w.state).toMatchObject({ phase: "over", result: { reason: "no_show", winners: [], rounds: 0 } });
    expect(w.tick()).toBe("over");
    expect(w.sit("p9")).toBe("over");
  });
});

describe("between rounds", () => {
  it("shows the standings, then pairs again", () => {
    const w = seated(4);
    w.toStart();
    const [one, two] = w.state.games;
    w.end(one, 200, 100);
    w.tick(1000);
    expect(w.state.phase, "the other table is still playing").toBe("playing");
    w.end(two, 50, 70);
    w.tick(1000);
    expect(w.state).toMatchObject({ phase: "break", deadlineAt: w.now + NIGHT.breakMs });
    expect(standings(w.state).map((r) => r.total)).toEqual([200, 100, 70, 50]);
    const at = w.state.deadlineAt ?? 0;
    w.now = at - 1;
    w.tick();
    expect(w.state.phase).toBe("break");
    w.tick(1);
    expect(w.state).toMatchObject({ phase: "playing", round: 2 });
  });

  it("a result never changes once it is in", () => {
    const w = seated(2);
    w.toStart();
    const [game] = w.state.games;
    w.endRound(() => [10, 20]);
    w.end(game, 999, 0);
    w.tick(1000);
    expect(w.state.games[0].result?.scores).toEqual([10, 20]);
  });

  it("everyone gone but one: played on without them after two minutes", () => {
    const w = seated(2);
    w.toStart();
    w.endRound(() => [10, 20]);
    w.open.delete("p2");
    w.tick(NIGHT.noShowMs - 5000);
    expect(w.state).toMatchObject({ phase: "break" });
    w.tick(5000);
    expect(w.state.phase).toBe("over");
    expect(w.state.result).toMatchObject({ reason: "played", rounds: 1 });
    expect(w.state.result?.winners).toEqual([w.state.games[0].teams[1]]);
  });

  it("the last game is the end: nobody waits for a round that isn't coming", () => {
    const w = seated(2);
    w.toStart();
    for (let round = 1; round <= NIGHT.gamesPerTeam; round += 1) {
      expect(w.state).toMatchObject({ phase: "playing", round });
      w.endRound();
      if (round < NIGHT.gamesPerTeam) w.next();
    }
    expect(w.state).toMatchObject({ phase: "over", result: { reason: "played", rounds: 3 } });
  });

  it("three teams: one sits out each round, never the same one twice running, and all play three", () => {
    for (let seed = 1; seed <= 40; seed += 1) {
      const w = seated(3, seed);
      const out: string[] = [];
      w.toStart();
      for (let round = 1; round <= 5; round += 1) {
        const playing = w.state.games.filter((g) => g.round === round).flatMap((g) => g.teams);
        out.push(w.state.teams.find((t) => !playing.includes(t.id))?.id ?? "");
        w.endRound();
        w.next();
      }
      expect(w.state.phase).toBe("over");
      // The fifth round is one team's last game and another's extra: whoever is left is done, not sitting out.
      for (let i = 1; i < 4; i += 1) expect(out[i], `night ${seed}`).not.toBe(out[i - 1]);
      expect(new Set(out.slice(0, 3)).size, "each of them once before anybody twice").toBe(3);
      expect(w.state.result?.standings.map((r) => r.games)).toEqual([3, 3, 3]);
    }
  });

  it("no round starts past the end, but one that is being played is finished", () => {
    const w = seated(2);
    w.toStart();
    w.now = END + 60_000;
    w.tick();
    expect(w.state.phase).toBe("playing");
    w.endRound();
    expect(w.state).toMatchObject({ phase: "over", result: { reason: "played", rounds: 1 } });
  });
});

describe("arriving late", () => {
  it("a new team plays from the next round, and gets fewer games", () => {
    const w = seated(2);
    w.toStart();
    expect(w.sit("p3")).toBeUndefined();
    expect(w.state.phase).toBe("playing");
    expect(owedGames(w.state, w.team("p3"))).toBe(NIGHT.gamesPerTeam - 1);
    w.endRound();
    w.next();
    expect(w.state.games.filter((g) => g.round === 2)).toHaveLength(1);
    w.endRound();
    expect(w.sit("p4")).toBeUndefined();
    expect(owedGames(w.state, w.team("p4"))).toBe(1);
    w.next();
    expect(w.sit("p5"), "no game left to enter at").toBe("too_late");
    expect(w.sit("p5", w.team("p4")), "but a seat on a team is").toBeUndefined();
  });

  it("a player joining a team plays from the next game", () => {
    const w = seated(2);
    w.toStart();
    w.sit("p3", w.team("p1"));
    expect(w.state.members.find((m) => m.id === "p3")?.played).toBe(false);
    w.endRound();
    w.next();
    expect(w.state.members.find((m) => m.id === "p3")?.played).toBe(true);
  });
});

describe("the partner's calendar", () => {
  it("moved before it starts: the night moves with it", () => {
    const w = seated(2);
    w.window = { startsAt: START + 600_000, endsAt: END + 600_000 };
    w.tick();
    expect(w.state).toMatchObject({ startsAt: START + 600_000, endsAt: END + 600_000, deadlineAt: START + 600_000 });
    w.now = START;
    w.tick();
    expect(w.state.phase).toBe("waiting");
  });

  it("moved once it has started: it keeps its start", () => {
    const w = seated(2);
    w.toStart();
    w.window = { startsAt: START + 600_000, endsAt: END - 600_000 };
    w.tick();
    expect(w.state).toMatchObject({ startsAt: START, endsAt: END - 600_000 });
  });

  it("cancelled: nothing more starts, and a game being played is finished", () => {
    const waiting = seated(2);
    waiting.window = null;
    waiting.tick();
    expect(waiting.state).toMatchObject({ phase: "over", result: { reason: "cancelled", winners: [] } });

    const w = seated(2);
    w.toStart();
    w.window = null;
    w.tick(1000);
    expect(w.state.phase).toBe("playing");
    w.endRound(() => [30, 20]);
    expect(w.state).toMatchObject({ phase: "over", result: { reason: "cancelled", winners: [w.state.games[0].teams[0]] } });
  });

  it("cancelled while a player sits down: told it is over", () => {
    const w = seated(2);
    w.window = null;
    const out = reduceNight(w.state, { type: "sit", memberId: "p3", team: null }, w.facts());
    expect(out.reason).toBe("over");
    expect(out.state.members).toHaveLength(2);
  });
});

describe("the winner", () => {
  const game = (id: string, teams: [string, string], scores: [number, number], more: Partial<NightGame> & { closing?: [number, number]; reason?: NightGameResult["reason"]; stayed?: string } = {}): NightGame => ({
    id, round: 1, teams, extraFor: more.extraFor ?? null,
    result: { reason: more.reason ?? "played", scores, closing: more.closing ?? [0, 0], stayed: more.stayed ?? null },
  });
  const teams = ["t1", "t2", "t3"].map((id, name) => ({ id, name, target: 3, byes: 0, outRound: 0 }));
  const table = (...games: NightGame[]) => Object.fromEntries(standings({ teams, games }).map((r) => [r.team, r]));

  it("has the most points over its three games", () => {
    expect(table(game("a", ["t1", "t2"], [100, 90]), game("b", ["t2", "t3"], [80, 10]))).toMatchObject({
      t2: { place: 1, total: 170, games: 2 }, t1: { place: 2, total: 100 }, t3: { place: 3, total: 10 },
    });
  });

  it("a tie goes to Closing Time, and a tie there to both", () => {
    const tied = game("a", ["t1", "t2"], [100, 100], { closing: [30, 40] });
    expect(table(tied)).toMatchObject({ t2: { place: 1 }, t1: { place: 2 } });
    expect(table({ ...tied, result: { ...tied.result!, closing: [30, 30] } })).toMatchObject({ t1: { place: 1 }, t2: { place: 1 }, t3: { place: 3 } });
  });

  it("an extra game counts only for the team that needed it", () => {
    expect(table(game("a", ["t1", "t2"], [100, 500], { extraFor: "t2", closing: [9, 9] }))).toMatchObject({
      t1: { total: 100, games: 1, closing: 9 }, t2: { total: 0, games: 0, finished: 0, closing: 0 },
    });
  });

  it("opponents who walk out cost a team nothing: it gets its average, and they keep what they had", () => {
    const cut = (score: number) => game("c", ["t1", "t3"], [score, 25], { reason: "forfeit", stayed: "t1" });
    const played = [game("a", ["t1", "t2"], [100, 0]), game("b", ["t2", "t1"], [0, 201])];
    expect(table(...played, cut(12))).toMatchObject({ t1: { total: 301 + 151, games: 3, finished: 2 }, t3: { total: 25, games: 1, finished: 0 } });
    expect(table(...played, cut(200)).t1.total, "unless it already had more").toBe(501);
    expect(table(cut(12)).t1.total, "or never finished one").toBe(12);
  });

  it("a game both teams left counts as it stood", () => {
    expect(table(game("a", ["t1", "t2"], [70, 60], { reason: "abandoned" }))).toMatchObject({ t1: { total: 70, finished: 0 }, t2: { total: 60 } });
  });

  it("a team that never played can't win", () => {
    const w = seated(2);
    w.toStart();
    w.sit("p3");
    for (const g of w.state.games) w.end(g, 0, 0);
    w.now = END;
    w.tick();
    expect(w.state.phase).toBe("over");
    expect(w.state.result?.winners.sort()).toEqual([w.team("p1"), w.team("p2")].sort());
  });
});

// Every kind of trouble at once. Whatever happens the night ends, and what it says is true.
describe("simulation", () => {
  const night = (seed: number, chaos: boolean) => {
    const random = seededRandom(seed);
    const n = 2 + Math.floor(random() * 11);
    const w = seated(Math.min(n, NIGHT.teamsMax), seed);
    const people = [...w.open];
    const teamEver: Record<string, string> = {};
    for (let i = 0; i < n * 2; i += 1) {
      const id = `x${i}`;
      if (w.sit(id, w.state.teams[Math.floor(random() * w.state.teams.length)].id) === undefined) people.push(id);
      else w.open.delete(id);
    }
    w.now = START;
    for (let step = 0; step < 2000 && w.state.phase !== "over"; step += 1) {
      w.tick(chaos ? Math.floor(random() * 40_000) : 10_000);
      for (const m of w.state.members.filter((x) => x.played)) {
        expect(teamEver[m.id] ?? m.team, "nobody is moved").toBe(m.team);
        teamEver[m.id] = m.team;
      }
      const going = w.state.games.filter((g) => !g.result);
      for (const g of going) {
        if (random() < 0.15) {
          const kind = chaos ? random() : 1;
          const scores: [number, number] = [Math.floor(random() * 700), Math.floor(random() * 700)];
          w.end(g, ...scores, kind < 0.1 ? { reason: "abandoned" } : kind < 0.25 ? { reason: "forfeit", stayed: g.teams[random() < 0.5 ? 0 : 1] } : {});
        }
      }
      if (!chaos) continue;
      const who = people[Math.floor(random() * people.length)];
      const what = random();
      if (what < 0.1) w.open.delete(who);
      else if (what < 0.3) w.open.add(who);
      else if (what < 0.33) w.leave(who);
      else if (what < 0.4) w.sit(who, w.state.teams.length && random() < 0.7 ? w.state.teams[Math.floor(random() * w.state.teams.length)].id : null);
      else if (what < 0.43) { if (w.busy.has(who)) w.busy.delete(who); else w.busy.add(who); }
      else if (what < 0.45 && people.length < 60) { const id = `n${step}`; people.push(id); w.sit(id); }
      else if (what < 0.451) w.window = null;
    }
    return w.state;
  };

  const check = (state: NightState): void => {
    expect(state.phase).toBe("over");
    expect(state.games.every((g) => g.result)).toBe(true);
    for (const t of state.teams) {
      const counted = state.games.filter((g) => g.teams.includes(t.id) && g.extraFor !== t.id);
      expect(counted.length).toBeLessThanOrEqual(t.target);
      expect(t.target).toBeLessThanOrEqual(NIGHT.gamesPerTeam);
      expect(new Set(state.games.filter((g) => g.teams.includes(t.id)).map((g) => g.round)).size, "one game a round").toBe(state.games.filter((g) => g.teams.includes(t.id)).length);
      expect(state.members.filter((m) => m.team === t.id && !m.left).length).toBeLessThanOrEqual(RULES.teamMax);
    }
    for (const g of state.games) expect(g.teams.every((id) => state.teams.some((t) => t.id === id)), "a team that played is never forgotten").toBe(true);
    expect(new Set(state.games.map((g) => g.id)).size).toBe(state.games.length);
    expect(state.result?.winners.length ? state.games.length > 0 : true).toBe(true);
    for (const id of state.result?.winners ?? []) expect(state.result?.standings.find((r) => r.team === id)?.place).toBe(1);
  };

  it("100 ordinary nights: three games each, in time", { timeout: 120_000 }, () => {
    for (let seed = 1; seed <= 100; seed += 1) {
      const state = night(seed, false);
      check(state);
      const played = state.teams.map((t) => state.games.filter((g) => g.teams.includes(t.id) && g.extraFor !== t.id).length);
      expect(played, `night ${seed}`).toEqual(state.teams.map(() => NIGHT.gamesPerTeam));
      expect(state.result?.reason).toBe("played");
    }
  });

  it("250 nights of people coming, going, vanishing and walking out", { timeout: 120_000 }, () => {
    let games = 0;
    for (let seed = 1; seed <= 250; seed += 1) {
      const state = night(90_000 + seed, true);
      check(state);
      games += state.games.length;
    }
    expect(games).toBeGreaterThan(250);
  });
});

describe("Closing Time points", () => {
  it("are kept apart from the rest of the score, for a tie", () => {
    let withPoints = 0;
    for (let seed = 1; seed <= 60; seed += 1) {
      const { final, beforeClosing } = playGame({ seed, sizes: [2, 3], skill: [0.5, 0.5] });
      for (const team of ["regulars", "walk_ins"] as const) {
        expect(final.closingPoints[team]).toBe(final.scores[team] - (beforeClosing?.[team] ?? 0));
        if (final.closingPoints[team] > 0) withPoints += 1;
      }
    }
    expect(withPoints).toBeGreaterThan(30);
  });
});
