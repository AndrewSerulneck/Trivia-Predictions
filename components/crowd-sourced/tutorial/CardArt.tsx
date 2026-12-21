"use client";

import { useEffect, useMemo, useState } from "react";
import { CrowdStage } from "@/components/crowd-sourced/CrowdStage";
import { Duo } from "@/components/crowd-sourced/Duo";
import { NO_BEATS, type Beats } from "@/components/crowd-sourced/fx/crowd";
import { seedOf, type Scene } from "@/components/crowd-sourced/fx/layout";
import { createStageEngine, reducedMotion } from "@/components/crowd-sourced/fx/stage";
import { PRACTICE } from "@/lib/crowdSourced/howToPlay";
import { CROWD_SOURCED_RULES as RULES } from "@/lib/crowdSourced/rules";
import type { TeamId } from "@/lib/crowdSourced/types";
import type { DuoCard, StageGroup } from "@/lib/crowdSourced/words";
import { GAME_THEME } from "@/lib/themeTokens";

// The picture under each tutorial card's words (docs/crowd-sourced-plan.md Phase 9, D23): the rule happening, on the
// practice question. It fills the space the words leave and shrinks with it: nothing here is under 14px, and what can be
// spared goes first on a short card. All of it is on the phone already, so no card waits for the network.

const THEME = GAME_THEME.crowdSourced;

const [MIC, DRINKS, COLD, SONG] = PRACTICE.answers;
type Answer = (typeof PRACTICE.answers)[number];

const BOX = "flex h-[100cqh] w-[100cqw] flex-col justify-center gap-2 text-slate-50";
const STAGE = "min-h-[56px] max-h-[260px] flex-1";
const QUESTION = "shrink-0 rounded-xl bg-slate-950/70 px-2.5 py-1.5 text-[15px] font-black leading-[18px]";
const SAID = "shrink-0 text-balance text-center text-[17px] font-black leading-[21px]";
const ROW = "flex min-h-[30px] shrink-0 items-center justify-between gap-2 rounded-xl border-2 bg-slate-900 px-2.5 text-[15px] font-extrabold leading-[18px]";

const groupsOf = (answers: readonly Answer[]): StageGroup[] =>
  answers.map((a, i) => ({ key: a.label, label: a.label, points: a.points, latest: i === answers.length - 1 }));

/** The groups run on, once, after the card has arrived. */
const entrance = (answers: readonly Answer[]): Beats => ({
  ...NO_BEATS,
  joins: Object.fromEntries(answers.map((a) => [a.label, { at: 350, over: 900 }])),
});

const SHRUG: Beats = { ...NO_BEATS, shrug: { at: 100, over: 1_000 } };

/** Counts up to `count`, one step at a time. Straight there with Reduce Motion. */
const useSteps = (count: number, gapMs: number): number => {
  const [step, setStep] = useState(0);
  useEffect(() => {
    if (step >= count) return;
    const still = reducedMotion();
    const timer = setTimeout(() => setStep(still ? count : step + 1), still ? 0 : gapMs);
    return () => clearTimeout(timer);
  }, [count, gapMs, step]);
  return step;
};

/** The card's own crowd: `answers` on stage, brought there as `beats` says. */
const Stage = ({
  answers,
  slots = answers.length,
  beats,
  lights,
  lean,
  className = STAGE,
}: {
  answers: readonly Answer[];
  slots?: number;
  beats: Beats | null;
  lights?: number;
  lean?: TeamId | null;
  className?: string;
}) => {
  const [engine] = useState(createStageEngine);
  const [started, setStarted] = useState(false);
  const groups = useMemo(() => groupsOf(answers), [answers]);
  useEffect(() => {
    const scene: Scene = { id: "practice", seed: seedOf(PRACTICE.question), crowd: "home", groups: [], lean: null };
    // Everyone in their rows first, so that those who join have somewhere to come from.
    if (!started) engine.show(scene, null);
    engine.show({ ...scene, groups }, beats ? { beats, confetti: null } : null);
    setStarted(true);
    // `started` only says whether the rows have been drawn; it never replays a moment.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [beats, engine, groups]);
  return <CrowdStage fit="card" className={className} stage={engine} groups={groups} slots={slots} lights={lights} lean={lean} />;
};

const TRIES = [MIC.label, DRINKS.label, PRACTICE.wrong] as const;
const NONE: readonly Answer[] = [];

/** 1: try one. A right answer's people run on; the wrong one gets a shrug. */
const Crowd = () => {
  const [pick, setPick] = useState<string | null>(null);
  const hit = PRACTICE.answers.find((a) => a.label === pick) ?? null;
  const missed = pick !== null && hit === null;
  const answers = useMemo(() => (hit ? [hit] : NONE), [hit]);
  const beats = useMemo<Beats | null>(
    () => (hit ? { ...NO_BEATS, joins: { [hit.label]: { at: 0, over: 900 } }, cheer: { who: "latest", at: 900, over: 700 } } : missed ? SHRUG : null),
    [hit, missed],
  );
  return (
    <div className={`${BOX} !gap-1.5`}>
      <p className={QUESTION}>
        <span className={`block text-[14px] leading-[17px] ${THEME.accent}`}>Practice</span>
        {PRACTICE.question}
      </p>
      <Stage answers={answers} slots={1} beats={beats} lights={missed ? RULES.missesPerBoard - 1 : RULES.missesPerBoard} className="max-h-[260px] min-h-[36px] flex-1" />
      <p aria-live="polite" className={`${SAID} ${missed ? THEME.tone.miss : hit ? THEME.accent : ""}`}>
        {hit ? `${hit.points} in ${RULES.crowdSize} said it: +${hit.points}` : missed ? "Nobody said that" : "Try one"}
      </p>
      <div className="flex shrink-0 justify-center gap-1.5">
        {TRIES.map((label) => (
          <button
            key={label}
            type="button"
            aria-pressed={pick === label}
            onClick={() => setPick(label)}
            className={`tp-player-hit-target tp-player-pressable min-h-[44px] whitespace-nowrap !rounded-xl !border-2 bg-slate-800 !px-2 text-[15px] !font-extrabold text-slate-50 ${pick === label ? "!border-lime-300" : "!border-slate-600"}`}
          >
            {label}
          </button>
        ))}
      </div>
    </div>
  );
};

const OPENERS: DuoCard[] = [
  { key: "you", team: "regulars", who: "You", answer: MIC.label, result: `${MIC.points} in ${RULES.crowdSize}`, hit: true, won: true },
  { key: "them", team: "walk_ins", who: "tonyp", answer: DRINKS.label, result: `${DRINKS.points} in ${RULES.crowdSize}`, hit: true, won: false },
];
const FOUND: readonly Answer[] = [MIC, DRINKS];
const FOUND_IN = entrance(FOUND);

/** 2: the two openers' answers, and whose round it is. */
const TipOff = () => (
  <div className={BOX}>
    <Stage answers={FOUND} beats={FOUND_IN} />
    <Duo cards={OPENERS} />
    <p className={`${SAID} ${THEME.tone.regulars}`}>Your team plays</p>
  </div>
);

const IDEAS = [
  { by: "jess", text: COLD.label },
  { by: "dre", text: SONG.label },
];

/** 3: teammates send ideas; tapping one fills the box of whoever is up. */
const Turns = () => {
  const [text, setText] = useState("");
  return (
    <div className={BOX}>
      <Stage answers={FOUND} beats={FOUND_IN} className={`${STAGE} [@container(max-height:250px)]:hidden`} />
      <ul aria-label="Ideas" className="flex shrink-0 flex-wrap justify-center gap-1.5">
        {IDEAS.map((idea) => (
          <li key={idea.by}>
            <button
              type="button"
              onClick={() => setText(idea.text)}
              className={`tp-player-hit-target tp-player-pressable flex min-h-[44px] items-center gap-1.5 !px-2.5 text-[15px] !font-extrabold ${THEME.idea}`}
            >
              {idea.text}
              <span className={`text-[14px] font-bold ${THEME.teams.regulars.text}`}>{idea.by}</span>
            </button>
          </li>
        ))}
      </ul>
      <div className="flex shrink-0 flex-col gap-1.5 rounded-2xl border-2 border-lime-300 bg-slate-950/80 p-2">
        <p className={`text-[15px] font-black leading-[18px] ${THEME.accent}`}>You’re up</p>
        <div className="flex gap-1.5">
          <p
            aria-live="polite"
            className={`flex min-h-[40px] min-w-0 flex-1 items-center rounded-xl border border-slate-600 bg-slate-900 px-2.5 text-[15px] font-extrabold ${text ? "" : "text-slate-400"}`}
          >
            <span className="truncate">{text || "Tap an idea"}</span>
          </p>
          <span className={`flex min-h-[40px] shrink-0 items-center whitespace-nowrap rounded-xl px-2.5 text-[15px] font-black ${THEME.primary}`}>
            Lock it
          </span>
        </div>
      </div>
    </div>
  );
};

const MISSED = [
  { who: "jess", said: PRACTICE.wrong },
  { who: "dre", said: "My shoes" },
  { who: "You", said: "Out of time" },
];

/** 4: three misses, one of them the clock, and a light goes out for each. */
const Misses = () => {
  const shown = useSteps(MISSED.length, 600);
  return (
    <div className={BOX}>
      <Stage answers={FOUND} beats={shown === MISSED.length ? SHRUG : null} lights={RULES.missesPerBoard - shown} />
      <ul className="flex shrink-0 flex-col gap-1">
        {MISSED.map((miss, i) => (
          <li key={miss.who} className={`${ROW} border-slate-800 transition-opacity duration-300 ${i < shown ? "opacity-100" : "opacity-0"}`}>
            <span className="flex min-w-0 gap-2">
              <span className={THEME.teams.regulars.text}>{miss.who}</span>
              <span className="truncate">{miss.said}</span>
            </span>
            <span className={`shrink-0 ${THEME.tone.miss}`}>Miss</span>
          </li>
        ))}
      </ul>
    </div>
  );
};

const POT = MIC.points + DRINKS.points;
const OUTCOMES: { said: string; then: string; team: TeamId }[] = [
  { said: "Right", then: "They steal the points", team: "walk_ins" },
  { said: "Wrong", then: "You keep the points", team: "regulars" },
];

/** 5: the stage tips toward the other team, with the pot and both ways it can go. */
const Steal = () => {
  const tipped = useSteps(1, 900) === 1;
  return (
    <div className={BOX}>
      <Stage answers={FOUND} beats={FOUND_IN} lights={0} lean={tipped ? "walk_ins" : null} />
      <p className={`${SAID} ${THEME.warm}`}>{POT} points to steal</p>
      <ul className="flex shrink-0 flex-col gap-1">
        {OUTCOMES.map((o) => (
          <li key={o.said} className={`${ROW} ${THEME.line[o.team]}`}>
            <span>{o.said}</span>
            <span className={`text-right ${THEME.teams[o.team].text}`}>{o.then}</span>
          </li>
        ))}
      </ul>
    </div>
  );
};

const TEAM_SAID = [
  { who: "jess", answer: MIC },
  { who: "You", answer: COLD },
  { who: "dre", answer: SONG },
];
const BEST: readonly Answer[] = [MIC];
const BEST_IN: Beats = { ...entrance(BEST), cheer: { who: "all", at: 1_250, over: 800 } };

/** 6: three teammates' answers, the best one lit, and the sum. */
const Closing = () => (
  <div className={BOX}>
    <p className={`${QUESTION} [@container(max-height:230px)]:hidden`}>
      <span className={`block text-[14px] leading-[17px] ${THEME.accent}`}>Practice</span>
      {PRACTICE.question}
    </p>
    <Stage answers={BEST} beats={BEST_IN} className={`${STAGE} [@container(max-height:300px)]:hidden`} />
    <ul className="flex shrink-0 flex-col gap-1">
      {TEAM_SAID.map(({ who, answer }) => {
        const best = answer === MIC;
        return (
          <li key={who} data-best={best || undefined} className={`${ROW} ${best ? "border-lime-300" : "border-slate-800"}`}>
            <span className="flex min-w-0 gap-2">
              <span className={THEME.teams.regulars.text}>{who}</span>
              <span className="truncate">{answer.label}</span>
            </span>
            <span className={`shrink-0 tabular-nums ${best ? THEME.accent : "text-slate-400"}`}>{answer.points}</span>
          </li>
        );
      })}
    </ul>
    <p className={`${SAID} ${THEME.accent}`}>
      Best answer: {MIC.points} × {RULES.closingMultiplier} = +{MIC.points * RULES.closingMultiplier}
    </p>
  </div>
);

const CARDS = [Crowd, TipOff, Turns, Misses, Steal, Closing];

export const CrowdSourcedCardArt = ({ stepIndex }: { stepIndex: number }) => {
  const Card = CARDS[stepIndex];
  return Card ? <Card /> : null;
};
