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
  crowdSourcedReturnForPath,
  crowdSourcedReturnFrom,
  crowdSourcedReturnTarget,
  withCrowdSourcedReturn,
} from "@/lib/crowdSourced/joinReturn";
import { CROWD_SOURCED_PATH } from "@/lib/crowdSourced/lobby";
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
