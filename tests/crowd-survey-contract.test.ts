import { execFileSync } from "node:child_process";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { surveyQuestionsFromSheet } from "@/lib/crowdSourced/survey/questions";

// How the survey page's back end is wired (docs/crowd-sourced-plan.md S1). Behaviour: tests/api.ask.test.ts.
const read = (file: string): string => readFileSync(file, "utf8");
const files = (dir: string): string[] =>
  readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? files(path.join(dir, e.name)) : [path.join(dir, e.name)]));
const code = ["app", "components", "lib"].flatMap(files).filter((f) => /\.(tsx?|cjs|mjs)$/.test(f));
const containing = (pattern: RegExp): string[] => code.filter((f) => pattern.test(read(f))).sort();

const MIGRATION = read("supabase/migrations/20261205160000_crowd_survey.sql");
const ADMIN_MIGRATION = read("supabase/migrations/20261205180000_crowd_survey_admin.sql");
const WINDOW_MIGRATION = read("supabase/migrations/20261205200000_crowd_survey_window.sql");
const QUESTIONS_MIGRATION = read("supabase/migrations/20261211163736_crowd_survey_questions.sql");
const QUESTIONS_LIST_MIGRATION = read("supabase/migrations/20261211164943_crowd_survey_questions_list.sql");
const NO_COUNTS_MIGRATION = read("supabase/migrations/20261213200512_crowd_survey_answer_no_counts.sql");
const ROUTES = files("app/api/ask").sort();
const SURVEY_CODE = [
  ...ROUTES, ...files("app/ask"), ...files("components/ask"), ...files("lib/crowdSourced/survey"),
  "lib/crowdSourced/server/survey.ts", "lib/crowdSourced/server/surveyHttp.ts", "lib/crowdSourced/server/surveyService.ts",
];

describe("the questions (D110: in the database since docs/crowd-survey-question-admin-plan.md Phase 2)", () => {
  it("the sheet, the game builder's copy, still reads without a problem", () => {
    const built = surveyQuestionsFromSheet(read("data/crowd-sourced/starter-questions.csv"));
    expect(built.problems).toEqual([]);
    expect(built.questions.length).toBeGreaterThan(0);
  });

  it("the live survey reads them from the database only, never a file", () => {
    expect(read("lib/crowdSourced/server/survey.ts")).not.toMatch(/data\/crowd-sourced|readFileSync|\.json["']/);
    expect(containing(/["'`]crowd_survey_questions_read["'`]/)).toEqual(["lib/crowdSourced/server/survey.ts"]);
  });

  it("the seed holds every row and the highest id, and the answers belong to a question", () => {
    expect(QUESTIONS_MIGRATION).toMatch(/insert into public\.crowd_survey_questions_meta \(version, last_id\) values \(1, \d+\);/);
    expect(QUESTIONS_MIGRATION).toMatch(/references public\.crowd_survey_questions \(id\) on delete cascade[^]*references public\.crowd_survey_questions \(id\) on delete cascade/);
  });
});

describe("the database", () => {
  it("passes its own checks", { timeout: 60_000 }, () => {
    expect(execFileSync("node", ["scripts/test-crowd-survey-sql.cjs"], { encoding: "utf8" })).toContain("all checks passed");
  });

  it("is reached only from lib/crowdSourced/server/survey.ts", () => {
    expect(containing(/["'`]crowd_survey_\w+["'`]/)).toEqual(["lib/crowdSourced/server/survey.ts"]);
  });

  it("keeps nothing that names a person, and nothing for the browser", () => {
    // The questions migration's seed is question text; only its statements are checked.
    const questionsSql = QUESTIONS_MIGRATION.replace(/-- seed:begin[^]*-- seed:end/, "");
    const sql = `${MIGRATION}${ADMIN_MIGRATION}${WINDOW_MIGRATION}${questionsSql}${QUESTIONS_LIST_MIGRATION}${NO_COUNTS_MIGRATION}`.replace(/--.*$/gm, "");
    expect(sql).not.toMatch(/auth\.users|references public\.(users|accounts|venues)|\b(ip|email|user_id|account_id|user_agent)\b/i);
    expect(sql).not.toMatch(/grant [^;]* to [^;]*\b(anon|authenticated)\b/i);
  });
});

describe("the status script and the export (S4)", () => {
  it("only a script reads the status; no route does, and nothing can change a person's status", () => {
    expect(existsSync("app/api/admin/crowd-survey/route.ts")).toBe(false);
    expect(containing(/server\/surveyAdmin"/)).toEqual([]);
    expect(containing(/server\/surveyExport"/)).toEqual([]);
    // Nothing the admin side runs can delete or rewrite an answer.
    for (const sql of [ADMIN_MIGRATION, WINDOW_MIGRATION]) {
      expect(sql.replace(/--.*$/gm, "")).not.toMatch(/\bdelete\b|\btruncate\b|update crowd_survey_answers/i);
    }
  });

  // docs/crowd-survey-question-admin-plan.md Phase 3: the questions' admin, the one place a question is deleted (D112).
  it("the questions' admin: every method is an admin's, and a delete always checks the count shown", () => {
    const route = read("app/api/admin/crowd-survey/questions/route.ts");
    const methods = [...route.matchAll(/export async function (\w+)\(request: Request\) \{\n  const \{[^}]*\} = await admin\(request\);\n  if \(denied\) return denied;/g)];
    expect(methods.map((m) => m[1])).toEqual(["GET", "POST", "PATCH", "DELETE"]);
    expect(route.match(/export (async function|const) /g)).toHaveLength(5); // the four, and `dynamic`
    expect(route).toContain("requireAdminAuth(request)");
    expect(containing(/server\/surveyQuestions"/)).toEqual(["app/api/admin/crowd-survey/questions/route.ts"]);
    const server = read("lib/crowdSourced/server/survey.ts");
    expect(server).toMatch(/rpc<SurveyQuestionDelete>\("crowd_survey_question_delete", \{ p_id: id, p_expected_answers: expectedAnswers \}\)/);
    expect(server).toMatch(/deleteSurveyQuestion = \(id: string, expectedAnswers: number\)/);
    expect(QUESTIONS_LIST_MIGRATION.replace(/--.*$/gm, "")).not.toMatch(/\b(insert|update|delete|truncate|alter|create table|grant select)\b/i);
  });

  it("the sheet is written only by survey-pull, and only the question columns", () => {
    const pull = read("scripts/crowd-survey-pull.cjs");
    expect(pull).toMatch(/writeFileSync\(SHEET, sheet\.text\)/);
    expect(pull).not.toMatch(/rpc\(|\.insert\(|\.update\(|\.delete\(/);
    expect(read("lib/crowdSourced/content/sheetSync.ts")).toMatch(/QUESTION_COLUMNS = \["question", "topic", "style", "tranche", "ask"\]/);
    expect(containing(/["'`]crowd_survey_\w+["'`]/)).toEqual(["lib/crowdSourced/server/survey.ts"]);
  });

  it("never writes the sheet", () => {
    for (const file of ["scripts/crowd-sourced-build-boards.cjs", "scripts/crowd-sourced-survey-export.cjs"]) {
      expect(read(file), file).not.toMatch(/writeFileSync\(sheetPath|writeFileSync\([^,]*starter-questions\.csv/);
    }
  });
});

describe("the routes", () => {
  it("all go through one door: their own switch, JSON only, never cached", () => {
    expect(ROUTES).toEqual(["app/api/ask/answer/route.ts", "app/api/ask/next/route.ts", "app/api/ask/start/route.ts"]);
    for (const file of ROUTES) {
      const text = read(file);
      expect(text, file).toContain('export const dynamic = "force-dynamic"');
      expect(text.match(/export const (GET|POST|PUT|PATCH|DELETE)\b/g), file).toEqual(["export const POST"]);
      expect(text.match(/\bhandleSurvey\(request, /g), file).toHaveLength(1);
      expect(text, file).not.toMatch(/supabaseAdmin|server\/store|server\/survey"|NextResponse|new Response/);
    }
  });

  it("read their switch in one place", () => {
    expect(containing(/CROWD_SURVEY_ENABLED/)).toEqual(["lib/crowdSourced/flags.ts"]);
    expect(containing(/isCrowdSurveyEnabled\(\)/)).toEqual([
      "app/ask/layout.tsx", "app/privacy/page.tsx", "lib/crowdSourced/flags.ts", "lib/crowdSourced/server/surveyAdmin.ts",
      "lib/crowdSourced/server/surveyHttp.ts",
    ]);
    // The pop up on Venue Home (docs/player-survey-invite-plan.md) has its own switch, off whenever the survey is.
    expect(containing(/PLAYER_SURVEY_INVITE/)).toEqual(["lib/crowdSourced/flags.ts"]);
  });

  it("never name the unreleased game (D96)", () => {
    for (const file of SURVEY_CODE) expect(read(file), file).not.toMatch(/Crowd Sourced/i);
  });

  it("never send a count of any kind back, or the page show one (D116)", () => {
    const service = read("lib/crowdSourced/server/surveyService.ts");
    const bodies = [...service.matchAll(/respond\(\d{3}, ([^;]*)\)/g)].map((m) => m[1]);
    for (const body of bodies) expect(body).not.toMatch(/\bsame\b|\btotal\b/);
    for (const file of [...files("components/ask"), "lib/crowdSourced/survey/page.ts"]) {
      // "same-origin" is the fetch credentials mode, not a count.
      expect(read(file), file).not.toMatch(/\bsame\b(?!-origin)|\btotal\b|in ?100\b|first to say/i);
    }
    expect(existsSync("components/ask/ResultLine.tsx")).toBe(false);
    expect(read("app/privacy/page.tsx")).not.toMatch(/how many people gave/i);
  });

  it("the database never counts an answer back: the latest crowd_survey_answer returns no count (S7.2)", () => {
    const latest = readdirSync("supabase/migrations").filter((f) => f.endsWith(".sql")).sort()
      .map((f) => read(path.join("supabase/migrations", f)).replace(/--.*$/gm, ""))
      .filter((sql) => /create or replace function public\.crowd_survey_answer\(/.test(sql)).at(-1) ?? "";
    const body = latest.slice(latest.indexOf("create or replace function public.crowd_survey_answer("));
    expect(body.slice(0, body.indexOf("\n$$;"))).not.toMatch(/'same'|'total'|count\(\*\)::integer/);
    expect(latest).toMatch(/revoke all on function public\.crowd_survey_answer\([^)]*\) from public, anon, authenticated;/);
    expect(latest).toMatch(/grant execute on function public\.crowd_survey_answer\([^)]*\) to service_role;/);
  });

  it("never send another person's answer", () => {
    const service = read("lib/crowdSourced/server/surveyService.ts");
    const bodies = [...service.matchAll(/respond\(\d{3}, ([^;]*)\)/g)].map((m) => m[1]);
    expect(bodies.length).toBeGreaterThan(5);
    for (const body of bodies) expect(body).not.toMatch(/\banswer\b|normalized|\.answers?\b/);
  });
});

// S3: the page itself.
describe("the page", () => {
  it("takes its questions from the server only", () => {
    for (const file of [...files("components/ask"), "app/ask/page.tsx", "lib/crowdSourced/survey/page.ts"]) {
      expect(read(file), file).not.toMatch(/server\/|survey-questions|data\/crowd-sourced|supabase/);
    }
  });

  it("has a link preview picture of the right size, with a name that can be cached forever", async () => {
    const { metadata } = await import("@/app/ask/page");
    expect(metadata.title).toEqual({ absolute: "Type the first thing that pops into your head!" });
    expect(metadata.description).toBe("Help build our next game by answering survey questions.");
    const [picture] = metadata.openGraph?.images as { url: string; width: number; height: number }[];
    expect(picture.url).toMatch(/^\/brand\/web\/ask-link-preview-v\d+\.png$/);
    const png = readFileSync(`public${picture.url}`);
    expect([png.readUInt32BE(16), png.readUInt32BE(20)]).toEqual([picture.width, picture.height]);
    expect([picture.width, picture.height]).toEqual([1200, 630]);
  });

  it("is nobody's but its own: no site shell, no sign-in redirect, no app banner", async () => {
    expect(read("components/ui/AppShell.tsx")).toMatch(/\n  "\/ask",\n/);
    for (const file of ["components/auth/AuthNavigationGuard.tsx", "components/auth/LoginStuckStateBreaker.tsx"]) {
      expect(read(file), file).toContain('currentPath === "/ask"');
    }
    const { isPlayerPromotionPath } = await import("@/lib/appStorePromotion");
    expect(isPlayerPromotionPath("/ask")).toBe(false);
    expect(isPlayerPromotionPath("/asking")).toBe(true);
  });

  it("is linked from nowhere else in the site, so never from inside the app", () => {
    const own = new Set([...files("app/ask"), ...files("components/ask"), "lib/crowdSourced/survey/page.ts"]);
    const links = code.filter((f) => !own.has(f) && /(href=|push\(|replace\(|marketingHref\(|gameHref\()\s*["'`{]*\/ask["'`?/]/.test(read(f)));
    expect(links).toEqual([]);
  });
});
