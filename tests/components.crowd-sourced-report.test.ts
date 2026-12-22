// @vitest-environment jsdom
import { createElement } from "react";
import { act, cleanup, fireEvent, render, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { GameRoom } from "@/components/crowd-sourced/GameRoom";
import { saveUserId, saveUsername, saveVenueId } from "@/lib/storage";
import { openTable, type Table } from "./helpers/crowdSourcedPhones";

// Report and block on the phone (docs/crowd-sourced-plan.md Phase 12.1). createElement, not JSX (*.test.ts glob).

vi.mock("@/lib/supabase", async () => ({ supabase: (await import("./helpers/crowdSourcedPhones")).fakeSupabase }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn(), replace: vi.fn() }), usePathname: () => "/crowd-sourced" }));
vi.mock("@/lib/haptics", () => ({ haptic: vi.fn() }));

let t: Table;
const wait = async (ms: number): Promise<void> => {
  for (let left = ms; left > 0; left -= 50) await act(async () => { await vi.advanceTimersByTimeAsync(Math.min(50, left)); });
};
const open = (index: number): HTMLElement => {
  const phone = t.phones[index];
  return render(
    createElement(GameRoom, { api: phone.api, initial: t.payload(phone.seatId), notice: null, onGone: vi.fn(), onPresenceFailure: vi.fn(), onRematch: null }),
  ).container;
};
const tap = async (el: HTMLElement, name: string | RegExp): Promise<void> => {
  fireEvent.click(within(el).getByRole("button", { name }));
  await wait(200);
};
const until = async (phase: string): Promise<void> => {
  for (let i = 0; i < 1_000 && t.state.phase !== phase; i += 1) await wait(100);
  expect(t.state.phase).toBe(phase);
  await wait(100);
};

beforeEach(() => {
  vi.useFakeTimers();
  saveUserId("u1");
  saveVenueId("v1");
  saveUsername("R1");
  HTMLCanvasElement.prototype.getContext = (() => null) as typeof HTMLCanvasElement.prototype.getContext;
  vi.stubGlobal("matchMedia", () => ({ matches: true, addEventListener: () => {}, removeEventListener: () => {}, addListener: () => {}, removeListener: () => {} }));
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
  localStorage.clear();
});

const FLAG = "Report or block a player";

describe("the flag", () => {
  it("reports a player with everything of theirs this phone showed, once", async () => {
    t = openTable({ sizes: [1, 1] });
    const el = open(0);
    await until("tip_off");
    t.say("r1", "fine");
    t.say("w1", "very rude");
    await until("tip_off_reveal");
    expect(el.textContent).toContain("very rude");
    await tap(el, FLAG);
    await tap(el, /W1/);
    await tap(el, "Report");
    expect(t.reports).toEqual([{ by: "r1", seatId: "w1", texts: ["very rude"] }]);
    expect((within(el).getByRole("button", { name: "Reported" }) as HTMLButtonElement).disabled).toBe(true);
  });

  it("hides a blocked player's words and name at once, for this phone only, and can undo it", async () => {
    t = openTable({ sizes: [1, 1] });
    const mine = open(0);
    const theirs = open(1);
    await until("tip_off");
    t.say("r1", "fine");
    t.say("w1", "very rude");
    await until("tip_off_reveal");
    await tap(mine, FLAG);
    await tap(mine, /W1/);
    await tap(mine, "Block");
    fireEvent.keyDown(window, { key: "Escape" });
    await wait(50);
    expect(mine.textContent).not.toMatch(/very rude|W1/);
    expect(mine.textContent).toContain("fine");
    expect(theirs.textContent).toContain("very rude");
    // Still so after messages that go to everybody.
    await until("tip_off");
    expect(mine.textContent).not.toContain("W1");
    await tap(mine, FLAG);
    await tap(mine, /W1.*Blocked/);
    await tap(mine, "Unblock");
    expect(t.hidden.r1).toEqual([]);
  });

  it("says so when it didn't send", async () => {
    t = openTable({ sizes: [1, 1] });
    const el = open(0);
    await wait(200);
    await tap(el, FLAG);
    await tap(el, /W1/);
    t.phones[0].online = false;
    await tap(el, "Report");
    expect(el.textContent).toContain("Didn’t send. Try again.");
    expect(within(el).getByRole("button", { name: "Report" })).toBeTruthy();
  });

  it("shuts when this player is asked for an answer", async () => {
    t = openTable({ sizes: [1, 1] });
    const el = open(0);
    await wait(200);
    await tap(el, FLAG);
    expect(within(el).queryByRole("dialog")).not.toBeNull();
    await until("tip_off");
    expect(within(el).queryByRole("dialog")).toBeNull();
  });
});
