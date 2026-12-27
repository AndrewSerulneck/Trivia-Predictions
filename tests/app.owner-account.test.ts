// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createElement, type ReactNode } from "react";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";

// Partner Dashboard cleanup Phase 4 (docs/partner-dashboard-cleanup-plan.md): Account Settings is a short
// list, one row open at a time, with the TV code and Game sounds inside. Fetch is mocked (dev shares the
// live database). createElement, not JSX (*.test.ts glob).

const push = vi.fn();
vi.mock("next/navigation", () => {
  const router = { push: (path: string) => push(path), replace: vi.fn() };
  return { useRouter: () => router };
});
vi.mock("@/components/owner/OwnerShell", () => ({
  OwnerShell: ({ children, backTo }: { children: ReactNode; backTo?: { href: string } }) =>
    createElement("main", { "data-back": backTo?.href }, children),
}));

const { ownerAuthRecoveryPath } = await import("@/lib/ownerAuthCodes");
const { default: OwnerAccountPage } = await import("@/app/owner/account/page");

const OWNER = { id: "owner-1", name: "Sam", email: "sam@coppertap.example", alertEmails: true };
const TAP = { id: "venue-1", name: "The Copper Tap", displayCode: "K7QM", screenSound: false };
const HARBOR = { id: "venue-2", name: "Harbor House", displayCode: "P3XD", screenSound: true };

type Call = { url: string; method: string; body: unknown };
let calls: Call[] = [];
let venues = [TAP];
let replies: Record<string, { status: number; body: unknown }> = {};

const stubFetch = () =>
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string, init?: RequestInit) => {
      const method = init?.method ?? "GET";
      calls.push({ url, method, body: init?.body ? JSON.parse(String(init.body)) : undefined });
      const reply =
        replies[`${method} ${url}`] ??
        (url.startsWith("/api/owner/venues?") ? { status: 200, body: { ok: true, venues } } : { status: 200, body: { ok: true, owner: OWNER } });
      return new Response(JSON.stringify(reply.body), { status: reply.status });
    })
  );

const open = async (search = "") => {
  window.history.replaceState(null, "", `/owner/account${search}`);
  const view = render(createElement(OwnerAccountPage));
  await screen.findByText(OWNER.email);
  return view;
};

const row = (name: RegExp) => screen.getByRole("button", { name });
const type = (label: string, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } });
const save = () => fireEvent.click(screen.getByRole("button", { name: "Save" }));
const change = (what: "email" | "password") => fireEvent.click(screen.getByRole("button", { name: `Change ${what}` }));
const sent = (method: string) => calls.filter((call) => call.method === method);

beforeEach(() => {
  calls = [];
  venues = [TAP];
  replies = {};
  push.mockClear();
  stubFetch();
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe("Your brand (docs/instagram-growth-plan.md Phase B1)", () => {
  const brandCalls = () => calls.map((call) => call.url).filter((url) => url.startsWith("/api/owner/venues"));

  it("loads only when opened, with the Instagram name; one venue has no picker", async () => {
    replies["GET /api/owner/venues"] = { status: 200, body: { ok: true, venues: [TAP] } };
    replies["GET /api/owner/venues/brand?venueId=venue-1"] = { status: 200, body: { ok: true, brand: { logo: null, photos: [], color: null } } };
    replies["GET /api/owner/venues/share-details?venueId=venue-1"] = {
      status: 200,
      body: { ok: true, details: { instagramHandle: "coppertap", showName: true, showAddress: true, showInstagram: true } },
    };
    await open();
    expect(brandCalls()).toEqual([]);
    fireEvent.click(row(/^Your brand/));
    expect(await screen.findByRole("button", { name: "Add logo" })).toBeTruthy();
    await waitFor(() => expect((screen.getByLabelText("Instagram") as HTMLInputElement).value).toBe("@coppertap"));
    expect(screen.queryByRole("button", { name: "Select venue" })).toBeNull();
  });

  it("two venues: the picked one's brand shows", async () => {
    replies["GET /api/owner/venues"] = { status: 200, body: { ok: true, venues: [TAP, HARBOR] } };
    for (const id of ["venue-1", "venue-2"]) {
      const photos = id === "venue-2" ? [{ path: "p", url: "https://files.test/harbor.jpg" }] : [];
      replies[`GET /api/owner/venues/brand?venueId=${id}`] = { status: 200, body: { ok: true, brand: { logo: null, photos, color: null } } };
    }
    await open("?open=brand");
    fireEvent.click(await screen.findByRole("button", { name: "Select venue" }));
    fireEvent.click(await screen.findByRole("option", { name: HARBOR.name }));
    expect(await screen.findByAltText("Photo 1")).toBeTruthy();
  });
});

describe("Account Settings list", () => {
  it("starts closed, shows the email, and doesn't load the TVs", async () => {
    await open();
    for (const name of [/^Email(?! me)/, /^Password/, /^TVs/]) expect(row(name).getAttribute("aria-expanded")).toBe("false");
    expect(document.querySelectorAll("input")).toHaveLength(0);
    expect(calls.map((call) => call.url)).toEqual(["/api/owner/account"]);
    expect(screen.getByRole("link", { name: "Venue Location" }).getAttribute("href")).toBe("/owner/venue-location");
    expect(screen.getByRole("main").getAttribute("data-back")).toBe("/owner/dashboard");
  });

  it("opens one row at a time", async () => {
    await open();
    fireEvent.click(row(/^Email(?! me)/));
    expect(screen.getByRole("button", { name: "Change email" })).toBeTruthy();
    fireEvent.click(row(/^Password/));
    expect(screen.queryByRole("button", { name: "Change email" })).toBeNull();
    expect(screen.getByRole("button", { name: "Change password" })).toBeTruthy();
    expect(row(/^Email(?! me)/).getAttribute("aria-expanded")).toBe("false");
  });

  // Andrew, 2026-12-26: opening a row isn't asking to change anything.
  it("Email and Password show no fields until their button is tapped", async () => {
    await open();
    fireEvent.click(row(/^Email(?! me)/));
    expect(document.querySelectorAll("input")).toHaveLength(0);
    change("email");
    expect(screen.getByLabelText("New email")).toBeTruthy();
    fireEvent.click(row(/^Password/));
    expect(document.querySelectorAll("input")).toHaveLength(0);
    expect(screen.queryByRole("button", { name: "Email me a reset link" })).toBeNull();
    change("password");
    expect(screen.getByLabelText("Confirm new password")).toBeTruthy();
  });

  it("says Add email when the account has none", async () => {
    replies["GET /api/owner/account"] = { status: 200, body: { ok: true, owner: { ...OWNER, email: "" } } };
    window.history.replaceState(null, "", "/owner/account?open=email");
    render(createElement(OwnerAccountPage));
    expect(await screen.findByRole("button", { name: "Add email" })).toBeTruthy();
  });

  it("closing a row clears what was typed and the message", async () => {
    await open();
    fireEvent.click(row(/^Password/));
    change("password");
    type("Current password", "old-secret");
    type("New password", "short");
    save();
    expect(screen.getByText("Password must be at least 8 characters.")).toBeTruthy();

    fireEvent.click(row(/^Password/));
    fireEvent.click(row(/^Password/));
    expect(screen.queryByText("Password must be at least 8 characters.")).toBeNull();
    change("password");
    expect((screen.getByLabelText("Current password") as HTMLInputElement).value).toBe("");
    expect((screen.getByLabelText("New password") as HTMLInputElement).value).toBe("");
    expect(screen.queryByText("Password must be at least 8 characters.")).toBeNull();
  });

  it.each([
    ["?open=email", /^Email(?! me)/],
    ["?open=password", /^Password/],
    ["?open=tvs", /^TVs/],
  ])("%s opens that row", async (search, name) => {
    await open(search);
    expect(row(name).getAttribute("aria-expanded")).toBe("true");
  });

  it("ignores an unknown ?open", async () => {
    await open("?open=billing");
    expect(document.querySelector('[aria-expanded="true"]')).toBeNull();
  });
});

describe("Account Settings: signed out", () => {
  const arrive = async (search: string, code: string) => {
    replies["GET /api/owner/account"] = { status: 401, body: { error: "Unauthorized", code } };
    window.history.replaceState(null, "", `/owner/account${search}`);
    render(createElement(OwnerAccountPage));
    await waitFor(() => expect(push).toHaveBeenCalled());
  };

  // The old /owner/display links in sent emails land here; signing in must still reach the TVs row.
  it("comes back to the row a link asked for", async () => {
    await arrive("?open=tvs", "no_session");
    expect(push).toHaveBeenCalledWith(`/owner/login?next=${encodeURIComponent("/owner/account?open=tvs")}`);
  });

  it("goes to plain sign-in without one", async () => {
    await arrive("", "no_session");
    expect(push).toHaveBeenCalledWith("/owner/login");
  });

  it("still sends an account with no venue to signup", async () => {
    await arrive("?open=tvs", "no_venue");
    expect(push).toHaveBeenCalledWith(ownerAuthRecoveryPath("no_venue"));
  });
});

describe("Account Settings: Email", () => {
  it("keeps the validation messages and sends nothing until both fields are good", async () => {
    await open("?open=email");
    change("email");
    save();
    expect(screen.getByText("Enter a valid email address.")).toBeTruthy();
    type("New email", "new@coppertap.example");
    save();
    expect(screen.getByText("Enter your current password to change your email.")).toBeTruthy();
    expect(sent("PATCH")).toEqual([]);
  });

  it("saves and shows the new address on the row", async () => {
    replies["PATCH /api/owner/account/email"] = { status: 200, body: { ok: true, owner: { ...OWNER, email: "new@coppertap.example" } } };
    await open("?open=email");
    change("email");
    type("New email", " New@CopperTap.example ");
    type("Current password", "old-secret");
    save();
    await screen.findByText("Saved.");
    expect(sent("PATCH")[0].body).toEqual({ email: "new@coppertap.example", currentPassword: "old-secret" });
    expect(row(/^Email(?! me)/).textContent).toContain("new@coppertap.example");
    expect(document.querySelectorAll("input")).toHaveLength(0);
    change("email");
    expect(screen.queryByText("Saved.")).toBeNull();
    expect((screen.getByLabelText("Current password") as HTMLInputElement).value).toBe("");
  });

  // A wrong password is a 401 too; it used to throw the partner out to sign-in.
  it("a wrong password says so and stays on the page", async () => {
    replies["PATCH /api/owner/account/email"] = { status: 401, body: { ok: false, error: "Current password is incorrect." } };
    await open("?open=email");
    change("email");
    type("New email", "new@coppertap.example");
    type("Current password", "wrong");
    save();
    await screen.findByText("Current password is incorrect.");
    expect(push).not.toHaveBeenCalled();
  });

  it("an ended session still goes to sign-in", async () => {
    replies["PATCH /api/owner/account/email"] = { status: 401, body: { error: "Unauthorized", code: "no_session" } };
    await open("?open=email");
    change("email");
    type("New email", "new@coppertap.example");
    type("Current password", "old-secret");
    save();
    await waitFor(() => expect(push).toHaveBeenCalledWith("/owner/login"));
  });
});

describe("Account Settings: Password", () => {
  const fill = (next: string, confirm: string) => {
    type("Current password", "old-secret");
    type("New password", next);
    type("Confirm new password", confirm);
    save();
  };

  it("keeps the validation messages", async () => {
    await open("?open=password");
    change("password");
    save();
    expect(screen.getByText("Enter your current password to change your password.")).toBeTruthy();
    fill("new-secret-1", "new-secret-2");
    expect(screen.getByText("Passwords do not match.")).toBeTruthy();
    expect(sent("PATCH")).toEqual([]);
  });

  it("saves and empties the fields", async () => {
    await open("?open=password");
    change("password");
    fill("new-secret-1", "new-secret-1");
    await screen.findByText("Saved.");
    expect(sent("PATCH")[0].body).toEqual({ currentPassword: "old-secret", newPassword: "new-secret-1" });
    expect(document.querySelectorAll("input")).toHaveLength(0);
    change("password");
    expect((screen.getByLabelText("New password") as HTMLInputElement).value).toBe("");
  });

  it("a wrong password says so and stays on the page", async () => {
    replies["PATCH /api/owner/account/password"] = { status: 401, body: { ok: false, error: "Current password is incorrect." } };
    await open("?open=password");
    change("password");
    fill("new-secret-1", "new-secret-1");
    await screen.findByText("Current password is incorrect.");
    expect(push).not.toHaveBeenCalled();
  });

  it("emails a reset link", async () => {
    await open("?open=password");
    change("password");
    fireEvent.click(screen.getByRole("button", { name: "Email me a reset link" }));
    await screen.findByText("Password reset email sent. Check your inbox.");
    expect(sent("POST")[0].url).toBe("/api/owner/account/password-reset-email");
  });
});

describe("Account Settings: Alert emails", () => {
  const toggle = () => screen.getByRole("switch", { name: "Alert emails" });
  const on = () => toggle().getAttribute("aria-checked");

  it("turns off and on with one tap", async () => {
    await open();
    expect(on()).toBe("true");
    fireEvent.click(toggle());
    await waitFor(() => expect((toggle() as HTMLButtonElement).disabled).toBe(false));
    expect(sent("PATCH")).toMatchObject([{ url: "/api/owner/account/alerts", body: { on: false } }]);
    expect(on()).toBe("false");
  });

  it("goes back if the save fails", async () => {
    replies["PATCH /api/owner/account/alerts"] = { status: 500, body: { ok: false } };
    await open();
    fireEvent.click(toggle());
    await screen.findByText("Couldn't save. Try again.");
    expect(on()).toBe("true");
  });

  it("stays as it was when the email address is changed", async () => {
    replies["GET /api/owner/account"] = { status: 200, body: { ok: true, owner: { ...OWNER, alertEmails: false } } };
    replies["PATCH /api/owner/account/email"] = { status: 200, body: { ok: true, owner: { id: "owner-1", name: "Sam", email: "new@coppertap.example" } } };
    await open("?open=email");
    change("email");
    type("New email", "new@coppertap.example");
    type("Current password", "old-secret");
    save();
    await screen.findByText("Saved.");
    expect(on()).toBe("false");
  });

  // "Turn off alert emails" at the bottom of each alert email.
  it("the email's link comes back here after signing in", async () => {
    replies["GET /api/owner/account"] = { status: 401, body: { error: "Unauthorized", code: "no_session" } };
    window.history.replaceState(null, "", "/owner/account?open=alerts");
    render(createElement(OwnerAccountPage));
    await waitFor(() => expect(push).toHaveBeenCalledWith(`/owner/login?next=${encodeURIComponent("/owner/account?open=alerts")}`));
  });
});

describe("Account Settings: TVs", () => {
  const openTvs = async () => {
    await open("?open=tvs");
    await screen.findByText("K7QM");
  };

  // The app goes on the TV's Fire TV Stick, never on the phone this page is open on (Andrew, 2026-12-26).
  it("has no link to the Fire TV app", async () => {
    await openTvs();
    expect(screen.getAllByRole("link").map((link) => link.textContent)).toEqual(["Venue Location"]);
  });

  it("one venue: code, short address and Copy, without the venue name", async () => {
    const writeText = vi.fn(async () => undefined);
    vi.stubGlobal("navigator", { ...window.navigator, clipboard: { writeText } });
    await openTvs();
    expect(screen.getByText("K7QM")).toBeTruthy();
    expect(screen.queryByText("The Copper Tap")).toBeNull();
    expect(screen.getByText("/tv/K7QM").parentElement?.textContent).toMatch(/^[a-z0-9.-]+\/tv\/K7QM$/);
    fireEvent.click(screen.getByRole("button", { name: "Copy" }));
    await screen.findByText("Copied");
    expect(writeText).toHaveBeenCalledWith(expect.stringMatching(/\/tv\/K7QM$/));
  });

  it("two venues: each is named", async () => {
    venues = [TAP, HARBOR];
    await openTvs();
    expect(screen.getByText("The Copper Tap")).toBeTruthy();
    expect(screen.getByText("Harbor House")).toBeTruthy();
    expect(screen.getByText("P3XD")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Copy TV address for Harbor House" })).toBeTruthy();
  });

  it("Game sounds is absent while Crowd Sourced is off", async () => {
    vi.stubEnv("NEXT_PUBLIC_CROWD_SOURCED_ENABLED", "");
    await openTvs();
    expect(screen.queryByRole("switch", { name: "Game sounds" })).toBeNull();
  });

  it("Game sounds saves", async () => {
    vi.stubEnv("NEXT_PUBLIC_CROWD_SOURCED_ENABLED", "true");
    await openTvs();
    const toggle = screen.getByRole("switch", { name: "Game sounds" });
    expect(toggle.getAttribute("aria-checked")).toBe("false");
    fireEvent.click(toggle);
    await waitFor(() => expect(sent("PATCH")).toHaveLength(1));
    expect(sent("PATCH")[0]).toMatchObject({ url: "/api/owner/venues/sound", body: { venueId: "venue-1", on: true } });
    expect(toggle.getAttribute("aria-checked")).toBe("true");
  });

  it("Game sounds goes back if the save fails", async () => {
    vi.stubEnv("NEXT_PUBLIC_CROWD_SOURCED_ENABLED", "true");
    replies["PATCH /api/owner/venues/sound"] = { status: 500, body: { ok: false } };
    await openTvs();
    fireEvent.click(screen.getByRole("switch", { name: "Game sounds" }));
    await screen.findByText("Couldn't save. Try again.");
    expect(screen.getByRole("switch", { name: "Game sounds" }).getAttribute("aria-checked")).toBe("false");
  });

  it("a failed load offers Try again, not 'No venue'", async () => {
    replies["GET /api/owner/venues?with=displayCode"] = { status: 500, body: { ok: false } };
    await open("?open=tvs");
    await screen.findByText("Couldn't load your TVs.");
    expect(screen.queryByText("No venue found for this account.")).toBeNull();
    delete replies["GET /api/owner/venues?with=displayCode"];
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    await screen.findByText("K7QM");
  });
});
