// @vitest-environment jsdom
import { createElement } from "react";
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { SurveyOverview } from "@/lib/crowdSourced/survey/adminTypes";

// The survey's admin panel, dropping a flood by arrival time (docs/crowd-sourced-plan.md §13, CR3.2) against a made-up
// server. The route and SQL behind it: tests/api.admin.crowd-survey.test.ts. createElement, not JSX (*.test.ts glob).

const { CrowdSurveySection } = await import("@/components/admin/sections/CrowdSurveySection");

const HOUR = "2026-12-05T15:00:00+00:00";
const overview = (dropped = 0): SurveyOverview => ({
  enabled: true, people: 40 - dropped, dropped, weekAnswers: 0, tranches: [], generations: [], chains: [],
  sources: [{ source: null, ok: 30 - dropped, dropped }, { source: "bar", ok: 10, dropped: 0 }],
  arrivals: [{ at: "2026-12-05T14:00:00+00:00", ok: 2, dropped: 0 }, { at: HOUR, ok: 38 - dropped, dropped }],
});

let posts: Record<string, unknown>[] = [];
let dropped = 0;
let confirmed = true;

beforeEach(() => {
  posts = [];
  dropped = 0;
  confirmed = true;
  vi.stubGlobal("confirm", vi.fn(() => confirmed));
  vi.stubGlobal("fetch", vi.fn(async (_url: string, init?: RequestInit) => {
    if (init?.method !== "POST") return new Response(JSON.stringify({ ok: true, overview: overview(dropped) }));
    const body = JSON.parse(String(init.body)) as Record<string, unknown>;
    posts.push(body);
    if (!body.preview) dropped = 28;
    return new Response(JSON.stringify({ ok: true, window: { matched: 28, changed: 28 } }));
  }));
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const arrivalDrop = () => within(screen.getByRole("group", { name: "By arrival time" })).getByRole("button", { name: "Drop" });
const field = (label: string) => screen.getByLabelText(label) as HTMLInputElement | HTMLSelectElement;
const press = async (element: HTMLElement) => {
  await act(async () => {
    fireEvent.click(element);
  });
};

describe("dropping a flood by when it arrived", () => {
  it("lists arrivals per hour, newest first; tapping one fills the window", async () => {
    render(createElement(CrowdSurveySection));
    const hours = await screen.findAllByRole("button", { name: /Dec 5/ });
    expect(hours.map((b) => b.textContent)).toEqual([expect.stringContaining("38"), expect.stringContaining("2")]);
    expect((arrivalDrop() as HTMLButtonElement).disabled).toBe(true);
    await press(hours[0]);
    const from = new Date(field("From").value);
    expect(from.toISOString()).toBe(new Date(HOUR).toISOString());
    expect(new Date(field("To").value).getTime() - from.getTime()).toBe(3_600_000);
  });

  it("counts first, asks, then drops; a no changes nothing", async () => {
    render(createElement(CrowdSurveySection));
    await press((await screen.findAllByRole("button", { name: /Dec 5/ }))[0]);
    fireEvent.change(field("Tag"), { target: { value: "*none" } });

    confirmed = false;
    await press(arrivalDrop());
    expect(confirm).toHaveBeenCalledWith("28 people arrived then. Drop them?");
    expect(posts).toEqual([expect.objectContaining({ status: "dropped", source: null, preview: true })]);

    confirmed = true;
    await press(arrivalDrop());
    expect(posts.slice(1).map((p) => p.preview)).toEqual([true, false]);
    expect(posts[2]).toMatchObject({ status: "dropped", source: null, from: new Date(HOUR).toISOString() });
    expect(await screen.findByText("Dropped 28.")).toBeTruthy();
    expect(await screen.findByText("38 (28 dropped)", { exact: false })).toBeTruthy();
  });

  it("sends no tag at all for Any", async () => {
    render(createElement(CrowdSurveySection));
    await press((await screen.findAllByRole("button", { name: /Dec 5/ }))[0]);
    await press(arrivalDrop());
    expect("source" in posts[0]).toBe(false);
  });
});
