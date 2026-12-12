import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

// Production refuses an UPDATE or DELETE without a WHERE clause on API calls (code 21000, "UPDATE requires a WHERE
// clause"; the safeupdate guard), including inside a function called through supabase.rpc. The Crowd Survey admin's
// Add/Edit/Delete broke this way (20261212145846_crowd_survey_meta_where.sql). Migrations from that one on must give
// every UPDATE and DELETE a WHERE, even on a one-row table (`where only_row`).
const DIR = path.join(__dirname, "..", "supabase", "migrations");
const FROM = "20261212145846";

const withoutComments = (sql: string) => sql.replace(/--[^\n]*/g, "").replace(/\/\*[\s\S]*?\*\//g, "");

const statements = (sql: string) =>
  withoutComments(sql)
    .split(";")
    .map((s) => s.replace(/\s+/g, " ").trim())
    .filter((s) => /(^|\s)(update\s+[\w."]+\s+set|delete\s+from)\s/i.test(s));

describe("UPDATE and DELETE in migrations carry a WHERE", () => {
  it(`every migration from ${FROM} on`, () => {
    const offenders: string[] = [];
    for (const file of readdirSync(DIR).filter((f) => f.endsWith(".sql") && f.slice(0, 14) >= FROM)) {
      for (const statement of statements(readFileSync(path.join(DIR, file), "utf8"))) {
        const tail = statement.slice(statement.search(/(update\s+[\w."]+\s+set|delete\s+from)\s/i));
        if (!/\swhere\s/i.test(tail)) offenders.push(`${file}: ${tail.slice(0, 100)}`);
      }
    }
    expect(offenders, "Production refuses these (safeupdate). Add a WHERE, e.g. `where only_row`.").toEqual([]);
  });

  it("would have caught the original Crowd Survey functions", () => {
    const old = readFileSync(path.join(DIR, "20261211163736_crowd_survey_questions.sql"), "utf8");
    const missing = statements(old).filter((s) => /update crowd_survey_questions_meta set/i.test(s) && !/\swhere\s/i.test(s));
    expect(missing.length).toBe(3);
  });
});
