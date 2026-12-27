// @vitest-environment jsdom
import { readFileSync, readdirSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { GAME_TILE_THEMES } from "@/components/game-themes/gameTileThemes";
import { gameTypeForPath } from "@/lib/analytics";
import { CROWD_SOURCED_POINTS } from "@/lib/crowdSourced/points";
import { CROWD_SOURCED_RULES } from "@/lib/crowdSourced/rules";
import { venueHomeCardState } from "@/lib/seasonalGames";
import { VENUE_GAME_CARD_BY_KEY, VENUE_HOME_GAME_KEYS, inferVenueGameKeyFromPath, type VenueGameKey } from "@/lib/venueGameCards";

// Where the rest of the site meets Crowd Sourced (docs/crowd-sourced-plan.md Phase 11). Off, nobody can tell it exists.
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), prefetch: vi.fn() }),
  usePathname: () => "/faqs",
  notFound: () => { throw new Error("NOT_FOUND"); },
}));
vi.mock("@/components/ui/PageShell", () => ({ PageShell: ({ children }: { children: unknown }) => children }));
vi.mock("@/components/native/AppStorePromotion", () => ({ AppStoreDownloadSection: () => null }));
vi.mock("@/components/crowd-sourced/CrowdSourced", () => ({ CrowdSourced: () => null }));

const FLAG = "NEXT_PUBLIC_CROWD_SOURCED_ENABLED";
const REHEARSAL = "CROWD_SOURCED_REHEARSAL_ENABLED";
const NOW = new Date("2026-12-15T20:00:00Z");
const read = (file: string): string => readFileSync(file, "utf8");
const turn = (on: boolean) => vi.stubEnv(FLAG, on ? "true" : "");

beforeEach(() => {
  vi.stubGlobal("IntersectionObserver", class { observe() {} unobserve() {} disconnect() {} });
  vi.stubGlobal("ResizeObserver", class { observe() {} unobserve() {} disconnect() {} });
  vi.stubGlobal("matchMedia", () => ({ matches: true, addEventListener() {}, removeEventListener() {} }));
  vi.spyOn(HTMLMediaElement.prototype, "play").mockResolvedValue(undefined);
  turn(false);
  vi.stubEnv(REHEARSAL, "");
});
afterEach(() => {
  cleanup();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("Venue Home", () => {
  it("lists the game only while its flag is on, and rehearsal alone shows nothing", () => {
    expect(VENUE_HOME_GAME_KEYS).toContain("crowd-sourced");
    expect(venueHomeCardState("crowd-sourced", NOW)).toBe("hidden");
    vi.stubEnv(REHEARSAL, "true");
    expect(venueHomeCardState("crowd-sourced", NOW)).toBe("hidden");
    turn(true);
    expect(venueHomeCardState("crowd-sourced", NOW)).toBe("open");
  });

  it("the flag changes no other game's button", () => {
    const others = VENUE_HOME_GAME_KEYS.filter((key) => key !== "crowd-sourced");
    const states = (): string[] => others.map((key) => venueHomeCardState(key, NOW));
    const off = states();
    turn(true);
    expect(states()).toEqual(off);
  });

  it("has the button's name, address, theme and way back", () => {
    expect(VENUE_GAME_CARD_BY_KEY["crowd-sourced"]).toMatchObject({ title: "Crowd Sourced", path: "/crowd-sourced" });
    expect(GAME_TILE_THEMES["crowd-sourced" satisfies VenueGameKey].art).toBeTruthy();
    expect(inferVenueGameKeyFromPath("/crowd-sourced")).toBe("crowd-sourced");
    expect(read("components/auth/AuthNavigationGuard.tsx")).toContain('pathname.startsWith("/crowd-sourced")');
  });

  it("asks for nothing because of it: no request, no prefetch, no code of the game's", () => {
    const hub = read("components/venue/VenueHubClient.tsx");
    // Its place in the order. The forwarder from a QR scanned before signing in (`?cs=`, TV display plan Phase 7) is shared
    // with the other games and brings only the code check with it.
    expect(hub.match(/crowd-?sourced/gi)).toEqual(["crowd-sourced"]);
    const imports = (file: string) => [...read(file).matchAll(/^import (?!type ).* from "([^"]+)";$/gm)].map((m) => m[1]);
    expect(imports("components/venue/ScanReturnFromUrl.tsx").filter((f) => f.startsWith("@/"))).toEqual(["@/lib/scanReturn"]);
    expect(imports("lib/scanReturn.ts")).toEqual(["@/lib/crowdSourced/joinReturn", "@/lib/gameScan"]);
    expect(imports("lib/gameScan.ts")).toEqual(["@/lib/crowdSourced/joinReturn", "@/lib/joinQr"]);
    expect(imports("lib/crowdSourced/joinReturn.ts")).toEqual(["@/lib/crowdSourced/live"]);
    expect(hub).toMatch(/const VENUE_HUB_GAME_ORDER: VenueGameKey\[\] = \[[^\]]*"crowd-sourced"/);
    for (const file of ["components/venue/VenueGamesPanel.tsx", "components/venue/venueHubShared.tsx"]) {
      expect(read(file), file).not.toMatch(/crowd-sourced\/|crowdSourced\//);
    }
  });
});

describe("play sessions", () => {
  const latest = readdirSync("supabase/migrations").sort()
    .filter((f) => f.endsWith(".sql") && read(`supabase/migrations/${f}`).includes("add constraint game_sessions_type_valid")).at(-1) ?? "";
  const listed = [...(/add constraint game_sessions_type_valid\s+check \(game_type in \(([^)]*)\)/.exec(read(`supabase/migrations/${latest}`))?.[1] ?? "")
    .matchAll(/'([^']+)'/g)].map((m) => m[1]);

  it("every name a phone can send is one the database takes: one it doesn't fails the whole batch", () => {
    const union = /export type GameAnalyticsType =([^;]*);/.exec(read("lib/analytics.ts"))?.[1] ?? "";
    const names = [...union.matchAll(/"([^"]+)"/g)].map((m) => m[1]);
    expect(names).toContain("crowd-sourced");
    expect(names.filter((name) => !listed.includes(name))).toEqual([]);
  });

  it("follow the flag: off, the address is a page that isn't there", () => {
    expect(gameTypeForPath("/crowd-sourced")).toBeNull();
    turn(true);
    expect(gameTypeForPath("/crowd-sourced")).toBe("crowd-sourced");
    expect(gameTypeForPath("/admin/crowd-sourced")).toBeNull();
  });
});

describe("the page", () => {
  it("exists only when somebody can play", async () => {
    const { default: Page, generateMetadata } = await import("@/app/crowd-sourced/page");
    expect(generateMetadata(), "a not-found page that names the game gives it away").toEqual({});
    const open = () => Page({ searchParams: Promise.resolve({}) });
    await expect(open()).rejects.toThrow("NOT_FOUND");
    vi.stubEnv(REHEARSAL, "true");
    await expect(open()).resolves.toBeTruthy();
    expect(generateMetadata().title).toContain("Crowd Sourced");
    vi.stubEnv(REHEARSAL, "");
    turn(true);
    await expect(open()).resolves.toBeTruthy();
  });
});

const privacyPage = async (): Promise<string> => renderToStaticMarkup(createElement((await import("@/app/privacy/page")).default));

describe("the public pages", () => {
  // What each said before the game existed, and D40's line about OpenAI, which was already there.
  const ALREADY = "Crowd Sourced; never your username or account details";
  const pages: Record<string, () => Promise<string>> = {
    rules: async () => renderToStaticMarkup(createElement((await import("@/app/rules/page")).default)),
    support: async () => renderToStaticMarkup(createElement((await import("@/app/support/page")).default)),
    privacy: privacyPage,
    "delete-account": async () => renderToStaticMarkup(createElement((await import("@/app/delete-account/page")).default)),
  };
  const opened = async (
    load: () => Promise<{ default: () => React.ReactNode }>,
    button: string,
    role: "button" | "tab" = "button",
  ): Promise<string> => {
    vi.resetModules();
    const { default: Page } = await load();
    const { container } = render(createElement(Page));
    fireEvent.click(screen.getByRole(role, { name: new RegExp(button) }));
    const text = container.textContent ?? "";
    cleanup();
    return text;
  };
  const faqs = () => opened(() => import("@/app/faqs/page"), "What games are available");
  // /info's games switch is a tab (docs/info-page-redesign-plan.md Phase 4).
  const info = () => opened(() => import("@/app/info/page"), "Bar Trivia & Party Games", "tab");

  it("off, say nothing about it", async () => {
    for (const [name, html] of Object.entries(pages)) {
      expect((await html()).replace(/\s+/g, " ").replace(ALREADY, ""), name).not.toContain("Crowd Sourced");
    }
    expect(await faqs()).not.toContain("Crowd Sourced");
    expect(await info()).not.toContain("Crowd Sourced");
  });

  it("on, say what is true of it", { timeout: 30_000 }, async () => {
    turn(true);
    for (const [name, html] of Object.entries(pages)) {
      expect((await html()).replace(/\s+/g, " ").replace(ALREADY, ""), name).toContain("Crowd Sourced");
    }
    const rules = await pages.rules();
    expect(rules).toContain("does not count toward any prize");
    expect(rules).toContain(`earns ${CROWD_SOURCED_POINTS.finish} points, or ${CROWD_SOURCED_POINTS.win} for each player`);
    expect(rules).toContain(`At most ${CROWD_SOURCED_POINTS.paidGamesPerDay} games a day`);
    expect(await faqs()).toContain(`Two teams of up to ${CROWD_SOURCED_RULES.teamMax} guess`);
    expect(await info()).toContain("Crowd Sourced");
  });
});

describe("what players typed", () => {
  it("is erased by the cron that runs every hour, and the privacy page says within what time", async () => {
    const { crons } = JSON.parse(read("vercel.json")) as { crons: { path: string; schedule: string }[] };
    expect(crons).toContainEqual({ path: "/api/cron/signup-sweep", schedule: "0 * * * *" });
    expect(read("app/api/cron/signup-sweep/route.ts")).toContain("await cleanUpGames()");
    // What was typed must go even with the game turned off.
    expect(read("lib/crowdSourced/server/cleanup.ts")).not.toMatch(/crowdSourced\/flags|isCrowdSourced/);
    turn(true);
    expect(await privacyPage()).toContain("We delete the record of who typed what within two days, unless another player reports it: a report, with what was typed, is kept for 90 days.");
    expect(read("supabase/migrations/20261222164952_crowd_sourced_report_block.sql")).toContain("interval '90 days'");
    expect(read("supabase/migrations/20261201140000_crowd_sourced_new_faces.sql")).toContain("interval '1 day'");
  });
});

// The survey page, /ask and /api/ask (docs/crowd-sourced-plan.md S1), is EXEMPT from the game's switch on purpose: it
// collects the game's answers before launch, under its own switch (CROWD_SURVEY_ENABLED, D96), and never names the game,
// so with the game off it still gives nothing away. tests/crowd-survey-contract.test.ts pins the rest.
describe("the survey page", () => {
  it("follows its own switch, never the game's, and names nothing", async () => {
    for (const file of ["app/ask/layout.tsx", "lib/crowdSourced/server/surveyHttp.ts", "lib/crowdSourced/server/surveyService.ts"]) {
      expect(read(file), file).not.toMatch(/isCrowdSourced(Enabled|Reachable|OpenAt)|NEXT_PUBLIC_CROWD_SOURCED/);
    }
    vi.stubEnv("CROWD_SURVEY_ENABLED", "true");
    const on = (await privacyPage()).replace(/\s+/g, " ");
    expect(on).toContain("Survey page");
    expect(on.replace("Crowd Sourced; never your username or account details", "")).not.toContain("Crowd Sourced");
    vi.stubEnv("CROWD_SURVEY_ENABLED", "");
    expect(await privacyPage()).not.toContain("Survey page");
  });
});
