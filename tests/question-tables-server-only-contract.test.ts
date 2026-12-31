import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

// The question bank and each game's question list are read and written by the server only (service_role).
const TABLES = ["trivia_questions", "trivia_session_questions"] as const;
const MIGRATIONS_DIR = "supabase/migrations";
const FILE = "20261230210703_question_tables_server_only.sql";

const read = (path: string) => readFileSync(join(process.cwd(), path), "utf8");

/** Statements without comments or function bodies, whitespace collapsed, lower-cased. */
const statements = (sql: string): string[] =>
  sql
    .replace(/\$([A-Za-z_]*)\$[\s\S]*?\$\1\$/g, " ")
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .replace(/--.*$/gm, "")
    .split(";")
    .map((statement) => statement.replace(/\s+/g, " ").trim().toLowerCase())
    .filter(Boolean);

/** A statement that would let a browser reach `table` again, in any way. */
const reopens = (statement: string, table: string): boolean => {
  const ref = `(?:public\\.)?"?${table}"?(?=[\\s,(]|$)`;
  const grant = /^grant (.+?) on (?:table )?(.+?) to (.+)$/.exec(statement);
  if (grant) {
    const [, , objects, grantees] = grant;
    const named = new RegExp(`(?:^|,\\s*)${ref}`).test(objects) || /^all tables in schema (.*\b)?public\b/.test(objects);
    return named && /\b(anon|authenticated|public)\b/.test(grantees);
  }
  return (
    new RegExp(`^create policy .+? on ${ref}`).test(statement) ||
    new RegExp(`^alter table (?:if exists )?(?:only )?${ref} disable row level security`).test(statement)
  );
};

const sourceFiles = (dir: string): string[] =>
  readdirSync(join(process.cwd(), dir)).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(join(process.cwd(), path)).isDirectory()) return sourceFiles(path);
    return /\.(ts|tsx)$/.test(name) ? [path] : [];
  });

describe("question tables are server-only", () => {
  const migrations = readdirSync(join(process.cwd(), MIGRATIONS_DIR)).filter((name) => /^\d{14}_.*\.sql$/.test(name)).sort();

  it.each(TABLES)("%s: browser access is taken away, the server keeps its own", (table) => {
    const sql = statements(read(join(MIGRATIONS_DIR, FILE)));
    expect(sql).toContain(`revoke all on table public.${table} from anon, authenticated`);
    expect(sql.some((statement) => statement.includes("service_role"))).toBe(false);
  });

  it.each(TABLES)("%s: no later migration opens it again", (table) => {
    const offenders = migrations
      .filter((name) => name > FILE)
      .flatMap((name) => statements(read(join(MIGRATIONS_DIR, name))).filter((s) => reopens(s, table)).map((s) => `${name}: ${s}`));
    expect(offenders).toEqual([]);
  });

  it("the detector catches what it is meant to", () => {
    const table = "trivia_questions";
    expect(reopens("grant select on table public.trivia_questions to anon", table)).toBe(true);
    expect(reopens("grant select (id, question) on public.trivia_questions to authenticated", table)).toBe(true);
    expect(reopens("grant select on public.venues, public.trivia_questions to authenticated", table)).toBe(true);
    expect(reopens("grant select on all tables in schema public to anon", table)).toBe(true);
    expect(reopens('create policy "x" on public.trivia_questions for select using (true)', table)).toBe(true);
    expect(reopens("alter table public.trivia_questions disable row level security", table)).toBe(true);
    expect(reopens("grant all on table public.trivia_questions to service_role", table)).toBe(false);
    expect(reopens("grant select on table public.trivia_questions_extra to anon", table)).toBe(false);
  });

  it("no file using the browser's client names either table", () => {
    const browserFiles = ["app", "components", "lib"].flatMap(sourceFiles).filter((path) => /from\s+["']@\/lib\/supabase["']/.test(read(path)));
    expect(browserFiles.length).toBeGreaterThan(0);
    expect(browserFiles.filter((path) => TABLES.some((table) => read(path).includes(table)))).toEqual([]);
  });
});
