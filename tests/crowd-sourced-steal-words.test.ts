// The Steal is spelled out at every step (D135), a phone never names a team (D143), and the lines are the approved
// tables': the phone's Steal in docs/crowd-sourced-phone-clarity-plan.md Phase 5, the rest in
// docs/crowd-sourced-pace-and-clarity-plan.md "Wording (Phase 5a)".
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
  swing: devGame({ phase: "swing", turnKey: "t", board: { ...third.board!, activeSeatId: "w2", turnResult: null } }).view,
  thirdLate: devGame({ phase: "turn_result", board: { ...third.board!, turnResult: { ...third.board!.turnResult!, outcome: "timeout", text: null } } }).view,
  checking: devGame({ phase: "judging", board: { ...third.board!, activeSeatId: "w2", turnResult: null } }).view,
  stolen: after("Steal won"),
  safe: after("Steal missed"),
  stolenReveal: devGame({ phase: "board_reveal", board: after("Steal won").board }).view,
  safeReveal: after("Reveal"),
};
type Moment = keyof typeof VIEWS;

const SEATS = ["r1", "r2", "r3", "w1", "w2"];
const phone = (moment: Moment, seatId: string, empty = false): string => {
  const view = empty ? { ...VIEWS[moment], board: { ...VIEWS[moment].board!, pot: 0, paid: null } } : VIEWS[moment];
  const game: GameNow = { ...devGame({}), view, me: seatNow(view, seatId, [], null) };
  const words = wordsFor(game)!;
  return [words.headline, words.sub].filter(Boolean).join(" · ");
};
const tv = (moment: Moment): string => tvShot({ ...VIEWS[moment], log: [] } as unknown as TvView)?.banner?.text ?? "";

describe("the Steal's words", () => {
  it("every phone and the TV say the Steal and the points, at every step", () => {
    for (const moment of (Object.keys(VIEWS) as Moment[]).filter((m) => m !== "checking")) {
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
    expect(phone("turn", "w1")).toBe("Jess is answering for the other team · 2 more misses and your team can steal 46 points.");
    expect(phone("miss", "r1")).toBe("Miss · “Parallel parking” · 2 more misses and the other team can steal 46 points");
    expect(phone("miss", "w1")).toBe("Miss · “Parallel parking” · 2 more misses and your team can steal 46 points");
    expect(phone("stolenReveal", "w1")).toBe("Your team stole 70 points · “Dancing”");
    expect(phone("stolenReveal", "r1")).toBe("The other team stole 70 points · “Dancing”");
    expect(phone("safeReveal", "r1")).toBe("Your team keeps 46 points");
    expect(phone("safeReveal", "w1")).toBe("The other team keeps 46 points");

  });

  // docs/crowd-sourced-phone-clarity-plan.md Phase 5 step 5, seat by seat: r2 missed, w2 steals.
  it.each<[Moment, string, string, string, string]>([
    ["third", "You missed! · Now the other team can steal this round’s points!", "Jess missed! · Now the other team can steal this round’s points!", "They missed! · Steal their 46 points!", "They missed! · Steal their 46 points!"],
    ["thirdLate", "Out of time! · Now the other team can steal this round’s points!", "Jess ran out of time! · Now the other team can steal this round’s points!", "They ran out of time! · Steal their 46 points!", "They ran out of time! · Steal their 46 points!"],
    ["swing", "The other team is trying to steal your 46 points · Tony is answering", "The other team is trying to steal your 46 points · Tony is answering", "One answer steals all 46 points for your team! · Tony is answering. Send ideas!", "One answer steals all 46 points for your team!"],
    ["checking", "Checking their answer…", "Checking their answer…", "Checking… · Tony answered", "Checking… · You answered"],
    ["stolen", "Stolen! · The other team takes your 70 points", "Stolen! · The other team takes your 70 points", "Stolen! · Your team gets 70 points", "Stolen! · Your team gets 70 points"],
    ["safe", "Safe! · Your team keeps 46 points", "Safe! · Your team keeps 46 points", "Missed! · The other team keeps 46 points", "Missed! · The other team keeps 46 points"],
  ])("%s: what each seat is told", (moment, missed, mates, theirs, stealing) => {
    expect(SEATS.map((seat) => phone(moment, seat))).toEqual([mates, missed, mates, theirs, stealing]);
  });

  it("with nothing in the round yet, it's for this round’s points, never 0", () => {
    const said = SEATS.flatMap((seat) => (["third", "thirdLate", "swing", "safe"] as const).map((moment) => phone(moment, seat, true)));
    for (const text of said) expect(text).toContain("this round’s points");
    expect(said.join(" ")).not.toMatch(/\b0\b/);
  });

  it("the TV says the approved lines", () => {
    expect(tv("turn")).toBe("2 more misses and Walk-Ins can steal 46 points");
    expect(tv("third")).toBe("Steal! Walk-Ins can steal all 46 points");
    expect(tv("swing")).toBe("Walk-Ins: one answer steals all 46 points");
    expect(tv("stolen")).toBe("Stolen! 70 points to Walk-Ins");
    expect(tv("safe")).toBe("Safe! 46 points stay with Regulars");
    expect(tv("stolenReveal")).toBe("Walk-Ins stole 70 points");
    expect(tv("safeReveal")).toBe("46 points stay with Regulars");
  });
});
