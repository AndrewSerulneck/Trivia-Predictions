import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

// docs/tv-channels-plan.md C4: the TV never announces another channel's game. No pop-up, corner countdown or title card.
// (A held slide's ticker may still say when the next Live Trivia is; it is part of that screen, not an announcement.)

const DIR = "components/venue-screen";
const sources = readdirSync(DIR, { recursive: true, encoding: "utf8" })
  .filter((file) => /\.tsx?$/.test(file))
  .map((file) => [file, readFileSync(join(DIR, file), "utf8")] as const);

describe("no warnings about other channels on the TV", () => {
  it("the pop-up files stay gone", () => {
    for (const file of ["lib/tvReminders.ts", `${DIR}/useTvReminders.ts`, `${DIR}/TvReminders.tsx`]) {
      expect(existsSync(file), file).toBe(false);
    }
  });

  it.each(sources)("%s draws none", (_file, source) => {
    expect(source).not.toMatch(/tv-popup|tv-reminder-chip|tv-switch-card|TvReminder|TvPopup|TvSwitchCard/);
  });

  it("the state carries nothing to announce another game from", () => {
    expect(readFileSync("lib/venueScreen.ts", "utf8")).not.toMatch(/upcoming|categoryBlitzLive|snatchphraseLive/);
  });
});
