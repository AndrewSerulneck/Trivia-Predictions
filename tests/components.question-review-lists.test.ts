// @vitest-environment jsdom
import { existsSync } from "node:fs";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createElement } from "react";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { TriviaPendingReviewSection } from "@/components/admin/sections/TriviaPendingReviewSection";

// Question Review (docs/admin-simplification-plan.md Phase 8, D4): with One at a time off, each game lists its real
// queue. Live = question_candidates via /api/admin/trivia/live-review (it was always empty: the old list read
// trivia_questions); Speed = speed_trivia_review_queue via /api/admin/trivia/quick-review. Decisions go through those
// routes' Keep / Reject, never a plain status update.

const LIVE_ID = "85000000-0000-4000-8000-000000000001";
const SPEED_ID = "95000000-0000-4000-8000-000000000001";
const HASH = "a".repeat(64);

const liveItem = {
  id: LIVE_ID, question: "Which band recorded Bohemian Rhapsody?", answer: "Queen", acceptableAnswers: ["Queen band"],
  category: "Music", difficulty: "easy", area: null, era: null, sourceUrl: null, whyTrue: null, source: "chatgpt",
  createdAt: "2026-12-12T01:00:00Z", audience: { score: 5, familiar: 5, fun: 4, estCorrect: 70, flags: [] },
  possibleRepeat: null, edited: false, fromSpeed: null, overStarCap: false,
};
const speedItem = {
  id: SPEED_ID, question: "Which planet is called the Red Planet?", options: ["Mars", "Venus", "Jupiter", "Saturn"], correctAnswer: 0,
  category: "Science", difficulty: "easy", createdAt: "2026-12-12T01:00:00Z", recent: true, source: "chatgpt", contentHash: HASH, audience: null,
};

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
let request: ReturnType<typeof vi.fn<typeof fetch>>;
type LiveFixture = Omit<typeof liveItem, "sourceUrl" | "whyTrue" | "audience"> & { sourceUrl: string | null; whyTrue: string | null; audience: { score: number; familiar: number; fun: number; estCorrect: number; flags: string[] } };
type SpeedFixture = Omit<typeof speedItem, "audience"> & { audience: LiveFixture["audience"] | null; match?: { id: string; question: string; answer: string }; note?: string; whyTrue?: string; sourceUrl?: string };
let live: LiveFixture[];
const ANSWER = { questionSlug: "pompeii-volcano", keyHash: "b".repeat(32), normalizedAnswer: "vesuvio", promptVersion: 2,
  question: "Which volcano buried Pompeii?", answer: "Mount Vesuvius", createdAt: "2026-12-12T01:00:00Z" };
let answers: typeof ANSWER[];
let answersGet: { body: unknown; status: number } | null;
let answersPost: { body: unknown; status: number };
let speed: SpeedFixture[];
const STOPS = "/api/admin/trivia/stopped-topics";
const STOP_ID = "75000000-0000-4000-8000-000000000001";
let stops: { id: string; term: string; createdAt: string }[];
const posts = (path: string) => request.mock.calls
  .filter(([url, init]) => String(url).startsWith(path) && init?.method === "POST")
  .map(([, init]) => JSON.parse(String(init?.body)));

beforeEach(() => {
  live = [liveItem];
  speed = [speedItem];
  answers = [];
  answersGet = null;
  answersPost = { body: { ok: true, decided: true }, status: 200 };
  stops = [{ id: STOP_ID, term: "Jazz", createdAt: "2026-12-26T00:00:00Z" }];
  request = vi.fn<typeof fetch>().mockImplementation(async (url, init) => {
    const path = String(url);
    if (path.startsWith(STOPS)) {
      if (init?.method !== "POST") return json({ ok: true, stops });
      const body = JSON.parse(String(init.body));
      if (body.action === "preview") return json({ ok: true, count: 2, questions: [
        { id: LIVE_ID, game: "live", question: liveItem.question }, { id: SPEED_ID, game: "speed", question: "A Queen Speed question?" }] });
      if (body.action === "stop") {
        live = [];
        speed = [];
        return json({ ok: true, stop: { id: STOP_ID, term: body.term, createdAt: "x" }, existed: false, live: [LIVE_ID], speed: [SPEED_ID] });
      }
      if (body.action === "undo") {
        live = [liveItem];
        speed = [speedItem];
        return json({ ok: true, live: body.live, speed: body.speed, removed: true });
      }
      return json({ ok: true, removed: true });
    }
    if (path.startsWith("/api/admin/trivia/live-answers")) {
      if (init?.method === "POST") return json(answersPost.body, answersPost.status);
      if (answersGet) return json(answersGet.body, answersGet.status);
      return json({ ok: true, items: answers });
    }
    if (path.startsWith("/api/admin/trivia/live-review")) {
      if (init?.method === "POST") return json({ ok: true, decidedIds: JSON.parse(String(init.body)).ids });
      return json({ ok: true, items: live, total: live.length, kept: 3, categories: ["Music"], waiting: { waiting: 0, prUrl: "" } });
    }
    if (path.startsWith("/api/admin/trivia/quick-review")) {
      if (init?.method === "POST") {
        const body = JSON.parse(String(init.body));
        if (body.action === "keep") return json({ ok: true, rows: body.rows.map((row: { id: string }) => ({ id: row.id, outcome: "queued" })) });
        return json({ ok: true, rejected: body.ids });
      }
      return json({ ok: true, items: speed, total: speed.length, counts: { queued: 0, needsLook: 0, repeats: 0 } });
    }
    return json({ ok: false, error: `unexpected ${path}` });
  });
  vi.stubGlobal("fetch", request);
});
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

describe("Question Review lists", () => {
  it("Phase 13: shows Answers only when the two AI checks disagree on one, and saves Andrew's call", async () => {
    render(createElement(TriviaPendingReviewSection));
    await screen.findByTestId(`live-row-${LIVE_ID}`);
    expect(screen.queryByRole("button", { name: /^Answers/ })).toBeNull();
    cleanup();

    answers = [ANSWER];
    render(createElement(TriviaPendingReviewSection));
    const tab = await screen.findByRole("button", { name: /^Answers/ });
    expect(tab.textContent).toBe("Answers1");
    fireEvent.click(tab);
    const row = await screen.findByTestId("answer-row-pompeii-volcano");
    expect(row.textContent).toContain("Which volcano buried Pompeii?");
    expect(row.textContent).toContain("Mount Vesuvius");
    expect(row.textContent).toContain("vesuvio");
    fireEvent.click(within(row).getByRole("button", { name: "Accept" }));
    await waitFor(() => expect(screen.queryByTestId("answer-row-pompeii-volcano")).toBeNull());
    expect(posts("/api/admin/trivia/live-answers")).toEqual([{ action: "accept", key: {
      questionSlug: "pompeii-volcano", keyHash: "b".repeat(32), normalizedAnswer: "vesuvio", promptVersion: 2 } }]);
    expect(screen.getByRole("status").textContent).toBe("Saved.");
    expect(screen.getByRole("button", { name: /^Answers/ }).textContent).toBe("Answers0");
  });

  // F-D6 (CR-D.3): a ruling already decided elsewhere says so and reloads the list, never "Saved.".
  it("says when an answer was already decided, and reloads the list", async () => {
    answers = [ANSWER];
    answersPost = { body: { ok: false, error: "Already decided." }, status: 409 };
    render(createElement(TriviaPendingReviewSection));
    fireEvent.click(await screen.findByRole("button", { name: /^Answers/ }));
    const row = await screen.findByTestId("answer-row-pompeii-volcano");
    const gets = () => request.mock.calls.filter(([url, init]) => String(url).startsWith("/api/admin/trivia/live-answers") && init?.method !== "POST").length;
    expect(gets()).toBe(1);
    answers = [];
    fireEvent.click(within(row).getByRole("button", { name: "Accept" }));
    expect(await screen.findByText("Already decided.")).toBeTruthy();
    await waitFor(() => expect(gets()).toBe(2));
    await waitFor(() => expect(screen.queryByTestId("answer-row-pompeii-volcano")).toBeNull());
    expect(screen.queryByText("Saved.")).toBeNull();
    expect(screen.getByText("Already decided.")).toBeTruthy();
  });

  // F-D7 (CR-D.3): a failed load shows the Answers tab with its error, not nothing.
  it("shows the Answers tab and its error when the answers can't load", async () => {
    answersGet = { body: { ok: false, error: "Couldn't load answers." }, status: 500 };
    render(createElement(TriviaPendingReviewSection));
    fireEvent.click(await screen.findByRole("button", { name: /^Answers/ }));
    expect(await screen.findByText("Couldn't load answers.")).toBeTruthy();
  });

  it("Phase 13: shows the key check's doubt about a waiting question's answer", async () => {
    live = [{ ...liveItem, keyNote: "Answer may be wrong: Freddie Mercury sang it." } as LiveFixture];
    render(createElement(TriviaPendingReviewSection));
    const row = await screen.findByTestId(`live-row-${LIVE_ID}`);
    expect(row.textContent).toContain("Answer may be wrong: Freddie Mercury sang it.");
  });

  it("lists a waiting Live candidate with One at a time off, and keeps the selected through the Live route", async () => {
    render(createElement(TriviaPendingReviewSection));
    const row = await screen.findByTestId(`live-row-${LIVE_ID}`);
    expect(row.textContent).toContain("Which band recorded Bohemian Rhapsody?");
    expect(row.textContent).toContain("Queen");
    expect(row.textContent).toContain("Also accept: Queen band");
    expect(screen.getByRole("button", { name: "Publish (3)" })).toBeTruthy();
    // Tab counts come from the real queues.
    await waitFor(() => expect(screen.getByRole("button", { name: /^Live/ }).textContent).toBe("Live1"));
    await waitFor(() => expect(screen.getByRole("button", { name: /^Speed/ }).textContent).toBe("Speed1"));

    fireEvent.click(within(row).getByRole("checkbox"));
    fireEvent.click(screen.getByRole("button", { name: "Keep selected (1)" }));
    await waitFor(() => expect(screen.queryByTestId(`live-row-${LIVE_ID}`)).toBeNull());
    expect(posts("/api/admin/trivia/live-review")).toEqual([{ action: "keep", ids: [LIVE_ID] }]);
    expect(screen.getByRole("button", { name: "Publish (4)" })).toBeTruthy();
    expect(screen.getByRole("button", { name: /^Live/ }).textContent).toBe("Live0");
  });

  it("opens on Speed when only Speed has questions, and decides through the Quick Review RPC route", async () => {
    live = [];
    render(createElement(TriviaPendingReviewSection));
    await waitFor(() => expect(screen.getByRole("button", { name: /^Speed/ }).getAttribute("aria-pressed")).toBe("true"));
    const row = await screen.findByTestId(`speed-row-${SPEED_ID}`);
    expect(row.textContent).toContain("✓ Mars");

    fireEvent.click(within(row).getByRole("button", { name: "Keep" }));
    await waitFor(() => expect(screen.queryByTestId(`speed-row-${SPEED_ID}`)).toBeNull());
    expect(posts("/api/admin/trivia/quick-review")).toEqual([{ action: "keep", rows: [{ id: SPEED_ID, contentHash: HASH }] }]);
    // No plain status write: nothing posts to the old trivia_questions bulk route.
    expect(request.mock.calls.some(([url]) => String(url).startsWith("/api/admin/trivia/questions"))).toBe(false);
  });

  it("rejects a Speed row as a quality reject", async () => {
    live = [];
    render(createElement(TriviaPendingReviewSection));
    const row = await screen.findByTestId(`speed-row-${SPEED_ID}`);
    fireEvent.click(within(row).getByRole("button", { name: "Reject" }));
    await waitFor(() => expect(screen.queryByTestId(`speed-row-${SPEED_ID}`)).toBeNull());
    expect(posts("/api/admin/trivia/quick-review")).toEqual([{ action: "reject", ids: [SPEED_ID], reason: "quality" }]);
  });

  it("One at a time shows Quick Review over the same queue", async () => {
    render(createElement(TriviaPendingReviewSection));
    await screen.findByTestId(`live-row-${LIVE_ID}`);
    fireEvent.click(screen.getByRole("button", { name: "One at a time" }));
    expect(await screen.findByTestId("live-review-card")).toBeTruthy();
    expect(screen.queryByTestId(`live-row-${LIVE_ID}`)).toBeNull();
  });

  it("shows the warnings and fact-check aids in list mode", async () => {
    live = [{ ...liveItem, overStarCap: true, sourceUrl: "https://example.com/s", whyTrue: "Because it is.", audience: { score: 3, familiar: 3, fun: 3, estCorrect: 50, flags: ["obscure-fact"] } }];
    speed = [{ ...speedItem, match: { id: "m1", question: "Old Mars question?", answer: "Mars" }, audience: { score: 3, familiar: 3, fun: 3, estCorrect: 50, flags: ["bad-distractors"] }, whyTrue: "Mars is red.", sourceUrl: "https://example.com/m" }];
    render(createElement(TriviaPendingReviewSection));
    const liveRow = await screen.findByTestId(`live-row-${LIVE_ID}`);
    expect(liveRow.textContent).toContain("Over star cap");
    expect(liveRow.textContent).toContain("Obscure fact");
    expect(within(liveRow).getByRole("link", { name: "Source" }).getAttribute("href")).toBe("https://example.com/s");
    expect(liveRow.textContent).not.toContain("Because it is.");
    fireEvent.click(within(liveRow).getByRole("button", { name: "Why" }));
    expect(liveRow.textContent).toContain("Because it is.");

    fireEvent.click(screen.getByRole("button", { name: /^Speed/ }));
    const speedRow = await screen.findByTestId(`speed-row-${SPEED_ID}`);
    expect(speedRow.textContent).toContain("Repeats: Old Mars question? (Mars)");
    expect(speedRow.textContent).toContain("Weak options");
    expect(within(speedRow).getByRole("link", { name: "Source" })).toBeTruthy();
    fireEvent.click(within(speedRow).getByRole("button", { name: "Why" }));
    expect(speedRow.textContent).toContain("Mars is red.");
  });

  it("shows a Speed note when there is no repeat match", async () => {
    live = [];
    speed = [{ ...speedItem, note: "Needs a look." }];
    render(createElement(TriviaPendingReviewSection));
    const row = await screen.findByTestId(`speed-row-${SPEED_ID}`);
    expect(row.textContent).toContain("Needs a look.");
  });

  it("keeps 250 selected Speed rows in batches of 200 and 50", async () => {
    live = [];
    speed = Array.from({ length: 250 }, (_, index) => ({ ...speedItem, id: `95000000-0000-4000-8000-${String(index).padStart(12, "0")}` }));
    render(createElement(TriviaPendingReviewSection));
    const first = await screen.findByTestId(`speed-row-${speed[0].id}`);
    fireEvent.click(within(first.closest("table")!).getByRole("checkbox", { name: "Select all" }));
    fireEvent.click(screen.getByRole("button", { name: "Keep selected (250)" }));
    await waitFor(() => expect(posts("/api/admin/trivia/quick-review")).toHaveLength(2));
    expect(posts("/api/admin/trivia/quick-review").map((body) => body.rows.length)).toEqual([200, 50]);
  });

  it("reloads after a changed outcome", async () => {
    live = [];
    const base = request.getMockImplementation()!;
    request.mockImplementation(async (url, init) => {
      if (String(url).startsWith("/api/admin/trivia/quick-review") && init?.method === "POST" && JSON.parse(String(init.body)).action === "keep") {
        return json({ ok: true, rows: [{ id: SPEED_ID, outcome: "changed" }] });
      }
      return base(url, init);
    });
    render(createElement(TriviaPendingReviewSection));
    const row = await screen.findByTestId(`speed-row-${SPEED_ID}`);
    const gets = () => request.mock.calls.filter(([u, i]) => String(u).startsWith("/api/admin/trivia/quick-review") && !i?.method).length;
    const before = gets();
    fireEvent.click(within(row).getByRole("button", { name: "Keep" }));
    await waitFor(() => expect(gets()).toBe(before + 1));
    expect(await screen.findByText("Some changed since they loaded. Check them and keep again.")).toBeTruthy();
  });

  it("disables One at a time while a list is busy", async () => {
    live = [];
    const base = request.getMockImplementation()!;
    let release: () => void = () => {};
    request.mockImplementation(async (url, init) => {
      if (String(url).startsWith("/api/admin/trivia/quick-review") && init?.method === "POST") {
        await new Promise<void>((resolve) => { release = resolve; });
      }
      return base(url, init);
    });
    render(createElement(TriviaPendingReviewSection));
    const row = await screen.findByTestId(`speed-row-${SPEED_ID}`);
    fireEvent.click(within(row).getByRole("button", { name: "Keep" }));
    await waitFor(() => expect((screen.getByRole("button", { name: "One at a time" }) as HTMLButtonElement).disabled).toBe(true));
    release();
    await waitFor(() => expect((screen.getByRole("button", { name: "One at a time" }) as HTMLButtonElement).disabled).toBe(false));
  });

  it("Too much of this: shows the count, stops, clears both games, and Undo brings them back", async () => {
    live = [{ ...liveItem, subject: "Bohemian Rhapsody" } as LiveFixture];
    render(createElement(TriviaPendingReviewSection));
    const row = await screen.findByTestId(`live-row-${LIVE_ID}`);
    await screen.findByTestId(`speed-row-${SPEED_ID}`);
    fireEvent.click(within(row).getByRole("button", { name: "Too much of this" }));

    const box = screen.getByRole("dialog");
    const stop = within(box).getByRole("button", { name: "Stop" }) as HTMLButtonElement;
    expect(within(box).getByRole("button", { name: "Bohemian Rhapsody" })).toBeTruthy();
    expect(stop.disabled).toBe(true);
    fireEvent.click(within(box).getByRole("button", { name: "Queen" }));
    expect((within(box).getByRole("textbox", { name: "Topic" }) as HTMLInputElement).value).toBe("Queen");
    fireEvent.click(await within(box).findByRole("button", { name: "2 waiting" }));
    expect(box.textContent).toContain("A Queen Speed question? · Speed");
    // Typing again hides the old count, so Stop waits for the new one.
    fireEvent.change(within(box).getByRole("textbox", { name: "Topic" }), { target: { value: "Queen band" } });
    expect(stop.disabled).toBe(true);
    await waitFor(() => expect(stop.disabled).toBe(false));
    fireEvent.click(stop);

    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    await waitFor(() => expect(screen.queryByTestId(`live-row-${LIVE_ID}`)).toBeNull());
    expect(screen.queryByTestId(`speed-row-${SPEED_ID}`)).toBeNull();
    expect(screen.getByRole("button", { name: /^Live/ }).textContent).toBe("Live0");
    expect(screen.getByRole("button", { name: /^Speed/ }).textContent).toBe("Speed0");
    expect(screen.getByText("Stopped Queen band. Rejected 2.")).toBeTruthy();
    expect(posts(STOPS).at(-1)).toEqual({ action: "stop", stopId: expect.stringMatching(/^[0-9a-f-]{36}$/), term: "Queen band", game: "live", id: LIVE_ID });

    fireEvent.click(screen.getByRole("button", { name: "Undo" }));
    await screen.findByTestId(`live-row-${LIVE_ID}`);
    await screen.findByTestId(`speed-row-${SPEED_ID}`);
    expect(screen.getByRole("button", { name: /^Live/ }).textContent).toBe("Live1");
    expect(screen.getByRole("button", { name: /^Speed/ }).textContent).toBe("Speed1");
    expect(screen.getByText("Undone.")).toBeTruthy();
    expect(posts(STOPS).at(-1)).toEqual({ action: "undo", id: STOP_ID, live: [LIVE_ID], speed: [SPEED_ID], existed: false });
  });

  it("lists the stopped topics and removes one", async () => {
    render(createElement(TriviaPendingReviewSection));
    fireEvent.click(screen.getByRole("button", { name: "Stopped" }));
    fireEvent.click(await screen.findByRole("button", { name: "Remove Jazz" }));
    expect(await screen.findByText("None.")).toBeTruthy();
    expect(posts(STOPS)).toEqual([{ action: "remove", id: STOP_ID }]);
  });

  // CR1 F2: a stop that takes the row being edited on the other tab must not leave that list locked.
  for (const editor of ["speed", "live"] as const) {
    it(`drops the ${editor} draft when a stop on the other tab takes its row`, async () => {
      render(createElement(TriviaPendingReviewSection));
      await screen.findByTestId(`live-row-${LIVE_ID}`);
      await screen.findByTestId(`speed-row-${SPEED_ID}`);
      const tab = (name: "live" | "speed") => fireEvent.click(screen.getByRole("button", { name: name === "live" ? /^Live/ : /^Speed/ }));
      const other = editor === "speed" ? "live" : "speed";
      const rowOf = (game: "live" | "speed") => screen.getByTestId(`${game}-row-${game === "live" ? LIVE_ID : SPEED_ID}`);
      tab(editor);
      fireEvent.click(within(rowOf(editor)).getByRole("button", { name: "Edit" }));
      tab(other);
      fireEvent.click(within(rowOf(other)).getByRole("button", { name: "Too much of this" }));
      const box = screen.getByRole("dialog");
      fireEvent.click(within(box).getByRole("button", { name: other === "live" ? "Queen" : "Mars" }));
      const stop = within(box).getByRole("button", { name: "Stop" }) as HTMLButtonElement;
      await waitFor(() => expect(stop.disabled).toBe(false));
      fireEvent.click(stop);
      await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
      tab(editor);
      const select = document.getElementById(`${editor}-review-category`) as HTMLSelectElement;
      await waitFor(() => expect(select.disabled).toBe(false));
    });
  }

  // CR1 F2: the reread after a stop can also leave the edited row off the page (Speed shrinks back to 50).
  it("drops a draft whose row the reread no longer holds", async () => {
    const other = "95000000-0000-4000-8000-000000000002";
    speed = [speedItem, { ...speedItem, id: other }];
    render(createElement(TriviaPendingReviewSection));
    const row = await screen.findByTestId(`live-row-${LIVE_ID}`);
    await screen.findByTestId(`speed-row-${other}`);
    fireEvent.click(screen.getByRole("button", { name: /^Speed/ }));
    fireEvent.click(within(screen.getByTestId(`speed-row-${other}`)).getByRole("button", { name: "Edit" }));
    fireEvent.click(screen.getByRole("button", { name: /^Live/ }));
    fireEvent.click(within(row).getByRole("button", { name: "Too much of this" }));
    const box = screen.getByRole("dialog");
    fireEvent.click(within(box).getByRole("button", { name: "Queen" }));
    const stop = within(box).getByRole("button", { name: "Stop" }) as HTMLButtonElement;
    await waitFor(() => expect(stop.disabled).toBe(false));
    fireEvent.click(stop);
    await waitFor(() => expect(screen.queryByTestId(`speed-row-${other}`)).toBeNull());
    fireEvent.click(screen.getByRole("button", { name: /^Speed/ }));
    const select = document.getElementById("speed-review-category") as HTMLSelectElement;
    await waitFor(() => expect(select.disabled).toBe(false));
  });

  // CR1 F3: tapping the same chip after a failed count asks again.
  it("asks for the count again when the same chip is tapped after an error", async () => {
    const base = request.getMockImplementation()!;
    let previews = 0;
    request.mockImplementation(async (url, init) => {
      if (String(url).startsWith(STOPS) && init?.method === "POST" && JSON.parse(String(init.body)).action === "preview" && ++previews === 1) {
        return json({ ok: false, error: "Couldn't do that. Try again." }, 503);
      }
      return base(url, init);
    });
    render(createElement(TriviaPendingReviewSection));
    const row = await screen.findByTestId(`live-row-${LIVE_ID}`);
    fireEvent.click(within(row).getByRole("button", { name: "Too much of this" }));
    const box = screen.getByRole("dialog");
    fireEvent.click(within(box).getByRole("button", { name: "Queen" }));
    await within(box).findByRole("alert");
    fireEvent.click(within(box).getByRole("button", { name: "Queen" }));
    const stop = within(box).getByRole("button", { name: "Stop" }) as HTMLButtonElement;
    await waitFor(() => expect(stop.disabled).toBe(false));
    expect(previews).toBe(2);
  });

  // CR1 F7: a retry of the same topic carries the same id, so the server can answer with what the lost press rejected.
  it("sends the same stop id when a failed Stop is pressed again, and another for another topic", async () => {
    const base = request.getMockImplementation()!;
    request.mockImplementation(async (url, init) => {
      if (String(url).startsWith(STOPS) && init?.method === "POST" && JSON.parse(String(init.body)).action === "stop") {
        return json({ ok: false, error: "Couldn't do that. Try again." }, 503);
      }
      return base(url, init);
    });
    render(createElement(TriviaPendingReviewSection));
    const row = await screen.findByTestId(`live-row-${LIVE_ID}`);
    fireEvent.click(within(row).getByRole("button", { name: "Too much of this" }));
    const box = screen.getByRole("dialog");
    const stop = within(box).getByRole("button", { name: "Stop" }) as HTMLButtonElement;
    const sent = () => posts(STOPS).filter((body) => body.action === "stop");
    const press = async (term?: string) => {
      if (term) fireEvent.change(within(box).getByRole("textbox", { name: "Topic" }), { target: { value: term } });
      await waitFor(() => expect(stop.disabled).toBe(false));
      const before = sent().length;
      fireEvent.click(stop);
      await waitFor(() => expect(sent()).toHaveLength(before + 1));
      await within(box).findByRole("alert");
    };
    await press("Queen");
    await press();
    await press("Freddie Mercury");
    // The same topic to the server, however it is typed.
    await press("the queen");
    const ids = sent().map((body) => body.stopId);
    expect(ids[0]).toMatch(/^[0-9a-f-]{36}$/);
    expect(ids[1]).toBe(ids[0]);
    expect(ids[2]).not.toBe(ids[0]);
    expect(ids[3]).toBe(ids[0]);
  });

  it("has no plain status-update approve route", () => {
    // Decisions go through the Quick Review RPCs only; this route once set trivia_questions.status with no review.
    expect(existsSync("app/api/admin/trivia/questions/route.ts")).toBe(false);
  });
});
