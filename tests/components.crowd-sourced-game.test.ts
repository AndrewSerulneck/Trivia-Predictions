// @vitest-environment jsdom
import { createElement } from "react";
import { act, cleanup, fireEvent, render, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { GameRoom } from "@/components/crowd-sourced/GameRoom";
import { saveUserId, saveUsername, saveVenueId } from "@/lib/storage";
import { AWARD_TRIES_MS } from "@/components/crowd-sourced/useAward";
import { HEARTBEAT_MS } from "@/lib/crowdSourced/live";
import { CROWD_SOURCED_RULES as RULES } from "@/lib/crowdSourced/rules";
import type { Phase } from "@/lib/crowdSourced/types";
import { announcement, wordsFor } from "@/lib/crowdSourced/words";
import { devStates } from "@/components/crowd-sourced/fx/devGames";
import { fakeSupabase, hub, openTable, type Phone, type Table, type TableOptions } from "./helpers/crowdSourcedPhones";

// The game screens (docs/crowd-sourced-plan.md Phase 7): real phones (the whole GameRoom, its hook and its channels)
// around the real engine, on a network the test controls. createElement, not JSX (*.test.ts glob). Sizes are checked in a
// browser: jsdom can't lay out.

vi.mock("@/lib/supabase", async () => ({ supabase: (await import("./helpers/crowdSourcedPhones")).fakeSupabase }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn(), replace: vi.fn() }), usePathname: () => "/crowd-sourced" }));
vi.mock("@/lib/haptics", () => ({ haptic: vi.fn() }));

interface Screen {
  phone: Phone;
  el: HTMLElement;
  onGone: ReturnType<typeof vi.fn>;
  onRematch: ReturnType<typeof vi.fn>;
  close: () => void;
}

let t: Table;

const wait = async (ms: number): Promise<void> => {
  // In steps, so that what one timer starts can finish before the next fires.
  for (let left = ms; left > 0; left -= 50) await act(async () => { await vi.advanceTimersByTimeAsync(Math.min(50, left)); });
};

const open = (phone: Phone): Screen => {
  const onGone = vi.fn();
  const onRematch = vi.fn(async () => null);
  const view = render(
    createElement(GameRoom, { api: phone.api, initial: t.payload(phone.seatId), notice: null, onGone, onPresenceFailure: vi.fn(), onRematch }),
  );
  return { phone, el: view.container, onGone, onRematch, close: view.unmount };
};

const found = (s: Screen): string[] => [...s.el.querySelectorAll("[data-found] li")].map((x) => x.textContent ?? "");
const ideas = (s: Screen): HTMLElement => within(s.el).getByRole("list", { name: "Ideas" });

/** A table with some of its phones on screen. The others only exist for the server, kept present. */
const play = async (options: Partial<TableOptions> & { show?: string[] } = {}): Promise<Record<string, Screen>> => {
  t = openTable({ sizes: [2, 2], ...options });
  const shown = options.show ?? t.phones.map((p) => p.seatId);
  const screens = Object.fromEntries(t.phones.filter((p) => shown.includes(p.seatId)).map((p) => [p.seatId, open(p)]));
  await wait(200);
  return screens;
};

const text = (s: Screen): string => s.el.textContent ?? "";
const spoken = (s: Screen): string => s.el.querySelector("[aria-live=polite]")?.textContent ?? "";
const box = (s: Screen): HTMLInputElement | null => s.el.querySelector("form input");
const button = (s: Screen, name: string | RegExp): HTMLButtonElement => within(s.el).getByRole("button", { name }) as HTMLButtonElement;
const type = (s: Screen, words: string): void => { fireEvent.change(box(s) as HTMLInputElement, { target: { value: words } }); };
const send = (s: Screen): void => { fireEvent.submit(s.el.querySelector("form") as HTMLFormElement); };
const answer = async (s: Screen, words: string): Promise<void> => {
  type(s, words);
  send(s);
  await wait(100);
};
const calls = (phone: Phone, name: string): number => phone.calls.filter((c) => c === name).length;
const until = async (phase: Phase, guard = 2_400): Promise<void> => {
  for (let i = 0; i < guard && t.state.phase !== phase; i += 1) await wait(100);
  expect(t.state.phase).toBe(phase);
  await wait(100);
};
const hide = async (hidden: boolean): Promise<void> => {
  Object.defineProperty(document, "visibilityState", { configurable: true, value: hidden ? "hidden" : "visible" });
  await act(async () => { document.dispatchEvent(new Event("visibilitychange")); });
};
/** Regulars win the Tip-Off with the third answer (15), so r2 is up. */
const toTurn = async (s: Record<string, Screen>): Promise<void> => {
  await until("tip_off");
  await answer(s.r1, "HIDDEN b1 3");
  await answer(s.w1, "wrong");
  await until("turn");
};
const toSwing = async (s: Record<string, Screen>): Promise<void> => {
  await toTurn(s);
  for (let i = 0; i < 3; i += 1) {
    await answer(s[t.state.board?.turn?.seatId ?? ""], "wrong");
    await until("turn_result");
    for (let n = 0; n < 60 && t.state.phase === "turn_result"; n += 1) await wait(100);
  }
  await until("swing");
};

beforeEach(() => {
  vi.useFakeTimers({ now: 1_700_000_000_000 });
  Object.defineProperty(document, "visibilityState", { configurable: true, value: "visible" });
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  hub.listeners = [];
  vi.useRealTimers();
});

describe("each phase, for each player", () => {
  it("intro: the question, and who opens", async () => {
    const s = await play();
    for (const id of ["r1", "r2"]) for (const words of ["Round 1 of 5", "Question b1?"]) expect(text(s[id])).toContain(words);
    expect(text(s.r1)).toContain("You’re up first");
    expect(text(s.r2)).toContain("R1 vs. W1");
    expect(text(s.r1)).not.toMatch(/HIDDEN|people|asked/);
  });

  it("Tip-Off: only the two openers type, in secret, and each is told theirs is in", async () => {
    const s = await play();
    await until("tip_off");
    expect(text(s.r1)).toContain("Tip-Off · You vs. W1");
    expect(text(s.w1)).toContain("Tip-Off · You vs. R1");
    expect(text(s.r2)).toContain("Tip-Off · R1 vs. W1");
    expect([s.r1, s.w1, s.r2, s.w2].map((x) => Boolean(box(x)))).toEqual([true, true, false, false]);
    await answer(s.r1, "HIDDEN b1 2");
    expect(text(s.r1)).toContain("Locked in");
    expect(text(s.r1)).toContain("“HIDDEN b1 2”");
    expect(box(s.r1)).toBeNull();
    for (const id of ["w1", "r2", "w2"]) expect(text(s[id])).not.toContain("HIDDEN");
    await answer(s.w1, "HIDDEN b1 1");
    await until("tip_off_reveal");
    expect(text(s.r1)).toContain("The other team plays this round");
    expect(text(s.w2)).toContain("Your team plays this round");
    for (const id of ["r1", "w2"]) {
      expect(text(s[id])).toContain("40 points");
      expect(text(s[id])).toContain("25 points");
    }
    // A player's own side comes first.
    expect(text(s.r1).indexOf("25 points")).toBeLessThan(text(s.r1).indexOf("40 points"));
    expect(text(s.w1).indexOf("40 points")).toBeLessThan(text(s.w1).indexOf("25 points"));
  });

  it("Tip-Off with no match and no answer: says so, and what comes next", async () => {
    const s = await play();
    await until("tip_off");
    await answer(s.r1, "UNSAFE");
    await until("tip_off_reveal");
    expect(text(s.w1)).toContain("No match");
    expect(text(s.w1)).toContain("Two more players try");
    expect(text(s.w1)).toContain("No answer");
    expect(text(s.w1)).toContain("—");
    expect(text(s.w1)).not.toContain("UNSAFE");
    await until("tip_off");
    expect(text(s.r2)).toContain("You vs. W2");
  });

  it("a turn: one answers, the team sends ideas, the others think", async () => {
    const s = await play();
    await toTurn(s);
    expect(text(s.r2)).toContain("Your turn");
    expect(box(s.r2)?.placeholder).toBe("Type your answer");
    expect(text(s.r1)).toContain("R2 is answering for your team");
    expect(box(s.r1)?.placeholder).toBe("Send an idea");
    for (const id of ["w1", "w2"]) {
      expect(text(s[id])).toContain("R2 is answering for the other team");
      expect(text(s[id])).toContain("3 misses and your team can steal 15 points.");
      expect(box(s[id])).toBeNull();
    }
    for (const x of Object.values(s)) expect(text(x)).toContain("Pot 15");
    expect(within(s.r1.el).getByRole("timer").textContent).toMatch(/^(1:00|0:59|0:58)$/);
  });

  it("ideas reach the player who is up at once; tapping one fills the box; nobody else sees them", async () => {
    const s = await play({ sizes: [3, 1] });
    await until("tip_off");
    await answer(s.r1, "HIDDEN b1 3");
    await answer(s.w1, "wrong");
    await until("turn");
    await answer(s.r1, "Karaoke");
    expect(box(s.r1)?.value).toBe("");
    expect(text(s.r1)).toContain("Send ideas. You have 2 left.");
    expect(text(s.r3)).toContain("Karaoke");
    expect(text(s.w1)).not.toContain("Karaoke");
    fireEvent.click(button(s.r2, /Karaoke/));
    expect(box(s.r2)?.value).toBe("Karaoke");
    await answer(s.r1, "Darts");
    // Newest first, and what's in the box stays.
    expect(within(ideas(s.r2)).getAllByRole("listitem").map((x) => x.textContent).slice(0, 2)).toEqual(["DartsR1", "KaraokeR1"]);
    expect(box(s.r2)?.value).toBe("Karaoke");
    await answer(s.r1, "Pool");
    expect(box(s.r1)).toBeNull();
    // Only the reads a phone always makes: ideas come on the channel.
    expect(calls(s.r2.phone, "view")).toBeLessThanOrEqual(3);
  });

  it("an idea that isn't clean is refused, kept, and explained", async () => {
    const s = await play();
    await toTurn(s);
    await answer(s.r1, "BLOCKED");
    expect(within(s.r1.el).getByRole("alert").textContent).toBe("Keep it clean.");
    expect(box(s.r1)?.value).toBe("BLOCKED");
  });

  it("a right answer joins the board", async () => {
    const s = await play();
    await toTurn(s);
    await answer(s.r2, "HIDDEN b1 1");
    expect(text(s.r2)).toContain("Checking…");
    expect(text(s.r2)).toContain("“HIDDEN b1 1”");
    expect(text(s.w1)).toContain("R2 answered");
    expect(text(s.w1)).not.toContain("HIDDEN b1 1");
    await until("turn_result");
    // The points have counted up.
    await wait(1_500);
    for (const x of Object.values(s)) {
      expect(text(x)).toContain("40 points");
      expect(text(x)).toContain("“HIDDEN b1 1” joins the stage");
      // Only what has been found, the newest marked, and no space for the rest (P10).
      expect(found(x)).toEqual(["HIDDEN b1 315", "HIDDEN b1 140"]);
      expect(x.el.querySelector("[data-latest]")?.textContent).toBe("HIDDEN b1 140");
    }
    expect(text(s.r1)).toContain("Pot 55");
  });

  it("misses: the counter fills and the words say how many are left", async () => {
    const s = await play();
    await toTurn(s);
    const misses = () => [within(s.w1.el).getByRole("img", { name: /^Misses/ }).getAttribute("aria-label"), s.w1.el.querySelectorAll("[data-miss]").length];
    expect(misses()).toEqual(["Misses: 0 of 3", 0]);
    await answer(s.r2, "UNSAFE");
    await until("turn_result");
    expect(text(s.w1)).toContain("Miss");
    expect(text(s.w1)).toContain("— · 2 more misses and your team can steal 15 points");
    expect(misses()).toEqual(["Misses: 1 of 3", 1]);
    // Out of time.
    await until("turn");
    await until("turn_result");
    expect(text(s.w1)).toContain("Out of time!That’s a miss · 1 more miss and your team can steal 15 points");
    await until("turn");
    expect(text(s.r2)).toContain("1 more miss and the other team can steal your 15 points");
    expect(text(s.w1)).toContain("1 more miss and your team can steal 15 points.");
  });

  it("already said: the same clock and the reason, and an empty box", async () => {
    const s = await play();
    await toTurn(s);
    const { deadlineAt } = t.state;
    await answer(s.r2, "HIDDEN b1 3");
    await until("turn");
    expect(text(s.r2)).toContain("Already said");
    expect(box(s.r2)?.value).toBe("");
    expect((t.state.deadlineAt ?? 0) - (deadlineAt ?? 0)).toBeLessThan(1_000);
  });

  it("the judge was down: one more go, and it isn't a miss", async () => {
    const s = await play();
    await toTurn(s);
    await answer(s.r2, "AI DOWN");
    await until("turn");
    expect(text(s.r2)).toContain("Couldn’t check that");
    expect(t.state.board?.misses).toBe(0);
    expect(text(s.r1)).not.toContain("Couldn’t check that");
  });

  it("the Steal: the crowd leans to the team that has it, and everyone knows what it's for", async () => {
    const s = await play();
    await toSwing(s);
    const up = t.state.board?.swing?.seatId ?? "";
    const mate = up === "w1" ? "w2" : "w1";
    expect(text(s[up])).toContain("Steal");
    expect(text(s[up])).toContain("One answer steals all 15 points for your team!");
    expect(box(s[up])?.placeholder).toBe("Type your answer");
    expect(text(s[mate])).toContain("One answer steals all 15 points for your team!");
    expect(box(s[mate])?.placeholder).toBe("Send an idea");
    expect(text(s.r1)).toContain("The other team is trying to steal your 15 points");
    expect(text(s.r1)).toContain(`${up.toUpperCase()} is answering`);
    expect(box(s.r1)).toBeNull();
    for (const x of Object.values(s)) expect(x.el.querySelector("[data-lean]")?.getAttribute("data-lean")).toBe("walk_ins");
    await answer(s[up], "HIDDEN b1 1");
    await until("swing_result");
    expect(text(s.r1)).toContain("The other team takes your 55 points");
    await until("board_reveal");
    expect(text(s.r1)).toContain("The other team stole 55 points");
    expect(text(s.r1)).toContain("“HIDDEN b1 1”");
    expect(s.r1.el.querySelector("[data-lean]")).toBeNull();
  });

  it("a round nobody scored in says so", { timeout: 30_000 }, async () => {
    const s = await play({ sizes: [1, 1] });
    await until("tip_off");
    await until("board_reveal", 12_000);
    expect(text(s.r1)).toContain("No points");
    expect(text(s.r1)).not.toContain("+0");
  });

  it("a missed Steal leaves the pot where it was", async () => {
    const s = await play();
    await toSwing(s);
    await answer(s[t.state.board?.swing?.seatId ?? ""], "wrong");
    await until("swing_result");
    expect(text(s.w1)).toContain("The other team keeps 15 points");
  });

  it("a player skipped for timing out is told the way back", async () => {
    const s = await play();
    await toTurn(s);
    t.state.seats.forEach((x) => { if (x.id === "r2") x.timeouts = RULES.skipAfterTimeouts - 1; });
    await until("turn_result");
    await until("turn");
    expect(t.state.board?.turn?.seatId).toBe("r1");
    expect(text(s.r2)).toContain("You’re being skipped. Send an idea to get back in.");
    expect(text(s.w1)).not.toContain("skipped");
  });
});

/** Everyone plays badly except where told; the clocks do the rest. */
const runTo = async (phase: Phase): Promise<void> => {
  await until(phase, 12_000);
};

describe("the long haul", () => {
  it("halftime, Closing Time, its reveal and the finish", { timeout: 60_000 }, async () => {
    const s = await play();
    await toTurn(s);
    await runTo("halftime");
    expect(text(s.r1)).toContain("Halftime");
    expect(text(s.r1)).toContain("Next round: double points");
    expect(within(s.r1.el).getByRole("timer").textContent).toMatch(/^0:(20|19|18)$/);
    await runTo("closing_intro");
    expect(text(s.r1)).toContain("Closing Time · 1 of 3 · Double points");
    expect(text(s.r1)).toContain("Everybody answers. Best one counts.");
    await runTo("closing");
    for (const x of Object.values(s)) expect(box(x)?.placeholder).toBe("Your secret answer");
    await answer(s.r1, "HIDDEN b6 1");
    expect(text(s.r1)).toContain("“HIDDEN b6 1” · Waiting for R2, W1 and 1 other");
    expect(text(s.r2)).not.toContain("HIDDEN");
    await answer(s.r2, "HIDDEN b6 2");
    await answer(s.w1, "nope");
    await answer(s.w2, "UNSAFE");
    await until("closing_reveal");
    expect(text(s.r1)).toContain("+80");
    expect(text(s.r1)).toContain("No match");
    expect(text(s.r2)).toContain("You: HIDDEN b6 2");
    expect(text(s.r2)).toContain("50 points");
    expect(text(s.w1)).toContain("You: “nope”");
    expect(text(s.w2)).toContain("You: —");
    expect(text(s.w1)).not.toContain("UNSAFE");
    await runTo("complete");
    expect(text(s.r1)).toContain("Your team wins");
    expect(text(s.r1)).toContain("You’ve got the crowd");
    expect(text(s.w1)).toContain("The crowd went with them");
    expect(spoken(s.w1)).toContain("The other team wins");
    // What each player earned is asked once. After that nothing is, and nobody is still listening.
    await wait(1_000);
    const before = t.phones.map((p) => p.calls.length);
    await wait(2 * HEARTBEAT_MS);
    expect(t.phones.map((p) => p.calls.length)).toEqual(before);
    expect(hub.listeners).toEqual([]);
    fireEvent.click(button(s.r1, "Rematch"));
    expect(s.r1.onRematch).toHaveBeenCalledWith("regulars", new Set(["R1", "R2", "W1", "W2"]), { regulars: null, walk_ins: null });
    // Back doesn't ask: there's no seat to give up.
    fireEvent.click(button(s.w1, "Back"));
    expect(s.w1.onGone).toHaveBeenCalledWith(null);
    fireEvent.click(button(s.w2, "Back to lobby"));
    expect(s.w2.onGone).toHaveBeenCalledWith(null);
  });

  it("the finish: your points, the best answer, and Share for whoever won", { timeout: 60_000 }, async () => {
    saveUserId("u1");
    saveUsername("ace");
    saveVenueId("v1");
    const heard = vi.fn();
    window.addEventListener("tp:points-updated", heard);
    const s = await play({ sizes: [1, 1] });
    await until("tip_off");
    await answer(s.r1, "HIDDEN b1 2");
    await answer(s.w1, "wrong");
    await until("turn");
    // A round is played out, then the other team goes.
    await until("board_reveal", 12_000);
    s.w1.phone.online = false;
    const views = s.r1.phone.calls.filter((c) => c === "view").length;
    await wait(1_000);
    s.r1.phone.slowAnswersMs = 500;
    await runTo("complete");
    const rows = () => [...s.r1.el.querySelectorAll("p")].map((p) => p.textContent ?? "").filter((x) => /^(Your points|Best answer)/.test(x));
    // The line is there before the answer is, so nothing on the screen moves when it comes.
    expect(rows()[0]).toBe("Your points");
    await wait(800);
    expect(rows()).toEqual(["Your points+20 points", "Best answer“HIDDEN b1 2”, You"]);
    expect(s.r1.phone.calls.filter((c) => c === "view").length).toBe(views + 1);
    expect(heard).toHaveBeenCalledTimes(1);
    expect(button(s.r1, "Take a victory selfie")).toBeTruthy();
    s.w1.phone.online = true;
    await wait(15_000);
    expect(text(s.w1)).toContain("Your team left");
    expect(within(s.w1.el).queryByRole("button", { name: "Take a victory selfie" })).toBeNull();
    window.removeEventListener("tp:points-updated", heard);
  });

  it.each([
    [{ points: 0, reason: "daily_limit" }, "Your pointsDaily limit reached"],
    [{ points: 0, reason: "same_opponents" }, "Your pointsPlayed them today"],
    [{ points: 0, reason: "no_round" }, undefined],
    [null, undefined],
  ] as const)("an award of %o", { timeout: 60_000 }, async (award, words) => {
    const heard = vi.fn();
    window.addEventListener("tp:points-updated", heard);
    const s = await play({ sizes: [1, 1] });
    t.award = award;
    await until("tip_off");
    s.w1.phone.online = false;
    await runTo("complete");
    await wait(300);
    expect([...s.r1.el.querySelectorAll("p")].map((p) => p.textContent).find((x) => x?.startsWith("Your points"))).toBe(words);
    expect(text(s.r1)).not.toContain("Best answer");
    expect(heard).not.toHaveBeenCalled();
    window.removeEventListener("tp:points-updated", heard);
  });

  it("points that can't be paid yet are asked for three times, then the line goes", { timeout: 60_000 }, async () => {
    const s = await play({ sizes: [1, 1] });
    t.award = undefined;
    await until("tip_off");
    s.w1.phone.online = false;
    await runTo("complete");
    const asked = () => calls(s.r1.phone, "view");
    const before = asked();
    await wait(60_000);
    expect(asked() - before).toBe(AWARD_TRIES_MS.length - 1);
    expect(text(s.r1)).not.toContain("Your points");
  });

  it("points that come on the second try are shown", { timeout: 60_000 }, async () => {
    const s = await play({ sizes: [1, 1] });
    t.award = undefined;
    await until("tip_off");
    s.w1.phone.online = false;
    await runTo("complete");
    await wait(500);
    t.award = { points: 5, reason: "finish" };
    await wait(3_000);
    expect(text(s.r1)).toContain("Your points+5 points");
  });

  it("a phone that closes stops asking, and says nothing afterwards", { timeout: 60_000 }, async () => {
    const heard = vi.fn();
    window.addEventListener("tp:points-updated", heard);
    const s = await play({ sizes: [1, 1] });
    await until("tip_off");
    s.w1.phone.online = false;
    t.award = undefined;
    await runTo("complete");
    await wait(300);
    const asked = calls(s.r1.phone, "view");
    s.r1.close();
    await wait(20_000);
    expect(calls(s.r1.phone, "view")).toBe(asked);
    expect(heard).not.toHaveBeenCalled();
    window.removeEventListener("tp:points-updated", heard);
  });

  it("a phone that closes while the answer is on its way says nothing", { timeout: 60_000 }, async () => {
    const heard = vi.fn();
    window.addEventListener("tp:points-updated", heard);
    const s = await play({ sizes: [1, 1] });
    await until("turn_result");
    s.w1.phone.online = false;
    s.r1.phone.slowAnswersMs = 5_000;
    await runTo("complete");
    await wait(300);
    s.r1.close();
    await wait(20_000);
    expect(heard).not.toHaveBeenCalled();
    window.removeEventListener("tp:points-updated", heard);
  });

  it("an abandoned game owes nothing and asks nothing", { timeout: 60_000 }, async () => {
    const s = await play({ sizes: [1, 1] });
    await until("tip_off");
    const before = t.phones.map((p) => calls(p, "view"));
    // Both phones are put away, then somebody else's request closes the game.
    await hide(true);
    await wait(RULES.forfeitAfterMs + 30_000);
    t.close();
    await wait(12_000);
    expect(t.state.phase).toBe("abandoned");
    expect(s.r1.onGone).toHaveBeenCalledWith("gone");
    expect(t.phones.map((p) => calls(p, "view"))).toEqual(before);
  });

  it("a team that leaves forfeits, and both sides are told which it was", { timeout: 60_000 }, async () => {
    const s = await play({ sizes: [1, 1] });
    await until("tip_off");
    s.w1.phone.online = false;
    await runTo("complete");
    expect(text(s.r1)).toContain("Your team wins");
    expect(text(s.r1)).toContain("The other team left");
    s.w1.phone.online = true;
    await wait(15_000);
    expect(text(s.w1)).toContain("Your team left");
  });

  it.each([0, 30_000, -30_000])(
    "ten phones play a whole game by themselves, server clock %i ms off theirs",
    { timeout: 120_000 },
    async (skewMs) => {
      const s = await play({ sizes: [5, 5], skewMs });
      const problems: string[] = [];
      const typed = new Map<string, number>();
      let tick = 0;
      for (; tick < 14_000 && t.state.phase !== "complete"; tick += 1) {
        await wait(200);
        const key = `${t.state.phase}:${t.state.step}`;
        for (const [i, x] of Object.values(s).entries()) {
          const input = box(x);
          // Each player thinks for a while; about one answer in three is right.
          const since = typed.get(`${x.phone.seatId} ${key}`) ?? tick;
          typed.set(`${x.phone.seatId} ${key}`, since);
          if (!input || input.value || tick - since < 5 + ((i * 7 + t.state.step) % 20)) continue;
          if (input.placeholder === "Send an idea") continue;
          const open = t.answers();
          type(x, (t.state.step + i) % 3 === 0 && open.length ? open[(i + t.state.step) % open.length] : `guess ${tick}`);
          send(x);
        }
        if (tick % 25 === 0 && t.state.deadlineAt !== null && !["judging", "halftime"].includes(t.state.phase)) {
          const shown = within(s.r1.el).queryByRole("timer")?.textContent;
          const real = Math.max(0, Math.ceil((t.state.deadlineAt - t.now()) / 1000));
          const seconds = shown ? Number(shown.split(":")[0]) * 60 + Number(shown.split(":")[1]) : null;
          if (seconds !== null && Math.abs(seconds - real) > 1) problems.push(`${t.state.phase} showed ${shown}, ${real} s were left`);
        }
      }
      expect(t.state.phase).toBe("complete");
      expect(t.state.result?.reason).toBe("played");
      expect(problems).toEqual([]);
      const { regulars, walk_ins: walkIns } = t.state.scores;
      for (const x of Object.values(s)) {
        expect(text(x)).toContain(String(regulars));
        expect(text(x)).toContain(String(walkIns));
      }
      const minutes = (tick * 200) / 60_000;
      expect(minutes).toBeLessThan(25);
      // Nobody went away, nobody was seen as late, and the requests stay near the plan's (§8: ~549 for ten players).
      const total = t.phones.reduce((sum, p) => sum + p.calls.length, 0);
      const perMinute = total / minutes / t.phones.length;
      if (process.env.CROWD_SOURCED_SIM_REPORT) {
        const by = (name: string) => t.phones.reduce((sum, p) => sum + p.calls.filter((c) => c.startsWith(name)).length, 0);
        console.info({ minutes, total, perMinute, commits: t.commits, deadline: by("deadline"), heartbeat: by("heartbeat"), view: by("view"), submit: by("submit") });
      }
      expect(perMinute).toBeLessThan(8);
      expect(t.phones.flatMap((p) => p.calls).filter((c) => c === "return")).toEqual([]);
    },
  );
});

describe("a bad connection", () => {
  it("keeps what was typed, says Reconnecting, and sends it once when it is back", async () => {
    const s = await play();
    await toTurn(s);
    type(s.r2, "HIDDEN b1 1");
    s.r2.phone.online = false;
    send(s.r2);
    await wait(400);
    expect(text(s.r2)).toContain("Reconnecting. Your seat is safe.");
    expect(box(s.r2)?.value).toBe("HIDDEN b1 1");
    s.r2.phone.online = true;
    await wait(1_000);
    await until("turn_result");
    expect(text(s.r2)).toContain("40 points");
    expect(text(s.r2)).not.toContain("Reconnecting");
    expect(t.state.board?.misses).toBe(0);
  });

  it("gives up after three tries, and the player can send it again", async () => {
    const s = await play();
    await toTurn(s);
    s.r2.phone.online = false;
    await answer(s.r2, "HIDDEN b1 1");
    await wait(6_000);
    expect(calls(s.r2.phone, "submit HIDDEN b1 1")).toBe(3);
    expect(box(s.r2)?.value).toBe("HIDDEN b1 1");
    s.r2.phone.online = true;
    send(s.r2);
    await until("turn_result");
    expect(t.state.board?.misses).toBe(0);
  });

  it("an answer whose reply was lost counts once", async () => {
    const s = await play();
    await until("tip_off");
    s.r1.phone.loseNextAnswer = true;
    await answer(s.r1, "HIDDEN b1 1");
    await wait(1_500);
    expect(text(s.r1)).toContain("Locked in");
    expect(text(s.r1)).toContain("“HIDDEN b1 1”");
    expect(t.state.board?.tipOff).toHaveLength(1);
  });

  it("an idea whose reply was lost counts once", async () => {
    const s = await play();
    await toTurn(s);
    s.r1.phone.loseNextAnswer = true;
    await answer(s.r1, "Karaoke");
    await wait(1_500);
    expect(box(s.r1)?.value).toBe("");
    expect(text(s.r1)).toContain("You have 2 left");
  });

  it("after a gap it shows the phase the game has reached", async () => {
    const s = await play();
    await toTurn(s);
    s.w2.phone.online = false;
    await answer(s.r2, "HIDDEN b1 1");
    await until("turn_result");
    expect(text(s.w2)).not.toContain("40 points");
    s.w2.phone.online = true;
    await until("turn");
    // Its own deadline, or the next message: not a minute later.
    await wait(9_000);
    expect(text(s.w2)).toContain("R1 is answering for the other team");
    expect(text(s.w2)).toContain("Pot 55");
  });

  it("ideas sent during the gap are there when it is back", async () => {
    const s = await play();
    await toTurn(s);
    s.r2.phone.online = false;
    await answer(s.r1, "Karaoke");
    expect(text(s.r2)).not.toContain("Karaoke");
    s.r2.phone.online = true;
    await act(async () => { window.dispatchEvent(new Event("online")); });
    await wait(200);
    expect(text(s.r2)).toContain("Karaoke");
  });

  it("ideas sent before the team channel was listening are read once it is", async () => {
    const s = await play();
    await toTurn(s);
    const ear = hub.listeners.find((l) => l.phone === s.r2.phone && l.name.startsWith("team"));
    expect(ear).toBeTruthy();
    const handler = ear?.handler;
    if (ear) ear.handler = () => undefined;
    await answer(s.r1, "Karaoke");
    expect(text(s.r2)).not.toContain("Karaoke");
    if (ear && handler) ear.handler = handler;
    await act(async () => { ear?.status("SUBSCRIBED"); });
    await wait(200);
    expect(text(s.r2)).toContain("Karaoke");
  });

  it("something that changes while a read is on its way is read again", async () => {
    const s = await play();
    const before = calls(s.r1.phone, "view");
    await act(async () => { window.dispatchEvent(new Event("online")); });
    await act(async () => { window.dispatchEvent(new Event("online")); });
    await wait(300);
    expect(calls(s.r1.phone, "view")).toBe(before + 2);
  });

  it("an answer that is slow to come back doesn't move the clock", async () => {
    const s = await play({ sizes: [1, 1] });
    await toTurn({ ...s, r2: s.r1 });
    s.r1.phone.slowAnswersMs = 1_500;
    await act(async () => { window.dispatchEvent(new Event("online")); });
    await wait(1_800);
    const deadline = t.state.deadlineAt ?? 0;
    await wait(deadline - t.now() - 600);
    // Half that round trip's error would still say 2.
    expect(within(s.r1.el).getByRole("timer").textContent).toBe("0:01");
  });

  it("the browser saying it is offline shows at once, and online reads the game", async () => {
    const s = await play();
    await act(async () => { window.dispatchEvent(new Event("offline")); });
    expect(text(s.r1)).toContain("Reconnecting");
    const before = calls(s.r1.phone, "view");
    await act(async () => { window.dispatchEvent(new Event("online")); });
    await wait(200);
    expect(calls(s.r1.phone, "view")).toBe(before + 1);
    expect(text(s.r1)).not.toContain("Reconnecting");
  });

  it("with the channel down it still plays, by polling", async () => {
    const s = await play({ show: ["r1", "w1"] });
    await act(async () => { for (const l of hub.listeners) l.status("CHANNEL_ERROR"); });
    for (const l of hub.listeners) l.handler = () => undefined;
    await until("tip_off");
    await wait(10_200);
    await answer(s.r1, "HIDDEN b1 3");
    expect(text(s.r1)).toContain("Locked in");
    await until("tip_off_reveal");
  });

  it("a failed request, then a message: no longer says Reconnecting", async () => {
    const s = await play({ show: ["r1"] });
    await until("tip_off");
    s.r1.phone.online = false;
    await act(async () => { window.dispatchEvent(new Event("online")); });
    await wait(100);
    expect(text(s.r1)).toContain("Reconnecting");
    s.r1.phone.online = true;
    const before = s.r1.phone.calls.length;
    await act(async () => { t.say("w1", "wrong"); });
    await wait(100);
    expect(text(s.r1)).not.toContain("Reconnecting");
    // The message did it, not another request.
    expect(s.r1.phone.calls).toHaveLength(before);
  });

  it("a channel that failed to open is tried again, and then the polling stops", async () => {
    // The game channel asks first.
    vi.spyOn(fakeSupabase.realtime, "setAuth").mockRejectedValueOnce(new Error("no token"));
    const s = await play({ show: ["r1"] });
    const listening = (): number => hub.listeners.filter((l) => l.name === t.gameChannel).length;
    expect(listening()).toBe(0);
    await wait(1_000);
    expect(listening()).toBe(1);
    const reads = calls(s.r1.phone, "view");
    await wait(25_000);
    expect(calls(s.r1.phone, "view")).toBe(reads);
    expect(listening()).toBe(1);
  });

  it("a channel that broke while subscribing is removed before the next try", async () => {
    const make = fakeSupabase.channel;
    let broken: unknown = null;
    vi.spyOn(fakeSupabase, "channel").mockImplementationOnce((name) => {
      const channel = make(name);
      channel.subscribe = () => {
        throw new Error("WebSocket not available");
      };
      broken = channel;
      return channel;
    });
    const remove = vi.spyOn(fakeSupabase, "removeChannel");
    await play({ show: ["r1"] });
    expect(remove.mock.calls.map(([channel]) => channel)).toEqual([broken]);
    await wait(1_000);
    expect(hub.listeners.filter((l) => l.name === t.gameChannel)).toHaveLength(1);
  });

  it("waits longer between tries, none while the page is hidden, and stops when the screen closes", async () => {
    const setAuth = vi.spyOn(fakeSupabase.realtime, "setAuth").mockRejectedValue(new Error("no token"));
    const s = await play({ show: ["r1"] });
    // Two channels: the game's and the team's.
    const tries = (): number => setAuth.mock.calls.length / 2;
    expect(tries()).toBe(1);
    // Tries at 0, 1, 3, 7, 15, 30 and 45 seconds; `play` has used 0.2 of them.
    for (const [at, n] of [[900, 2], [2_900, 3], [6_900, 4], [14_900, 5], [29_900, 6], [44_900, 7]]) {
      await wait(at - (Date.now() - 1_700_000_000_000));
      expect(tries()).toBe(n - 1);
      await wait(200);
      expect(tries()).toBe(n);
    }
    await hide(true);
    await wait(60_000);
    expect(tries()).toBe(7);
    await hide(false);
    await wait(50);
    expect(tries()).toBe(8);
    s.r1.close();
    await wait(60_000);
    expect(tries()).toBe(8);
  });

  it("a channel that opens on a later try is left alone", async () => {
    const setAuth = vi.spyOn(fakeSupabase.realtime, "setAuth");
    await play({ show: ["r1"] });
    await act(async () => { for (const l of hub.listeners) l.status("CHANNEL_ERROR"); });
    await act(async () => { for (const l of hub.listeners) l.status("TIMED_OUT"); });
    await wait(20_000);
    // The library rejoins these itself; a second channel from us would join twice.
    expect(setAuth).toHaveBeenCalledTimes(2);
    expect(hub.listeners).toHaveLength(2);
  });

  it("killed and opened again mid-turn: the same screen, and nothing plays twice", async () => {
    const s = await play();
    await toTurn(s);
    await answer(s.r1, "Karaoke");
    s.r2.close();
    await wait(1_000);
    const again = open(s.r2.phone);
    await wait(200);
    expect(text(again)).toContain("Your turn");
    expect(text(again)).toContain("Karaoke");
    expect(again.el.querySelector("[data-moments]")).toBeNull();
    await answer(again, "HIDDEN b1 1");
    await until("turn_result");
    expect(text(again)).toContain("40 points");
  });

  it("killed after locking in the Tip-Off: still locked in, with the answer", async () => {
    const s = await play();
    await until("tip_off");
    await answer(s.r1, "HIDDEN b1 1");
    s.r1.close();
    const again = open(s.r1.phone);
    await wait(200);
    expect(text(again)).toContain("Locked in");
    expect(text(again)).toContain("“HIDDEN b1 1”");
  });
});

describe("two tabs of one player", () => {
  it("an answer in one locks the other; sending in both counts once", async () => {
    const s = await play({ show: ["r1", "w1"] });
    const second = open(s.r1.phone);
    await wait(200);
    await until("tip_off");
    type(second, "HIDDEN b1 2");
    await answer(s.r1, "HIDDEN b1 1");
    expect(box(second)).toBeNull();
    expect(text(second)).toContain("Locked in");
    expect(t.state.board?.tipOff.map((x) => x.text)).toEqual(["HIDDEN b1 1"]);
  });

  it("both at the same instant: one counts and neither shows an error", async () => {
    const s = await play({ show: ["r1", "w1"] });
    const second = open(s.r1.phone);
    await until("tip_off");
    type(s.r1, "HIDDEN b1 1");
    type(second, "HIDDEN b1 2");
    send(s.r1);
    send(second);
    await wait(400);
    expect(t.state.board?.tipOff).toHaveLength(1);
    for (const x of [s.r1, second]) {
      expect(text(x)).toContain("Locked in");
      expect(within(x.el).queryByRole("alert")?.textContent ?? "").toBe("");
      expect(text(x)).toContain("“HIDDEN b1 1”");
    }
  });

  it("leaving in one takes the other out too", async () => {
    const s = await play({ show: ["r1", "w1"] });
    const second = open(s.r1.phone);
    await wait(200);
    t.send({ type: "leave", seatId: "r1" });
    await wait(200);
    expect(second.onGone).toHaveBeenCalledWith(null);
    expect(s.r1.onGone).toHaveBeenCalledWith(null);
  });
});

describe("deadlines", () => {
  it("the first seat usually asks alone, and only after the grace in an answering phase", async () => {
    const s = await play();
    await until("tip_off");
    const asked = () => t.phones.map((p) => calls(p, "deadline"));
    const before = asked();
    const { deadlineAt } = t.state;
    await wait((deadlineAt ?? 0) - t.now() + RULES.collectGraceMs - 100);
    expect(asked()).toEqual(before);
    await wait(300);
    expect(asked()).toEqual([before[0] + 1, before[1], before[2], before[3]]);
    expect(t.state.phase).toBe("tip_off_reveal");
    expect(s.r1).toBeTruthy();
  });

  it("another phone takes over when the first can't", async () => {
    const s = await play();
    s.r1.phone.online = false;
    await until("tip_off");
    expect(t.phones.slice(1).reduce((n, p) => n + calls(p, "deadline"), 0)).toBeGreaterThan(0);
  });

  it("a hidden page asks for nothing; back on screen it catches up", async () => {
    const s = await play({ show: ["r1"] });
    await hide(true);
    const before = s.r1.phone.calls.length;
    await wait(40_000);
    expect(s.r1.phone.calls.length).toBe(before);
    expect(t.state.phase).toBe("board_intro");
    await hide(false);
    await wait(1_500);
    expect(t.state.phase).not.toBe("board_intro");
    expect(text(s.r1)).toContain("Tip-Off");
  });
});

describe("gone and back", () => {
  it("a player the others took for gone says so on returning, and is here again", async () => {
    const s = await play({ show: ["r1", "w1", "r2"] });
    await toTurn(s);
    s.r2.phone.online = false;
    // r2's own 45 s run out while the others play on.
    for (let i = 0; i < 900 && !t.state.seats.find((x) => x.id === "r2")?.away; i += 1) await wait(100);
    expect(t.state.seats.find((x) => x.id === "r2")?.away).toBe(true);
    s.r2.phone.online = true;
    await wait(16_000);
    expect(calls(s.r2.phone, "return")).toBe(1);
    expect(t.state.seats.find((x) => x.id === "r2")?.away).toBe(false);
  });

  it("asks once before leaving, and Stay changes nothing", async () => {
    const s = await play();
    fireEvent.click(button(s.r1, "Back"));
    expect(text(s.r1)).toContain("Leave this game?");
    fireEvent.click(button(s.r1, "Stay"));
    expect(calls(s.r1.phone, "leave")).toBe(0);
    fireEvent.click(button(s.r1, "Back"));
    fireEvent.click(button(s.r1, "Leave"));
    await wait(200);
    expect(calls(s.r1.phone, "leave")).toBe(1);
    expect(s.r1.onGone).toHaveBeenCalledWith(null);
  });
});

describe("the number of answers (docs/crowd-sourced-phone-clarity-plan.md P1)", () => {
  it("is on no screen, whatever has been found", () => {
    for (const [name, game] of Object.entries(devStates())) {
      const said = [...Object.values(wordsFor(game) ?? {}), announcement(game)].join(" ");
      expect(said, name).not.toMatch(/\d+ answers?\b/i);
    }
  });

  it("is on no phone during a game", async () => {
    const s = await play();
    const quiet = () => { for (const x of Object.values(s)) expect(text(x)).not.toMatch(/\d+ answers?\b/i); };
    quiet();
    await toTurn(s);
    quiet();
    await answer(s[t.state.board?.turn?.seatId ?? ""], "HIDDEN b1 1");
    await until("turn_result");
    quiet();
  });
});

describe("the keyboard", () => {
  const full = window.innerHeight;
  const resize = async (height: number, width = window.innerWidth) => {
    await act(async () => {
      Object.defineProperty(window, "innerHeight", { configurable: true, value: height });
      Object.defineProperty(window, "innerWidth", { configurable: true, value: width });
      window.dispatchEvent(new Event("resize"));
    });
  };
  const wide = window.innerWidth;
  afterEach(() => resize(full, wide));
  const typing = (s: Screen): boolean => s.el.querySelector("[data-stage]") === null;
  const frame = (s: Screen): string => s.el.querySelector("[data-moment]")?.parentElement?.className ?? "";

  // 457: an iPhone 16 in the app. The old rule was "under 430", so these phones kept the full screen, and it didn't fit.
  it.each([[793, 457], [894, 506], [780, 480], [553, 290]])("a %i px screen left with %i: only what's needed to answer, and it can't scroll", async (before, left) => {
    await resize(before);
    const s = await play({ show: ["r2"] });
    await until("tip_off");
    await until("tip_off_reveal");
    await until("tip_off");
    expect(typing(s.r2)).toBe(false);
    // Nothing scrolls while there's a question, keyboard or not (P5).
    expect(frame(s.r2)).toContain("overflow-clip");
    box(s.r2)?.focus();
    type(s.r2, "Da");
    await resize(left);
    expect(typing(s.r2)).toBe(true);
    expect(frame(s.r2)).toContain("overflow-clip");
    // It may only where the words are too large to fit (`data-scroll`, CR1.2).
    expect(frame(s.r2).split(" ")).not.toContain("overflow-y-auto");
    expect(s.r2.el.querySelector("[data-scroll]")).toBeNull();
    expect(text(s.r2)).toContain("Question b1?");
    expect(within(s.r2.el).getByRole("timer")).toBeTruthy();
    // Nothing else: not whose go it is, the scores, the pot or what was found (docs/crowd-sourced-typing-plan.md T1).
    for (const gone of ["[data-fx=headline]", "[data-fx^=score-]", "[data-fx=pot]", "[data-found]"]) expect(s.r2.el.querySelector(gone), gone).toBeNull();
    // Focus leaving isn't the keyboard closing: the height coming back is.
    box(s.r2)?.blur();
    await resize(left);
    expect(typing(s.r2)).toBe(true);
    await resize(before);
    expect(typing(s.r2)).toBe(false);
    expect(box(s.r2)?.value).toBe("Da");
  });

  it("no box focused, a keyboard that takes no room, or a turned phone: the full screen", async () => {
    const s = await play({ show: ["r2"] });
    await resize(793, 393);
    await until("tip_off_reveal");
    await until("tip_off");
    await resize(600);
    expect(typing(s.r2)).toBe(false);
    await resize(793);
    box(s.r2)?.focus();
    await resize(740);
    expect(typing(s.r2)).toBe(false);
    // A tablet turned on its side is not a keyboard.
    await resize(500, 900);
    expect(typing(s.r2)).toBe(false);
  });

  it("no room even for that: it scrolls, so the box can be reached", async () => {
    const s = await play({ show: ["r2"] });
    await resize(200);
    expect(typing(s.r2)).toBe(true);
    expect(frame(s.r2)).toContain("overflow-y-auto");
  });

  it("up: the question, clock, box and ideas stay, the rest goes; down: it comes back, all with the same input", async () => {
    const s = await play();
    await toTurn(s);
    await answer(s.r1, "Karaoke");
    const before = window.innerHeight;
    type(s.r2, "Da");
    // The same element all the way: a new one would close the keyboard and could lose the word.
    const input = box(s.r2);
    input?.focus();
    await resize(340);
    expect(box(s.r2)).toBe(input);
    expect(document.activeElement).toBe(input);
    expect(document.documentElement.style.getPropertyValue("--cs-height")).toBe("340px");
    expect(typing(s.r2)).toBe(true);
    for (const words of ["Question b1?", "Karaoke"]) expect(text(s.r2)).toContain(words);
    expect(within(s.r2.el).getByRole("timer").textContent).toMatch(/^[01]:/);
    expect(box(s.r2)?.value).toBe("Da");
    await resize(before);
    expect(typing(s.r2)).toBe(false);
    expect(box(s.r2)).toBe(input);
    expect(box(s.r2)?.value).toBe("Da");
    cleanup();
    expect(document.documentElement.style.getPropertyValue("--cs-height")).toBe("");
  });
});

describe("a refused answer", () => {
  const refuse = (s: Screen, code: string, payload: unknown = { code }) => {
    s.phone.api.submit = async () => ({ ok: false, status: 403, code, payload });
  };

  it("away from the bar: the overlay explains, the words stay, nothing says it was locked in", async () => {
    t = openTable({ sizes: [1, 1] });
    const onPresenceFailure = vi.fn();
    const view = render(createElement(GameRoom, {
      api: t.phones[0].api, initial: t.payload("r1"), notice: null, onGone: vi.fn(), onPresenceFailure, onRematch: async () => null,
    }));
    const s: Screen = { phone: t.phones[0], el: view.container, onGone: vi.fn(), onRematch: vi.fn(), close: view.unmount };
    await until("tip_off");
    const payload = { ok: false, code: "VENUE_OUT_OF_RANGE" };
    refuse(s, "VENUE_OUT_OF_RANGE", payload);
    await answer(s, "HIDDEN b1 1");
    expect(onPresenceFailure).toHaveBeenCalledWith(payload);
    expect(box(s)?.value).toBe("HIDDEN b1 1");
    expect(text(s)).not.toContain("Locked in");
  });

  it("too many tries: says so, and keeps the words", async () => {
    const s = await play();
    await until("tip_off");
    refuse(s.r1, "limited");
    await answer(s.r1, "HIDDEN b1 1");
    expect(within(s.r1.el).getByRole("alert").textContent).toBe("Too many tries. Wait a minute.");
    expect(box(s.r1)?.value).toBe("HIDDEN b1 1");
  });

  it("too late: never shown as the answer being checked", async () => {
    const s = await play();
    await until("tip_off");
    refuse(s.r1, "too_late");
    await answer(s.r1, "HIDDEN b1 1");
    t.say("w1", "TYPED theirs");
    await until("judging");
    expect(text(s.r1)).toContain("Checking…");
    expect(text(s.r1)).not.toContain("HIDDEN b1 1");
  });
});

describe("leaving", () => {
  it("a game that ended meanwhile counts as left", async () => {
    const s = await play();
    s.r1.phone.api.act = async () => ({ ok: false, status: 409, code: "over", payload: { code: "over" } });
    fireEvent.click(button(s.r1, "Back"));
    fireEvent.click(button(s.r1, "Leave"));
    await wait(100);
    expect(s.r1.onGone).toHaveBeenCalledWith(null);
  });
});

describe("what is announced", () => {
  it("speaks each change once, politely, and nothing as the clock ticks", async () => {
    const s = await play();
    expect(spoken(s.r2)).toContain("Round 1 of 5. Question b1?");
    await toTurn(s);
    expect(spoken(s.r2)).toBe("Your turn");
    expect(s.r2.el.querySelectorAll("[aria-live=polite]")).toHaveLength(1);
    const before = spoken(s.w1);
    await wait(3_000);
    expect(spoken(s.w1)).toBe(before);
  });

  it("each moment is handed on once", async () => {
    const s = await play();
    const seen: string[] = [];
    const watch = new MutationObserver(() => seen.push(...(s.w2.el.querySelector("[data-moments]")?.getAttribute("data-moments") ?? "").split(" ").filter(Boolean)));
    watch.observe(s.w2.el, { attributes: true, subtree: true, attributeFilter: ["data-moments"] });
    await toTurn(s);
    await answer(s.r2, "HIDDEN b1 1");
    await until("turn_result");
    watch.disconnect();
    expect(seen).toContain("board:1:answer:1");
    expect(seen).toContain("board:1:answer:2");
    expect(new Set(seen).size).toBe(seen.length);
  });
});
