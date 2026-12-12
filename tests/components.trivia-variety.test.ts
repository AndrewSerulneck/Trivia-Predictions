// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createElement } from "react";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { TriviaVarietySection, barWidth, overviewHeader, thinAreas, thinThreshold } from "@/components/admin/sections/TriviaVarietySection";
import { CategorySelect } from "@/components/trivia/CategorySelect";
import type { VarietyReport } from "@/types/questionVariety";

// Admin -> Variety page and the player picker (Phase 4a), against fake responses. No network, no database.
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));

const report = (): VarietyReport => ({
  game: "speed", category: "Music", eraSet: ["1980s", "1990s", "2000s"],
  areas: [
    { id: "00000000-0000-4000-8000-000000000001", name: "Pop", eras: ["1980s", "1990s", "2000s"], note: null, active: true, counts: { "1980s": 10, "1990s": 1 } },
    { id: "00000000-0000-4000-8000-000000000002", name: "Country", eras: ["1990s"], note: "include outlaw country", active: false, counts: {} },
  ],
  tagged: 11, unmapped: 0, untagged: 4, topSubjects: [{ subject: "Madonna", count: 4 }], top5Share: 0.5,
});
const overview = {
  live: [{ category: "Music", tagged: 3000, unmapped: 60, untagged: null, areas: [
    { id: "a", name: "Pop", active: true, total: 100 }, { id: "b", name: "Jazz", active: true, total: 10 }, { id: "c", name: "Off", active: false, total: 0 }] }],
  speed: [{ category: "Music", tagged: 1000, unmapped: 40, untagged: 5, areas: [{ id: "d", name: "Pop", active: true, total: 11 }] }],
};
const openMusic = async () => { fireEvent.click(await screen.findByTestId("overview-speed-Music")); };
const posts: Record<string, unknown>[] = [];
const respond = (body: unknown, status = 200) => Promise.resolve(new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } }));

beforeEach(() => {
  posts.length = 0;
  vi.stubGlobal("fetch", vi.fn((input: RequestInfo | URL, init?: RequestInit) => {
    if (init?.method === "POST") { posts.push(JSON.parse(String(init.body))); return respond({ ok: true }); }
    if (String(input).includes("overview=1")) return respond({ ok: true, overview });
    return respond({ ok: true, categories: { speed: ["Music", "Current Events"], live: ["Music"] }, report: report(), columns: ["1980s", "1990s", "2000s"] });
  }));
});
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

describe("Variety overview", () => {
  it("opens on totals and one block per category, thin areas marked", async () => {
    render(createElement(TriviaVarietySection));
    expect((await screen.findByTestId("variety-header")).textContent).toBe("Live 3,000 · Speed 1,000 · 98% mapped");
    expect(screen.getByTestId("overview-live-Music")).toBeTruthy();
    const thin = [...document.querySelectorAll("[data-thin]")].map((el) => el.textContent);
    expect(thin.length).toBe(1);
    expect(thin[0]).toContain("Jazz");
  });

  it("helpers: header, bars, thin areas", () => {
    expect(overviewHeader(overview as never)).toBe("Live 3,000 · Speed 1,000 · 98% mapped");
    expect(barWidth(0, 10)).toBe("w-0");
    expect(barWidth(1, 1000)).toBe("w-[10%]");
    expect(barWidth(10, 10)).toBe("w-full");
    expect([...thinAreas(overview.live[0] as never)]).toEqual(["b"]);
  });

  it("drill-down shows row and column totals and a way back", async () => {
    render(createElement(TriviaVarietySection));
    await openMusic();
    await screen.findByText("Country");
    expect([...document.querySelectorAll('[data-testid="row-total"]')].map((c) => c.textContent)).toEqual(["11", "0"]);
    expect([...document.querySelectorAll('[data-testid="column-total"]')].map((c) => c.textContent)).toEqual(["10", "1", "0"]);
    expect(screen.getByTestId("grand-total").textContent).toBe("11");
    fireEvent.click(screen.getByRole("button", { name: "All categories" }));
    expect(await screen.findByTestId("variety-header")).toBeTruthy();
  });
});

describe("Variety page", () => {
  it("shows counts per era, tints thin cells and summarizes the category", async () => {
    render(createElement(TriviaVarietySection));
    await openMusic();
    expect(await screen.findByText("Pop")).toBeTruthy();
    expect(screen.getByTestId("variety-summary").textContent).toBe("11 tagged · 4 untagged · Top 5 subjects 50%");
    const thin = document.querySelectorAll("td[data-thin]");
    // Even share of Pop's three cells is 11/3; under half of it (1 and 0) is thin. Country is off.
    expect([...thin].map((cell) => cell.textContent)).toEqual(["1", "0"]);
    expect(screen.getByText("include outlaw country")).toBeTruthy();
    expect(screen.getByText("Madonna")).toBeTruthy();
  });

  it("switches an area and adds one, then says Saved.", async () => {
    render(createElement(TriviaVarietySection));
    await openMusic();
    fireEvent.click(await screen.findByRole("switch", { name: "Country on" }));
    await screen.findByText("Saved.");
    expect(posts[0]).toEqual({ game: "speed", category: "Music", action: "toggle", id: "00000000-0000-4000-8000-000000000002", active: true });

    fireEvent.change(screen.getByLabelText("Name"), { target: { value: "Yacht rock" } });
    fireEvent.click(screen.getByLabelText("1980s"));
    fireEvent.change(screen.getByLabelText("Note"), { target: { value: "include Steely Dan" } });
    fireEvent.click(screen.getByRole("button", { name: "Add" }));
    await waitFor(() => expect(posts).toHaveLength(2));
    expect(posts[1]).toEqual({ game: "speed", category: "Music", action: "add", name: "Yacht rock", eras: ["1980s"], note: "include Steely Dan" });
  });

  it("computes the thin threshold from active areas only", () => {
    expect(thinThreshold(report(), ["1980s", "1990s", "2000s"])).toBeCloseTo(11 / 3 / 2);
  });

  it("keeps copy minimal: no text under 12px, never Reward", () => {
    const source = readFileSync("components/admin/sections/TriviaVarietySection.tsx", "utf8");
    expect(source).not.toMatch(/text-\[(?:[0-9]|1[01])px\]/);
    expect(source).not.toMatch(/Reward/);
  });
});

describe("Speed Trivia category picker", () => {
  it("hides a gated category until it's visible", () => {
    const { rerender } = render(createElement(CategorySelect, { onSelect: vi.fn(), hiddenCategories: new Set(["Current Events"]) }));
    expect(screen.queryByText("Current Events")).toBeNull();
    expect(screen.getByText("Music")).toBeTruthy();
    rerender(createElement(CategorySelect, { onSelect: vi.fn(), hiddenCategories: new Set<string>() }));
    expect(screen.getByText("Current Events")).toBeTruthy();
  });
});

describe("Variety category switching", () => {
  it("clears the previous table while the next category loads", async () => {
    render(createElement(TriviaVarietySection));
    await openMusic();
    await screen.findByText("Country");
    fireEvent.click(screen.getByRole("button", { name: "All categories" }));
    const live = await screen.findByTestId("overview-live-Music");
    let release: () => void = () => {};
    const pending = new Promise<void>((resolve) => { release = resolve; });
    const base = vi.mocked(fetch).getMockImplementation()!;
    vi.mocked(fetch).mockImplementation(async (input, init) => {
      if (!String(input).includes("overview=1") && init?.method !== "POST") await pending;
      return base(input, init);
    });
    fireEvent.click(live);
    expect(screen.queryByText("Country")).toBeNull();
    expect(screen.queryByRole("switch")).toBeNull();
    release();
    await screen.findByText("Country");
  });
});
