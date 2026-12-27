// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createElement } from "react";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import type { VenueBrand } from "@/lib/venueBrand";

// "Your brand" on screen (docs/instagram-growth-plan.md Phase B1): the panel, and the nudge beside a finished post (I27). The
// test DOM can't draw, so shrinking and the logo's color are mocked. createElement, not JSX (*.test.ts glob).

const image = vi.hoisted(() => ({ shrinkBrandPicture: vi.fn(), logoColor: vi.fn() }));
vi.mock("@/lib/venueBrandImage", () => image);

const { ShareBrandSection } = await import("@/components/owner/social/ShareBrandSection");
const { VenueBrandPanel } = await import("@/components/owner/brand/VenueBrandPanel");
const { VenueBrandPictures } = await import("@/components/admin/sections/VenueBrandPictures");
const { useVenueBrand } = await import("@/components/owner/brand/useVenueBrand");

/** The row as Share to social holds it: the sheet loads the brand. */
const ShareRow = ({ venueId: id }: { venueId: string }) => createElement(ShareBrandSection, { venueId: id, state: useVenueBrand(id) });

const LOGO = { path: "v/logo-1.png", url: "https://files.test/v/logo-1.png" };
const PHOTO = { path: "v/photo-1.jpg", url: "https://files.test/v/photo-1.jpg" };
const brand = (over: Partial<VenueBrand> = {}): VenueBrand => ({ logo: null, photos: [], color: null, ...over });

let calls: { url: string; method: string; body: unknown }[] = [];
let stored: VenueBrand;
let uploadOk = true;
let venue = 0;
/** The browser code caches per venue, so each test gets its own. */
let venueId = "";

beforeEach(() => {
  venue += 1;
  venueId = `v${venue}`;
  calls = [];
  stored = brand();
  uploadOk = true;
  window.localStorage.clear();
  image.shrinkBrandPicture.mockReset().mockResolvedValue({ blob: new Blob(["x"], { type: "image/png" }), type: "image/png" });
  image.logoColor.mockReset().mockResolvedValue(null);
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string, init?: RequestInit) => {
      const body = typeof init?.body === "string" ? JSON.parse(init.body) : undefined;
      calls.push({ url, method: init?.method ?? "GET", body });
      if (url.startsWith("https://files.test/upload")) return new Response(null, { status: uploadOk ? 200 : 400 });
      if (url.endsWith("/upload")) return new Response(JSON.stringify({ ok: true, path: `${venueId}/logo-9.png`, uploadUrl: "https://files.test/upload" }));
      return new Response(JSON.stringify({ ok: true, brand: stored }));
    }),
  );
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const choose = (label: string) => fireEvent.change(screen.getByLabelText(label, { selector: "input" }), { target: { files: [new File(["x"], "a.png", { type: "image/png" })] } });

describe("the nudge in Share to social", () => {
  const show = () => render(createElement(ShareRow, { venueId }));

  it("is one line; Add yours opens the panel, without a second Instagram box", async () => {
    show();
    expect(await screen.findByText("Your logo and photos make better posts.")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Add yours" }));
    expect(screen.getByRole("button", { name: "Add logo" })).toBeTruthy();
    expect(screen.queryByLabelText("Instagram")).toBeNull();
    expect(calls).toHaveLength(1);
  });

  it("dismissed, it stays away, and Your brand still opens the panel", async () => {
    const view = show();
    fireEvent.click(await screen.findByRole("button", { name: "Dismiss" }));
    expect(screen.queryByText(/better posts/)).toBeNull();
    view.unmount();
    show();
    const row = await screen.findByRole("button", { name: "Your brand" });
    await waitFor(() => expect(screen.queryByText(/better posts/)).toBeNull());
    fireEvent.click(row);
    expect(await screen.findByRole("button", { name: "Add logo" })).toBeTruthy();
  });

  it("says nothing once the bar has both", async () => {
    stored = brand({ logo: LOGO, photos: [PHOTO] });
    show();
    await waitFor(() => expect(calls).toHaveLength(1));
    expect(screen.queryByText(/better posts/)).toBeNull();
  });

  it("a brand that can't load says so only when opened, with Try again", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response("{}", { status: 500 })));
    show();
    fireEvent.click(screen.getByRole("button", { name: "Your brand" }));
    expect((await screen.findByRole("alert")).textContent).toBe("Couldn’t load your brand.");
    vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify({ ok: true, brand: stored }))));
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByRole("button", { name: "Add logo" })).toBeTruthy();
  });
});

describe("the panel", () => {
  const onBrand = vi.fn();
  const show = (value: VenueBrand) => render(createElement(VenueBrandPanel, { venueId, brand: value, onBrand }));
  beforeEach(() => onBrand.mockReset());

  it("adds a logo: address, file straight to storage, then onto the brand", async () => {
    show(brand());
    stored = brand({ logo: LOGO });
    choose("Add logo");
    await waitFor(() => expect(onBrand).toHaveBeenCalledWith(stored));
    expect(calls.map((call) => `${call.method} ${call.url}`)).toEqual([
      "POST /api/owner/venues/brand/upload",
      "PUT https://files.test/upload",
      "PATCH /api/owner/venues/brand",
    ]);
    expect(calls[2].body).toEqual({ venueId, change: { type: "add", kind: "logo", path: `${venueId}/logo-9.png` } });
  });

  it("a file that isn't a picture is never sent", async () => {
    image.shrinkBrandPicture.mockRejectedValue(new Error("nope"));
    show(brand());
    choose("Add photo");
    expect(await screen.findByText("Couldn’t open that picture. Try a JPG or PNG.")).toBeTruthy();
    expect(calls).toEqual([]);
  });

  it("a failed upload says so and changes nothing", async () => {
    uploadOk = false;
    show(brand());
    choose("Add photo");
    expect(await screen.findByText("Couldn’t add that picture. Try again.")).toBeTruthy();
    expect(onBrand).not.toHaveBeenCalled();
  });

  it("three photos fill it; each has its own Remove", async () => {
    const photos = [1, 2, 3].map((n) => ({ path: `v/photo-${n}.jpg`, url: `https://files.test/${n}.jpg` }));
    show(brand({ photos }));
    expect(screen.queryByRole("button", { name: "Add photo" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Remove photo 2" }));
    await waitFor(() => expect(calls[0]?.body).toEqual({ venueId, change: { type: "remove", path: "v/photo-2.jpg" } }));
  });

  it("offers the logo's color until one is picked", async () => {
    image.logoColor.mockResolvedValue("#c81e28");
    const view = show(brand({ logo: LOGO }));
    fireEvent.click(await screen.findByRole("button", { name: /Use your logo’s color/ }));
    await waitFor(() => expect(calls[0]?.body).toEqual({ venueId, change: { type: "color", color: "#c81e28" } }));
    view.unmount();
    show(brand({ logo: LOGO, color: "#112233" }));
    expect(screen.queryByText(/Use your logo/)).toBeNull();
  });

  it("a color saves only when asked, not while it is being dragged", async () => {
    show(brand());
    expect(screen.queryByRole("button", { name: "Save" })).toBeNull();
    fireEvent.change(screen.getByLabelText("Pick a color"), { target: { value: "#aa0011" } });
    fireEvent.change(screen.getByLabelText("Pick a color"), { target: { value: "#aa0022" } });
    expect(calls).toEqual([]);
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    await waitFor(() => expect(calls[0]?.body).toEqual({ venueId, change: { type: "color", color: "#aa0022" } }));
  });
});

describe("the admin venue form", () => {
  it("shows nothing for a bar with no pictures, and removes one it has", async () => {
    const empty = render(createElement(VenueBrandPictures, { venueId }));
    await waitFor(() => expect(calls).toHaveLength(1));
    expect(empty.container.innerHTML).toBe("");
    empty.unmount();

    venueId = `${venueId}b`;
    stored = brand({ logo: LOGO, photos: [PHOTO] });
    render(createElement(VenueBrandPictures, { venueId }));
    fireEvent.click(await screen.findByRole("button", { name: "Remove picture 2" }));
    await waitFor(() => expect(calls.at(-1)?.body).toEqual({ venueId, change: { type: "remove", path: PHOTO.path } }));
    expect(calls.at(-1)?.url).toBe("/api/admin/venues/brand");
  });
});
