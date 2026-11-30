import { execFileSync } from "node:child_process";
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { gzipSync } from "node:zlib";
import { transformWithEsbuild } from "vite";
import { describe, expect, it } from "vitest";
import { HEARTBEAT_MS, gameChannel, teamChannel } from "@/lib/crowdSourced/live";
import { CROWD_SOURCED_RULES as RULES } from "@/lib/crowdSourced/rules";

// docs/crowd-sourced-plan.md §7. How the game behaves is in tests/api.crowd-sourced.test.ts; this pins how it is wired.
const read = (file: string): string => readFileSync(file, "utf8");
const files = (dir: string): string[] =>
  readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? files(path.join(dir, e.name)) : [path.join(dir, e.name)]));
const code = ["app", "components", "lib"].flatMap(files).filter((f) => /\.(tsx?|cjs|mjs)$/.test(f));
const containing = (text: string | RegExp): string[] =>
  code.filter((f) => (typeof text === "string" ? read(f).includes(text) : text.test(read(f)))).sort();

const GAMES = read("supabase/migrations/20261130132017_crowd_sourced_games.sql");
const REALTIME = read("supabase/migrations/20261130132019_crowd_sourced_realtime.sql");
const ROUTES = files("app/api/crowd-sourced");

describe("the database", () => {
  it("passes its own checks", { timeout: 60_000 }, () => {
    expect(execFileSync("node", ["scripts/test-crowd-sourced-sql.cjs"], { encoding: "utf8" })).toContain("all checks passed");
  });

  it("caps a team where the rules do", () => {
    expect(GAMES).toContain(`v_team_max constant integer := ${RULES.teamMax};`);
  });

  it("loses a person by cascade, so account deletion needs no change", () => {
    const refs = GAMES.match(/references public\.(users|venues) \(id\)[^,\n]*/g) ?? [];
    expect(refs).toHaveLength(3);
    for (const ref of refs) expect(ref).toContain("on delete cascade");
  });

  it("is reached only by the store and the board import", () => {
    // "crowd_sourced_judge" is the cost ledger's name for the judge, not a table or function.
    expect(containing(/["'`]crowd_sourced_(?!judge["'`])\w+["'`]/)).toEqual(["lib/crowdSourced/server/boards.ts", "lib/crowdSourced/server/store.ts"]);
  });
});

describe("the channels", () => {
  it("are opened for listening only", () => {
    const sql = REALTIME.replace(/--.*$/gm, "");
    expect(sql.match(/create policy/g)).toHaveLength(1);
    expect(sql).toMatch(/for select\s+to anon, authenticated/);
    expect(sql).not.toMatch(/for (all|insert|update|delete)|with check|grant /);
  });

  it("have the names the policy expects", () => {
    const pattern = new RegExp(/~ '([^']+)'/.exec(REALTIME)?.[1] ?? "never");
    const key = Buffer.alloc(18, 255).toString("base64url");
    expect(gameChannel(key)).toMatch(pattern);
    expect(teamChannel(key)).toMatch(pattern);
    for (const name of [gameChannel("%"), teamChannel("_".repeat(23)), `x${gameChannel(key)}`, `${gameChannel(key)}x`]) expect(name).not.toMatch(pattern);
  });

  const LISTENER = "components/crowd-sourced/usePrivateChannel.ts";
  const ours = code.filter((f) => f.includes("crowd-sourced") || f.includes("crowdSourced"));

  it("are sent to only by the service, only privately", () => {
    expect(containing("broadcastPrivate(")).toEqual(["lib/crowdSourced/server/service.ts"]);
    for (const file of ours) expect(read(file), file).not.toMatch(/broadcastOnChannel/);
  });

  it("are listened to by phones in one place, privately, and never sent to from there", () => {
    expect(ours.filter((f) => /\.channel\(/.test(read(f)))).toEqual([LISTENER]);
    expect(read(LISTENER)).toContain(".channel(channelName, { config: { private: true } })");
    expect(read(LISTENER)).not.toMatch(/\.send\(|httpSend/);
  });

  it("a heartbeat can be lost without a player going away", () => {
    expect(HEARTBEAT_MS * 2).toBeLessThan(RULES.awayAfterMs);
  });
});

describe("the routes", () => {
  it("all go through one door: switched off, signed in, never cached", () => {
    expect(ROUTES).toHaveLength(6);
    for (const file of ROUTES) {
      const text = read(file);
      expect(text, file).toContain('export const dynamic = "force-dynamic"');
      const handlers = text.match(/export const (GET|POST|PUT|PATCH|DELETE)\b/g) ?? [];
      expect(text.match(/\bhandle\(request, /g), file).toHaveLength(handlers.length);
      expect(text, file).not.toMatch(/supabaseAdmin|server\/store|NextResponse|new Response/);
    }
  });

  it("read each switch in one place", () => {
    expect(containing("NEXT_PUBLIC_CROWD_SOURCED_ENABLED")).toEqual(["lib/crowdSourced/flags.ts"]);
    expect(containing("CROWD_SOURCED_REHEARSAL_ENABLED")).toEqual(["lib/crowdSourced/flags.ts"]);
    expect(containing("CROWD_SOURCED_AI_JUDGE_OFF")).toEqual(["lib/crowdSourced/flags.ts"]);
  });
});

describe("the AI judge", () => {
  it("is called from one place, on OpenAI, with its spend capped in the database", () => {
    expect(containing("askAiJudge(")).toEqual(["lib/crowdSourced/server/judging.ts"]);
    expect(read("lib/crowdSourced/judge.ts")).toMatch(/memory\.claim\([\s\S]*deps\.ask\(/);
    const verdicts = read("supabase/migrations/20261130145805_crowd_sourced_verdicts.sql").replace(/--.*$/gm, "");
    expect(verdicts).not.toMatch(/user_id|seat_id|venue_id|game_id/);
  });
});

describe("the game screens", () => {
  it("no ad is shown or billed over them, lobby to finish", () => {
    const banner = read("components/ui/MobileAdhesionAd.tsx");
    expect(banner).toMatch(/function isAdExcludedRoute[\s\S]{0,200}"\/crowd-sourced"/);
    // A popup opens only on a page it has a key for.
    expect(read("components/ui/PopupAds.tsx")).not.toContain("crowd-sourced");
  });

  it("stay in small files", () => {
    for (const file of code.filter((f) => f.startsWith("components/crowd-sourced/"))) expect(read(file).split("\n").length, file).toBeLessThan(400);
  });
});

describe("the crowd's animation", () => {
  const FX = "components/crowd-sourced/fx/";
  const fx = code.filter((f) => f.startsWith(FX));
  const shipped = fx.filter((f) => !/\/(DevMoments\.tsx|devGames\.ts)$/.test(f));

  it("is loaded only by this game", () => {
    expect(shipped.length).toBeGreaterThan(9);
    const users = code.filter((f) => read(f).includes("components/crowd-sourced/fx/"));
    expect(users.filter((f) => !f.startsWith("components/crowd-sourced/"))).toEqual([]);
    // From the TV's effects it takes the frame timer and nothing else.
    for (const f of fx) expect([...read(f).matchAll(/from "(@\/components\/venue-screen[^"]*)"/g)].map((m) => m[1]).filter((x) => !x.endsWith("/fxQuality")), f).toEqual([]);
  });

  it("is small: under 60 KB gzipped, with no picture or sound file", { timeout: 30_000 }, async () => {
    const parts = await Promise.all(shipped.map(async (f) => (await transformWithEsbuild(read(f), f, { minify: true, jsx: "automatic" })).code));
    expect(gzipSync(parts.join("\n")).length).toBeLessThan(60 * 1024);
    for (const f of fx) expect(read(f), f).not.toMatch(/\.(png|jpe?g|webp|svg|gif|mp3|wav|ogg|m4a)\b|new Image\(|new Audio\(|decodeAudioData/);
  });

  it("only follows the game: it asks for nothing, and no deadline knows of it", () => {
    for (const f of shipped) expect(read(f), f).not.toMatch(/fetch\(|useDeadline|usePrivateChannel|crowdSourced\/client|\.(submit|suggest|advance)\(/);
    for (const name of ["useDeadline", "useCrowdSourcedGame", "usePrivateChannel"]) expect(read(`components/crowd-sourced/${name}.ts`), name).not.toMatch(/crowd-sourced\/fx|useStageFx/);
  });

  it("is seeded, never random", () => {
    for (const f of fx) expect(read(f), f).not.toMatch(/Math\.random|crypto/);
  });

  it("the dev panel is left out of a production build", () => {
    expect(containing(/fx\/DevMoments"/)).toEqual(["components/crowd-sourced/CrowdSourced.tsx"]);
    expect(read("components/crowd-sourced/CrowdSourced.tsx")).toMatch(/process\.env\.NODE_ENV === "development"\s*\?\s*dynamic\(\(\) => import\("@\/components\/crowd-sourced\/fx\/DevMoments"\)/);
    expect(read("app/crowd-sourced/page.tsx")).toContain('process.env.NODE_ENV === "development" && moments !== undefined');
  });
});

describe("hidden answers", () => {
  const SERVER_ONLY = /from "@\/lib\/crowdSourced\/(server\/|engine|judge|aiJudge|scoring|selectBoards|suggestions|content\/)/;

  it("nothing a phone loads imports the server's half", () => {
    const phone = code.filter((f) => f.startsWith("components/") || (f.startsWith("app/") && !f.startsWith("app/api/")));
    expect(phone.filter((f) => SERVER_ONLY.test(read(f)))).toEqual([]);
    // The rules of the game a phone shares with the server, and what it works out from the public view.
    for (const name of ["client", "clock", "lobby", "moments", "rematch", "seat", "words"]) {
      expect(read(`lib/crowdSourced/${name}.ts`), name).not.toMatch(SERVER_ONLY);
    }
    const live = read("lib/crowdSourced/live.ts");
    expect(live).not.toMatch(SERVER_ONLY);
    for (const [line] of live.matchAll(/^import .*$/gm)) expect(line).toMatch(/^import type /);
  });

  it("what a player sees is built only by view.ts", () => {
    expect(containing(/\b(publicView|seatView)\(/)).toEqual(["lib/crowdSourced/server/service.ts"]);
    // The stored state goes to the engine, the store and the views, and into no answer or message.
    expect(read("lib/crowdSourced/server/service.ts")).not.toMatch(/body: \{[^}]*\bstate\b|\.\.\.state\b(?!\.)|\.\.\.game\b(?!, suggestions)/);
  });
});
