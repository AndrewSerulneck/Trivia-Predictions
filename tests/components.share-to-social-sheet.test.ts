// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createElement } from "react";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import type { UseOwnerSheetResult } from "@/lib/useOwnerSheet";
import type { OwnerCompetition } from "@/lib/ownerRewardDisplay";
import type { OwnerSchedule } from "@/types";

// Share to social sheet (docs/instagram-growth-plan.md Phase B4). The pictures are drawn by a canvas the test DOM doesn't
// have, so the renderer is mocked; everything the partner reads and picks is real. createElement, not JSX (*.test.ts glob).

type Post = {
  format: string;
  style: string;
  subject: { design: string; title: string[]; prizes?: { headline: string }[] };
  bar: { name: string; address: string | null; handle: string | null };
  color: string | null;
  logoUrl: string | null;
  photos: { id: string; own: boolean }[];
};

const renderPost = vi.fn(async (post: unknown) => {
  void post;
  return { blob: new Blob(["jpeg"], { type: "image/jpeg" }), photo: null, missing: false };
});
vi.mock("@/lib/promo/posts/postRender", () => ({ renderPost: (post: unknown) => renderPost(post) }));

// So does shrinking an added photo.
vi.mock("@/lib/venueBrandImage", () => ({
  shrinkBrandPicture: async () => ({ blob: new Blob(["jpeg"], { type: "image/jpeg" }), type: "image/jpeg" }),
  logoColor: async () => null,
}));

// The Reel (Phase 2) needs WebCodecs + Web Audio, which the test DOM doesn't have: mocked too.
const canMakeReel = vi.fn(async () => false);
vi.mock("@/lib/promo/promoReelSupport", () => ({ canMakeReel: () => canMakeReel() }));
const prepareReel = vi.fn(async (input: unknown) => ({ input, plan: { durationS: 15 }, draw: vi.fn(), mix: vi.fn() }));
const encodeReel = vi.fn(async (_scene: unknown, options?: { onProgress?: (fraction: number) => void }) => {
  options?.onProgress?.(0.5);
  return new Blob(["mp4"], { type: "video/mp4" });
});
vi.mock("@/lib/promo/promoReelRender", () => ({
  prepareReel: (input: unknown) => prepareReel(input),
  encodeReel: (scene: unknown, options?: { onProgress?: (fraction: number) => void }) => encodeReel(scene, options),
  playReelPreview: vi.fn(async () => () => undefined),
}));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), refresh: vi.fn(), back: vi.fn(), prefetch: vi.fn() }),
  usePathname: () => "/owner/dashboard",
  useSearchParams: () => new URLSearchParams("sheet=social"),
}));

const { ShareToSocialSheet } = await import("@/components/owner/social/ShareToSocialSheet");

const nav = (sheet: string | null): UseOwnerSheetResult =>
  ({
    sheet,
    step: null,
    displayStepFor: () => null,
    openSheet: vi.fn(),
    goToStep: vi.fn(),
    correctStep: vi.fn(),
    goBack: vi.fn(),
    closeSheet: vi.fn(),
  }) as unknown as UseOwnerSheetResult;

const schedule: OwnerSchedule = {
  id: "s1",
  venueId: "v1",
  title: "Thursday Trivia",
  startTime: "2026-11-06T01:00:00.000Z",
  endTime: "2026-11-06T03:00:00.000Z",
  timezone: "America/New_York",
  recurringType: "weekly",
  recurringDays: ["thu"],
  windowMinutes: 120,
  isActive: true,
  createdAt: "2026-10-01T00:00:00.000Z",
  updatedAt: "2026-10-01T00:00:00.000Z",
  gameType: "live_trivia",
};

const giftCard = {
  id: "p1",
  isActive: true,
  winnerUserId: null,
  rewardDefinitionId: "live_trivia_challenge",
  winCondition: "game_winner",
  pointsRequiredToWin: 500,
  gameWinnerSlots: null,
  prizeKind: "gift_card",
  prizeGiftCertificateAmount: 50,
} as unknown as OwnerCompetition;

const DETAILS = { instagramHandle: "thepourhouse", showName: true, showAddress: true, showInstagram: true };
const BRAND = { logo: null, photos: [], color: null };
const OWN = { logo: { path: "v/logo.png", url: "https://files.test/logo.png" }, photos: [{ path: "v/photo.jpg", url: "https://files.test/photo.jpg" }], color: null };
const MISSING = "Couldn't load your logo or photos.";

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });

/** The two reads the sheet makes: the venue's share details, and its logo and photos. */
const serve = (details: Record<string, unknown> = DETAILS, brand: unknown = BRAND) => {
  const fetchMock = vi.fn(async (url: string, init?: RequestInit) => {
    if (url.includes("share-details")) {
      const sent = init?.method === "PATCH" ? (JSON.parse(String(init.body)) as Record<string, unknown>) : {};
      return json({ ok: true, details: { ...details, ...sent } });
    }
    return json({ ok: true, brand });
  });
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
};

/** Each venue's reads are cached for the page, so a test that changes them uses its own venue. */
const props = (overrides: Record<string, unknown> = {}) => ({
  nav: nav("social"),
  venueId: "v1",
  venueName: "The Pour House",
  games: { status: "ready" as const, items: [schedule] },
  rewards: { status: "ready" as const, items: [giftCard] },
  nowMs: Date.parse("2026-11-01T12:00:00.000Z"),
  ...overrides,
});

const drawn = (): Post[] => renderPost.mock.calls.map(([post]) => post as Post);
/** The last three pictures asked for: one per style. */
const latest = (): Post[] => drawn().slice(-3);
const allThree = async () => waitFor(() => expect(renderPost.mock.calls.length).toBeGreaterThanOrEqual(3));
const settled = () => new Promise((resolve) => setTimeout(resolve, 250));
const show = async (overrides: Record<string, unknown> = {}) => {
  render(createElement(ShareToSocialSheet, props(overrides)));
  await allThree();
  await screen.findByRole("img", { name: /(post|story)$/ });
};
const edit = () => fireEvent.click(screen.getByRole("button", { name: "Edit" }));
const pressed = (name: RegExp | string) => screen.getByRole("button", { name }).getAttribute("aria-pressed");

describe("ShareToSocialSheet", () => {
  let copied: string[] = [];

  beforeEach(() => {
    renderPost.mockReset();
    canMakeReel.mockReset();
    canMakeReel.mockResolvedValue(false);
    prepareReel.mockClear();
    encodeReel.mockClear();
    serve();
    copied = [];
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: { writeText: vi.fn(async (text: string) => void copied.push(text)) },
    });
    let urls = 0;
    URL.createObjectURL = vi.fn(() => `blob:preview-${(urls += 1)}`);
    URL.revokeObjectURL = vi.fn();
  });

  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
  });

  it("closed: draws nothing and asks for nothing", async () => {
    const fetchMock = serve();
    render(createElement(ShareToSocialSheet, props({ nav: nav(null) })));
    await settled();
    expect(screen.queryByText("Share to social")).toBeNull();
    expect(renderPost).not.toHaveBeenCalled();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("open: the scheduled game first, one picture per style with its prize, ticks behind Edit", async () => {
    await show();
    expect(pressed(/Live Trivia · Every Thursday · 8 PM/)).toBe("true");
    expect(drawn()).toHaveLength(3);
    expect(latest().map((post) => post.format)).toEqual(["post", "post", "post"]);
    expect(latest().map((post) => post.style).sort()).toEqual(["bold-color", "full-photo", "house-card"]);
    for (const post of latest()) {
      expect(post.subject.prizes?.map((prize) => prize.headline)).toEqual(["$50 gift card"]);
      expect(post.bar).toEqual({ name: "The Pour House", address: null, handle: "thepourhouse" });
      expect(post.photos.length).toBeGreaterThan(0);
    }
    expect(screen.queryByRole("button", { name: /\$50 gift card/ })).toBeNull();
    expect(screen.queryByRole("textbox")).toBeNull();
  });

  it("with no photo of its own the bold style comes first; with one, the photo style and that photo (I29)", async () => {
    await show({ venueId: "v-plain" });
    expect(pressed("Bold Color")).toBe("true");
    cleanup();
    renderPost.mockClear();
    serve(DETAILS, { logo: { path: "v/logo.png", url: "https://files.test/logo.png" }, photos: [{ path: "v/photo.jpg", url: "https://files.test/photo.jpg" }], color: "#1f6feb" });
    await show({ venueId: "v-photo" });
    expect(pressed("Full Photo")).toBe("true");
    for (const post of latest()) {
      expect(post.photos[0]).toMatchObject({ own: true, id: "v/photo.jpg" });
      expect([post.logoUrl, post.color]).toEqual(["https://files.test/logo.png", "#1f6feb"]);
    }
  });

  it("tapping a picture picks it, and draws nothing again", async () => {
    await show();
    const before = renderPost.mock.calls.length;
    const picked = () => screen.getByRole("img", { name: "Live Trivia post" }).getAttribute("src");
    const first = picked();
    fireEvent.click(screen.getByRole("button", { name: "House Card" }));
    expect(pressed("House Card")).toBe("true");
    expect(picked()).not.toBe(first);
    await settled();
    expect(renderPost.mock.calls.length).toBe(before);
  });

  it("opens on the game just created when given a focus", async () => {
    const later: OwnerSchedule = { ...schedule, id: "s2", startTime: "2026-11-13T01:00:00.000Z", endTime: "2026-11-13T03:00:00.000Z", recurringType: "none", recurringDays: [] };
    await show({ games: { status: "ready", items: [schedule, later] }, focus: { scheduleId: "s2" } });
    const buttons = screen.getAllByRole("button", { pressed: true }).map((button) => button.textContent ?? "");
    expect(buttons.some((text) => text.includes("Nov 12"))).toBe(true);
    expect(buttons.some((text) => text.includes("Every Thursday"))).toBe(false);
  });

  it("What's on is offered, and draws the list without prize ticks", async () => {
    await show();
    renderPost.mockClear();
    fireEvent.click(screen.getByRole("button", { name: "What's on this week" }));
    await allThree();
    expect(latest()[0].subject).toMatchObject({ design: "whats_on", title: ["What's on", "this week"] });
    edit();
    expect(screen.queryByRole("button", { name: /\$50 gift card/ })).toBeNull();
    expect(screen.getByText(/What's on this week:/)).toBeTruthy();
  });

  it("unticking the prize takes it off the pictures and the caption", async () => {
    await show();
    expect(screen.getByText(/Win a \$50 gift card\./)).toBeTruthy();
    edit();
    fireEvent.click(screen.getByRole("button", { name: /\$50 gift card/ }));
    await waitFor(() => expect(latest().every((post) => post.subject.prizes?.length === 0)).toBe(true));
    expect(screen.queryByText(/Win a \$50 gift card\./)).toBeNull();
    expect(screen.getByText("No prize on this picture.")).toBeTruthy();
  });

  it("a prize the state doesn't allow is on no picture or caption, and the sheet says why (L1)", async () => {
    serve({ ...DETAILS, state: "NJ" });
    const wine = { ...giftCard, id: "p2", prizeKind: "menu_item", prizeMenuItem: "wine_bottle", prizeDiscountKind: "percent", prizeDiscountValue: 100 } as OwnerCompetition;
    await show({ venueId: "v-wine", rewards: { status: "ready", items: [wine] } });
    expect(screen.getByText("Alcohol can't be a prize in New Jersey. State law doesn't allow it.")).toBeTruthy();
    expect(latest().every((post) => post.subject.prizes?.length === 0)).toBe(true);
    expect(screen.queryByText(/bottle of wine/i)).toBeNull();
  });

  it("a gift card in New Jersey says it isn't for alcohol, on the pictures and in the caption (L1)", async () => {
    serve({ ...DETAILS, state: "NJ" });
    await show({ venueId: "v-nj" });
    expect(latest().every((post) => (post.subject.prizes as { note?: string }[])[0].note === "Not valid for alcohol")).toBe(true);
    expect(screen.getByText(/Win a \$50 gift card\. Not valid for alcohol\./)).toBeTruthy();
    expect(screen.queryByText(/can't be a prize/)).toBeNull();
  });

  it("Change photo steps to the next one", async () => {
    await show();
    const first = latest()[0].photos[0].id;
    edit();
    fireEvent.click(screen.getByRole("button", { name: "Change photo" }));
    await waitFor(() => expect(drawn()).toHaveLength(6));
    expect(latest()[0].photos[0].id).not.toBe(first);
  });

  it("the handle: ticked when saved; unticking takes it off this post only", async () => {
    const fetchMock = serve();
    await show({ venueId: "v-handle" });
    edit();
    const chip = screen.getByRole("button", { name: /@thepourhouse/ });
    expect(chip.getAttribute("aria-pressed")).toBe("true");
    fireEvent.click(chip);
    await waitFor(() => expect(latest().every((post) => post.bar.handle === null)).toBe(true));
    // Per post: the venue's setting for players' share pictures is never written.
    expect(fetchMock.mock.calls.some(([, init]) => init?.method === "PATCH")).toBe(false);
  });

  it("the venue's players' 'On shared pictures' choices don't set the starting ticks (D33/D36)", async () => {
    serve({ ...DETAILS, showName: false, showInstagram: false });
    await show({ venueId: "v4" });
    edit();
    expect(pressed(/@thepourhouse/)).toBe("true");
    expect(latest()[0].bar).toMatchObject({ name: "The Pour House", handle: "thepourhouse" });
  });

  it("Address: unticked when the venue has one; ticking puts it on the pictures; the caption always says it", async () => {
    serve({ ...DETAILS, address: "1010 Pacific St · Brooklyn, NY" });
    await show({ venueId: "v3" });
    expect(screen.getByText(/Come play with us at 1010 Pacific St/)).toBeTruthy();
    edit();
    const chip = screen.getByRole("button", { name: /Address\s*1010 Pacific St/ });
    expect(chip.getAttribute("aria-pressed")).toBe("false");
    fireEvent.click(chip);
    await waitFor(() => expect(latest().every((post) => post.bar.address === "1010 Pacific St · Brooklyn, NY")).toBe(true));
  });

  it("no handle saved: ticking Instagram handle asks for one, only Save puts it on the pictures, and Save keeps players' choices", async () => {
    const fetchMock = serve({ instagramHandle: null, showName: true, showAddress: false, showInstagram: false });
    await show({ venueId: "v2" });
    edit();
    const chip = screen.getByRole("button", { name: /Instagram handle/ });
    expect(chip.getAttribute("aria-pressed")).toBe("false");
    fireEvent.click(chip);
    fireEvent.change(screen.getByRole("textbox", { name: "Instagram handle" }), { target: { value: "@newbar" } });
    // Typed but not saved: nothing redraws and the handle is not on the pictures.
    await settled();
    expect(drawn()).toHaveLength(3);
    expect(drawn().every((post) => post.bar.handle === null)).toBe(true);
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    await screen.findByRole("button", { name: /@newbar/ });
    await waitFor(() => expect(drawn()).toHaveLength(6));
    expect(latest().every((post) => post.bar.handle === "newbar")).toBe(true);
    const patch = fetchMock.mock.calls.find(([, init]) => init?.method === "PATCH");
    expect(JSON.parse(String(patch?.[1]?.body))).toEqual({
      venueId: "v2",
      instagramHandle: "newbar",
      showName: true,
      showAddress: false,
      showInstagram: false,
    });
    expect(screen.queryByRole("textbox", { name: "Instagram handle" })).toBeNull();
  });

  it("Copy caption copies what is shown; a Story has no caption", async () => {
    await show();
    expect(copied).toEqual([]);
    fireEvent.click(screen.getByRole("button", { name: "Copy caption" }));
    await screen.findByText("Copied.");
    expect(copied[0]).toContain("Live Trivia, every Thursday at 8 PM.");
    expect(copied[0]).toContain("#thepourhouse");
    fireEvent.click(screen.getByRole("button", { name: /^Story/ }));
    expect(screen.queryByRole("button", { name: "Copy caption" })).toBeNull();
  });

  it("still loading: a loader, no picture", async () => {
    render(createElement(ShareToSocialSheet, props({ games: { status: "loading" } })));
    await settled();
    expect(screen.queryByRole("textbox")).toBeNull();
    expect(renderPost).not.toHaveBeenCalled();
  });

  it("a picture that fails says so, and Try again draws it", async () => {
    renderPost.mockRejectedValueOnce(new Error("no canvas"));
    render(createElement(ShareToSocialSheet, props()));
    await screen.findByText("Couldn't make the picture. Try again.");
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    await screen.findByRole("img", { name: "Live Trivia post" });
    expect(screen.queryByText("Couldn't make the picture. Try again.")).toBeNull();
  });

  it("a style that couldn't be drawn stops loading; tapping it offers Try again (F15)", async () => {
    const draw = renderPost.getMockImplementation()!;
    renderPost.mockImplementation(async (post) => {
      if ((post as Post).style === "house-card") throw new Error("no canvas");
      return draw(post);
    });
    render(createElement(ShareToSocialSheet, props()));
    const tile = () => screen.getByRole("button", { name: "House Card" });
    await waitFor(() => expect(screen.getByRole("button", { name: "Full Photo" }).querySelector("img")).toBeTruthy());
    await allThree();
    await waitFor(() => expect(tile().querySelector('[role="status"]')).toBeNull());
    expect(tile().querySelector("svg")).toBeTruthy();
    fireEvent.click(tile());
    await screen.findByText("Couldn't make the picture. Try again.");
    renderPost.mockImplementation(draw);
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    await waitFor(() => expect(tile().querySelector("img")).toBeTruthy());
  });

  it("a browser that can't make video is offered Post and Story only", async () => {
    await show();
    expect(canMakeReel).toHaveBeenCalled();
    expect(screen.getByRole("button", { name: /^Post/ })).toBeTruthy();
    expect(screen.queryByRole("button", { name: /^Reel/ })).toBeNull();
    expect(prepareReel).not.toHaveBeenCalled();
  });

  it("Reel: the picked style's Story, the music, Make Reel, then Download the video", async () => {
    canMakeReel.mockResolvedValue(true);
    await show();
    fireEvent.click(screen.getByRole("button", { name: "House Card" }));
    fireEvent.click(await screen.findByRole("button", { name: /^Reel/ }));
    // The still pictures are the Story ones: the Reel ends on the picked one.
    await waitFor(() => expect(latest().every((post) => post.format === "story")).toBe(true));
    await screen.findByRole("img", { name: "Live Trivia reel" });
    expect(pressed(/Game-night beat/)).toBe("true");
    expect(screen.getByText(/crowd cheer are built in/)).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Download" })).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: /No music/ }));
    await waitFor(() => expect(screen.getByRole("button", { name: "Make Reel" }).hasAttribute("disabled")).toBe(false));
    fireEvent.click(screen.getByRole("button", { name: "Make Reel" }));
    await waitFor(() => expect(encodeReel).toHaveBeenCalled());
    const input = prepareReel.mock.calls[0]?.[0] as { musicId: string | null; post: Post };
    expect(input.musicId).toBeNull();
    expect(input.post.style).toBe("house-card");
    expect(input.post.subject.prizes?.map((prize) => prize.headline)).toEqual(["$50 gift card"]);
    expect(await screen.findByRole("button", { name: "Download" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Make Reel" })).toBeNull();
  });

  it("changing the Reel's music after making it asks for a new Reel", async () => {
    canMakeReel.mockResolvedValue(true);
    await show();
    fireEvent.click(await screen.findByRole("button", { name: /^Reel/ }));
    await waitFor(() => expect(screen.getByRole("button", { name: "Make Reel" }).hasAttribute("disabled")).toBe(false));
    fireEvent.click(screen.getByRole("button", { name: "Make Reel" }));
    await screen.findByRole("button", { name: "Download" });
    fireEvent.click(screen.getByRole("button", { name: /No music/ }));
    expect(screen.getByRole("button", { name: "Make Reel" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Download" })).toBeNull();
  });

  it("a failed details load still draws, says so above Share, and Try again refetches (Phase 12, F12)", async () => {
    let calls = 0;
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string) => {
        if (!url.includes("share-details")) return json({ ok: true, brand: BRAND });
        calls += 1;
        return calls === 1 ? json({ ok: false }, 500) : json({ ok: true, details: DETAILS });
      }),
    );
    await show({ venueId: "v-retry" });
    expect(screen.getByRole("alert").textContent).toContain("Couldn't load your address and Instagram handle.");
    expect(calls).toBe(1);
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    await waitFor(() => expect(latest().every((post) => post.bar.handle === "thepourhouse")).toBe(true));
    expect(calls).toBe(2);
    expect(screen.queryByRole("alert")).toBeNull();
    edit();
    expect(screen.getByRole("button", { name: /Instagram handle/ })).toBeTruthy();
  });

  it("a failed read of the logo and photos says so, blocks nothing, and Try again asks again (F12)", async () => {
    let calls = 0;
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string) => {
        if (url.includes("share-details")) return json({ ok: true, details: DETAILS });
        calls += 1;
        return calls === 1 ? json({ ok: false }, 500) : json({ ok: true, brand: OWN });
      }),
    );
    await show({ venueId: "v-brand-retry" });
    expect(screen.getByRole("alert").textContent).toContain(MISSING);
    await waitFor(() => expect(screen.getByRole("button", { name: "Download" }).hasAttribute("disabled")).toBe(false));
    // A photo stepped past while ours were all there was: the bar's own still comes first once it loads.
    edit();
    fireEvent.click(screen.getByRole("button", { name: "Change photo" }));
    await waitFor(() => expect(drawn()).toHaveLength(6));
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    await waitFor(() => expect(latest().every((post) => post.logoUrl === OWN.logo.url && post.photos[0].own)).toBe(true));
    expect(calls).toBe(2);
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("a picture drawn without the logo says so; Try again draws it again, and any Reel made from it (F12)", async () => {
    canMakeReel.mockResolvedValue(true);
    const incomplete = { blob: new Blob(["jpeg"], { type: "image/jpeg" }), photo: null, missing: true };
    renderPost.mockResolvedValueOnce(incomplete);
    serve(DETAILS, OWN);
    await show({ venueId: "v-missing" });
    await allThree();
    expect(screen.getByRole("alert").textContent).toContain(MISSING);
    expect(screen.getByRole("button", { name: "Download" }).hasAttribute("disabled")).toBe(false);
    // The other two styles have it.
    fireEvent.click(screen.getByRole("button", { name: "House Card" }));
    expect(screen.queryByRole("alert")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Full Photo" }));

    // Still missing: it says so again.
    renderPost.mockResolvedValueOnce(incomplete);
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(screen.queryByRole("alert")).toBeNull();
    await screen.findByRole("alert");
    expect(drawn()).toHaveLength(4);
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    await waitFor(() => expect(screen.getByRole("button", { name: "Download" }).hasAttribute("disabled")).toBe(false));
    expect(screen.queryByRole("alert")).toBeNull();
    // Only the one without its logo was drawn again.
    expect(drawn()).toHaveLength(5);

    renderPost.mockResolvedValueOnce(incomplete);
    fireEvent.click(screen.getByRole("button", { name: /^Reel/ }));
    await screen.findByRole("alert");
    fireEvent.click(screen.getByRole("button", { name: "Make Reel" }));
    await screen.findByRole("button", { name: "Download" });
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByRole("button", { name: "Make Reel" })).toBeTruthy();
  });

  it("a photo just added is on the pictures, even after Change photo (F13)", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string, init?: RequestInit) => {
        if (url.includes("share-details")) return json({ ok: true, details: DETAILS });
        if (url.includes("/upload")) return json({ ok: true, path: "v/photo.jpg", uploadUrl: "https://files.test/up" });
        return json({ ok: true, brand: init?.method === "PATCH" ? { ...OWN, logo: null } : BRAND });
      }),
    );
    await show({ venueId: "v-add" });
    edit();
    fireEvent.click(screen.getByRole("button", { name: "Change photo" }));
    await waitFor(() => expect(drawn()).toHaveLength(6));
    fireEvent.click(screen.getByRole("button", { name: "Add yours" }));
    fireEvent.change(screen.getByLabelText("Add photo", { selector: "input" }), { target: { files: [new File(["x"], "a.jpg", { type: "image/jpeg" })] } });
    await waitFor(() => expect(drawn()).toHaveLength(9));
    expect(latest().map((post) => post.photos[0].own)).toEqual([true, true, true]);
  });

  describe("Post now (instagram-growth-plan C2)", () => {
    const OURS = "venue-hightop-test";
    const servePostNow = (instagram: unknown) => {
      const base = serve();
      const fetchMock = vi.fn(async (url: string, init?: RequestInit) =>
        url.includes("/social/status")
          ? json({ ok: true, instagram, facebook: { state: "not_connected" }, posts: [], postsLeftToday: 10 })
          : base(url, init),
      );
      vi.stubGlobal("fetch", fetchMock);
      return () => fetchMock.mock.calls.filter(([url]) => url.includes("/api/owner/social/")).length;
    };
    beforeEach(() => vi.stubEnv("NEXT_PUBLIC_SOCIAL_PUBLISH_ENABLED", "true"));
    afterEach(() => vi.unstubAllEnvs());

    it("our own venue has it; once connected its caption box replaces the caption to copy", async () => {
      servePostNow({ state: "connected", username: "hightop" });
      await show({ venueId: OURS });
      expect((await screen.findByRole("button", { name: "Post to Instagram" }) as HTMLButtonElement).disabled).toBe(false);
      expect((screen.getByLabelText("Caption", { selector: "textarea" }) as HTMLTextAreaElement).value).toContain("Live Trivia");
      expect(screen.queryByRole("button", { name: "Copy caption" })).toBeNull();
    });

    it("not connected yet: the caption to copy stays", async () => {
      servePostNow({ state: "not_connected" });
      await show({ venueId: OURS });
      expect(await screen.findByRole("link", { name: "Connect Instagram & Facebook" })).toBeTruthy();
      expect(screen.getByRole("button", { name: "Copy caption" })).toBeTruthy();
    });

    it("any other bar has no Post now and asks nothing about it, nor does ours with the switch off", async () => {
      const asked = servePostNow({ state: "connected", username: "hightop" });
      await show();
      expect(screen.queryByRole("region", { name: "Post now" })).toBeNull();
      cleanup();
      vi.stubEnv("NEXT_PUBLIC_SOCIAL_PUBLISH_ENABLED", "");
      renderPost.mockClear();
      await show({ venueId: OURS });
      expect(screen.queryByRole("region", { name: "Post now" })).toBeNull();
      expect(asked()).toBe(0);
    });
  });

  it("never says Reward", async () => {
    await show();
    edit();
    expect(document.body.textContent ?? "").not.toMatch(/reward/i);
  });
});
