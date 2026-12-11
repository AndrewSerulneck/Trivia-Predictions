// @vitest-environment jsdom
import { createElement } from "react";
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { SurveyAdminQuestion } from "@/lib/crowdSourced/survey/adminTypes";

// The survey questions' admin screen (docs/crowd-survey-question-admin-plan.md Phase 4) against a made-up server. The
// route and SQL behind it: tests/api.admin.crowd-survey-questions.test.ts. createElement, not JSX (*.test.ts glob).

const { CrowdSurveyQuestions } = await import("@/components/admin/sections/CrowdSurveyQuestions");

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
const changed = vi.fn();

beforeEach(() => {
  rows = [row()];
  total = 1;
  gets = [];
  writes = [];
  refusal = null;
  similar = [];
  confirmed = true;
  changed.mockClear();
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
  render(createElement(CrowdSurveyQuestions, { openTranche: 2, onChanged: changed }));
  await screen.findByText("Name a bar snack.");
};
const fill = (form: HTMLElement, label: string, value: string) =>
  fireEvent.change(within(form).getByLabelText(label), { target: { value } });

describe("the survey's questions in the admin", () => {
  it("filters by tranche and searches", async () => {
    await mount();
    await act(async () => {
      fireEvent.change(screen.getByLabelText("Show tranche"), { target: { value: "2" } });
    });
    fireEvent.change(screen.getByLabelText("Search"), { target: { value: " snack " } });
    await press(button("Search"));
    expect(gets.at(-1)).toBe("/api/admin/crowd-survey/questions?page=1&tranche=2&search=snack");
  });

  it("pages", async () => {
    total = 120;
    await mount();
    expect(screen.getByText("1 of 3")).toBeTruthy();
    await press(button("Next"));
    expect(gets.at(-1)).toContain("page=2");
  });

  it("edits a row, showing its answers, and says Saved.", async () => {
    await mount();
    await press(button("Edit"));
    const form = screen.getByRole("form", { name: "Edit cs-101" });
    expect(screen.getByText("Answers: 3")).toBeTruthy();
    fill(form, "Question", "Name a salty bar snack.");
    await press(within(form).getByRole("button", { name: "Save" }));
    expect(writes).toEqual([{
      method: "PATCH",
      body: { id: "cs-101", question: "Name a salty bar snack.", topic: "food", style: "standard", tranche: 1, ask: true },
    }]);
    expect(screen.getByRole("status").textContent).toBe("Saved.");
    expect(changed).toHaveBeenCalledOnce();
  });

  it("keeps the form open with the reason when a save is refused", async () => {
    refusal = { error: "Check the question.", problems: ["question uses another show's words"] };
    await mount();
    await press(button("Edit"));
    await press(button("Save"));
    expect(screen.getByRole("alert").textContent).toBe("Question uses another show's words.");
    expect(screen.getByRole("form", { name: "Edit cs-101" })).toBeTruthy();
    expect(changed).not.toHaveBeenCalled();
  });

  it("adds to the open tranche, then shows the new id and any look-alike", async () => {
    similar = [{ id: "cs-101", question: "Name a bar snack." }];
    await mount();
    await press(button("Add"));
    const form = screen.getByRole("form", { name: "New question" });
    expect((within(form).getByLabelText("Tranche") as HTMLInputElement).value).toBe("2");
    fill(form, "Question", "Name a bar drink.");
    fill(form, "Topic", "drink");
    fill(form, "Style", "spicy");
    await press(within(form).getByRole("button", { name: "Save" }));
    expect(writes).toEqual([{ method: "POST", body: { question: "Name a bar drink.", topic: "drink", style: "spicy", tranche: 2 } }]);
    expect(screen.getByRole("status").textContent).toBe("Saved. cs-900");
    expect(screen.getByText("Similar: cs-101 Name a bar snack.", { exact: false })).toBeTruthy();
    expect(gets.at(-1)).toContain("search=cs-900");
  });

  it("switches a question off with the rest of the row unchanged", async () => {
    await mount();
    await press(button("cs-101 on"));
    expect(writes).toEqual([{
      method: "PATCH",
      body: { id: "cs-101", question: "Name a bar snack.", topic: "food", style: "standard", tranche: 1, ask: false },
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
