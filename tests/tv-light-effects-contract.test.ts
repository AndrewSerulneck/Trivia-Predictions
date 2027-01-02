import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { enterFrom, move } from "@/components/venue-screen/fx/enter";

// docs/tv-live-game-polish-plan.md Phase 3: on the TV, only `transform` and `opacity` move. A blur, a glow or a size that
// changes is drawn again on every frame, which a Fire Stick can't keep up with.

const DIR = "components/venue-screen";
const read = (file: string) => readFileSync(path.join(DIR, file), "utf8");

/** Still to be lightened in Phase 5, which empties this list. Don't add to it. */
const PHASE_5 = ["TvBlitzResults.tsx", "TvLetterReveal.tsx"];

/** The code without its comments, which may well name what the code no longer does. */
const code = (file: string) => read(file).replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|\s)\/\/.*$/gm, "");

const files = (readdirSync(DIR, { recursive: true }) as string[]).filter((file) => file.endsWith(".tsx"));

const BANNED: Array<[what: string, pattern: RegExp]> = [
  ["a CSS filter", /\bfilter:/],
  ["a backdrop filter", /backdropFilter|backdrop-(?:blur|filter)/],
  ["a drop shadow on a drawing", /drop-shadow/],
  ["a blur class", /(?:^|[\s"'`])blur-/m],
  ["a drawn-on line", /pathLength/],
];

const problems = (file: string) => BANNED.filter(([, pattern]) => pattern.test(code(file))).map(([what]) => what);

describe("light effects on the venue display", () => {
  it("finds the screens", () => {
    expect(files.length).toBeGreaterThan(50);
    expect(files).toContain(path.join("crowdSourced", "TvCsStage.tsx"));
  });

  it("no blurs, filters or drop shadows", () => {
    const found = files.filter((file) => !PHASE_5.includes(file)).flatMap((file) => problems(file).map((what) => `${file}: ${what}`));
    expect(found).toEqual([]);
  });

  it("the exception list holds only files that still need it", () => {
    expect(PHASE_5.filter((file) => problems(file).length === 0)).toEqual([]);
  });

  it("CSS transitions on the Live Trivia screens move only transform and opacity", () => {
    for (const file of ["TvQuestionReveal.tsx", "TvAnswerReveal.tsx", "TvRoundBreak.tsx", "TvFinalStandings.tsx", "TvGoLiveTakeover.tsx", "TvQuestionMedia.tsx"]) {
      const moving = [...code(file).matchAll(/transition: (?:[^\n"]*\? "none" : )?"([a-z-]+) /g)].map((match) => match[1]);
      expect(moving.filter((property) => property !== "transform" && property !== "opacity"), file).toEqual([]);
      expect(code(file), file).not.toMatch(/textShadow/);
    }
  });
});

describe("entrances", () => {
  it("move one whole transform string, which the browser runs off the main thread", () => {
    expect(enterFrom({ x: -40 }, false)).toEqual({
      initial: { opacity: 0, transform: "translate(-40px, 0px) scale(1)" },
      animate: { opacity: 1, transform: "translate(0px, 0px) scale(1)" },
    });
    expect(enterFrom({ x: -40 }, true).initial).toBe(false);
    // A 3D function would leave every element with a layer of its own.
    expect(move({ y: 3, scale: 2 })).not.toMatch(/3d/);
  });

  it("the question arrives as one block", () => {
    expect(code("TvQuestionReveal.tsx")).not.toMatch(/staggerChildren|words/);
  });
});

describe("what runs behind a game", () => {
  const client = read("VenueScreenClient.tsx");

  it("the stage and the header hold still while a game is on screen", () => {
    expect(client).toContain("paused={coveredByMenu || gameInPlay(state)}");
    expect(client.match(/\{still \? null : /g)).toHaveLength(2);
  });

  it("the round break measures its rows only when the order changes", () => {
    expect(read("TvRoundBreak.tsx")).toContain("layoutDependency={order}");
    expect(read("TvRoundBreak.tsx")).not.toContain("repeat: Infinity");
  });
});
