// @vitest-environment jsdom
import { createElement } from "react";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { hasWords, shareLink } from "@/lib/crowdSourced/survey/page";

// The survey page (docs/crowd-sourced-plan.md S3) against a made-up server. createElement, not JSX (*.test.ts glob).
// Whether it all fits at 289×568 is checked in a browser: jsdom can't lay out.

const haptics = vi.hoisted(() => vi.fn());
vi.mock("@/lib/haptics", () => ({ haptic: haptics }));

const { SurveyPage } = await import("@/components/ask/SurveyPage");

type Reply = { status: number; body?: object } | "lost";
interface Call { route: string; body: Record<string, unknown>; at: number }

const questions = (from: number, n = 10) => Array.from({ length: n }, (_, i) => ({ id: `cs-${from + i}`, question: `Question ${from + i}?` }));
const sitting = (from = 101, answered = 0, n = 10) => ({ status: 200, body: { ok: true, code: "ABC234", answered, questions: questions(from, n), sitting: `s${from}` } });
const saved: Reply = { status: 200, body: { ok: true, saved: true } };

let calls: Call[] = [];
let replies: Record<string, Reply[]> = {};
let reduce = false;

const serve = (route: string, ...list: Reply[]) => (replies[route] ??= []).push(...list);

beforeEach(() => {
  vi.useFakeTimers();
  calls = [];
  replies = {};
  reduce = false;
  haptics.mockClear();
  window.history.replaceState(null, "", "/ask?s=reddit-samplesize&r=XYZ789");
  HTMLCanvasElement.prototype.getContext = (() => null) as typeof HTMLCanvasElement.prototype.getContext;
  vi.stubGlobal("matchMedia", (query: string) => ({
    matches: reduce && query.includes("reduced-motion"), addEventListener: () => {}, removeEventListener: () => {},
  }));
  vi.stubGlobal("fetch", vi.fn(async (url: string, init: RequestInit) => {
    const route = url.replace("/api/ask/", "");
    calls.push({ route, body: JSON.parse(String(init.body)) as Record<string, unknown>, at: Date.now() });
    const reply = replies[route]?.shift() ?? (route === "answer" ? saved : sitting());
    if (reply === "lost") throw new TypeError("no connection");
    return new Response(JSON.stringify(reply.body ?? {}), { status: reply.status });
  }));
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
  Reflect.deleteProperty(navigator, "share");
  Reflect.deleteProperty(navigator, "clipboard");
});

const pass = (ms: number) => act(async () => void (await vi.advanceTimersByTimeAsync(ms)));
const button = (name: string | RegExp) => screen.getByRole("button", { name });
const box = () => screen.getByRole<HTMLInputElement>("textbox", { name: "Your answer" });
const panel = () => document.querySelector("[data-moment]") as HTMLElement;
const sparks = () => document.querySelector("[data-sparks]");
const page = () => document.body.textContent ?? "";
const NO_COUNTS = /said that|so far|first to say|in 100|First!|Skipped|others?\b/i;
const burst = () => document.querySelector("[data-burst]") as HTMLElement | null;
const said = () => screen.getAllByRole("status").map((node) => node.textContent).join("");
const answers = () => calls.filter((c) => c.route === "answer");
const heading = () => screen.getByRole("heading").textContent;

const open = async (reply = sitting()) => {
  serve("start", reply);
  render(createElement(SurveyPage));
  fireEvent.click(button("I'm 18 or older"));
  await pass(0);
};

/** Types and submits, then waits out the pacing. */
const answer = async (text = "Pizza") => {
  fireEvent.change(box(), { target: { value: text } });
  fireEvent.click(button(/^(Submit|Try again)$/));
  await pass(1_700);
};

const skip = async () => {
  fireEvent.click(button("Skip"));
  await pass(0);
};

describe("welcome", () => {
  it("shows the approved words and asks the server nothing until the 18+ tap", async () => {
    render(createElement(SurveyPage));
    expect(heading()).toBe("Type the first thing that pops into your head!");
    expect(screen.getByText("Help build our next game by answering survey questions.")).toBeTruthy();
    expect(screen.getByRole("link", { name: "Privacy" }).getAttribute("href")).toBe("/privacy");
    await pass(60_000);
    expect(calls).toEqual([]);
  });

  it("starts with the link's source and share code", async () => {
    await open();
    expect(calls).toEqual([{ route: "start", at: calls[0].at, body: { adult: true, s: "reddit-samplesize", r: "XYZ789", website: "" } }]);
    expect(heading()).toBe("Question 101?");
    expect(screen.getByText("Question 1")).toBeTruthy();
    expect(said()).not.toMatch(/said that|so far/);
  });

  it("offers another go after a lost connection, and says Back soon when the server can't", async () => {
    serve("start", "lost", { status: 503 });
    render(createElement(SurveyPage));
    fireEvent.click(button("I'm 18 or older"));
    await pass(0);
    fireEvent.click(button("Try again"));
    await pass(0);
    expect(heading()).toBe("Back soon.");
  });

  it("goes straight to the end for someone who has answered everything", async () => {
    await open(sitting(101, 972, 0));
    expect(heading()).toBe("You've answered them all.");
    expect(button("Send it to friends")).toBeTruthy();
  });
});

describe("an answer", () => {
  it("is saved, then the next question is ready, with no count and no answer shown back", async () => {
    await open();
    await answer("  My charger ");
    expect(answers()[0].body).toEqual({ sitting: "s101", questionId: "cs-101", answer: "My charger", website: "" });
    expect(heading()).toBe("Question 102?");
    expect(box().value).toBe("");
    expect(screen.getByText("Question 2")).toBeTruthy();
    expect(page()).not.toMatch(NO_COUNTS);
    expect(page()).not.toContain("My charger");
    expect(said()).toBe("Saved.");
    expect(haptics.mock.calls).toEqual([["selection"]]);
  });

  it("plays its moment once, and a tap on the crowd skips it", async () => {
    await open();
    const before = Number(panel().dataset.momentId);
    await answer();
    expect([panel().dataset.moment, Number(panel().dataset.momentId), panel().dataset.done]).toEqual(["cheer", before + 1, "false"]);
    await pass(5_000);
    expect(Number(panel().dataset.momentId)).toBe(before + 1);
    fireEvent.click(panel());
    expect(panel().dataset.done).toBe("true");
    await answer();
    expect([Number(panel().dataset.momentId), panel().dataset.done]).toEqual([before + 2, "false"]);
  });

  it("never brings a count back, even from an old server that still sends one", async () => {
    await open();
    serve("answer", { status: 200, body: { ok: true, same: 1, total: 1 } }, { status: 200, body: { ok: true, same: 2, total: 100 } });
    await answer();
    expect(page()).not.toMatch(NO_COUNTS);
    await answer();
    expect(page()).not.toMatch(NO_COUNTS);
    expect(said()).not.toMatch(NO_COUNTS);
    expect(heading()).toBe("Question 103?");
  });

  it("is quietly refused with nothing at all: no cheer, no sparks, on to the next", async () => {
    await open();
    serve("answer", { status: 200, body: { ok: true } });
    await answer();
    expect([panel().dataset.moment, sparks(), said()]).toEqual(["none", null, ""]);
    expect(heading()).toBe("Question 102?");
  });

  it("cheers the whole crowd and pops the next question with sparks", async () => {
    await open();
    expect(sparks()).toBeNull();
    await answer();
    expect(panel().dataset.moment).toBe("cheer");
    expect(sparks()).not.toBeNull();
    expect(sparks()?.getAttribute("aria-hidden")).toBe("true");
    expect(screen.getByRole("heading").className).toContain("animate-ask-q-pop");
  });

  it("has no sparks under Reduce Motion, and the question just fades in", async () => {
    reduce = true;
    await open();
    await answer();
    expect(panel().dataset.moment).toBe("cheer");
    expect(sparks()).toBeNull();
    expect(screen.getByRole("heading").className).toContain("motion-reduce:animate-ask-fade");
  });

  it("needs a letter or a number", async () => {
    await open();
    for (const text of ["", "   ", "!!!", "🍕"]) {
      await answer(text);
    }
    expect(answers()).toEqual([]);
  });

  it("is never sent sooner than the server allows", async () => {
    await open();
    await answer();
    fireEvent.change(box(), { target: { value: "Tacos" } });
    fireEvent.click(button("Submit"));
    fireEvent.click(button("Submit"));
    await pass(0);
    await pass(10_000);
    expect(answers()).toHaveLength(2);
    // The first waits for the questions to be read, the second for the first.
    expect(answers()[0].at - calls[0].at).toBeGreaterThanOrEqual(1_600);

    fireEvent.click(button("Skip"));
    await pass(0);
    fireEvent.change(box(), { target: { value: "Wings" } });
    fireEvent.click(button("Submit"));
    await pass(1_500);
    expect(answers()).toHaveLength(3);
    await pass(200);
    expect(answers()).toHaveLength(4);
    expect(answers()[3].at - answers()[2].at).toBeGreaterThanOrEqual(1_600);
  });

  it("survives a lost connection: one retry with the same question", async () => {
    await open();
    serve("answer", "lost", saved);
    await answer();
    await pass(1_100);
    expect(answers().map((c) => c.body.questionId)).toEqual(["cs-101", "cs-101"]);
    expect(heading()).toBe("Question 102?");
  });

  it("keeps what was typed when it can't be saved", async () => {
    await open();
    serve("answer", "lost", "lost");
    await answer("Batteries");
    await pass(1_100);
    expect(screen.getByRole("alert").textContent).toBe("Couldn't save. Try again.");
    expect(box().value).toBe("Batteries");
    expect(heading()).toBe("Question 101?");
    await pass(10_000);
    expect(answers()).toHaveLength(2);
    fireEvent.click(button("Try again"));
    await pass(1_700);
    expect(answers()[2].body).toMatchObject({ questionId: "cs-101", answer: "Batteries" });
    expect(heading()).toBe("Question 102?");
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("gets fresh questions when the sitting is too old, and finds the person again when the cookie is gone", async () => {
    await open();
    serve("answer", { status: 400, body: { ok: false, code: "stale" } });
    serve("next", sitting(201));
    await answer();
    expect(heading()).toBe("Question 201?");
    serve("answer", { status: 401, body: { ok: false, code: "start" } });
    serve("start", sitting(301));
    await answer();
    expect(heading()).toBe("Question 301?");
    expect(calls.at(-1)?.body).toMatchObject({ adult: true });
  });

  it("moves on when the question was switched off, asking for more only when none are left", async () => {
    await open();
    serve("answer", { status: 400, body: { ok: false, code: "unknown_question" } });
    await answer();
    expect(heading()).toBe("Question 102?");
    expect(calls.some((c) => c.route === "next")).toBe(false);
    serve("answer", { status: 400, body: { ok: false, code: "unknown_question" } });
    await answer();
    expect(heading()).toBe("Question 103?");
    expect(calls.some((c) => c.route === "next")).toBe(false);
  });

  it("asks for more when the question switched off was the last one", async () => {
    await open(sitting(101, 0, 1));
    serve("answer", { status: 400, body: { ok: false, code: "unknown_question" } });
    serve("next", sitting(201));
    await answer();
    expect(calls.some((c) => c.route === "next")).toBe(true);
    expect(heading()).toBe("Question 201?");
  });

  it("goes away politely when the page is switched off", async () => {
    await open();
    serve("answer", { status: 404, body: { ok: false, code: "not_available" } });
    await answer();
    expect(heading()).toBe("Back soon.");
  });
});

describe("skip", () => {
  it("is sent as a skip, with a shrug and no buzz", async () => {
    await open();
    serve("answer", { status: 200, body: { ok: true, skipped: true } });
    await skip();
    expect(answers()[0].body).toEqual({ sitting: "s101", questionId: "cs-101", skip: true, website: "" });
    expect(panel().dataset.moment).toBe("skip");
    expect(sparks()).toBeNull();
    expect(said()).toBe("Skipped.");
    expect(heading()).toBe("Question 102?");
    expect(haptics).not.toHaveBeenCalled();
  });

  it("that failed is tried again by Try again", async () => {
    await open();
    serve("answer", "lost", "lost", { status: 200, body: { ok: true, skipped: true } });
    await skip();
    await pass(1_100);
    fireEvent.click(button("Try again"));
    await pass(0);
    expect(answers()[2].body).toMatchObject({ skip: true, questionId: "cs-101" });
    expect(heading()).toBe("Question 102?");
  });
});

describe("a run of 100 (D151)", () => {
  const skipped: Reply = { status: 200, body: { ok: true, skipped: true } };
  const skips = async (n: number) => {
    replies.answer = Array.from({ length: n }, () => skipped);
    for (let i = 0; i < n; i += 1) {
      const over = burst();
      if (over) fireEvent.click(over);
      await skip();
    }
  };
  const nexts = () => calls.filter((c) => c.route === "next");

  it("goes from ten to the next ten without stopping, with the burst", async () => {
    await open();
    await skips(9);
    serve("next", sitting(201));
    await answer();
    expect(heading()).toBe("Question 201?");
    expect(screen.getByText("Question 11")).toBeTruthy();
    expect(box().value).toBe("");
    expect([panel().dataset.moment, burst()?.dataset.burst, said()]).toEqual(["cheer", "ten", "Saved."]);
    expect(screen.queryByRole("button", { name: "Send it to friends" })).toBeNull();
    await pass(1_500);
    expect(burst()).toBeNull();
    // Answered against the new ten, not the old.
    await answer("Tacos");
    expect(answers().at(-1)?.body).toMatchObject({ sitting: "s201", questionId: "cs-201", answer: "Tacos" });
    expect(screen.getByText("Question 12")).toBeTruthy();
  });

  it("stops at 100 to offer sharing or more, then starts another run", async () => {
    await open();
    serve("next", ...Array.from({ length: 9 }, (_, i) => sitting(201 + i * 10)));
    await skips(99);
    expect(screen.getByText("Question 100")).toBeTruthy();
    expect(nexts()).toHaveLength(9);
    await skips(1);
    expect(nexts()).toHaveLength(9);
    expect(heading()).toBe("100 done.");
    expect(screen.getByText("Send it to 3 friends. See if they agree.")).toBeTruthy();
    expect(burst()?.dataset.burst).toBe("ten");
    fireEvent.click(burst() as HTMLElement);
    serve("next", sitting(301));
    fireEvent.click(button("Answer more questions!"));
    await pass(0);
    expect(heading()).toBe("Question 301?");
    expect(screen.getByText("Question 1")).toBeTruthy();
  });

  it("still stops at 100 when fresh questions came in mid-ten", async () => {
    await open();
    await skips(4);
    serve("answer", { status: 400, body: { ok: false, code: "stale" } });
    await skip();
    expect(screen.getByText("Question 5")).toBeTruthy();
    await skips(96);
    expect(heading()).toBe("100 done.");
  });

  it("keeps the question and the box on screen while the next ten load, so the keyboard stays up", async () => {
    await open(sitting(101, 0, 1));
    const input = box();
    serve("next", sitting(201));
    fireEvent.change(input, { target: { value: "Pizza" } });
    fireEvent.click(button("Submit"));
    await pass(1_700);
    expect(heading()).toBe("Question 201?");
    expect(box()).toBe(input);
  });

  it("shows the end screen, with everything saved, when the next ten can't be fetched", async () => {
    await open(sitting(101, 0, 2));
    serve("next", { status: 429, body: { ok: false, code: "limited" } }, "lost", sitting(201));
    await skips(2);
    expect(heading()).toBe("2 done.");
    await pass(1_500);
    expect(burst()).toBeNull();
    fireEvent.click(button("Answer more questions!"));
    await pass(0);
    fireEvent.click(button("Try again"));
    await pass(0);
    expect(heading()).toBe("Question 201?");
  });

  it("says when there is nothing left", async () => {
    await open(sitting(101, 0, 2));
    serve("next", sitting(201, 2, 0));
    await skips(2);
    expect(heading()).toBe("You've answered them all.");
    expect(button("Send it to friends")).toBeTruthy();
  });
});

describe("25, 50 and 100 answers", () => {
  it("gets one bigger moment, counted from what the server says was answered before", async () => {
    await open(sitting(101, 24));
    await answer();
    expect(burst()?.dataset.burst).toBe("milestone");
    expect(burst()?.textContent).toBe("25answers");
    await pass(1_200);
    expect(burst()).toBeNull();
    await answer();
    expect(burst()).toBeNull();
  });

  it("doesn't count skips or refused answers", async () => {
    await open(sitting(101, 24));
    serve("answer", { status: 200, body: { ok: true, skipped: true } }, { status: 200, body: { ok: true } });
    await skip();
    await answer();
    expect(burst()).toBeNull();
    await answer();
    expect(burst()?.dataset.burst).toBe("milestone");
  });

  it("on the last question becomes the end screen's title", async () => {
    await open(sitting(101, 49, 1));
    serve("next", { status: 503 });
    await answer();
    expect(heading()).toBe("50 answers.");
    expect(burst()?.dataset.burst).toBe("ten");
  });

  it("on the last of a ten shows the number, not the ten's burst, and goes on", async () => {
    await open(sitting(101, 49, 1));
    serve("next", sitting(201, 50));
    await answer();
    expect(burst()?.textContent).toBe("50answers");
    expect(heading()).toBe("Question 201?");
  });
});

describe("Reduce Motion", () => {
  it("drops the ten's burst and keeps the milestone's number", async () => {
    reduce = true;
    await open(sitting(101, 24, 2));
    await answer();
    expect(burst()?.dataset.burst).toBe("milestone");
    await pass(1_000);
    serve("next", { status: 503 });
    await answer();
    await pass(0);
    expect(burst()).toBeNull();
    expect(heading()).toBe("2 done.");
  });
});

describe("sharing", () => {
  const toEnd = async () => {
    await open(sitting(101, 0, 1));
    serve("next", { status: 503 });
    await answer();
    fireEvent.click(burst() as HTMLElement);
  };

  it("opens the phone's share sheet with the person's own link", async () => {
    const share = vi.fn(async () => {});
    Object.defineProperty(navigator, "share", { value: share, configurable: true });
    await toEnd();
    fireEvent.click(button("Send it to friends"));
    await pass(0);
    expect(share).toHaveBeenCalledWith({
      title: "Type the first thing that pops into your head!",
      text: "Type the first thing that pops into your head!",
      url: "https://hightopchallenge.com/ask?r=ABC234",
    });
    expect(screen.queryByText("Copied.")).toBeNull();
  });

  it("copies the link where there is no share sheet", async () => {
    const writeText = vi.fn(async () => {});
    Object.defineProperty(navigator, "clipboard", { value: { writeText }, configurable: true });
    await toEnd();
    fireEvent.click(button("Send it to friends"));
    await pass(0);
    expect(writeText).toHaveBeenCalledWith(expect.stringContaining("https://hightopchallenge.com/ask?r=ABC234"));
    expect(screen.getByText("Copied.")).toBeTruthy();
    await pass(2_000);
    expect(screen.queryByText("Copied.")).toBeNull();
  });

  it("shows the link to copy by hand when the phone can do neither", async () => {
    await toEnd();
    fireEvent.click(button("Send it to friends"));
    await pass(0);
    expect(screen.getByText("https://hightopchallenge.com/ask?r=ABC234")).toBeTruthy();
  });
});

describe("what the page knows", () => {
  it("knows what can be sent, and the link to share", () => {
    expect(["a", "7", "é", "ok!"].every(hasWords)).toBe(true);
    expect(["", " ", "?!", "🍕"].some(hasWords)).toBe(false);
    expect(shareLink("ABC234")).toBe("https://hightopchallenge.com/ask?r=ABC234");
    expect(shareLink("")).toBe("https://hightopchallenge.com/ask");
  });
});
