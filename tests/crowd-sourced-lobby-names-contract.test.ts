import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

// D133 (docs/crowd-sourced-pace-and-clarity-plan.md Phase 6): a player who opens a game sees who is on each side before
// picking one. The open-games read (`crowd_sourced_lobbies`) sends names only, never an account or seat id, and stays
// callable by the server alone.
const DIR = "supabase/migrations";
const files = readdirSync(DIR).filter((name) => /^\d{14}_.*\.sql$/.test(name)).sort();
const read = (file: string): string => readFileSync(path.join(DIR, file), "utf8");

const NAME = "crowd_sourced_lobbies";
const SIGNATURE = `public.${NAME}(uuid, integer, integer)`;
const start = new RegExp(`create (?:or replace )?function public\\.${NAME}\\(`, "i");

/** The latest migration that (re)creates the function, and the function's text. */
const latest = (): { file: string; text: string; body: string } => {
  for (const file of [...files].reverse()) {
    const text = read(file);
    const at = text.search(start);
    if (at < 0) continue;
    const rest = text.slice(at);
    return { file, text, body: rest.slice(0, rest.indexOf("$$;", rest.indexOf("$$") + 2) + 3) };
  }
  throw new Error(`no function ${NAME}`);
};

describe("names on each side before picking a team (D133)", () => {
  const { text, body } = latest();
  const flat = body.replace(/\s+/g, " ");

  it("the latest definition keeps its revoke/grant pair", () => {
    expect(text).toContain(`revoke all on function ${SIGNATURE} from public, anon, authenticated;`);
    expect(text).toContain(`grant execute on function ${SIGNATURE} to service_role;`);
    expect(text).not.toMatch(new RegExp(`grant [^;]*${NAME}[^;]* to [^;]*(anon|authenticated)`));
  });

  it("sends each seat's name, team and presence in the order they sat down, and keeps the counts", () => {
    expect(flat).toMatch(/'seats', \(select coalesce\(jsonb_agg\(jsonb_build_object\( 'name', case when s\.user_id = any \(v_hidden_users\) then 'Player' else u\.username end, 'team', s\.team, 'away', s\.last_seen_at < v_now - make_interval\(secs => p_away_ms \/ 1000\.0\) \) order by s\.joined_at, s\.seat_id\)/);
    expect(flat).toMatch(/'regulars', \(select count\(\*\)/);
    expect(flat).toMatch(/'walk_ins', \(select count\(\*\)/);
  });

  it("no seat id or account id goes to a phone that hasn't sat down", () => {
    const seats = flat.slice(flat.indexOf("'seats'"), flat.indexOf("order by s.joined_at"));
    expect(seats).not.toMatch(/'(seat_id|user_id|id|account_id)'/);
  });

  it("sends what each side calls itself (D144)", () => {
    // As the engine saved it, but for a side named by somebody this player hid (Phase 12.1).
    expect(flat).toMatch(/then 'null'::jsonb else n\.value end\) from jsonb_each\(g\.state -> 'teamNames'\) n \) end as team_names/);
    expect(flat).toMatch(/'names', o\.team_names,/);
  });

  it("the phone's payload carries names only", () => {
    const live = readFileSync("lib/crowdSourced/live.ts", "utf8");
    expect(live).toMatch(/seats\?: \{ name: string; team: TeamId; away: boolean \}\[\]/);
  });
});
