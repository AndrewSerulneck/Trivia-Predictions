// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createElement, type ReactElement } from "react";
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { signupEntryPath } from "@/lib/selfServeSignup";
import { isTvConnectReturn } from "@/lib/tvConnectShared";

// docs/fire-tv-app-plan.md Phase AZ1 (D40). Amazon rejected the TV app because the Connect QR's sign-in page led to
// paid partner signup. Every page reached from that QR ("TV mode": `?next=` returns to /owner/display/connect) offers
// sign-in, password reset and Connect only. No signup, pricing, billing or home link, and a signed-in partner with no
// venue is told so instead of being sent to signup. The normal sign-in page is unchanged. Since the remote plan's
// Phase 8 the Connect page itself has no sign-in at all (below); the sign-in pages' TV mode stays for old links.
// createElement, not JSX (*.test.ts glob).

const replace = vi.fn();
const push = vi.fn();
// One router object, as in Next: the Connect page's load effect depends on it.
const router = { push, replace, refresh: vi.fn(), back: vi.fn(), prefetch: vi.fn() };

vi.mock("next/navigation", () => ({
  useRouter: () => router,
  usePathname: () => window.location.pathname,
  useSearchParams: () => new URLSearchParams(window.location.search),
}));

const { default: LoginPage } = await import("@/app/owner/login/page");
const { default: ForgotPasswordPage } = await import("@/app/owner/forgot-password/page");
const { default: ConnectPage } = await import("@/app/owner/display/connect/page");

const CONNECT_RETURN = "/owner/display/connect?c=ABCDEF";
const ENCODED_RETURN = encodeURIComponent(CONNECT_RETURN);

type PageProps = { searchParams: Promise<Record<string, string | undefined>> };
type AnyPage = (props: PageProps) => ReactElement | Promise<ReactElement>;

/** Opens `url` and renders the page: an async server page is awaited first, a client page is rendered as is. */
const openPage = async (Page: unknown, url: string) => {
  window.history.replaceState(null, "", url);
  const params = Object.fromEntries(new URL(url, "https://example.invalid").searchParams);
  const page = Page as AnyPage;
  const element =
    page.constructor.name === "AsyncFunction"
      ? await page({ searchParams: Promise.resolve(params) })
      : createElement(page, { searchParams: Promise.resolve(params) });
  render(element);
};

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

const hrefs = () => Array.from(document.querySelectorAll("a")).map((a) => a.getAttribute("href") ?? "");

const FORBIDDEN = (href: string) =>
  href === signupEntryPath() ||
  href.startsWith("/owner/signup") ||
  href.startsWith("/owner/register") ||
  href.startsWith("/owner/billing") ||
  href.startsWith("/owner/dashboard") ||
  href.startsWith("/owner/display?") ||
  href === "/owner/display" ||
  href === "/" ||
  /\/info(\?|#|$)/.test(href) ||
  /^https?:/.test(href);

describe("isTvConnectReturn", () => {
  it("is true only when `next` returns to the TV Connect page", () => {
    expect(isTvConnectReturn(CONNECT_RETURN)).toBe(true);
    expect(isTvConnectReturn("/owner/display/connect")).toBe(true);
    expect(isTvConnectReturn("/owner/display")).toBe(false);
    expect(isTvConnectReturn("/owner/display/connect/x")).toBe(false);
    expect(isTvConnectReturn("/owner/dashboard")).toBe(false);
    expect(isTvConnectReturn("https://evil.example/owner/display/connect")).toBe(false);
    expect(isTvConnectReturn(null)).toBe(false);
    expect(isTvConnectReturn(undefined)).toBe(false);
  });
});

describe("TV mode sign-in pages (Connect QR) offer sign-in only", () => {
  beforeEach(() => {
    replace.mockClear();
    push.mockClear();
  });

  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
    window.history.replaceState(null, "", "/");
  });

  it("login from the Connect QR: no signup, billing or home link; Forgot keeps `next`", async () => {
    await openPage(LoginPage, `/owner/login?next=${ENCODED_RETURN}`);

    expect(hrefs().filter(FORBIDDEN)).toEqual([]);
    expect(screen.queryByText(/create an account/i)).toBeNull();
    expect(screen.queryByText(/subscription|billing|pricing/i)).toBeNull();
    expect(screen.queryByRole("button", { name: /home/i })).toBeNull();
    expect(screen.queryByRole("link", { name: /home/i })).toBeNull();
    expect(screen.getByRole("link", { name: "Forgot your password?" }).getAttribute("href")).toBe(
      `/owner/forgot-password?next=${ENCODED_RETURN}`,
    );
    expect(screen.getByRole("button", { name: "Sign In" })).toBeTruthy();
  });

  it("login reached any other way still offers Create an account", async () => {
    await openPage(LoginPage, "/owner/login");
    const link = screen.getByRole("link", { name: "Create an account" });
    expect(link.getAttribute("href")).toBe(signupEntryPath());
  });

  it("forgot password from the Connect QR: Back to sign in keeps `next`, nothing else leaves the flow", async () => {
    await openPage(ForgotPasswordPage, `/owner/forgot-password?next=${ENCODED_RETURN}`);
    expect(hrefs().filter(FORBIDDEN)).toEqual([]);
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: /back to sign in/i }));
    });
    const targets = [...push.mock.calls, ...replace.mock.calls].map(([href]) => String(href));
    expect(targets).toEqual([`/owner/login?next=${ENCODED_RETURN}`]);
  });
});

// docs/tv-remote-control-plan.md Phase 8 (D22, D25): the Connect page asks no one to sign in. It sends the phone's
// location for the TV's nearby list and says what to do on the TV. Still nothing that leads to signup, pricing, billing
// or a home page (AZ1): no links at all.
describe("the Connect page (any phone, no sign-in)", () => {
  type Geo = { getCurrentPosition: (ok: PositionCallback, fail: PositionErrorCallback) => void };
  const setGeolocation = (geo: Geo | undefined) =>
    Object.defineProperty(window.navigator, "geolocation", { configurable: true, value: geo });
  const located: Geo = {
    getCurrentPosition: (ok) => ok({ coords: { latitude: 40.7128, longitude: -74.006 } } as GeolocationPosition),
  };
  const refused: Geo = {
    getCurrentPosition: (_ok, fail) => fail({ code: 1, message: "denied" } as GeolocationPositionError),
  };

  let fetchMock: ReturnType<typeof vi.fn>;
  const answer = (body: unknown, status = 200) => {
    fetchMock = vi.fn(async () => json(body, status));
    vi.stubGlobal("fetch", fetchMock);
  };
  const posted = () =>
    fetchMock.mock.calls.map(([url, init]) => ({ url: String(url), body: JSON.parse(String((init as RequestInit)?.body ?? "{}")) }));
  const open = async (url = CONNECT_RETURN) => {
    await act(async () => {
      await openPage(ConnectPage, url);
    });
  };
  const result = () => screen.getByTestId("tv-connect-result").textContent;
  const noWayOut = () => {
    expect(hrefs()).toEqual([]);
    expect(screen.queryByText(/sign in|create an account|subscription|billing|pricing/i)).toBeNull();
    expect(screen.queryByRole("button", { name: /home|back|open menu|venue display/i })).toBeNull();
    expect([...replace.mock.calls, ...push.mock.calls]).toEqual([]);
  };

  beforeEach(() => {
    replace.mockClear();
    push.mockClear();
  });

  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
    setGeolocation(undefined);
    window.history.replaceState(null, "", "/");
  });

  it("signed out, sends the location for this code and says to pick on the TV", async () => {
    setGeolocation(located);
    answer({ ok: true, count: 1 });
    await open();
    await waitFor(() => expect(result()).toBe("Pick your venue on the TV."));
    expect(posted()).toEqual([
      { url: "/api/tv-app/pairings/nearby", body: { code: "ABCDEF", latitude: 40.7128, longitude: -74.006 } },
    ]);
    noWayOut();
  });

  it("location refused: tells the TV anyway (no venues) and says to type the code", async () => {
    setGeolocation(refused);
    answer({ ok: true, count: 0 });
    await open();
    await waitFor(() => expect(result()).toBe("Type your code on the TV."));
    expect(posted()).toEqual([{ url: "/api/tv-app/pairings/nearby", body: { code: "ABCDEF" } }]);
    noWayOut();
  });

  it("no venue found nearby: says to type the code", async () => {
    setGeolocation(located);
    answer({ ok: true, count: 0 });
    await open();
    await waitFor(() => expect(result()).toBe("Type your code on the TV."));
  });

  it("an expired code, or no code: says to scan again", async () => {
    setGeolocation(located);
    answer({ ok: false, code: "expired", error: "Scan the TV again." }, 410);
    await open();
    await waitFor(() => expect(result()).toBe("Scan the TV again."));
    cleanup();
    answer({ ok: true, count: 1 });
    await open("/owner/display/connect");
    await waitFor(() => expect(result()).toBe("Scan the TV again."));
    expect(fetchMock).not.toHaveBeenCalled();
    noWayOut();
  });

  // Remote plan CR (F3): the scan limit lasts up to an hour, so Try again can't help.
  it("a rate-limited scan says to type the code, with no Try again", async () => {
    setGeolocation(located);
    answer({ ok: false, code: "rate_limited", error: "Try again in a minute." }, 429);
    await open();
    await waitFor(() => expect(result()).toBe("Type your code on the TV."));
    expect(screen.queryByTestId("tv-connect-retry")).toBeNull();
    noWayOut();
  });

  it("a failure offers Try again, which sends once more", async () => {
    setGeolocation(located);
    answer({ ok: false, code: "unavailable", error: "x" }, 503);
    await open();
    await waitFor(() => expect(result()).toBe("Something went wrong."));
    noWayOut();
    fetchMock.mockImplementation(async () => json({ ok: true, count: 2 }));
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    });
    await waitFor(() => expect(result()).toBe("Pick your venue on the TV."));
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });
});
