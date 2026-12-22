// @vitest-environment jsdom
import { createElement } from "react";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { isSurveyInviteOpen } from "@/lib/venueHomeAdGate";

// The Venue Home survey pop up (docs/player-survey-invite-plan.md Phase 2) against a made-up server: what each way out
// keeps on the phone. Opening, sizes and the ad are checked in a browser. createElement, not JSX (*.test.ts glob).

vi.mock("@/lib/haptics", () => ({ haptic: vi.fn() }));

const { PlayerSurveyInvite } = await import("@/components/ask/PlayerSurveyInvite");

const KEY = "tp_survey_invite:u1";
const HOUR = 60 * 60 * 1000;
const onClose = vi.fn();
let start: { status: number; body: object };

const sitting = (n: number, answered: number) => ({
  status: 200,
  body: { ok: true, code: "ABC234", answered, sitting: "s1", questions: Array.from({ length: n }, (_, i) => ({ id: `q${i}`, question: `Q${i}?` })) },
});

beforeEach(() => {
  vi.useFakeTimers();
  onClose.mockReset();
  start = sitting(10, 0);
  localStorage.clear();
  localStorage.setItem("tp:user-id", "u1");
  HTMLCanvasElement.prototype.getContext = (() => null) as typeof HTMLCanvasElement.prototype.getContext;
  vi.stubGlobal("matchMedia", () => ({ matches: false, addEventListener: () => {}, removeEventListener: () => {} }));
  vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify(start.body), { status: start.status })));
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

const pass = (ms: number) => act(async () => void (await vi.advanceTimersByTimeAsync(ms)));
const open = () => render(createElement(PlayerSurveyInvite, { source: "player-web", onClose }));
const tap = async (name: string | RegExp) => {
  fireEvent.click(screen.getByRole("button", { name }));
  await pass(0);
};
const awayHours = (): number | null => {
  const raw = localStorage.getItem(KEY);
  return raw === null ? null : Math.round(((JSON.parse(raw) as { nextAt: number }).nextAt - Date.now()) / HOUR);
};

describe("the survey pop up", () => {
  it("holds ads off while it is open", () => {
    const view = open();
    expect(isSurveyInviteOpen()).toBe(true);
    view.unmount();
    expect(isSurveyInviteOpen()).toBe(false);
  });

  it('"Not now" and Escape on the invite keep it away 7 days', async () => {
    open();
    await tap("Not now");
    expect([awayHours(), onClose.mock.calls.length]).toEqual([168, 1]);
    localStorage.removeItem(KEY);
    fireEvent.keyDown(window, { key: "Escape" });
    expect(awayHours()).toBe(168);
  });

  it("closing on a question counts as finishing", async () => {
    open();
    await tap(/Yes/);
    expect(screen.getByText("Question 1 of 10")).toBeTruthy();
    await tap("Close");
    expect([awayHours(), onClose.mock.calls.length]).toEqual([18, 1]);
  });

  it("an empty first list closes quietly and records nothing: it is what a suspected bot gets", async () => {
    start = sitting(0, 0);
    open();
    await tap(/Yes/);
    expect([awayHours(), onClose.mock.calls.length]).toEqual([null, 1]);
    expect(document.body.textContent).not.toContain("answered them all");
  });

  it("no questions left for someone who has answered keeps it away 30 days", async () => {
    start = sitting(0, 55);
    open();
    await tap(/Yes/);
    expect(screen.getByText("Thank you!")).toBeTruthy();
    expect(awayHours()).toBe(720);
    await pass(1_500);
    expect(onClose).toHaveBeenCalled();
  });

  it("closes when the survey is switched off", async () => {
    start = { status: 404, body: {} };
    open();
    await tap(/Yes/);
    expect(onClose).toHaveBeenCalled();
  });

  it.each([429, 503])('a failed start (%s) offers "Try again" and "Not now"', async (status) => {
    start = { status, body: {} };
    open();
    await tap(/Yes/);
    expect(screen.getByRole("button", { name: "Try again" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Not now" })).toBeTruthy();
    expect(onClose).not.toHaveBeenCalled();
  });

  // An iPhone's keyboard scrolls the page behind the pop up, and Venue Home stayed there (Andrew, 2026-12-22).
  it("puts Venue Home back at the top after the questions, and where it was after \"Not now\"", async () => {
    let y = 0;
    vi.stubGlobal("scrollTo", (_x: number, to: number) => void (y = to));
    Object.defineProperty(window, "scrollY", { configurable: true, get: () => y });
    const button = document.body.appendChild(document.createElement("button"));
    const focus = vi.spyOn(button, "focus");
    button.focus();

    y = 40;
    const asked = open();
    await tap("Yes, I'm 18 or older");
    y = 900;
    asked.unmount();
    expect(y).toBe(0);
    expect(focus).toHaveBeenLastCalledWith({ preventScroll: true });

    y = 40;
    const refused = open();
    y = 900;
    refused.unmount();
    expect(y).toBe(40);
    button.remove();
  });

  it("never says how many questions", () => {
    open();
    expect(screen.getByRole("dialog").textContent).toContain("Would you answer a few questions?");
    expect(screen.getByRole("dialog").textContent).not.toMatch(/\b10\b|ten/i);
  });
});
