import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

// D131 (docs/crowd-sourced-pace-and-clarity-plan.md Phase 1): a survey question switched off (`ask = false`) is never a
// game round. The one rule lives in the view `crowd_sourced_playable_boards`; both pools and the admin read it.
const DIR = "supabase/migrations";
const files = readdirSync(DIR).filter((name) => /^\d{14}_.*\.sql$/.test(name)).sort();
const read = (file: string): string => readFileSync(path.join(DIR, file), "utf8");

/** The latest migration text that (re)creates `name`, from its `create` to the closing `$$;` (or `;` for a view). */
const latest = (kind: "function" | "view", name: string): string => {
  const start = new RegExp(`create (?:or replace )?${kind} public\\.${name}\\b`, "i");
  for (const file of [...files].reverse()) {
    const text = read(file);
    const at = text.search(start);
    if (at < 0) continue;
    const rest = text.slice(at);
    const end = kind === "function" ? rest.indexOf("$$;", rest.indexOf("$$") + 2) + 3 : rest.indexOf(";") + 1;
    return rest.slice(0, end);
  }
  throw new Error(`no ${kind} ${name}`);
};

const POOLS = ["crowd_sourced_start_data", "crowd_sourced_night_boards"] as const;

describe("switched-off survey questions stay out of games (D131)", () => {
  it("the view is active boards whose survey question isn't off", () => {
    const view = latest("view", "crowd_sourced_playable_boards").replace(/\s+/g, " ");
    expect(view).toMatch(/security_invoker = true/);
    expect(view).toMatch(/from public\.crowd_sourced_boards b where b\.active and not exists \( ?select 1 from public\.crowd_survey_questions q where q\.id = b\.id and not q\.ask ?\)/);
  });

  it("only the server reads the view", () => {
    const migration = files.map(read).find((text) => /create (or replace )?view public\.crowd_sourced_playable_boards/.test(text))!;
    expect(migration).toMatch(/revoke all on table public\.crowd_sourced_playable_boards from public, anon, authenticated;/);
    expect(migration).toMatch(/grant select on table public\.crowd_sourced_playable_boards to service_role;/);
    expect(migration).not.toMatch(/grant [^;]*crowd_sourced_playable_boards to [^;]*(anon|authenticated)/);
  });

  for (const name of POOLS) {
    it(`${name} deals only from the view`, () => {
      const body = latest("function", name);
      expect(body).toMatch(/from crowd_sourced_playable_boards b\)/);
      expect(body).not.toMatch(/from crowd_sourced_boards\b/);
    });
  }

  it("the admin's 'in the game' reads the same view", () => {
    const admin = readFileSync("lib/crowdSourced/server/admin.ts", "utf8");
    expect(admin).toMatch(/\.from\("crowd_sourced_playable_boards"\)/);
    expect(admin).not.toMatch(/\.from\("crowd_sourced_boards"\)/);
  });

  // A board left out of boards.json is set inactive by the import, so switching its question on wouldn't restore it.
  it("the build publishes every row's board, switched off or not", () => {
    const script = readFileSync("scripts/crowd-sourced-build-boards.cjs", "utf8");
    expect(script).toMatch(/buildBoards\(sheet\.rows, groupings\)/);
  });
});
