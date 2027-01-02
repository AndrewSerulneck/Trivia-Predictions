import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { enterFrom, move } from "@/components/venue-screen/fx/enter";

// docs/tv-live-game-polish-plan.md Phase 3: on the TV, only `transform` and `opacity` move. A blur, a glow or a size that
// changes is drawn again on every frame, which a Fire Stick can't keep up with.

const DIR = "components/venue-screen";
const read = (file: string) => readFileSync(path.join(DIR, file), "utf8");

/** The code without its comments, which may well name what the code no longer does. */
const code = (file: string) => read(file).replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|\s)\/\/.*$/gm, "");

const files = (readdirSync(DIR, { recursive: true }) as string[]).filter((file) => file.endsWith(".tsx"));

const BANNED: Array<[what: string, pattern: RegExp]> = [
  ["a CSS filter", /\bfilter:/],
  ["a backdrop filter", /backdropFilter|backdrop-(?:blur|filter)/],
  ["a drop shadow on a drawing", /drop-shadow/],
  ["a blur class", /(?:^|[\s"'`])blur-/m],
  ["a drawn-on line", /pathLength/],
  ["a shadow, colour or size in an animation", /(?:initial|animate|exit)=\{[^\n]*\b(?:clipPath|boxShadow|textShadow|backgroundColor|background|borderColor|color|fill|width|height|top|left|right|bottom)\b:/],
  // What a Tailwind transition class moves. `motion-reduce:[transition:none]` and `transition-opacity` are fine.
  ["a CSS transition of something else", /\btransition-(?:all|colors|shadow|\[)|\[transition:(?!none|transform_|opacity_)|_(?:\.\d+s|\d+s)[^\]\s]*,(?!opacity_|transform_|\.|\d)[a-z]/],
  ["a ring that slides", /stroke-dashoffset/],
];

const problems = (file: string) => BANNED.filter(([, pattern]) => pattern.test(code(file))).map(([what]) => what);

describe("light effects on the venue display", () => {
  it("finds the screens", () => {
    expect(files.length).toBeGreaterThan(50);
    expect(files).toContain(path.join("crowdSourced", "TvCsStage.tsx"));
  });

  it("no blurs, filters or drop shadows", () => {
    const found = files.flatMap((file) => problems(file).map((what) => `${file}: ${what}`));
    expect(found).toEqual([]);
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
  // In a drawing the browser has no layer to move, and a name that changes sides is measured by framer's layout.
  const SEPARATE = ["TvCsHowTo.tsx", "TvCsLobby.tsx"];

  it("every game and idle screen moves whole transform strings, never x, y or scale by themselves", () => {
    const screens = [
      "TvLetterReveal.tsx", "TvBlitzResults.tsx", "TvPickEmBoard.tsx", "TvIdleAttract.tsx", "TvTicker.tsx",
      "TvCrowdSourcedSlide.tsx", "SquaresTvScreen.tsx", "BracketTvScreen.tsx", "SnatchphraseScreen.tsx", "fx/ShineSweep.tsx",
      ...files.filter((file) => file.startsWith("crowdSourced") && !SEPARATE.includes(path.basename(file))),
    ];
    for (const file of screens) {
      const alone = [...code(file).matchAll(/(?:initial|animate|exit)=\{(?!false)[\s\S]*?\}\}/g)]
        .map(([prop]) => prop.replace(/(?:move|enterFrom)\(\{[^}]*\}/g, ""))
        .filter((prop) => /[{,?]\s*(?:x|y|scale|scaleX|scaleY|rotate|skewX):/.test(prop));
      expect(alone, file).toEqual([]);
    }
  });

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

  it("the stage holds still behind a game and the idle slides, and the header behind a game", () => {
    expect(client).toContain("paused={coveredByMenu || stageHolds(state)}");
    expect(client).toContain('state.mode === "idle" || gameInPlay(state)');
    expect(client.match(/\{still \? null : /g)).toHaveLength(2);
  });

  it("loops run on the first screen a TV shows too, not only after a change of screen", () => {
    expect(code("TvTicker.tsx")).toContain('<AnimatePresence mode="wait">');
    expect(code("TvIdleAttract.tsx")).toContain("<PresenceContext.Provider value={null}>");
    expect(code("TvPickEmBoard.tsx")).toMatch(/<PresenceContext\.Provider value=\{null\}>\s*<motion\.span\s+aria-hidden\s+data-testid="pickem-flash-glow"/);
    expect(code("TvQuestionReveal.tsx").replace(/\{\s*\}/g, "")).toMatch(/<PresenceContext\.Provider value=\{null\}>\s*<motion\.span\s+key=\{beats \? shown : "steady"\}/);
  });

  it("between two shines nothing runs", () => {
    expect(code("fx/ShineSweep.tsx")).not.toMatch(/repeat/);
  });

  it("the idle app screen moves over by whole pixels, with no glide", () => {
    expect(code("TvIdleAttract.tsx").match(/Math\.round\(Math\.(?:sin|cos)/g)).toHaveLength(2);
    expect(code("TvIdleAttract.tsx")).not.toMatch(/transition: "/);
  });

  it("a second draws only Crowd Sourced's clock, never the game around it", () => {
    const around = files.filter((file) => file.startsWith("crowdSourced") && !file.endsWith("TvCsClockRing.tsx"));
    for (const file of around) expect(code(file), file).not.toMatch(/nowMs[:,}] /);
    expect(client).toContain("<CrowdSourcedTvScreen state={state} sound=");
  });

  it("the round break measures its rows only when the order changes", () => {
    expect(read("TvRoundBreak.tsx")).toContain("layoutDependency={order}");
    expect(read("TvRoundBreak.tsx")).not.toContain("repeat: Infinity");
  });
});
