import { describe, expect, it } from "vitest";
import { backBy, phaseEndsAt, isTimeForPopUp, isTimeToBuzz } from "@/lib/liveTriviaBreak";

const NOW = Date.parse("2027-01-12T23:00:00Z");

describe("when the break ends", () => {
  const known = phaseEndsAt(0, { askedAt: NOW, heardAt: NOW + 100, seconds: 300 });

  it("is worked out from the first answer", () => expect(known).toBe(NOW + 300_000));

  it("doesn't move for less than 2 seconds", () => {
    expect(phaseEndsAt(known, { askedAt: NOW + 1_000, heardAt: NOW + 1_100, seconds: 300 })).toBe(known);
    expect(phaseEndsAt(known, { askedAt: NOW + 1_900, heardAt: NOW + 1_950, seconds: 297 })).toBe(known);
  });

  it("doesn't move for an answer that was slow to arrive", () => {
    // Asked at 10 s, answered by the server at 18 s with 282 left.
    expect(phaseEndsAt(known, { askedAt: NOW + 10_000, heardAt: NOW + 19_000, seconds: 282 })).toBe(known);
  });

  it("moves when it was wrong", () => {
    expect(phaseEndsAt(known, { askedAt: NOW + 10_000, heardAt: NOW + 10_100, seconds: 280 })).toBe(NOW + 290_000);
    expect(phaseEndsAt(known, { askedAt: NOW + 10_000, heardAt: NOW + 10_100, seconds: 300 })).toBe(NOW + 310_000);
  });
});

describe("back by", () => {
  it("is rounded down to the minute", () => {
    expect(backBy(new Date(2027, 0, 12, 20, 42, 59).getTime())).toBe("8:42 PM");
    expect(backBy(new Date(2027, 0, 12, 0, 5, 0).getTime())).toBe("12:05 AM");
  });
});

describe("buzzing", () => {
  it.each([[61, 60, true], [60, 59, false], [64, 57, true], [11, 10, true], [10, 9, false], [200, 5, true], [312, 311, false]])(
    "from %i to %i: %s", (before, now, buzzes) => expect(isTimeToBuzz(before, now)).toBe(buzzes)
  );
});

it("the pop-up needs 3 minutes", () => {
  expect(isTimeForPopUp(180)).toBe(true);
  expect(isTimeForPopUp(179)).toBe(false);
});
