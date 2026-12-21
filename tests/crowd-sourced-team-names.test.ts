import { describe, expect, it, vi } from "vitest";
import { createGame, reduce } from "@/lib/crowdSourced/engine";
import { CROWD_SOURCED_RULES as RULES } from "@/lib/crowdSourced/rules";
import { cleanTeamName } from "@/lib/crowdSourced/server/teamName";
import { sameTeamName, shapeTeamName } from "@/lib/crowdSourced/teamName";
import type { GameEvent, GameState, RejectReason, TeamId } from "@/lib/crowdSourced/types";
import { publicView, tvView } from "@/lib/crowdSourced/view";
import { teamNameOf } from "@/lib/crowdSourced/words";
import { makeBoard } from "@/tests/helpers/crowdSourcedSim";

// Teams name themselves, pick-up games (docs/crowd-sourced-pace-and-clarity-plan.md Phase 7a, D144, D145).

vi.mock("server-only", () => ({}));

const T0 = 1_000_000;

class Lobby {
  state: GameState = createGame({ seed: 1, nowMs: T0 });
  reason: RejectReason | undefined;

  send(event: GameEvent): this {
    const seen = Object.fromEntries(this.state.seats.map((s) => [s.id, T0]));
    const out = reduce(this.state, { seen, ...event }, T0);
    this.state = out.state;
    this.reason = out.reason;
    return this;
  }
  join(seatId: string, team: TeamId): this {
    return this.send({ type: "join", seatId, team });
  }
  name(seatId: string, name: string): this {
    return this.send({ type: "name_team", seatId, name });
  }
  start(): this {
    return this.send({
      type: "start",
      seatId: this.state.hostSeatId ?? "",
      boards: ["b1", "b2", "b3", "b4", "b5"].map((id) => makeBoard(id, [40, 25, 15, 10])),
      closingBoards: ["b6", "b7", "b8", "b9"].map((id) => makeBoard(id, [40, 25, 15, 10])),
    });
  }
}

const full = (): Lobby => new Lobby().join("r1", "regulars").join("w1", "walk_ins").join("r2", "regulars");
const names = (game: Lobby) => publicView(game.state).teamNames;

describe("the shape of a team name", () => {
  it("cleans spaces and keeps ' & - !", () => {
    expect(shapeTeamName("  Tom &  Jerry's\n A-Team!  ")).toBe("Tom & Jerry's A-Team!");
  });

  it("straightens a phone keyboard's apostrophe", () => {
    expect(shapeTeamName("Jess’s ‘Crew’")).toBe("Jess's 'Crew'");
  });

  it("drops everything else, and keeps accented Latin letters", () => {
    expect(shapeTeamName("Équipe 9 🎉 <b>.")).toBe("Équipe 9 b");
  });

  it("drops letters and digits the word lists can't read", () => {
    expect(shapeTeamName("Crew \u0443\u03B1\uA730\u0192 \u0663")).toBe("Crew");
    expect(shapeTeamName("Cre\u0338w")).toBe("Crew");
  });

  it("a name with no letter or number is no name", () => {
    expect(shapeTeamName(" & - ! ")).toBe("");
    expect(shapeTeamName(42)).toBe("");
  });

  it("compares names without case, spaces or punctuation", () => {
    expect(sameTeamName("walk ins", "Walk-Ins")).toBe(true);
    expect(sameTeamName("Walk-Ins 2", "Walk-Ins")).toBe(false);
  });
});

describe("what the server lets through", () => {
  it.each(["Table Six", "The Quizzards", "Regulars", "Walk-Ins", "Tom & Jerry's", "Class Act", "Cocktail Hour"])(
    "%s",
    (name) => expect(cleanTeamName(name)).toEqual({ ok: true, name }),
  );

  it("counts the limit after cleaning", () => {
    expect(cleanTeamName(`  ${"a".repeat(RULES.teamNameMaxChars)}  `)).toMatchObject({ ok: true });
    expect(cleanTeamName("a".repeat(RULES.teamNameMaxChars + 1))).toEqual({ ok: false, reason: "long" });
  });

  it("refuses an empty name", () => {
    expect(cleanTeamName("   ")).toEqual({ ok: false, reason: "empty" });
  });

  it.each(["shit heads", "c*nt", "n i g g e r", "Hitler", "d1ck", "The F.u.c.k"])("refuses %s", (name) => {
    expect(cleanTeamName(name)).toEqual({ ok: false, reason: "blocked" });
  });
});

describe("letters the word lists can't read (CR1.1)", () => {
  it.each([
    "f\u00F9ck",
    "sh\u00ECtheads",
    "f\u0443ck",
    "Sh\u0456t Heads",
    "\uA730\u1D1C\u1D04\u1D0B",
    "\u0192uck",
    "\uFF46\uFF55\uFF43\uFF4B",
  ])("refuses %s", (name) => {
    expect(cleanTeamName(name).ok).toBe(false);
  });

  it.each(["Caf\u00E9 Crew", "Ni\u00F1o's Squad", "Team 7", "Rock & Roll!", "Walk-Ins"])("keeps %s", (name) => {
    expect(cleanTeamName(name)).toEqual({ ok: true, name });
  });
});

describe("naming a side in the lobby", () => {
  it("the first player on a side may name it; the view and the TV show it", () => {
    const game = full();
    expect(names(game)).toEqual({ regulars: null, walk_ins: null });
    game.name("r1", "Table Six");
    expect(game.reason).toBeUndefined();
    expect(names(game)).toEqual({ regulars: "Table Six", walk_ins: null });
    expect(tvView(game.state).teamNames.regulars).toBe("Table Six");
    expect(teamNameOf(publicView(game.state), "regulars")).toBe("Table Six");
    expect(teamNameOf(publicView(game.state), "walk_ins")).toBe("Walk-Ins");
  });

  it("a later player on the side may not", () => {
    const game = full().name("r2", "Table Six");
    expect(game.reason).toBe("not_namer");
    expect(names(game).regulars).toBeNull();
  });

  it("the namer may change it until the start, and nobody after", () => {
    const game = full().name("r1", "Table Six").name("r1", "Table Seven");
    expect(names(game).regulars).toBe("Table Seven");
    game.start().name("r1", "Table Eight");
    expect(game.reason).toBe("started");
    expect(names(game).regulars).toBe("Table Seven");
  });

  it("isn't the other side's name, chosen or not", () => {
    const game = full().name("r1", "walk ins");
    expect(game.reason).toBe("taken");
    game.name("r1", "Table Six").name("w1", "TABLE SIX");
    expect(game.reason).toBe("taken");
    expect(names(game).walk_ins).toBeNull();
  });

  it("the engine refuses a name the server didn't clean", () => {
    for (const name of ["", "  Table Six ", "a".repeat(RULES.teamNameMaxChars + 1), "<b>"]) {
      const game = full().name("r1", name);
      expect(game.reason).toBe("bad_event");
      expect(names(game).regulars).toBeNull();
    }
  });

  it("the name stays when its namer leaves or crosses over", () => {
    const game = full().name("r1", "Table Six").send({ type: "leave", seatId: "r1" }).name("r2", "Ours Now");
    expect(game.reason).toBe("not_namer");
    expect(names(game).regulars).toBe("Table Six");
    game.send({ type: "leave", seatId: "r2" }).join("r3", "regulars").name("r3", "Ours Now");
    expect(game.reason).toBe("not_namer");
  });

  it("a side never named passes the box to the next player when its namer goes", () => {
    const left = full().send({ type: "leave", seatId: "r1" }).name("r2", "Table Six");
    expect(names(left).regulars).toBe("Table Six");
    const crossed = full().send({ type: "switch_team", seatId: "r1", team: "walk_ins" }).name("r2", "Table Six");
    expect(names(crossed).regulars).toBe("Table Six");
    crossed.name("r1", "Theirs");
    expect(crossed.reason).toBe("not_namer");
  });

  it("switching to an empty side makes that player its namer", () => {
    const game = new Lobby().join("r1", "regulars").join("r2", "regulars")
      .send({ type: "switch_team", seatId: "r2", team: "walk_ins" }).name("r2", "Table Six");
    expect(names(game).walk_ins).toBe("Table Six");
  });

  it("a game from before names reads as unnamed", () => {
    const old = full().state;
    delete (old as Partial<GameState>).teamNames;
    delete (old as Partial<GameState>).teamNamers;
    expect(publicView(old).teamNames).toEqual({ regulars: null, walk_ins: null });
    expect(reduce(old, { type: "name_team", seatId: "r1", name: "Table Six" }, T0).reason).toBe("not_namer");
  });
});
