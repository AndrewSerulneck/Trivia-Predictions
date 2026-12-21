/** Phases 7b and 8 (docs/crowd-sourced-pace-and-clarity-plan.md D143-D145): every screen reads a team's name in one place. */
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { pickSides } from "@/lib/crowdSourced/lobby";
import { teamNameOf } from "@/lib/crowdSourced/words";

const files = (dir: string): string[] =>
  readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? files(path) : /\.tsx?$/.test(path) ? [path] : [];
  });

describe("team names on screen", () => {
  it("falls back to the game's own names", () => {
    const view = { teamNames: { regulars: null, walk_ins: "Table Six" } };
    expect(teamNameOf(view, "regulars")).toBe("Regulars");
    expect(teamNameOf(view, "walk_ins")).toBe("Table Six");
  });

  it("shows chosen names on the pick screen", () => {
    const sides = pickSides({ regulars: 1, walkIns: 0, names: { regulars: "Table Six", walk_ins: null } });
    expect(sides.map((side) => side.name)).toEqual(["Table Six", "Walk-Ins"]);
  });

  it("no screen reads the fixed names itself", () => {
    const readers = [...files("components"), ...files("lib"), ...files("app")].filter((path) =>
      /CROWD_SOURCED_TEAMS\b[^;\n]*\.name\b/.test(readFileSync(path, "utf8")),
    );
    expect(readers).toEqual([join("lib", "crowdSourced", "teamName.ts")]);
  });

  it("a game night's teams too: only nightTeamLabel reads the list, and only the rules choose from it (Phase 8)", () => {
    const readers = [...files("components"), ...files("lib"), ...files("app")].filter((path) =>
      /NIGHT_TEAM_NAMES\b/.test(readFileSync(path, "utf8")),
    );
    expect(readers.sort()).toEqual([join("lib", "crowdSourced", "nights", "names.ts"), join("lib", "crowdSourced", "nights", "night.ts")]);
  });
});
