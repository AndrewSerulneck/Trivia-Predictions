// The Steal is spelled out at every step (D135), a phone never names a team (D143), and the lines are the approved
// table's (docs/crowd-sourced-pace-and-clarity-plan.md "Wording (Phase 5a)").
import { describe, expect, it } from "vitest";
import { devMoments, devGame } from "@/components/crowd-sourced/fx/devGames";
import { seatNow } from "@/lib/crowdSourced/seat";
import type { PublicView, TvView } from "@/lib/crowdSourced/view";
import { wordsFor, type GameNow } from "@/lib/crowdSourced/words";
import { tvShot } from "@/lib/venueScreenCrowdSourcedRound";

const after = (name: string): PublicView => devMoments().find((m) => m.name === name)!.after.view;
const third = after("Third miss");
const oneMiss = after("Miss").board!;

const VIEWS = {
  turn: devGame({ phase: "turn", board: { ...oneMiss, turnResult: null } }).view,
  miss: after("Miss"),
  third,
  swing: devGame({ phase: "swing", board: { ...third.board!, activeSeatId: "w2", turnResult: null } }).view,
  stolen: after("Steal won"),
  safe: after("Steal missed"),
  stolenReveal: devGame({ phase: "board_reveal", board: after("Steal won").board }).view,
  safeReveal: after("Reveal"),
};
type Moment = keyof typeof VIEWS;

const SEATS = ["r1", "r2", "r3", "w1", "w2"];
const phone = (moment: Moment, seatId: string): string => {
  const view = VIEWS[moment];
  const game: GameNow = { ...devGame({}), view, me: seatNow(view, seatId, [], null) };
  const words = wordsFor(game)!;
  return [words.headline, words.sub].filter(Boolean).join(" · ");
};
const tv = (moment: Moment): string => tvShot({ ...VIEWS[moment], log: [] } as unknown as TvView)?.banner?.text ?? "";

describe("the Steal's words", () => {
  it("every phone and the TV say the Steal and the points, at every step", () => {
    for (const moment of Object.keys(VIEWS) as Moment[]) {
      for (const text of [...SEATS.map((seat) => phone(moment, seat)), tv(moment)]) {
        expect(text, moment).toMatch(/steal|stole|keep|stay/i);
        expect(text, moment).toContain("points");
      }
    }
  });

  it("a phone says your team and the other team, never a name", () => {
    for (const moment of Object.keys(VIEWS) as Moment[]) {
      for (const seat of SEATS) expect(phone(moment, seat), moment).not.toMatch(/Regulars|Walk-Ins/);
    }
  });

  it("says the approved lines", () => {
    expect(phone("turn", "r2")).toBe("Your turn · 2 more misses and the other team can steal your 46 points");
    expect(phone("turn", "w1")).toBe("Jess is up · 2 more misses and your team can steal 46 points.");
    expect(phone("miss", "r1")).toBe("Miss · “Parallel parking” · 2 more misses and the other team can steal 46 points");
    expect(phone("miss", "w1")).toBe("Miss · “Parallel parking” · 2 more misses and your team can steal 46 points");
    expect(phone("third", "r1")).toBe("Steal! · The other team can steal your 46 points");
    expect(phone("third", "w1")).toBe("Steal! · Your team can steal all 46 points");
    expect(phone("swing", "w2")).toBe("One answer steals all 46 points for your team!");
    expect(phone("swing", "r1")).toBe("The other team can steal your 46 points · A miss and your team keeps them.");
    expect(phone("stolen", "w1")).toBe("Stolen! · Your team gets 70 points");
    expect(phone("stolen", "r1")).toBe("Stolen! · The other team gets your 70 points");
    expect(phone("safe", "r1")).toBe("Safe! · Your team keeps 46 points");
    expect(phone("safe", "w1")).toBe("Miss · The other team keeps 46 points");
    expect(phone("stolenReveal", "w1")).toBe("Your team stole 70 points · “Dancing”");
    expect(phone("stolenReveal", "r1")).toBe("The other team stole 70 points · “Dancing”");
    expect(phone("safeReveal", "r1")).toBe("Your team keeps 46 points");
    expect(phone("safeReveal", "w1")).toBe("The other team keeps 46 points");

    expect(tv("turn")).toBe("2 more misses and Walk-Ins can steal 46 points");
    expect(tv("third")).toBe("Steal! Walk-Ins can steal all 46 points");
    expect(tv("swing")).toBe("Walk-Ins: one answer steals all 46 points");
    expect(tv("stolen")).toBe("Stolen! 70 points to Walk-Ins");
    expect(tv("safe")).toBe("Safe! 46 points stay with Regulars");
    expect(tv("stolenReveal")).toBe("Walk-Ins stole 70 points");
    expect(tv("safeReveal")).toBe("46 points stay with Regulars");
  });
});
