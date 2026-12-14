// @vitest-environment jsdom
import { createElement } from "react";
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { SurveyAdminQuestion } from "@/lib/crowdSourced/survey/adminTypes";

// The Crowd Survey page, the question editor only (docs/admin-simplification-plan.md Phase 3, D6) against a made-up server. The
// route and SQL behind it: tests/api.admin.crowd-survey-questions.test.ts. createElement, not JSX (*.test.ts glob).

const { CrowdSurveySection } = await import("@/components/admin/sections/CrowdSurveySection");

const row = (over: Partial<SurveyAdminQuestion> = {}): SurveyAdminQuestion => ({
  id: "cs-101", question: "Name a bar snack.", topic: "food", style: "standard", tranche: 1, ask: true,
  answers: 3, people: 3, inGame: false, ...over,
});

let rows: SurveyAdminQuestion[] = [];
let total = 1;
let gets: string[] = [];
let writes: { method: string; body: Record<string, unknown> }[] = [];
let refusal: Record<string, unknown> | null = null;
let similar: { id: string; question: string }[] = [];
let confirmed = true;

beforeEach(() => {
  rows = [row()];
  total = 1;
  gets = [];
  writes = [];
  refusal = null;
  similar = [];
  confirmed = true;
  vi.stubGlobal("confirm", vi.fn(() => confirmed));
  vi.stubGlobal("fetch", vi.fn(async (url: string, init?: RequestInit) => {
    const method = init?.method ?? "GET";
    if (method === "GET") {
      gets.push(url);
      return new Response(JSON.stringify({ ok: true, questions: rows, total, page: 1, pageSize: 50, topics: ["food"], tranches: [1, 2] }));
    }
    writes.push({ method, body: JSON.parse(String(init?.body)) as Record<string, unknown> });
    if (refusal) return new Response(JSON.stringify({ ok: false, ...refusal }), { status: 409 });
    return new Response(JSON.stringify({ ok: true, id: "cs-900", similar, answers: 3, people: 3 }));
  }));
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const press = async (element: HTMLElement) => {
  await act(async () => {
    fireEvent.click(element);
  });
};
const button = (name: string) => screen.getByRole("button", { name });
const mount = async () => {
  render(createElement(CrowdSurveySection));
  await screen.findByText("Name a bar snack.");
};
const fill = (form: HTMLElement, label: string, value: string) =>
  fireEvent.change(within(form).getByLabelText(label), { target: { value } });

describe("the survey's questions in the admin", () => {
  it("opens on the question list with Search and Add, and nothing else", async () => {
    await mount();
    expect(screen.getAllByRole("columnheader").map((h) => h.textContent)).toEqual(["Question", "Topic", "Spicy", "On/Off", ""]);
    expect(screen.queryByLabelText("Show tranche")).toBeNull();
    expect(screen.queryByText(/tranche|people|dropped|answers/i)).toBeNull();
    expect(gets).toEqual(["/api/admin/crowd-survey/questions?page=1"]);
  });

  it("sits on a white card, so its dark text reads on the admin's near-black background", async () => {
    const { container } = render(createElement(CrowdSurveySection));
    await screen.findByText("Name a bar snack.");
    expect((container.firstElementChild as HTMLElement).className).toContain("bg-white");
  });

  it("searches", async () => {
    await mount();
    fireEvent.change(screen.getByLabelText("Search"), { target: { value: " snack " } });
    await press(button("Search"));
    expect(gets.at(-1)).toBe("/api/admin/crowd-survey/questions?page=1&search=snack");
  });

  it("pages", async () => {
    total = 120;
    await mount();
    expect(screen.getByText("1 of 3")).toBeTruthy();
    await press(button("Next"));
    expect(gets.at(-1)).toContain("page=2");
  });

  it("edits a row and says Saved.", async () => {
    await mount();
    await press(button("Edit"));
    const form = screen.getByRole("form", { name: "Edit cs-101" });
    fill(form, "Question", "Name a salty bar snack.");
    await press(within(form).getByRole("button", { name: "Save" }));
    expect(writes).toEqual([{
      method: "PATCH",
      body: { id: "cs-101", question: "Name a salty bar snack.", topic: "food", style: "standard", ask: true },
    }]);
    expect(screen.getByRole("status").textContent).toBe("Saved.");
  });

  it("keeps the form open with the reason when a save is refused", async () => {
    refusal = { error: "Check the question.", problems: ["question uses another show's words"] };
    await mount();
    await press(button("Edit"));
    await press(button("Save"));
    expect(screen.getByRole("alert").textContent).toBe("Question uses another show's words.");
    expect(screen.getByRole("form", { name: "Edit cs-101" })).toBeTruthy();
  });

  it("adds with no tranche (the server picks it), then shows any look-alike", async () => {
    similar = [{ id: "cs-101", question: "Name a bar snack." }];
    await mount();
    await press(button("Add"));
    const form = screen.getByRole("form", { name: "New question" });
    expect(within(form).queryByLabelText("Tranche")).toBeNull();
    fill(form, "Question", "Name a bar drink.");
    fill(form, "Topic", "drink");
    await press(within(form).getByLabelText("Spicy"));
    await press(within(form).getByRole("button", { name: "Save" }));
    expect(writes).toEqual([{ method: "POST", body: { question: "Name a bar drink.", topic: "drink", style: "spicy" } }]);
    expect(screen.getByRole("status").textContent).toBe("Saved.");
    expect(screen.getByText("Similar: Name a bar snack.", { exact: false })).toBeTruthy();
    expect(gets.at(-1)).toContain("search=cs-900");
  });

  it("switches a question off with the rest of the row unchanged", async () => {
    await mount();
    await press(button("cs-101 on"));
    expect(writes).toEqual([{
      method: "PATCH",
      body: { id: "cs-101", question: "Name a bar snack.", topic: "food", style: "standard", ask: false },
    }]);
  });

  it("confirms a delete with the count and the game round; a no changes nothing", async () => {
    rows = [row({ inGame: true })];
    await mount();
    confirmed = false;
    await press(button("Delete"));
    expect(confirm).toHaveBeenCalledWith("Deletes the question and its 3 answers. Also a round in the game.");
    expect(writes).toEqual([]);

    confirmed = true;
    await press(button("Delete"));
    expect(writes).toEqual([{ method: "DELETE", body: { id: "cs-101", answers: 3 } }]);
    expect(screen.getByRole("status").textContent).toBe("Deleted.");
  });

  it("shows the new count when the answers changed", async () => {
    rows = [row({ answers: 1 })];
    await mount();
    refusal = { error: "Answers changed. Check again.", answers: 2 };
    rows = [row({ answers: 2 })];
    await press(button("Delete"));
    expect(confirm).toHaveBeenCalledWith("Deletes the question and its 1 answer.");
    expect(screen.getByRole("alert").textContent).toBe("Answers changed. Check again.");
    await press(button("Delete"));
    expect(confirm).toHaveBeenLastCalledWith("Deletes the question and its 2 answers.");
  });
});
