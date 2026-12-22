// @vitest-environment jsdom
import { act, cleanup, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { type SurveyOptions, useSurvey } from "@/components/ask/useSurvey";
import { SURVEY_RULES } from "@/lib/crowdSourced/survey/rules";

// The survey's rules as the Venue Home pop up uses them (docs/player-survey-invite-plan.md Phase 1). /ask itself, with no
// options and its run of 100: tests/components.ask.test.ts.
vi.mock("@/lib/haptics", () => ({ haptic: vi.fn() }));

const sitting = (from: number, n = 10, answered = 0) => ({
  status: 200,
  body: { ok: true, code: "ABC234", answered, sitting: `s${from}`, questions: Array.from({ length: n }, (_, i) => ({ id: `cs-${from + i}`, question: "?" })) },
});
type Reply = { status: number; body: object };
let calls: { route: string; body: Record<string, unknown> }[] = [];
let replies: Record<string, Reply[]> = {};

beforeEach(() => {
  calls = [];
  replies = {};
  window.history.replaceState(null, "", "/venue/venue-a?s=elsewhere&r=XYZ789");
  vi.stubGlobal("fetch", vi.fn(async (url: string, init: RequestInit) => {
    const route = url.replace("/api/ask/", "");
    calls.push({ route, body: JSON.parse(String(init.body)) as Record<string, unknown> });
    const reply = replies[route]?.shift() ?? { status: 200, body: { ok: true, skipped: true } };
    return { status: reply.status, json: async () => reply.body };
  }));
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const open = async (options: SurveyOptions | undefined, start: Reply = sitting(101)) => {
  replies.start = [start];
  const hook = renderHook(() => useSurvey(options));
  await act(async () => hook.result.current.start());
  return hook.result;
};
const skip = async (survey: { current: ReturnType<typeof useSurvey> }, n: number) => {
  for (let i = 0; i < n; i += 1) await act(async () => survey.current.skip());
};
const routes = (route: string) => calls.filter((c) => c.route === route).length;

describe("the pop up's run", () => {
  it("ends at 10 without asking for more, and says so once", async () => {
    const onFinished = vi.fn();
    const survey = await open({ run: SURVEY_RULES.inviteRun, source: "player-web", onFinished });
    await skip(survey, 9);
    expect([survey.current.state.screen, onFinished.mock.calls.length]).toEqual(["question", 0]);
    await skip(survey, 1);
    expect(survey.current.state.screen).toBe("end");
    expect([routes("answer"), routes("next")]).toEqual([10, 0]);
    expect(onFinished.mock.calls).toEqual([["end", 0]]);
  });

  it("still ends at 10 when the first sitting was short", async () => {
    const survey = await open({ run: 10 }, sitting(101, 4));
    replies.next = [sitting(201)];
    await skip(survey, 9);
    expect(survey.current.state.screen).toBe("question");
    await skip(survey, 1);
    expect([survey.current.state.screen, routes("next")]).toEqual(["end", 1]);
  });

  it("sends its own tag and nothing else: not the page's link, not the player", async () => {
    await open({ run: 10, source: "player-app" });
    expect(calls).toEqual([{ route: "start", body: { adult: true, s: "player-app", website: "" } }]);
  });

  it("tells somebody who has answered everything from a suspected bot", async () => {
    const onFinished = vi.fn();
    await open({ onFinished }, sitting(101, 0, 55));
    await open({ onFinished }, sitting(101, 0, 0));
    expect(onFinished.mock.calls).toEqual([["done", 55], ["done", 0]]);
  });

  it("says when the survey is switched off", async () => {
    const onFinished = vi.fn();
    await open({ onFinished }, { status: 404, body: {} });
    expect(onFinished.mock.calls).toEqual([["off", 0]]);
  });
});

describe("a server that fails for a moment", () => {
  it.each([500, 503])("in the pop up, a %s is a failed start, not the survey switched off", async (status) => {
    const onFinished = vi.fn();
    const survey = await open({ retryStart: true, onFinished }, { status, body: {} });
    expect([survey.current.state.screen, survey.current.state.failed]).toEqual(["welcome", "start"]);
    expect(onFinished).not.toHaveBeenCalled();
  });

  it("in the pop up, a 404 is still off", async () => {
    const survey = await open({ retryStart: true }, { status: 404, body: {} });
    expect(survey.current.state.screen).toBe("off");
  });

  it("on /ask it shows off, as before", async () => {
    const survey = await open(undefined, { status: 503, body: {} });
    expect(survey.current.state.screen).toBe("off");
  });
});

describe("with no options", () => {
  it("the page's link still says who sent them, and the run goes past 10", async () => {
    const survey = await open(undefined);
    expect(calls[0].body).toEqual({ adult: true, s: "elsewhere", r: "XYZ789", website: "" });
    replies.next = [sitting(201)];
    await skip(survey, 10);
    expect([survey.current.state.screen, survey.current.state.before, routes("next")]).toEqual(["question", 10, 1]);
  });
});
