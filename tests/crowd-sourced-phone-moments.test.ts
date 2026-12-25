// @vitest-environment jsdom
// The approved moments that are lines and pieces of the screen, not banners (docs/crowd-sourced-phone-clarity-plan.md
// Phase 6). The banners and pops are tests/lib.crowdSourced.callouts.test.ts.
import { createElement } from "react";
import { cleanup, render, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { CrowdSourcedGame } from "@/components/crowd-sourced/CrowdSourcedGame";
import { devStates } from "@/components/crowd-sourced/fx/devGames";
import { seatNow } from "@/lib/crowdSourced/seat";
import type { PublicView } from "@/lib/crowdSourced/view";
import { announcement, openerCards, wordsFor, type GameNow } from "@/lib/crowdSourced/words";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn(), replace: vi.fn() }), usePathname: () => "/crowd-sourced" }));
vi.mock("@/lib/haptics", () => ({ haptic: vi.fn() }));

beforeEach(() => {
  window.matchMedia = (() => ({ matches: false, addEventListener: () => undefined, removeEventListener: () => undefined })) as unknown as typeof window.matchMedia;
});
afterEach(cleanup);

const noop = async () => null;
const show = (game: GameNow) =>
  render(createElement(CrowdSourcedGame, { game: { ...game, view: { ...game.view, deadlineAt: game.view.deadlineAt === null ? null : Date.now() + 5_000 } }, moments: [], offsetMs: 0, offline: false, message: null, onBack: () => undefined, onSubmit: noop, onSuggest: noop, onRematch: noop, onLobby: () => undefined }));
const seatOf = (game: GameNow, view: PublicView, seatId: string): GameNow => ({ ...game, view, me: seatNow(view, seatId, [], null) });
const states = devStates();

describe("the Tip-Off, face to face", () => {
  it("names both, and marks an answer as in without ever having its words", () => {
    const game = states["tipoff-watching"];
    const view = { ...game.view, board: { ...game.view.board!, answered: ["walk_ins" as const] } };
    const watching = seatOf(game, view, "r2");
    expect(openerCards(watching)).toEqual([
      { team: "regulars", who: "Casey", locked: false },
      { team: "walk_ins", who: "Big Mike", locked: true },
    ]);
    const { container } = show(watching);
    expect(container.querySelectorAll("[data-opener]")).toHaveLength(2);
    expect(container.querySelector("[data-opener=walk_ins]")?.textContent).toBe("Big MikeLocked in");
    expect(announcement(watching)).toContain("Casey vs. Big Mike");
  });

  it("are gone once the answers are out", () => {
    expect(openerCards(states["tipoff-result"])).toEqual([]);
  });
});

describe("between rounds", () => {
  it("says who leads and what comes next", async () => {
    const game = states["round-reveal"];
    const at = (number: number, seatId = "r2") => wordsFor(seatOf(game, { ...game.view, board: { ...game.view.board!, number } }, seatId))!.foot;
    expect(at(2)).toEqual({ lead: "The other team leads by 12", next: "Next round in" });
    expect(at(2, "w1")?.lead).toBe("Your team leads by 12");
    expect(at(3)?.next).toBe("Halftime in");
    expect(at(5)?.next).toBe("Closing Time in");
    const tied = seatOf(game, { ...game.view, scores: { regulars: 50, walk_ins: 50 } }, "r2");
    expect(wordsFor(tied)!.foot?.lead).toBe("The score is tied");
    const { container } = show(game);
    await waitFor(() => expect(container.textContent).toMatch(/Next round in 0:0\d/));
  });
});

describe("a team that has gone quiet", () => {
  const away = states["turn-away"];
  const back = { ...away.view, seats: away.view.seats.map((s) => ({ ...s, here: true })) };
  const line = "Waiting for the other team to come back";

  it("is said while theirs is the answer being waited for, and goes when one returns", () => {
    expect(wordsFor(away)!.headline).toBe(line);
    expect(wordsFor(seatOf(away, back, "r2"))!.headline).toBe("Tony is answering for the other team");
  });

  it("at the Tip-Off, is not said while this player's own teammate is still answering", () => {
    const game = states["tipoff-watching"];
    const seats = game.view.seats.map((s) => (s.team === "walk_ins" ? { ...s, here: false } : s));
    const said = (answered: ("regulars" | "walk_ins")[]) => wordsFor(seatOf(game, { ...game.view, seats, board: { ...game.view.board!, answered } }, "r2"))!.headline;
    expect(said([])).toBe(wordsFor(seatOf(game, game.view, "r2"))!.headline);
    expect(said([])).not.toBe(line);
    expect(said(["regulars"])).toBe(line);
  });

  it("never covers this player's own turn", () => {
    const view = { ...away.view, board: { ...away.view.board!, holder: "regulars" as const, activeSeatId: "r2" } };
    expect(wordsFor(seatOf(away, view, "r2"))!.headline).toBe("Your turn");
    expect(wordsFor(seatOf(away, view, "r3"))!.headline).not.toBe(line);
  });
});

describe("the last seconds", () => {
  it("the clock pulses, except with Reduce Motion", () => {
    const game = states["turn-answering"];
    const ring = show(game).container.querySelector("[data-low]")!;
    expect(ring.className).toContain("motion-safe:animate-pulse");
  });
});
