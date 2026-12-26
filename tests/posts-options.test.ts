import { describe, expect, it } from "vitest";
import { postOptions } from "@/lib/promo/posts/postOptions";
import type { PromoPrizeSource } from "@/lib/promo/promoPrizes";
import { PRIZE_SOURCES } from "./helpers/postPrizes";

// Which games a bar is offered a post for (docs/instagram-growth-plan.md Phase B3): only ones it can play now.

const prizeFor = (definitionId: string): PromoPrizeSource => PRIZE_SOURCES.find(({ rewardDefinitionId }) => rewardDefinitionId === definitionId)!;
const games = (now: string, prizes: PromoPrizeSource[] = []) => postOptions({ schedules: [], prizes, nowMs: Date.parse(now) }).map(({ game }) => game);

describe("games a bar can post about", () => {
  it("offers the games that are always open, with a when line", () => {
    const options = postOptions({ schedules: [], prizes: [], nowMs: Date.parse("2026-12-26T15:00:00Z") });
    expect(options.map(({ game }) => game)).toEqual(expect.arrayContaining(["pickem", "speed_trivia", "prop_bingo", "fantasy"]));
    expect(options.every(({ when }) => when.days.length > 0)).toBe(true);
    expect(new Set(options.map(({ key }) => key)).size).toBe(options.length);
  });

  it("offers NFL Pick 'Em only in the season", () => {
    expect(games("2026-12-26T15:00:00Z")).toContain("nfl_pickem");
    expect(games("2027-01-13T15:00:00Z")).not.toContain("nfl_pickem");
  });

  it("offers Squares and the Bracket with a prize, and never once they are over", () => {
    for (const [game, id, before, after] of [
      ["squares", PRIZE_SOURCES.find(({ rewardDefinitionId }) => rewardDefinitionId?.includes("squares"))!.rewardDefinitionId!, "2027-01-25T15:00:00Z", "2027-02-17T15:00:00Z"],
      ["bracket", PRIZE_SOURCES.find(({ rewardDefinitionId }) => rewardDefinitionId?.includes("bracket"))!.rewardDefinitionId!, "2027-03-10T15:00:00Z", "2027-04-08T15:00:00Z"],
    ]) {
      expect(games(before)).not.toContain(game);
      expect(games(before, [prizeFor(id)])).toContain(game);
      expect(games(after, [prizeFor(id)])).not.toContain(game);
    }
  });
});
