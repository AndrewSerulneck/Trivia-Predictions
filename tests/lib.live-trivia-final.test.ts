import { describe, expect, it } from "vitest";
import { liveTriviaResult } from "@/lib/liveTriviaFinal";

const board = [{ userId: "u1", totalPoints: 270 }];
const round = (points: number) => ({ points, correctCount: points / 10, totalAnswered: 15 });

describe("what the final screen says about one player", () => {
  it.each([[2, "2nd place"], [3, "3rd place"], [4, "4th place"], [11, "11th place"], [12, "12th place"], [13, "13th place"], [21, "21st place"], [112, "112th place"]])("%i", (rank, place) => {
    expect(liveTriviaResult({ board, rank, rounds: [] }, "u1")?.place).toBe(place);
  });

  it("a winner won, and ties for first win too", () => {
    expect(liveTriviaResult({ board, rank: 1, rounds: [] }, "u1")).toMatchObject({ place: "You won!", won: true, points: 270 });
  });

  it("nobody wins on 0 points", () => {
    expect(liveTriviaResult({ board: [{ userId: "u1", totalPoints: 0 }], rank: 1, rounds: [] }, "u1")).toMatchObject({ place: "1st place", won: false });
  });

  it("the points and the rate come from the rounds, which cover someone far down the board", () => {
    expect(liveTriviaResult({ board, rank: 40, rounds: [round(30), round(60)] }, "u9")).toMatchObject({ points: 90, correctRate: 30 });
  });

  it("someone who sent nothing has no place", () => {
    expect(liveTriviaResult({ board, rank: null, rounds: [] }, "u1")).toBeNull();
  });
});
