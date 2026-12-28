import { readFileSync } from "node:fs";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { readSignupSource, signupHandoffPath, takeSignupHandoff } from "@/components/signup/signupDraft";
import { inAppBrowserOf, openInBrowserHref } from "@/lib/inAppBrowser";
import { NO_ANSWER_MS, requestPosition } from "@/lib/positionRequest";
import { BLANK_SIGNUP_DRAFT, type SignupDraft } from "@/lib/selfServeSignup";
import { SIGNUP_SOURCES, parseSignupSource } from "@/lib/signupSource";

/** Signing up inside Instagram's browser (docs/instagram-growth-plan.md, Phase D1). */

const UA = {
  instagramIos:
    "Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 Instagram 389.0.0.35.71 (iPhone15,2; iOS 18_5; en_US; en; scale=3.00; 1179x2556; 0)",
  instagramAndroid:
    "Mozilla/5.0 (Linux; Android 15; Pixel 8 Build/AP4A; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/131.0.0.0 Mobile Safari/537.36 Instagram 389.0.0.42.83 Android (35/15; 420dpi; 1080x2205; Google/google; Pixel 8; shiba; shiba; en_US; 0)",
  threadsIos: "Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 Barcelona 380.0.0.1 (iPhone15,2; iOS 18_5)",
  facebookIos: "Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/22F76 [FBAN/FBIOS;FBAV/510.0.0.1;FBDV/iPhone15,2]",
  safari: "Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Mobile/15E148 Safari/604.1",
  chrome: "Mozilla/5.0 (Linux; Android 15) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36",
  ourApp: "Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 HightopChallengeApp/2.0.3 (ios)",
};

const DRAFT: SignupDraft = {
  ...BLANK_SIGNUP_DRAFT,
  businessType: "bar_restaurant",
  name: "Zoë O’Brien 🍺",
  email: "zoe+bar@example.com",
  password: "correct-horse",
  venueName: "Zoë’s Café & Bar",
  street: "12 Main St #4",
  city: "Denver",
  state: "CO",
  zipCode: "80202",
  latitude: 39.7392,
  longitude: -104.9903,
  radius: 100,
};

/** A tab at `url`, with its own storage. */
const openTab = (url: string) => {
  const store = new Map<string, string>();
  const at = new URL(url);
  const location = { pathname: at.pathname, search: at.search, hash: at.hash };
  vi.stubGlobal("window", {
    location,
    history: {
      state: { kept: true },
      replaceState: (_state: unknown, _title: string, next: string) => {
        const moved = new URL(next, url);
        Object.assign(location, { pathname: moved.pathname, search: moved.search, hash: moved.hash });
      },
    },
    sessionStorage: { getItem: (key: string) => store.get(key) ?? null, setItem: (key: string, value: string) => void store.set(key, value) },
  });
  return location;
};

afterEach(() => vi.unstubAllGlobals());

describe("which browser", () => {
  it("recognises the apps' own browsers, and nothing else", () => {
    expect(inAppBrowserOf(UA.instagramIos)).toBe("instagram");
    expect(inAppBrowserOf(UA.instagramAndroid)).toBe("instagram");
    expect(inAppBrowserOf(UA.threadsIos)).toBe("threads");
    expect(inAppBrowserOf(UA.facebookIos)).toBe("facebook");
    for (const ua of [UA.safari, UA.chrome, UA.ourApp, "", null, undefined]) expect(inAppBrowserOf(ua)).toBeNull();
  });
});

describe("the link out", () => {
  const url = "https://hightopchallenge.com/owner/signup?ref=instagram#d=abc-_1";

  it("carries the whole address on every phone", () => {
    expect(openInBrowserHref(url, UA.instagramIos)).toBe(`instagram://extbrowser/?url=${encodeURIComponent(url)}`);
    expect(openInBrowserHref(url, UA.threadsIos)).toBe(`barcelona://extbrowser/?url=${encodeURIComponent(url)}`);
    expect(openInBrowserHref(url, UA.facebookIos)).toBe(`x-safari-${url}`);
    const android = openInBrowserHref(url, UA.instagramAndroid) ?? "";
    // Android splits at the last "#".
    expect(android.slice(0, android.lastIndexOf("#"))).toBe("intent://hightopchallenge.com/owner/signup?ref=instagram#d=abc-_1");
    expect(android.slice(android.lastIndexOf("#"))).toMatch(/^#Intent;scheme=https;.*package=com\.android\.chrome;end$/);
  });

  it("is only offered in those browsers, and only for https", () => {
    expect(openInBrowserHref(url, UA.safari)).toBeNull();
    expect(openInBrowserHref("http://localhost:3000/owner/signup", UA.instagramIos)).toBeNull();
  });
});

describe("keeping what they typed", () => {
  it("brings back every answer except the password, and cleans the address", () => {
    const path = signupHandoffPath(DRAFT, "instagram");
    expect(path.startsWith("/owner/signup?ref=instagram#d=")).toBe(true);
    const location = openTab(`https://hightopchallenge.com${path}`);
    expect(takeSignupHandoff()).toEqual({ ...DRAFT, password: "" });
    expect(location.hash).toBe("");
    expect(location.search).toBe("?ref=instagram");
    expect(takeSignupHandoff()).toBeNull();
  });

  it("never puts the password in the link", () => {
    const encoded = signupHandoffPath(DRAFT, null).split("#d=")[1] ?? "";
    const json = Buffer.from(encoded, "base64url").toString("utf8");
    expect(json).toContain("zoe+bar@example.com");
    expect(json).not.toContain("correct-horse");
    expect(json).not.toContain("password");
  });

  it("has nothing to carry when nothing is typed", () => {
    expect(signupHandoffPath(BLANK_SIGNUP_DRAFT, null)).toBe("/owner/signup");
  });

  it("ignores a broken, oversized or tampered link, and still cleans the address", () => {
    const encode = (value: unknown) => Buffer.from(JSON.stringify(value)).toString("base64url");
    for (const bad of ["%%%", encode("text"), encode(null), "A".repeat(7000)]) {
      const location = openTab(`https://hightopchallenge.com/owner/signup#d=${bad}`);
      expect(takeSignupHandoff()).toBeNull();
      expect(location.hash).toBe("");
    }
    openTab(`https://hightopchallenge.com/owner/signup#d=${encode({ name: 5, latitude: "x", radius: 90000, businessType: "nope", password: "planted" })}`);
    expect(takeSignupHandoff()).toEqual({ ...BLANK_SIGNUP_DRAFT, radius: 200 });
  });
});

describe("where they came from", () => {
  it("reads ?ref=, remembers it for this tab, and ignores anything not on the list", () => {
    const location = openTab("https://hightopchallenge.com/owner/signup?ref=Instagram");
    expect(readSignupSource()).toBe("instagram");
    location.search = "";
    expect(readSignupSource()).toBe("instagram");
    openTab("https://hightopchallenge.com/owner/signup?ref=tiktok");
    expect(readSignupSource()).toBeNull();
  });

  it("matches the database's list", () => {
    const sql = readFileSync("supabase/migrations/20261228040000_venue_signup_source.sql", "utf8");
    const list = /signup_source in \(([^)]*)\)/.exec(sql)?.[1].split(",").map((one) => one.trim().replace(/'/g, ""));
    expect(list).toEqual([...SIGNUP_SOURCES]);
    expect(parseSignupSource(null)).toBeNull();
  });
});

describe("asking for the location", () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());
  const spot = { coords: { latitude: 1, longitude: 2, accuracy: 5 } } as GeolocationPosition;

  it("gives up when the browser never answers, and still takes a late answer", () => {
    const answer: { ok?: PositionCallback; no?: PositionErrorCallback } = {};
    const geolocation = {
      getCurrentPosition: (ok: PositionCallback, no?: PositionErrorCallback | null) => {
        answer.ok = ok;
        answer.no = no ?? undefined;
      },
    };
    const [ok, no] = [vi.fn(), vi.fn()];
    requestPosition(geolocation, ok, no, {});
    vi.advanceTimersByTime(NO_ANSWER_MS);
    expect(no).toHaveBeenCalledTimes(1);
    expect(no.mock.calls[0]?.[0]).toMatchObject({ code: 3 });
    answer.no?.({ code: 1 } as GeolocationPositionError);
    expect(no).toHaveBeenCalledTimes(1);
    answer.ok?.(spot);
    expect(ok).toHaveBeenCalledWith(spot);
  });

  it("stays quiet once there is an answer", () => {
    const [ok, no] = [vi.fn(), vi.fn()];
    requestPosition({ getCurrentPosition: (done) => done(spot) }, ok, no, {});
    vi.advanceTimersByTime(NO_ANSWER_MS * 2);
    expect(ok).toHaveBeenCalledTimes(1);
    expect(no).not.toHaveBeenCalled();
  });
});
