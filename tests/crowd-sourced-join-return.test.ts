// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import { createElement } from "react";
import { cleanup, render } from "@testing-library/react";
import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// A lobby QR (or the TV's "Play Crowd Sourced" QR) scanned by a signed-out player ends in the game after sign-in
// (docs/crowd-sourced-tv-display-plan.md Phase 7): proxy.ts → `/?cs=` → the join flow → Venue Home → the game.

const nav = vi.hoisted(() => ({ push: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: nav.push }) }));

import { CrowdSourcedReturnFromUrl } from "@/components/venue/CrowdSourcedReturnFromUrl";
import {
  cleanVenueId,
  crowdSourcedReturnForPath,
  crowdSourcedReturnFrom,
  crowdSourcedReturnTarget,
  crowdSourcedVenueHop,
  withCrowdSourcedReturn,
} from "@/lib/crowdSourced/joinReturn";
import { CROWD_SOURCED_PATH, crowdSourcedStartUrl, lobbyJoinUrl } from "@/lib/crowdSourced/lobby";
import { signInListPath } from "@/lib/pushLanding";
import { proxy } from "@/proxy";

const read = (file: string): string => readFileSync(file, "utf8");

const signedOut = (path: string): string | null => {
  const res = proxy(new NextRequest(new URL(`https://play.hightopchallenge.com${path}`), { headers: { host: "play.hightopchallenge.com" } }));
  const location = res.headers.get("location");
  return location ? new URL(location).pathname + new URL(location).search : null;
};

beforeEach(() => {
  vi.stubEnv("NEXT_PUBLIC_DOMAIN_SPLIT_ENABLED", "");
  vi.stubEnv("NEXT_PUBLIC_CROWD_SOURCED_ENABLED", "true");
  vi.stubEnv("CROWD_SOURCED_REHEARSAL_ENABLED", "");
});
afterEach(() => {
  cleanup();
  vi.unstubAllEnvs();
  nav.push.mockReset();
  window.history.replaceState(null, "", "/");
});

describe("what rides along", () => {
  it("only a valid join code or the start screen, never what was typed", () => {
    expect(crowdSourcedReturnFrom("BCDF")).toBe("BCDF");
    expect(crowdSourcedReturnFrom(" bcdf ")).toBe("BCDF");
    expect(crowdSourcedReturnFrom("play")).toBe("play");
    for (const bad of ["", "ABCD", "BCDFG", "PLAY", "<x>", "https://evil.example", "/owner", null, undefined]) {
      expect(crowdSourcedReturnFrom(bad), String(bad)).toBeNull();
    }
  });

  it("leads only to the game", () => {
    expect(crowdSourcedReturnTarget("cs=play")).toBe(CROWD_SOURCED_PATH);
    expect(crowdSourcedReturnTarget("?cs=BCDF")).toBe("/crowd-sourced?code=BCDF");
    expect(crowdSourcedReturnTarget("entryUser=u&cs=play")).toBe("/crowd-sourced");
    expect(crowdSourcedReturnTarget("cs=//evil.example")).toBeNull();
    expect(crowdSourcedReturnTarget("cs=ABCD")).toBeNull();
    expect(crowdSourcedReturnTarget("")).toBeNull();
  });

  it("is added to a path with or without a query", () => {
    expect(withCrowdSourcedReturn("/venue/v1?entryUser=u", "BCDF")).toBe("/venue/v1?entryUser=u&cs=BCDF");
    expect(withCrowdSourcedReturn("/?v=v1", "play")).toBe("/?v=v1&cs=play");
    expect(withCrowdSourcedReturn("/venue/v1", null)).toBe("/venue/v1");
    expect(withCrowdSourcedReturn("/venue/v1", "nope")).toBe("/venue/v1");
  });

  it("is the game's path and nothing like it", () => {
    const none = new URLSearchParams();
    expect(crowdSourcedReturnForPath("/crowd-sourced", new URLSearchParams("code=bcdf"))).toBe("BCDF");
    expect(crowdSourcedReturnForPath("/crowd-sourced/", none)).toBe("play");
    expect(crowdSourcedReturnForPath("/crowd-sourced", new URLSearchParams("code=<script>"))).toBe("play");
    for (const path of ["/crowd-sourcedx", "/crowd-sourced/night", "/venue/v1", "/x/crowd-sourced"]) {
      expect(crowdSourcedReturnForPath(path, none), path).toBeNull();
    }
  });
});

describe("proxy.ts", () => {
  it("keeps a lobby's code through the sign-in redirect", () => {
    expect(signedOut("/crowd-sourced?code=BCDF")).toBe("/?cs=BCDF");
    expect(signedOut("/crowd-sourced?code=bcdf")).toBe("/?cs=BCDF");
    expect(signedOut("/crowd-sourced")).toBe("/?cs=play");
  });

  it("drops a code that isn't one, never echoing it", () => {
    expect(signedOut("/crowd-sourced?code=%3Cscript%3E")).toBe("/?cs=play");
    expect(signedOut("/crowd-sourced?code=https%3A%2F%2Fevil.example")).toBe("/?cs=play");
  });

  it("carries nothing while the game is switched off, nor from another page", () => {
    vi.stubEnv("NEXT_PUBLIC_CROWD_SOURCED_ENABLED", "");
    expect(signedOut("/crowd-sourced?code=BCDF")).toBe("/");
    vi.stubEnv("CROWD_SOURCED_REHEARSAL_ENABLED", "true");
    expect(signedOut("/crowd-sourced?code=BCDF")).toBe("/?cs=BCDF");
    expect(signedOut("/venue/v1?cs=BCDF")).toBe("/?v=v1");
    expect(signedOut("/redeem-prizes?code=BCDF")).toBe("/");
  });

  it("keeps the bar a TV's QR names, so sign-in opens that bar (CR1.1)", () => {
    expect(signedOut("/crowd-sourced?code=BCDF&v=venue-b")).toBe("/?v=venue-b&cs=BCDF");
    expect(signedOut("/crowd-sourced?v=venue-b")).toBe("/?v=venue-b&cs=play");
    // A bar id that isn't one is dropped; the code still rides.
    expect(signedOut("/crowd-sourced?code=BCDF&v=%2F%2Fevil.example")).toBe("/?cs=BCDF");
    expect(signedOut("/crowd-sourced?code=BCDF&v=")).toBe("/?cs=BCDF");
    vi.stubEnv("NEXT_PUBLIC_CROWD_SOURCED_ENABLED", "");
    expect(signedOut("/crowd-sourced?code=BCDF&v=venue-b")).toBe("/");
  });

  it("still lets a signed-in player straight through (the gate itself is unchanged)", () => {
    const res = proxy(
      new NextRequest(new URL("https://play.hightopchallenge.com/crowd-sourced?code=BCDF"), {
        headers: { host: "play.hightopchallenge.com", cookie: "tp_user_id=u1; tp_venue_id=v1" },
      }),
    );
    expect(res.headers.get("x-middleware-next")).toBe("1");
  });
});

describe("the sign-in page and the join flow", () => {
  it("the page hands the cleaned value to the join flow", () => {
    const page = read("app/page.tsx");
    expect(page).toMatch(/initialCrowdSourcedReturn=\{crowdSourcedReturnFrom\(/);
  });

  it("every way into a bar carries it", () => {
    const flow = read("components/join/JoinFlow.tsx");
    // Each target Venue Home is opened with after signing in.
    const targets = flow.match(/`\/venue\/\$\{encodeURIComponent\([^`]*`/g) ?? [];
    expect(targets.length).toBeGreaterThanOrEqual(4);
    const built = flow.match(/withCrowdSourcedReturn\(/g) ?? [];
    expect(built.length).toBe(targets.length);
  });

  it("Venue Home's redirects to the sign-in list keep it, as they keep ?panel=", () => {
    expect(signInListPath("v1", "?entryUser=u&cs=BCDF")).toBe("/?v=v1&cs=BCDF");
    expect(signInListPath("v1", "?panel=games&cs=play")).toBe("/?v=v1&panel=games&cs=play");
    expect(signInListPath("v1", "?cs=nope")).toBe("/?v=v1");
  });
});

describe("Venue Home", () => {
  it("opens the game once it is ready, from the URL it opened with, and drops ?cs= so Back stays on Venue Home", () => {
    window.history.replaceState(null, "", "/venue/v1?entryUser=u&cs=BCDF&message=m1");
    const view = render(createElement(CrowdSourcedReturnFromUrl, { ready: false }));
    // Venue Home's own entry effect cleans its URL before it is ready.
    window.history.replaceState(null, "", "/venue/v1?message=m1");
    expect(nav.push).not.toHaveBeenCalled();
    view.rerender(createElement(CrowdSourcedReturnFromUrl, { ready: true }));
    expect(nav.push).toHaveBeenCalledTimes(1);
    expect(nav.push).toHaveBeenCalledWith("/crowd-sourced?code=BCDF");
    view.rerender(createElement(CrowdSourcedReturnFromUrl, { ready: true }));
    expect(nav.push).toHaveBeenCalledTimes(1);
  });

  it("drops ?cs= when it is still in the URL", () => {
    window.history.replaceState(null, "", "/venue/v1?cs=play&message=m1");
    render(createElement(CrowdSourcedReturnFromUrl, { ready: true }));
    expect(nav.push).toHaveBeenCalledWith("/crowd-sourced");
    expect(window.location.pathname + window.location.search).toBe("/venue/v1?message=m1");
  });

  it("does nothing without a return", () => {
    window.history.replaceState(null, "", "/venue/v1?cs=ABCD");
    render(createElement(CrowdSourcedReturnFromUrl, { ready: true }));
    cleanup();
    window.history.replaceState(null, "", "/venue/v1");
    render(createElement(CrowdSourcedReturnFromUrl, { ready: true }));
    expect(nav.push).not.toHaveBeenCalled();
  });

  it("is mounted on Venue Home and waits for its content", () => {
    expect(read("components/venue/VenueHubClient.tsx")).toMatch(/<CrowdSourcedReturnFromUrl ready=\{contentReady\} \/>/);
  });
});

// CR1.1 (F1): a player signed in at another bar scans this bar's TV. The QRs name the bar, and the game page sends a
// player whose saved bar is another one through the join flow's bar switch (its location check) first.
describe("the TV's QRs name the bar", () => {
  it("a lobby's QR carries its code and its bar", () => {
    expect(lobbyJoinUrl("BCDF", "venue-b")).toBe("https://play.hightopchallenge.com/crowd-sourced?code=BCDF&v=venue-b");
    expect(lobbyJoinUrl("BCDF")).toBe("https://play.hightopchallenge.com/crowd-sourced?code=BCDF");
    expect(lobbyJoinUrl("BCDF", "bad/id")).toBe("https://play.hightopchallenge.com/crowd-sourced?code=BCDF");
  });

  it("the start QR carries the bar", () => {
    expect(crowdSourcedStartUrl("venue-b")).toBe("https://play.hightopchallenge.com/crowd-sourced?v=venue-b");
    expect(crowdSourcedStartUrl(null)).toBe("https://play.hightopchallenge.com/crowd-sourced");
  });

  it("the TV lobby, the idle slide and Run it back all pass the bar", () => {
    expect(read("components/venue-screen/crowdSourced/TvCsLobby.tsx")).toMatch(/lobbyJoinUrl\(tv\.joinCode, venueId\)/);
    expect(read("components/venue-screen/crowdSourced/TvCsRematch.tsx")).toMatch(/crowdSourcedStartUrl\(venueId\)/);
    expect(read("components/venue-screen/TvCrowdSourcedSlide.tsx")).toMatch(/crowdSourcedStartUrl\(venueId\)/);
    const screen = read("components/venue-screen/CrowdSourcedTvScreen.tsx");
    expect(screen).toMatch(/<TvCsLobby tv=\{tv\} venueId=\{state\.venue\.id\} \/>/);
    expect(screen).toMatch(/<TvCsRematch tv=\{tv\} venueId=\{state\.venue\.id\} \/>/);
    expect(read("components/venue-screen/TvCarousel.tsx")).toMatch(/<TvCrowdSourcedSlide venueId=\{state\.venue\.id\} \/>/);
    // No QR on the TV opens the game without naming the bar.
    for (const file of ["components/venue-screen/crowdSourced/TvCsRematch.tsx", "components/venue-screen/TvCrowdSourcedSlide.tsx"]) {
      expect(read(file), file).not.toMatch(/\$\{JOIN_QR_URL\}\$\{CROWD_SOURCED_PATH\}/);
    }
  });

  it("a bar id is the shape a venue id has, nothing else", () => {
    expect(cleanVenueId(" venue-b ")).toBe("venue-b");
    expect(cleanVenueId("brunswick_grove-2")).toBe("brunswick_grove-2");
    for (const bad of ["", "a/b", "//evil.example", "v b", "<x>", "a".repeat(65), null, undefined]) {
      expect(cleanVenueId(bad), String(bad)).toBeNull();
    }
  });

  it("a scan for another bar goes through the bar switch, with its code", () => {
    expect(crowdSourcedVenueHop({ currentVenueId: "venue-a", v: "venue-b", code: "bcdf" })).toBe("/?v=venue-b&cs=BCDF");
    expect(crowdSourcedVenueHop({ currentVenueId: "venue-a", v: "venue-b", code: null })).toBe("/?v=venue-b&cs=play");
    // A code that isn't one opens the game's start screen there.
    expect(crowdSourcedVenueHop({ currentVenueId: "venue-a", v: "venue-b", code: "ABCD" })).toBe("/?v=venue-b&cs=play");
    // No saved bar on this phone: the join flow still opens the scanned one.
    expect(crowdSourcedVenueHop({ currentVenueId: null, v: "venue-b", code: "BCDF" })).toBe("/?v=venue-b&cs=BCDF");
  });

  it("stays put at the player's own bar, or when the bar isn't named or isn't one", () => {
    expect(crowdSourcedVenueHop({ currentVenueId: "venue-b", v: "venue-b", code: "BCDF" })).toBeNull();
    expect(crowdSourcedVenueHop({ currentVenueId: " venue-b ", v: "venue-b", code: "BCDF" })).toBeNull();
    expect(crowdSourcedVenueHop({ currentVenueId: "venue-a", v: null, code: "BCDF" })).toBeNull();
    expect(crowdSourcedVenueHop({ currentVenueId: "venue-a", v: "", code: "BCDF" })).toBeNull();
    expect(crowdSourcedVenueHop({ currentVenueId: "venue-a", v: "//evil.example", code: "BCDF" })).toBeNull();
  });

  it("the game page reads the bar and hops before anything else, replacing itself so Back can't loop", () => {
    expect(read("app/crowd-sourced/page.tsx")).toMatch(/initialVenueId=\{cleanVenueId\(/);
    const page = read("components/crowd-sourced/CrowdSourced.tsx");
    expect(page).toMatch(/crowdSourcedVenueHop\(\{ currentVenueId: venueId, v: initialVenueId, code: initialCode \}\)/);
    expect(page).toMatch(/window\.location\.replace\(hop\)/);
    expect(page).not.toMatch(/window\.location\.assign/);
  });

  it("the app's own scanner on the start screen hops the same way", () => {
    const screen = read("components/crowd-sourced/ScanLobbyRow.tsx");
    expect(screen).toMatch(/crowdSourcedVenueHop\(\{ currentVenueId: getVenueId\(\), v: outcome\.venueId, code: outcome\.code \}\)/);
  });
});
