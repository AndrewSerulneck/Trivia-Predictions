import { describe, expect, it } from "vitest";
import { NIGHT_TEAM_NAMES, nightTeamLabel } from "@/lib/crowdSourced/nights/names";
import { openNight, reduceNight, seatedIn, type NightEvent, type NightFacts } from "@/lib/crowdSourced/nights/night";
import type { NightGame, NightGameResult, NightState } from "@/lib/crowdSourced/nights/shapes";
import { nightView } from "@/lib/crowdSourced/nights/show";
import { owedGames, standings } from "@/lib/crowdSourced/nights/standings";
import { seededRandom } from "@/lib/crowdSourced/random";
import { CROWD_SOURCED_NIGHT as NIGHT, CROWD_SOURCED_RULES as RULES } from "@/lib/crowdSourced/rules";
import { playGame } from "./helpers/crowdSourcedSim";

// A whole game night (docs/crowd-sourced-plan.md §9, Phase 13), without a server.
const START = 10_000_000;
const MINUTE = 60_000;
/** The partner's calendar block (D139). Nothing stops at it any more (D138). */
const END = START + NIGHT.windowMinutes * MINUTE;
const FIRST_ROUND_WITHIN = NIGHT.firstRoundWithinMinutes * MINUTE;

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
    name: (id: string, name: string) => w.send({ type: "name", memberId: id, name }),
    /** What a team is called, by one of its members. */
    label: (id: string) => nightTeamLabel(w.state.teams.find((t) => t.id === w.team(id)) ?? { name: -1 }),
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

describe("naming a team (D144)", () => {
  const teamRow = (w: ReturnType<typeof evening>, id: string) => w.state.teams.find((t) => t.id === w.team(id));

  it("its first member names it; until then, and for anyone else, it has its name from the list", () => {
    const w = seated(2);
    const listed = w.label("p1");
    expect(NIGHT_TEAM_NAMES).toContain(listed);
    w.sit("p3", w.team("p1"));
    expect(w.name("p3", "Quiz Wizards")).toBe("not_namer");
    expect(w.name("p2", "Quiz Wizards"), "not their team").toBeUndefined();
    expect(w.name("p1", "Quiz Wizards"), "taken by the other team, in any case or spelling").toBe("taken");
    expect(w.name("p1", "quiz-wizards")).toBe("taken");
    expect(w.name("p1", w.label("p2"))).toBe("taken");
    expect(w.name("p1", "Trivia Newton John")).toBe("bad_event");
    expect(w.name("p1", "")).toBe("bad_event");
    expect(w.name("p1", "<b>Bold</b>"), "the server cleans it first; the rules only check").toBe("bad_event");
    expect(w.label("p1")).toBe(listed);
    expect(w.name("p1", "Back Row")).toBeUndefined();
    expect(w.label("p1")).toBe("Back Row");
    expect(w.label("p3")).toBe("Back Row");
    expect(w.name("p1", "Back Row")).toBe("no_change");
    expect(w.name("p1", "Front Row"), "the namer can change it").toBeUndefined();
    expect(teamRow(w, "p1")?.name, "the list name stays, for an old reader").toBe(NIGHT_TEAM_NAMES.indexOf(listed as (typeof NIGHT_TEAM_NAMES)[number]));
    expect(w.name("nobody", "Ghosts")).toBe("not_in_night");
  });

  it("not once the team's first game has started; a team that sat out a round still can", () => {
    const w = seated(3);
    w.toStart();
    const out = w.state.teams.find((t) => !w.state.games.some((g) => g.teams.includes(t.id)));
    const playingMember = w.state.members.find((m) => m.team !== out?.id)?.id ?? "";
    const outMember = w.state.members.find((m) => m.team === out?.id)?.id ?? "";
    expect(w.name(playingMember, "Late Idea")).toBe("started");
    expect(w.name(outMember, "Sat Out")).toBeUndefined();
    w.endRound();
    w.next();
    expect(w.name(outMember, "Sat Out Again")).toBe("started");
  });

  it("a namer who leaves an unnamed team passes it on; one who named it keeps it, and nobody else can change it", () => {
    const w = seated(1);
    w.sit("p2", w.team("p1"));
    w.sit("p3", w.team("p1"));
    w.leave("p1");
    expect(w.name("p3", "Third")).toBe("not_namer");
    expect(w.name("p2", "Second")).toBeUndefined();
    w.leave("p2");
    expect(w.name("p3", "Third")).toBe("not_namer");
    expect(w.label("p3")).toBe("Second");
    w.sit("p2", w.team("p3"));
    expect(w.name("p2", "Second Again"), "back on it").toBeUndefined();
  });

  it("a new team never gets a list name another team chose", () => {
    for (const name of NIGHT_TEAM_NAMES) {
      const w = seated(1, 11);
      if (w.label("p1") !== name) expect(w.name("p1", name)).toBeUndefined();
      for (let i = 2; i <= NIGHT.teamsMax; i += 1) expect(w.sit(`p${i}`)).toBeUndefined();
      const labels = w.state.teams.map((t) => nightTeamLabel(t).toLowerCase());
      expect(new Set(labels).size).toBe(NIGHT.teamsMax);
    }
  });

  it("phones see the name, whom they play, and who may name it only while it can be named", () => {
    const w = seated(2);
    w.name("p1", "Back Row");
    const before = nightView("n", w.state, [], w.now);
    const mine = before.teams.find((t) => t.id === w.team("p1"));
    const theirs = before.teams.find((t) => t.id === w.team("p2"));
    expect(mine).toMatchObject({ name: "Back Row", named: true, namer: "p1" });
    expect(theirs).toMatchObject({ name: w.label("p2"), named: false, namer: "p2" });
    w.toStart();
    const during = nightView("n", w.state, [], w.now);
    expect(during.teams.find((t) => t.id === w.team("p2"))).toMatchObject({ against: "Back Row", namer: null });
  });

  it("the night's end keeps the name and forgets who typed it", () => {
    const w = seated(2);
    w.name("p1", "Back Row");
    w.window = null;
    w.tick();
    expect(w.state.phase).toBe("over");
    expect(teamRow(w, "p1")).toMatchObject({ chosen: "Back Row", namer: null });
    expect(w.state.teams.every((t) => (t.namer ?? null) === null)).toBe(true);
  });

  it("a night stored before names reads as it did", () => {
    expect(nightTeamLabel({ name: 0 })).toBe(NIGHT_TEAM_NAMES[0]);
    expect(nightTeamLabel({ name: 99 })).toBe("Team");
    const w = seated(2);
    const old: NightState = { ...w.state, teams: w.state.teams.map(({ id, name, target, byes, outRound }) => ({ id, name, target, byes, outRound })) };
    w.state = old;
    expect(nightView("n", old, [], w.now).teams.map((t) => t.name)).toEqual(old.teams.map((t) => NIGHT_TEAM_NAMES[t.name]));
    expect(w.name("p1", "Back Row"), "its first member on it may name it").toBeUndefined();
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

  it("nobody comes: over an hour after the start, with no winner (D138)", () => {
    const w = seated(1);
    w.now = START + FIRST_ROUND_WITHIN;
    w.tick();
    expect(w.state).toMatchObject({ phase: "over", result: { reason: "no_show", winners: [], rounds: 0 } });
    expect(w.tick()).toBe("over");
    expect(w.sit("p9")).toBe("over");
  });

  it("(c) a team alone waits an hour for a second, not the whole evening (D138)", () => {
    const w = seated(1);
    w.now = START + FIRST_ROUND_WITHIN - 1;
    w.tick();
    expect(w.state.phase).toBe("waiting");
    w.tick(60_001);
    expect(w.state).toMatchObject({ phase: "over", result: { reason: "no_show", rounds: 0 } });
  });

  it("a second team just inside the hour still plays", () => {
    const w = seated(1);
    w.now = START + FIRST_ROUND_WITHIN - NIGHT.settleMs - 1000;
    w.tick();
    w.sit("p2");
    w.tick(NIGHT.settleMs);
    expect(w.state).toMatchObject({ phase: "playing", round: 1 });
  });

  it("the hour counts from the start the partner moved it to", () => {
    const w = seated(1);
    w.window = { startsAt: START + 30 * MINUTE, endsAt: END + 30 * MINUTE };
    w.now = START + FIRST_ROUND_WITHIN + 1;
    w.tick();
    expect(w.state).toMatchObject({ phase: "waiting", startsAt: START + 30 * MINUTE });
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

  it("everyone gone but one: played on without them two minutes after they were first seen missing", () => {
    const w = seated(2);
    w.toStart();
    w.endRound(() => [10, 20]);
    const gone = w.now;
    w.open.delete("p2");
    // p1's phone asks every 20 s. p2 is missing from 45 s, and first seen missing at 60.
    for (let s = 20; s <= 160; s += 20) w.tick(20_000);
    expect(w.state).toMatchObject({ phase: "break", missingSince: gone + 60_000 });
    w.tick(20_000);
    expect(w.state.phase).toBe("over");
    expect(w.now - gone).toBe(60_000 + NIGHT.noShowMs);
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

  it("a round being played past the calendar's end is finished, and the night goes on (D138)", () => {
    const w = seated(2);
    w.toStart();
    w.now = END + 60_000;
    w.tick();
    expect(w.state.phase).toBe("playing");
    w.endRound();
    expect(w.state.phase).toBe("break");
    w.next();
    expect(w.state).toMatchObject({ phase: "playing", round: 2 });
  });

  it("(a) three teams: a round due well past the calendar's end still starts, and all play three (D138)", () => {
    const w = seated(3);
    w.toStart();
    for (let round = 1; round <= 3; round += 1) {
      w.endRound();
      w.next();
    }
    expect(w.state).toMatchObject({ phase: "playing", round: 4 });
    w.endRound();
    // Slow games: round 4 is over long after the block the partner's calendar keeps for the night.
    w.now = END + 10 * MINUTE;
    w.tick();
    expect(w.state).toMatchObject({ phase: "playing", round: 5 });
    w.endRound();
    expect(w.state).toMatchObject({ phase: "over", result: { reason: "played", rounds: 5 } });
    expect(w.state.result?.standings.map((r) => r.games)).toEqual([3, 3, 3]);
  });
});

// CR2.3: a quiet room (F19) and a team whose phones have just gone quiet (F27).
describe("a quiet room", () => {
  /** Two teams, into the break after round `rounds`, with everyone's phone open. */
  const toBreak = (teams = 2, rounds = 1) => {
    const w = seated(teams);
    w.toStart();
    for (let r = 1; r <= rounds; r += 1) {
      w.endRound();
      if (r < rounds) w.next();
    }
    expect(w.state.phase).toBe("break");
    return w;
  };
  /** Nobody's phone asks for `ms`: the bar's Wi-Fi, or every phone in a pocket. */
  const silence = (w: ReturnType<typeof evening>, ms: number) => {
    const phones = [...w.open];
    w.open.clear();
    w.now += ms;
    return phones;
  };

  it("U: everybody away for 2 minutes 10 between rounds: the first phone back doesn't end the night", () => {
    const w = toBreak(2, 2);
    silence(w, 130_000);
    w.open.add("p1");
    w.tick();
    expect(w.state).toMatchObject({ phase: "break", missingSince: w.now });
    w.open.add("p2");
    w.tick(1000);
    expect(w.state).toMatchObject({ phase: "break", missingSince: null });
    w.next();
    expect(w.state).toMatchObject({ phase: "playing", round: 3 });
  });

  it("U2: the same after 1 minute 50, and after 5 minutes", () => {
    for (const ms of [110_000, 300_000]) {
      const w = toBreak(2, 2);
      silence(w, ms);
      w.open.add("p2");
      w.tick();
      w.open.add("p1");
      w.tick(1000);
      w.next();
      expect(w.state, `${ms} ms`).toMatchObject({ phase: "playing", round: 3 });
    }
  });

  it("U3: one team really gone, the other watching: over two minutes after it was first seen missing", () => {
    const w = toBreak(2, 2);
    const from = w.now;
    w.open.delete("p2");
    while (w.state.phase === "break" && w.now - from < 300_000) w.tick(10_000);
    expect(w.state.phase).toBe("over");
    expect(w.now - from).toBe(50_000 + NIGHT.noShowMs);
  });

  it("a gap nobody watched doesn't count, and the count starts again", () => {
    const w = toBreak(2, 1);
    w.open.delete("p2");
    w.tick(50_000);
    const first = w.state.missingSince;
    expect(first).toBe(w.now);
    // p1's phone too: nobody asks for longer than the wait and "away" together.
    silence(w, NIGHT.noShowMs + RULES.awayAfterMs + 1000);
    w.open.add("p1");
    w.tick();
    expect(w.state).toMatchObject({ phase: "break", missingSince: w.now });
    w.tick(NIGHT.noShowMs - 1);
    expect(w.state.phase).toBe("break");
    w.tick(1);
    expect(w.state.phase).toBe("over");
  });

  it("but a gap somebody watched does", () => {
    const w = toBreak(2, 1);
    w.open.delete("p2");
    w.tick(50_000);
    w.tick(NIGHT.noShowMs);
    expect(w.state.phase).toBe("over");
  });

  it("the last round is still the end at once", () => {
    const w = seated(2);
    w.toStart();
    for (let round = 1; round <= NIGHT.gamesPerTeam; round += 1) {
      if (round === NIGHT.gamesPerTeam) w.open.clear();
      w.endRound();
      if (round < NIGHT.gamesPerTeam) w.next();
    }
    expect(w.state).toMatchObject({ phase: "over", result: { reason: "played", rounds: 3 } });
  });

  it("(b) everyone gone between rounds: the sweep, asking every 5 minutes, ends it once nobody has been heard from for 15 (D138)", () => {
    const w = toBreak(3, 1);
    const lastHeard = w.now;
    w.open.clear();
    // Only the Prize sweep asks now, and it marks nobody present.
    while (w.state.phase === "break" && w.now - lastHeard < 2 * NIGHT.quietEndMs) w.tick(5 * MINUTE);
    expect(w.state).toMatchObject({ phase: "over", result: { reason: "played", rounds: 1 } });
    expect(w.now - lastHeard).toBeGreaterThan(NIGHT.quietEndMs);
    expect(w.now - lastHeard).toBeLessThanOrEqual(NIGHT.quietEndMs + 5 * MINUTE);
    expect(w.state.result?.winners).toHaveLength(1);
  });

  it("the same, ticked often by nobody: never before 15 minutes", () => {
    const w = toBreak(2, 1);
    const lastHeard = w.now;
    w.open.clear();
    w.now = lastHeard + NIGHT.quietEndMs;
    w.tick();
    expect(w.state.phase).toBe("break");
    w.tick(1);
    expect(w.state.phase).toBe("over");
  });

  it("every phone in a pocket for 14 minutes, then back: the night goes on", () => {
    const w = toBreak(2, 1);
    const phones = silence(w, NIGHT.quietEndMs - MINUTE);
    w.tick();
    expect(w.state.phase).toBe("break");
    for (const phone of phones) w.open.add(phone);
    w.next();
    expect(w.state).toMatchObject({ phase: "playing", round: 2 });
  });

  it("a night stored without the new fields reads them as none", () => {
    const w = toBreak(2, 1);
    const { missingSince: _m, hold: _h, ...old } = w.state;
    w.state = old as NightState;
    expect(w.tick(1000)).toBe("no_change");
    w.open.delete("p2");
    w.tick(50_000);
    expect(w.state.missingSince).toBe(w.now);
    w.tick(NIGHT.noShowMs - 1);
    expect(w.state.phase).toBe("break");
  });

  /** Four teams of one; p4's phone locked `quietMs` before the start, a trip to the bar. */
  const quietAtStart = (quietMs = 60_000) => {
    const w = seated(4);
    w.now = START - quietMs;
    w.tick();
    w.open.delete("p4");
    w.now = START;
    w.tick();
    return w;
  };
  const playing = (w: ReturnType<typeof evening>, id: string) => w.state.games.some((g) => !g.result && g.teams.includes(w.team(id)));

  it("W: the round waits for a team whose phones have just gone quiet, and starts the moment it is back", () => {
    const w = quietAtStart();
    expect(w.state).toMatchObject({ phase: "waiting", deadlineAt: START + NIGHT.holdMs, hold: { round: 1, until: START + NIGHT.holdMs } });
    w.now = START + 10_000;
    w.sit("p4", w.team("p4"));
    expect(w.state).toMatchObject({ phase: "waiting" });
    w.tick();
    expect(w.state).toMatchObject({ phase: "playing", round: 1, phaseStartedAt: START + 10_000, hold: null });
    expect(playing(w, "p4")).toBe(true);
  });

  it("W2: and doesn't come back: starts 30 s after its time without it", () => {
    const w = quietAtStart();
    w.tick(NIGHT.holdMs - 1);
    expect(w.state.phase).toBe("waiting");
    w.tick(1);
    expect(w.state).toMatchObject({ phase: "playing", round: 1, phaseStartedAt: START + NIGHT.holdMs });
    expect(playing(w, "p4")).toBe(false);
  });

  it("one hold a round: another team going quiet in it doesn't make a second", () => {
    const w = seated(4);
    w.now = START - 60_000;
    w.tick();
    w.open.delete("p4");
    w.now = START - 20_000;
    w.tick();
    w.open.delete("p3");
    w.now = START;
    w.tick();
    expect(w.state.hold).toEqual({ round: 1, until: START + NIGHT.holdMs });
    w.tick(NIGHT.holdMs);
    expect(w.state).toMatchObject({ phase: "playing", phaseStartedAt: START + NIGHT.holdMs });
    expect(w.state.games.flatMap((g) => g.teams).sort()).toEqual([w.team("p1"), w.team("p2")].sort());
  });

  it("a phone that comes and goes can't make a second hold", () => {
    const w = seated(3);
    w.now = START - 60_000;
    w.tick();
    w.open.delete("p3");
    w.now = START - 40_000;
    w.tick();
    w.open.delete("p2");
    w.now = START;
    w.tick();
    expect(w.state.hold).toEqual({ round: 1, until: START + NIGHT.holdMs });
    // p2 is away from 5 s, and back at 15: two teams again from then, plus the moment everyone gets.
    w.tick(6000);
    expect(w.state).toMatchObject({ phase: "waiting", readyAt: null });
    w.now = START + 15_000;
    w.open.add("p2");
    w.tick();
    w.now = START + 15_000 + NIGHT.settleMs;
    w.tick();
    expect(w.state).toMatchObject({ phase: "playing", phaseStartedAt: START + 15_000 + NIGHT.settleMs });
    expect(playing(w, "p3")).toBe(false);
  });

  it("between rounds too", () => {
    const w = seated(4);
    w.toStart();
    w.endRound();
    w.open.delete("p4");
    w.tick(60_000 - 1);
    w.tick(1);
    expect(w.state).toMatchObject({ phase: "break", hold: { round: 2 } });
    w.open.add("p4");
    w.tick(5000);
    expect(w.state).toMatchObject({ phase: "playing", round: 2 });
    expect(playing(w, "p4")).toBe(true);
  });

  it("never for a team that tapped Leave, one gone too long, or one in another game", () => {
    const left = toBreak(4, 1);
    const due = left.state.phaseStartedAt + NIGHT.breakMs;
    left.leave("p4");
    left.next();
    expect(left.state).toMatchObject({ phase: "playing", round: 2, hold: null });
    expect(left.state.phaseStartedAt - due, "at its time").toBeLessThan(15_000);

    const gone = quietAtStart(NIGHT.seatWithinMs + 1);
    expect(gone.state).toMatchObject({ phase: "playing", phaseStartedAt: START });

    const busy = seated(4);
    busy.busy.add("p4");
    busy.now = START;
    busy.tick();
    expect(busy.state).toMatchObject({ phase: "playing", phaseStartedAt: START });
  });

  it("only when two teams can play without it", () => {
    const w = seated(2);
    w.now = START - 60_000;
    w.tick();
    w.open.delete("p2");
    w.now = START;
    w.tick();
    expect(w.state).toMatchObject({ phase: "waiting", deadlineAt: null, hold: null });
  });

  it("the calendar's end doesn't cut it short: still once, still at most 30 s (D138)", () => {
    const late = seated(4);
    late.window = { startsAt: START, endsAt: START + NIGHT.holdMs };
    late.now = START - 60_000;
    late.tick();
    late.open.delete("p4");
    late.now = START;
    late.tick();
    expect(late.state).toMatchObject({ phase: "waiting", hold: { round: 1, until: START + NIGHT.holdMs } });
    late.tick(NIGHT.holdMs);
    expect(late.state).toMatchObject({ phase: "playing", phaseStartedAt: START + NIGHT.holdMs, hold: null });

    const cut = quietAtStart();
    cut.window = { startsAt: START, endsAt: START + 5000 };
    cut.tick(5000);
    expect(cut.state).toMatchObject({ phase: "waiting", deadlineAt: START + NIGHT.holdMs });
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

  it("counts the games a team walked out of: not one it stayed for, nor one both left, nor an extra one (CR2.5)", () => {
    expect(table(
      game("a", ["t1", "t2"], [10, 90], { reason: "forfeit", stayed: "t2" }),
      game("b", ["t3", "t1"], [50, 5], { reason: "forfeit", stayed: "t3" }),
      game("c", ["t2", "t3"], [70, 60], { reason: "abandoned" }),
    )).toMatchObject({ t1: { games: 2, finished: 0, walkedOut: 2 }, t2: { games: 2, walkedOut: 0 }, t3: { games: 2, walkedOut: 0 } });
    expect(table(game("a", ["t1", "t2"], [10, 90], { reason: "forfeit", stayed: "t1", extraFor: "t2" })).t2.walkedOut).toBe(0);
  });

  it("a team that never played can't win", () => {
    const w = seated(2);
    w.toStart();
    w.sit("p3");
    for (const g of w.state.games) w.end(g, 0, 0);
    w.tick(1000);
    // Everyone goes home after round 1.
    w.open.clear();
    w.tick(NIGHT.quietEndMs + 1);
    expect(w.state.phase).toBe("over");
    expect(w.state.result?.winners.sort()).toEqual([w.team("p1"), w.team("p2")].sort());
  });
});

// Every kind of trouble at once. Whatever happens the night ends, and what it says is true.
describe("simulation", () => {
  /**
   * `drops`: at the start of each break, nobody's phone asks for this long (cycled): the bar's Wi-Fi. Then the phones come
   * back within 5 s, in any order. A night two teams were ready in must not end before they are back (CR2.3, F19).
   */
  const night = (seed: number, chaos: boolean, drops: readonly number[] = []) => {
    const random = seededRandom(seed);
    let breaks = 0;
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
      const was = w.state.phase;
      w.tick(chaos ? Math.floor(random() * 40_000) : 10_000);
      if (drops.length && was !== "break" && w.state.phase === "break") {
        const ready = (w.state.missingSince ?? null) === null;
        const phones = [...w.open].sort(() => random() - 0.5);
        w.open.clear();
        w.now += drops[breaks % drops.length];
        breaks += 1;
        for (const phone of phones) {
          w.open.add(phone);
          w.tick(Math.floor((random() * 5000) / phones.length));
          // `w.state` changed with the tick: TypeScript still thinks it is in the break.
          if (!ready || (w.state as NightState).phase !== "over") continue;
          const owed = w.state.teams.some((t) => owedGames(w.state, t.id) > 0);
          expect(w.window === null || !owed, `night ${seed}: ended while its teams came back`).toBe(true);
        }
      }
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

  it("the same nights, with the bar's Wi-Fi gone for 1, 2 and 5 minutes between rounds", { timeout: 120_000 }, () => {
    const drops = [60_000, 130_000, 300_000];
    for (let seed = 1; seed <= 100; seed += 1) {
      const state = night(seed, false, drops);
      check(state);
      expect(state.teams.map((t) => state.games.filter((g) => g.teams.includes(t.id) && g.extraFor !== t.id).length), `night ${seed}`)
        .toEqual(state.teams.map(() => NIGHT.gamesPerTeam));
      expect(state.result?.reason).toBe("played");
    }
    for (let seed = 1; seed <= 250; seed += 1) check(night(90_000 + seed, true, drops));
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
