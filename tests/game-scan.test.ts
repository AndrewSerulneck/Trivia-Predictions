// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import { createElement } from "react";
import { cleanup, render } from "@testing-library/react";
import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// The TV's "Scan to pick" code (docs/tv-pickem-channel-plan.md Phase 4): /go/<game> → the game, the phone page, or the
// sign-in page with `?go=` → Venue Home → the game.

const mocks = vi.hoisted(() => ({
  push: vi.fn(),
  jobs: [] as Array<() => Promise<unknown>>,
  rpc: vi.fn(),
  rateLimit: vi.fn(),
  venueName: vi.fn(),
}));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: mocks.push }) }));
vi.mock("next/server", async (original) => ({
  ...(await original<typeof import("next/server")>()),
  after: (job: () => Promise<unknown>) => { mocks.jobs.push(job); },
}));
vi.mock("@/lib/supabaseAdmin", () => ({ supabaseAdmin: { rpc: mocks.rpc } }));
vi.mock("@/lib/rateLimit", () => ({ rateLimit: mocks.rateLimit }));
vi.mock("@/lib/venueDisplayName", () => ({ getVenueDisplayName: mocks.venueName }));

import { GET } from "@/app/go/[game]/route";
import { ScanReturnFromUrl } from "@/components/venue/ScanReturnFromUrl";
import { STORE_URLS } from "@/lib/appDownloadLink";
import { decideDomainSplit } from "@/lib/domainSplit";
import { cleanScanGame, GAME_SCAN_GAMES, GAME_SCAN_PATHS, gameScanUrl, taggedStoreUrl } from "@/lib/gameScan";
import { joinPathForScan, parseHightopQr } from "@/lib/nativeQrScan";
import { holdsInvite } from "@/lib/crowdSourced/survey/invite";
import { signInListPath } from "@/lib/pushLanding";
import { scanReturnFrom, scanReturnTarget, withScanReturn } from "@/lib/scanReturn";
import { VENUE_GAME_CARD_BY_KEY } from "@/lib/venueGameCards";
import { proxy } from "@/proxy";

const HOST = "play.hightopchallenge.com";
const IPHONE = "Mozilla/5.0 (iPhone; CPU iPhone OS 26_0 like Mac OS X) Version/26.0 Mobile/15E148 Safari/604.1";
const ANDROID = "Mozilla/5.0 (Linux; Android 16) Chrome/140.0 Mobile Safari/537.36";
const DESKTOP = "Mozilla/5.0 (Windows NT 10.0) Chrome/140.0 Safari/537.36";
const MAC_SAFARI = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.0 Safari/605.1.15";
const APP = `${IPHONE} HightopChallengeApp/2.0.2 (ios)`;
const EVIL = ["https://evil.example", "//evil.example", "/owner", "javascript:alert(1)", "<script>", "a/b", "a".repeat(65)];

type Visit = { ua?: string; at?: string | null; method?: string };
const request = (path: string, { ua = IPHONE, at = null, method = "GET" }: Visit = {}): NextRequest =>
  new NextRequest(new URL(`https://${HOST}${path}`), {
    method,
    headers: { host: HOST, "user-agent": ua, ...(at ? { cookie: `tp_user_id=u1; tp_venue_id=${at}` } : {}) },
  });
const scan = async (path: string, visit: Visit = {}): Promise<Response> => {
  const game = decodeURIComponent(path.replace(/^\/go\//, "").replace(/\?.*$/, ""));
  return GET(request(path, visit), { params: Promise.resolve({ game }) });
};
const leadsTo = async (path: string, visit: Visit = {}): Promise<string | null> => {
  const response = await scan(path, visit);
  if (response.status === 200) return "page";
  expect(response.status).toBe(302);
  return (response.headers.get("location") ?? "").replace(`https://${HOST}`, "");
};
const runJobs = async () => { await Promise.all(mocks.jobs.splice(0).map((job) => job())); };

beforeEach(() => {
  vi.stubEnv("NEXT_PUBLIC_DOMAIN_SPLIT_ENABLED", "true");
  mocks.jobs.length = 0;
  mocks.rpc.mockResolvedValue({ error: null });
  mocks.rateLimit.mockResolvedValue({ allowed: true, retryAfterSeconds: 0 });
  mocks.venueName.mockResolvedValue("The Corner Tap");
});
afterEach(() => {
  cleanup();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
  window.history.replaceState(null, "", "/");
});

describe("the link", () => {
  it("is on play., the only host that opens the installed app, and names the bar", () => {
    expect(gameScanUrl("nfl-pickem", "corner-tap")).toBe("https://play.hightopchallenge.com/go/nfl-pickem?v=corner-tap");
    expect(gameScanUrl("pickem", null)).toBe("https://play.hightopchallenge.com/go/pickem");
    for (const bad of EVIL) expect(gameScanUrl("pickem", bad), bad).toBe("https://play.hightopchallenge.com/go/pickem");
  });

  it("knows two games, by exact name, each at its own page", () => {
    expect(GAME_SCAN_GAMES).toEqual(["nfl-pickem", "pickem"]);
    for (const game of GAME_SCAN_GAMES) expect(GAME_SCAN_PATHS[game]).toBe(VENUE_GAME_CARD_BY_KEY[game].path);
    for (const bad of [...EVIL, "", "PICKEM", "pickem ", "constructor", "crowd-sourced", null, undefined]) expect(cleanScanGame(bad), String(bad)).toBeNull();
  });
});

describe("where a scan leads", () => {
  const SIGN_IN = "/?v=bar-a&go=nfl-pickem";
  const everyDevice = { iphone: IPHONE, android: ANDROID, app: APP, desktop: DESKTOP };

  it.each(Object.entries(everyDevice))("%s, signed in at that bar: the game", async (_name, ua) => {
    expect(await leadsTo("/go/nfl-pickem?v=bar-a", { ua, at: "bar-a" })).toBe("/nfl-pickem");
    expect(await leadsTo("/go/pickem?v=bar-a", { ua, at: "bar-a" })).toBe("/pickem");
  });

  it.each(Object.entries(everyDevice))("%s, signed in at another bar: the bar switch, with its location check", async (_name, ua) => {
    expect(await leadsTo("/go/nfl-pickem?v=bar-a", { ua, at: "bar-b" })).toBe(SIGN_IN);
  });

  it("signed out: a phone sees the page; the app and a computer go to sign in", async () => {
    expect(await leadsTo("/go/nfl-pickem?v=bar-a", { ua: IPHONE })).toBe("page");
    expect(await leadsTo("/go/nfl-pickem?v=bar-a", { ua: ANDROID })).toBe("page");
    expect(await leadsTo("/go/nfl-pickem?v=bar-a", { ua: APP })).toBe(SIGN_IN);
    expect(await leadsTo("/go/nfl-pickem?v=bar-a", { ua: DESKTOP })).toBe(SIGN_IN);
  });

  it("half a sign-in isn't one, as at the gate", async () => {
    const response = await GET(
      new NextRequest(`https://${HOST}/go/pickem?v=bar-a`, { headers: { "user-agent": APP, cookie: "tp_venue_id=bar-a" } }),
      { params: Promise.resolve({ game: "pickem" }) },
    );
    expect(response.headers.get("location")).toBe(`https://${HOST}/?v=bar-a&go=pickem`);
  });

  it("no bar, or one that isn't a bar's id: the game, wherever the player is", async () => {
    for (const v of ["", ...EVIL]) {
      const path = `/go/pickem?v=${encodeURIComponent(v)}`;
      expect(await leadsTo(path, { ua: APP, at: "bar-b" }), v).toBe("/pickem");
      expect(await leadsTo(path, { ua: APP }), v).toBe("/?go=pickem");
    }
  });

  it("never leaves the site, whatever the game is called", async () => {
    for (const bad of [...EVIL, "crowd-sourced", "PICKEM"]) {
      const response = await GET(request("/go/x?v=bar-a"), { params: Promise.resolve({ game: bad }) });
      expect(response.headers.get("location"), bad).toBe(`https://${HOST}/`);
    }
    expect(mocks.jobs).toHaveLength(0);
  });

  it("nothing keeps the answer", async () => {
    for (const visit of [{}, { at: "bar-a" }]) {
      expect((await scan("/go/pickem?v=bar-a", visit)).headers.get("cache-control")).toBe("private, no-store");
    }
  });
});

describe("the phone page", () => {
  it("has the bar, the game, Get the app, then Play now, and no script on a phone", async () => {
    const html = await (await scan("/go/nfl-pickem?v=bar-a")).text();
    expect(html).toContain(">The Corner Tap<");
    expect(html).toContain("<h1>NFL Pick 'Em</h1>");
    expect(html).toContain('<a class="get" href="/go/nfl-pickem?v=bar-a&amp;to=app">Get the app</a>\n<a class="play" href="/go/nfl-pickem?v=bar-a&amp;to=play">Play now</a>');
    expect(html).not.toContain("<script");
    expect(html).not.toContain("&to=");
    const sizes = [...html.matchAll(/font-size:(\d+)px/g)].map((m) => Number(m[1]));
    expect(Math.min(...sizes)).toBeGreaterThanOrEqual(12);
  });

  it("escapes the bar's name, and works without it", async () => {
    mocks.venueName.mockResolvedValue('<img src=x onerror="1">');
    expect(await (await scan("/go/pickem?v=bar-a")).text()).toContain("&lt;img src=x onerror=&quot;1&quot;&gt;");
    mocks.venueName.mockResolvedValue(null);
    const html = await (await scan("/go/pickem?v=gone")).text();
    expect(html).not.toContain('class="where"');
    expect(html).toContain("Play now");
  });

  it("doesn't wait for a slow name", async () => {
    vi.useFakeTimers();
    try {
      mocks.venueName.mockReturnValue(new Promise(() => undefined));
      const response = scan("/go/pickem?v=bar-a");
      await vi.advanceTimersByTimeAsync(1_500);
      expect((await response).status).toBe(200);
    } finally {
      vi.useRealTimers();
    }
  });

  it("Get the app opens that phone's store; Google Play's link says it came from the TV", async () => {
    expect(await leadsTo("/go/nfl-pickem?v=bar-a&to=app", { ua: IPHONE })).toBe(STORE_URLS.ios);
    const play = new URL((await leadsTo("/go/nfl-pickem?v=bar-a&to=app", { ua: ANDROID })) ?? "");
    expect(play.origin + play.pathname).toBe("https://play.google.com/store/apps/details");
    expect(play.searchParams.get("id")).toBe("com.hightopchallenge.app");
    expect(Object.fromEntries(new URLSearchParams(play.searchParams.get("referrer") ?? ""))).toEqual({
      utm_source: "bar_tv", utm_medium: "qr", utm_campaign: "nfl-pickem",
    });
    expect(taggedStoreUrl(STORE_URLS.ios, "pickem")).toBe(STORE_URLS.ios);
  });

  it("Play now goes to sign in, for that bar and game", async () => {
    expect(await leadsTo("/go/nfl-pickem?v=bar-a&to=play")).toBe("/?v=bar-a&go=nfl-pickem");
  });

  it("Get the app where there is no store plays instead", async () => {
    for (const ua of [DESKTOP, APP]) expect(await leadsTo("/go/pickem?v=bar-a&to=app", { ua })).toBe("/?v=bar-a&go=pickem");
  });

  it("a Mac's Safari may be an iPad: a real Mac goes straight to the game", async () => {
    const html = await (await scan("/go/pickem?v=bar-a", { ua: MAC_SAFARI })).text();
    expect(html).toContain('if(!(navigator.maxTouchPoints>1))location.replace("/?v=bar-a&go=pickem")');
  });
});

describe("the count", () => {
  const counted = () => mocks.rpc.mock.calls.map(([name, args]) => [name, args]);

  it("one per scan and per button, after the answer, with only the bar, game and step", async () => {
    await scan("/go/nfl-pickem?v=bar-a");
    expect(mocks.rpc).not.toHaveBeenCalled();
    await scan("/go/nfl-pickem?v=bar-a&to=app");
    await scan("/go/pickem?v=bar-a&to=play");
    await scan("/go/pickem?v=bar-a&to=other", { ua: APP, at: "bar-a" });
    await runJobs();
    expect(counted()).toEqual([
      ["count_tv_scan", { p_venue_id: "bar-a", p_game: "nfl-pickem", p_step: "scan" }],
      ["count_tv_scan", { p_venue_id: "bar-a", p_game: "nfl-pickem", p_step: "get_app" }],
      ["count_tv_scan", { p_venue_id: "bar-a", p_game: "pickem", p_step: "play_now" }],
      ["count_tv_scan", { p_venue_id: "bar-a", p_game: "pickem", p_step: "scan" }],
    ]);
  });

  it("none without a bar, for a link checker, or over the limit, and the scan still works", async () => {
    await scan("/go/pickem");
    await scan("/go/pickem?v=bar-a", { method: "HEAD" });
    expect(mocks.jobs).toHaveLength(0);
    mocks.rateLimit.mockResolvedValue({ allowed: false, retryAfterSeconds: 60 });
    expect(await leadsTo("/go/pickem?v=bar-a", { ua: APP, at: "bar-a" })).toBe("/pickem");
    await runJobs();
    expect(mocks.rpc).not.toHaveBeenCalled();
  });

  it("a failed one is only a log line", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => undefined);
    mocks.rpc.mockResolvedValueOnce({ error: { message: "down" } }).mockRejectedValueOnce(new Error("network"));
    await scan("/go/pickem?v=bar-a");
    await scan("/go/pickem?v=bar-a");
    await expect(runJobs()).resolves.toBeUndefined();
    expect(log).toHaveBeenCalledTimes(2);
  });
});

describe("proxy.ts", () => {
  const gate = (path: string, visit: Visit = {}): string => {
    const response = proxy(request(path, visit));
    if (response.headers.get("x-middleware-next") === "1") return "through";
    return (response.headers.get("location") ?? "").replace(`https://${HOST}`, "");
  };

  it("lets a scan through signed out, on play. only: the bare domain sends it there", () => {
    expect(gate("/go/nfl-pickem?v=bar-a")).toBe("through");
    expect(decideDomainSplit("hightopchallenge.com", "/go/nfl-pickem")).toEqual({ action: "redirect", host: HOST });
    expect(decideDomainSplit(HOST, "/go/nfl-pickem")).toEqual({ action: "none" });
    for (const path of ["/go", "/gone", "/goal/x"]) expect(gate(path), path).toBe("/");
  });

  it("carries the game and the bar through sign-in, and nothing else", () => {
    expect(gate("/nfl-pickem?v=bar-a")).toBe("/?v=bar-a&go=nfl-pickem");
    expect(gate("/pickem/")).toBe("/?go=pickem");
    expect(gate("/pickem?sport=mlb&go=//evil.example")).toBe("/?go=pickem");
    for (const bad of EVIL) expect(gate(`/pickem?v=${encodeURIComponent(bad)}`), bad).toBe("/?go=pickem");
    for (const path of ["/pickem/mlb", "/pickemx", "/trivia?go=pickem", "/bingo"]) expect(gate(path), path).toBe("/");
  });

  it("the gate itself is unchanged", () => {
    expect(gate("/pickem?v=bar-b", { at: "bar-a" })).toBe("through");
    expect(gate("/venue/bar-a?go=pickem")).toBe("/?v=bar-a");
  });
});

describe("through sign-in", () => {
  it("only a game on the list rides along; Crowd Sourced's comes first", () => {
    expect(scanReturnFrom({ go: "pickem" })).toEqual({ go: "pickem" });
    expect(scanReturnFrom({ cs: "BCDF", go: "pickem" })).toEqual({ cs: "BCDF" });
    expect(scanReturnFrom({ cs: "nope", go: "pickem" })).toEqual({ go: "pickem" });
    for (const bad of [...EVIL, "", ["pickem"], null, undefined]) expect(scanReturnFrom({ go: bad }), String(bad)).toBeNull();
  });

  it("is added to a path with or without a query, and leads only to the game", () => {
    expect(withScanReturn("/venue/v1?entryUser=u", { go: "pickem" })).toBe("/venue/v1?entryUser=u&go=pickem");
    expect(withScanReturn("/venue/v1", { cs: "play" })).toBe("/venue/v1?cs=play");
    expect(withScanReturn("/venue/v1", null)).toBe("/venue/v1");
    expect(scanReturnTarget("?go=nfl-pickem")).toBe("/nfl-pickem");
    expect(scanReturnTarget("?cs=BCDF")).toBe("/crowd-sourced?code=BCDF");
    for (const bad of EVIL) expect(scanReturnTarget(`?go=${encodeURIComponent(bad)}`), bad).toBeNull();
  });

  it("Venue Home's redirects to the sign-in list keep it, and the survey pop up waits for another visit", () => {
    expect(signInListPath("v1", "?entryUser=u&go=pickem")).toBe("/?v=v1&go=pickem");
    expect(signInListPath("v1", "?panel=games&go=nope")).toBe("/?v=v1&panel=games");
    expect(holdsInvite("go=pickem")).toBe(true);
    expect(holdsInvite("")).toBe(false);
  });

  it("Venue Home opens the game once, when it is ready, and drops ?go=", () => {
    window.history.replaceState(null, "", "/venue/v1?go=nfl-pickem&message=m1");
    const view = render(createElement(ScanReturnFromUrl, { ready: false }));
    expect(mocks.push).not.toHaveBeenCalled();
    view.rerender(createElement(ScanReturnFromUrl, { ready: true }));
    view.rerender(createElement(ScanReturnFromUrl, { ready: true }));
    expect(mocks.push.mock.calls).toEqual([["/nfl-pickem"]]);
    expect(window.location.pathname + window.location.search).toBe("/venue/v1?message=m1");
  });
});

describe("the app's own scanner", () => {
  it("takes the TV's code: its bar, then its game", () => {
    const target = parseHightopQr(gameScanUrl("nfl-pickem", "bar-a"));
    expect(target).toEqual({ venueId: "bar-a", game: "nfl-pickem" });
    // The screen selects the bar; a `/?v=` path would only land back on the same list.
    expect(joinPathForScan(target ?? { venueId: null })).toBe("/?v=bar-a");
    const flow = readFileSync("components/join/JoinFlow.tsx", "utf8");
    expect(flow).toMatch(/if \(decision\.kind === "select"\) \{\s+if \(game\) scanReturnRef\.current = \{ go: game \};\s+handleSelectVenue\(decision\.venue\);/);
  });

  it("no other /go address, and no other site's", () => {
    for (const text of ["https://play.hightopchallenge.com/go", "https://play.hightopchallenge.com/go/crowd-sourced?v=bar-a", "https://play.hightopchallenge.com/go/pickem/x?v=bar-a", "https://evil.example/go/pickem?v=bar-a"]) {
      expect(parseHightopQr(text), text).toBeNull();
    }
  });
});

it("a link to a game is built only in lib/gameScan.ts", () => {
  for (const file of ["app/go/[game]/route.ts", "lib/appDownloadPage.ts", "proxy.ts", "lib/nativeQrScan.ts"]) {
    expect(readFileSync(file, "utf8"), file).not.toMatch(/["'`]\/go\/\$\{|\$\{JOIN_QR_URL\}\/go/);
  }
});
