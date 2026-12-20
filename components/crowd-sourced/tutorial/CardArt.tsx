"use client";

import { useEffect, useMemo, useState, type ReactNode } from "react";
import { motion } from "framer-motion";
import { CrowdStage } from "@/components/crowd-sourced/CrowdStage";
import { Person } from "@/components/crowd-sourced/Person";
import { TeamMark } from "@/components/crowd-sourced/TeamMark";
import { NO_BEATS, type Beats } from "@/components/crowd-sourced/fx/crowd";
import { seedOf, type Scene } from "@/components/crowd-sourced/fx/layout";
import { createStageEngine, reducedMotion } from "@/components/crowd-sourced/fx/stage";
import { PRACTICE } from "@/lib/crowdSourced/howToPlay";
import { CROWD_SOURCED_RULES as RULES } from "@/lib/crowdSourced/rules";
import type { TeamId } from "@/lib/crowdSourced/types";
import type { StageGroup } from "@/lib/crowdSourced/words";
import { GAME_THEME } from "@/lib/themeTokens";

// The picture under each tutorial card's words (docs/crowd-sourced-plan.md Phase 9, D23, D126): the rule happening, on
// the practice question. Cards 2 to 5 play over and over, since a player reads the words first. Each fills the space the
// words leave and shrinks with it: nothing here is under 14px, and what can be spared goes first on a short card. All of
// it is on the phone already, so no card waits for the network.

const THEME = GAME_THEME.crowdSourced;

const [PEPPERONI, SAUSAGE, MUSHROOMS, OLIVES] = PRACTICE.answers;
type Answer = (typeof PRACTICE.answers)[number];

const BOX = "flex h-[100cqh] w-[100cqw] flex-col justify-center gap-2 text-slate-50";
const QUESTION = "shrink-0 rounded-xl bg-slate-950/70 px-2.5 py-1.5 text-[15px] font-black leading-[18px]";
const SAID = "shrink-0 text-balance text-center text-[17px] font-black leading-[21px]";
const TEAM_NAME =
  "flex items-center justify-center gap-1 whitespace-nowrap text-[14px] font-black leading-[19px] [@container(min-width:225px)]:gap-1.5 [@container(min-width:225px)]:text-[15px]";
const SOFT = "transition-all duration-300 motion-reduce:transition-none";

const groupsOf = (answers: readonly Answer[]): StageGroup[] =>
  answers.map((a, i) => ({ key: a.label, label: a.label, points: a.points, latest: i === answers.length - 1 }));

const SHRUG: Beats = { ...NO_BEATS, shrug: { at: 100, over: 1_000 } };

/** Plays steps 0, 1, 2… again and again, each for as long as `times` says. With Reduce Motion, only the last step. */
const useLoop = (times: readonly number[], stopped = false): number => {
  const [step, setStep] = useState(0);
  const last = times.length - 1;
  useEffect(() => {
    if (stopped) return;
    if (reducedMotion()) {
      const timer = setTimeout(() => setStep(last), 0);
      return () => clearTimeout(timer);
    }
    const timer = setTimeout(() => setStep(step === last ? 0 : step + 1), times[step]);
    return () => clearTimeout(timer);
  }, [last, step, stopped, times]);
  return step;
};

/** A picture that only plays: told to a screen reader in one line, since it never stops changing. */
const Picture = ({ label, children }: { label: string; children: ReactNode }) => (
  <div role="img" aria-label={label} className={BOX}>
    {children}
  </div>
);

/** The card's own crowd: `answers` on stage, brought there as `beats` says. */
const Stage = ({ answers, beats, lights }: { answers: readonly Answer[]; beats: Beats | null; lights: number }) => {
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
  return <CrowdStage fit="card" className="max-h-[260px] min-h-[36px] flex-1" stage={engine} groups={groups} slots={1} lights={lights} />;
};

const TRIES = [PEPPERONI.label, OLIVES.label, PRACTICE.wrong[0]] as const;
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
        <span className={`block text-[14px] leading-[17px] [@container(max-height:170px)]:hidden ${THEME.accent}`}>Practice</span>
        {PRACTICE.question}
      </p>
      <Stage answers={answers} beats={beats} lights={missed ? RULES.missesPerBoard - 1 : RULES.missesPerBoard} />
      <p aria-live="polite" className={`${SAID} ${missed ? THEME.tone.miss : hit ? THEME.accent : ""}`}>
        {hit ? `${hit.points} in ${RULES.crowdSize} said it: +${hit.points}` : missed ? "Nobody said that" : "Try one"}
      </p>
      <div className="flex shrink-0 justify-center gap-1 [@container(min-width:225px)]:gap-1.5">
        {TRIES.map((label) => (
          <button
            key={label}
            type="button"
            aria-pressed={pick === label}
            onClick={() => setPick(label)}
            className={`tp-player-hit-target tp-player-pressable min-h-[44px] whitespace-nowrap !rounded-xl !border-2 bg-slate-800 !px-2 text-[14px] [@container(min-width:225px)]:text-[15px] !font-extrabold text-slate-50 ${pick === label ? "!border-lime-300" : "!border-slate-600"}`}
          >
            {label}
          </button>
        ))}
      </div>
    </div>
  );
};

const IDEAS = [
  { by: "jess", text: SAUSAGE.label },
  { by: "dre", text: OLIVES.label },
];
/** The box is empty, then typed into a letter at a time, then empty again, then filled by a tap on the first idea. */
const TYPED = PEPPERONI.label.length;
const TAPPED = TYPED + 2;
const TURN_TIMES = Array.from({ length: TAPPED + 1 }, (_, i) =>
  i === 0 ? 900 : i < TYPED ? 110 : i === TYPED ? 1_500 : i < TAPPED ? 700 : 2_200,
);

/** 2: the player who's up types an answer, or taps a teammate's. The ideas can be tapped for real. */
const Turn = () => {
  const [picked, setPicked] = useState<string | null>(null);
  const step = useLoop(TURN_TIMES, picked !== null);
  const text = picked ?? (step === TAPPED ? IDEAS[0].text : step <= TYPED ? PEPPERONI.label.slice(0, step) : "");
  const tapped = IDEAS.find((idea) => idea.text === text)?.by;
  return (
    <div className={`${BOX} !gap-3`}>
      <ul aria-label="Ideas" className="grid shrink-0 grid-cols-2 gap-2">
        {IDEAS.map((idea) => (
          <li key={idea.by} className="flex min-w-0 flex-col items-center gap-2">
            <button
              type="button"
              aria-pressed={tapped === idea.by}
              onClick={() => setPicked(idea.text)}
              className={`tp-player-hit-target tp-player-pressable relative min-h-[44px] w-full !rounded-2xl !border-2 !px-1 text-[16px] !font-extrabold ${SOFT} ${
                tapped === idea.by ? "!border-lime-300 bg-lime-300 text-lime-950" : "!border-slate-600 bg-slate-800 text-slate-50"
              }`}
            >
              {idea.text}
              <span
                aria-hidden="true"
                className={`absolute -bottom-[7px] left-1/2 h-3 w-3 -translate-x-1/2 rotate-45 border-b-2 border-r-2 ${SOFT} ${
                  tapped === idea.by ? "border-lime-300 bg-lime-300" : "border-slate-600 bg-slate-800"
                }`}
              />
            </button>
            <span className={`flex items-center gap-1.5 text-[14px] font-extrabold [@container(max-height:150px)]:hidden ${THEME.teams.regulars.text}`}>
              <Person className={`h-7 w-5 ${THEME.teams.regulars.figure}`} />
              {idea.by}
            </span>
          </li>
        ))}
      </ul>
      <div className="flex shrink-0 flex-col gap-1.5 rounded-2xl border-2 border-lime-300 bg-slate-950/80 p-2">
        <p className={`flex items-center gap-2 text-[16px] font-black leading-[19px] ${THEME.accent}`}>
          <Person className={`h-7 w-5 ${THEME.myFigure}`} />
          Your turn
        </p>
        <div className="flex gap-1.5">
          <p data-box="" className="flex min-h-[42px] min-w-0 flex-1 items-center rounded-xl border-2 border-slate-600 bg-slate-900 px-2.5 text-[16px] font-extrabold">
            <span className="truncate">{text}</span>
            <span aria-hidden="true" className={`ml-0.5 h-5 w-0.5 shrink-0 bg-lime-300 ${picked ? "opacity-0" : "motion-safe:animate-pulse"}`} />
          </p>
          <span className={`flex min-h-[42px] shrink-0 items-center whitespace-nowrap rounded-xl px-2.5 text-[15px] font-black ${SOFT} ${text ? THEME.primary : THEME.inactive}`}>
            Lock it
          </span>
        </div>
      </div>
    </div>
  );
};

const WRONG = [
  { who: "jess", said: PRACTICE.wrong[0], late: false },
  { who: "dre", said: PRACTICE.wrong[1], late: false },
  { who: "You", said: "Out of time", late: true },
];
const WRONG_TIMES = [900, 1_100, 1_100, 900, 2_800];

const Clock = () => (
  <svg aria-hidden="true" viewBox="0 0 24 24" className="h-5 w-5 shrink-0 fill-none stroke-current [@container(max-height:170px)]:hidden stroke-[2.5] [stroke-linecap:round]">
    <circle cx="12" cy="12" r="9" />
    <path d="M12 7v5l3 2" />
  </svg>
);

/** 3: three teammates under the round's three lights. Each wrong guess, or the clock, puts one out; then it's over. */
const WrongGuesses = () => {
  const step = useLoop(WRONG_TIMES);
  const over = step > WRONG.length;
  return (
    <Picture label="Three teammates each get one wrong, the last by running out of time. Round over.">
      <ul className="grid min-h-[104px] max-h-[230px] flex-1 grid-cols-3 gap-1.5">
        {WRONG.map(({ who, said, late }, i) => {
          const out = i < step;
          return (
            <li
              key={who}
              data-out={out || undefined}
              className={`relative flex min-w-0 flex-col items-center justify-end gap-1 overflow-hidden rounded-2xl px-0.5 pb-2 pt-4 ${THEME.stageFill}`}
            >
              <svg aria-hidden="true" viewBox="0 0 100 100" preserveAspectRatio="none" className={`absolute inset-0 h-full w-full fill-[#FFF1C9] ${SOFT} ${out ? "opacity-0" : "opacity-25"}`}>
                <polygon points="42,6 58,6 98,100 2,100" />
              </svg>
              <span aria-hidden="true" className={`absolute top-1.5 h-2 w-6 rounded-full border-2 ${SOFT} ${out ? "border-[#B7799B]" : "border-[#FFF1C9] bg-[#FFF1C9]"}`} />
              <Person className={`relative h-[30cqh] max-h-16 min-h-7 w-auto ${SOFT} ${out ? "fill-slate-500" : THEME.teams.regulars.figure}`} />
              <span className={`relative text-[14px] font-extrabold leading-[17px] [@container(max-height:170px)]:hidden ${out ? "text-slate-300" : THEME.teams.regulars.text}`}>{who}</span>
              <span
                className={`relative flex h-[58px] flex-col items-center justify-center text-center text-[15px] font-black leading-[18px] [@container(max-height:170px)]:h-9 ${SOFT} ${THEME.tone.miss} ${out ? "opacity-100" : "translate-y-1 opacity-0"}`}
              >
                {late ? <Clock /> : <span className="line-through decoration-2">{said}</span>}
                {late ? said : "Wrong"}
              </span>
            </li>
          );
        })}
      </ul>
      <p className={`${SAID} !text-[20px] !leading-[24px] ${SOFT} ${THEME.tone.miss} ${over ? "opacity-100" : "opacity-0"}`}>Round over</p>
    </Picture>
  );
};

const POT = PEPPERONI.points + SAUSAGE.points;
const SWING_TIMES = [1_300, 1_300, 1_000, 3_000];
const SIDES: { team: TeamId; name: string }[] = [
  { team: "regulars", name: "Your team" },
  { team: "walk_ins", name: "Other team" },
];

/** 4: the other team's one guess is right, and the round's points cross over to them. */
const Swing = () => {
  const step = useLoop(SWING_TIMES);
  const holder: TeamId = step === SWING_TIMES.length - 1 ? "walk_ins" : "regulars";
  return (
    <Picture label={`The other team guesses ${MUSHROOMS.label}. Correct: the round’s ${POT} points move from your team to theirs.`}>
      <div className="grid max-h-[130px] min-h-[92px] flex-1 grid-cols-2 gap-2">
        {SIDES.map(({ team, name }) => {
          const has = holder === team;
          return (
            <div
              key={team}
              data-side={team}
              data-has={has || undefined}
              className={`flex min-w-0 flex-col items-center justify-center gap-1.5 border-2 py-2 ${THEME.panel} ${SOFT} ${has ? THEME.line[team] : THEME.line.off}`}
            >
              <span className={`${TEAM_NAME} ${THEME.teams[team].text}`}>
                <TeamMark team={team} className="h-2.5 w-2.5" />
                {name}
              </span>
              <span className="flex h-[52px] items-center justify-center">
                {has ? (
                  <motion.span
                    layoutId="crowd-sourced-card-pot"
                    transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
                    className={`relative z-10 flex flex-col items-center rounded-2xl px-3 py-1 ${THEME.primary}`}
                  >
                    <span className="text-[24px] font-black leading-[26px] tabular-nums">{POT}</span>
                    <span className="text-[14px] font-extrabold leading-[16px]">points</span>
                  </motion.span>
                ) : (
                  <span className="text-[24px] font-black tabular-nums text-slate-500">0</span>
                )}
              </span>
            </div>
          );
        })}
      </div>
      <div className={`flex shrink-0 items-center justify-center gap-2 ${SOFT} ${step > 0 ? "opacity-100" : "opacity-0"}`}>
        <Person className={`h-9 w-auto ${THEME.teams.walk_ins.figure}`} />
        <p className={`relative rounded-2xl border-2 bg-slate-900 px-3 py-2 text-[17px] font-black leading-[21px] ${THEME.line.walk_ins}`}>
          <span aria-hidden="true" className={`absolute -left-[7px] top-1/2 h-3 w-3 -translate-y-1/2 rotate-45 border-b-2 border-l-2 bg-slate-900 ${THEME.line.walk_ins}`} />
          {MUSHROOMS.label}
        </p>
      </div>
      <p className={`${SAID} ${SOFT} ${THEME.accent} ${step > 1 ? "opacity-100" : "opacity-0"}`}>Correct!</p>
    </Picture>
  );
};

const NOBODY = { label: PRACTICE.wrong[0], points: 0 };
const FINAL: { team: TeamId; name: string; answers: readonly (Answer | typeof NOBODY)[] }[] = [
  { team: "regulars", name: "Your team", answers: [OLIVES, PEPPERONI, SAUSAGE] },
  { team: "walk_ins", name: "Other team", answers: [SAUSAGE, NOBODY, OLIVES] },
];
const FINAL_TIMES = [1_500, 1_500, 3_200];

/** 5: everyone's answers to a final question; each team's best is lit, then doubled. */
const Final = () => {
  const step = useLoop(FINAL_TIMES);
  return (
    <Picture label={`Final question 1 of ${RULES.closingQuestions}. Everyone on both teams answers. Each team’s best answer counts ×${RULES.closingMultiplier}.`}>
      <p className={`${QUESTION} [@container(max-height:180px)]:hidden`}>
        <span className={`block text-[14px] leading-[17px] ${THEME.accent}`}>
          Final question 1 of {RULES.closingQuestions}
        </span>
        {PRACTICE.question}
      </p>
      <div className="grid shrink-0 grid-cols-2 gap-2">
        {FINAL.map(({ team, name, answers }) => {
          const best = Math.max(...answers.map((a) => a.points));
          return (
            <div key={team} className={`flex min-w-0 flex-col gap-1 border-2 p-1 ${THEME.panel} ${THEME.line[team]}`}>
              <p className={`${TEAM_NAME} ${THEME.teams[team].text}`}>
                <TeamMark team={team} className="h-2.5 w-2.5" />
                {name}
              </p>
              <ul className="flex flex-col gap-0.5">
                {answers.map((answer) => {
                  const lit = step > 0 && answer.points === best;
                  return (
                    <li
                      key={answer.label}
                      data-best={lit || undefined}
                      className={`flex items-center justify-between gap-0.5 rounded-lg px-0.5 py-0.5 text-[14px] font-extrabold leading-[19px] [@container(min-width:225px)]:px-1.5 [@container(min-width:270px)]:text-[15px] ${SOFT} ${
                        lit ? "bg-lime-300 text-lime-950" : step > 0 ? "text-slate-500" : ""
                      }`}
                    >
                      <span>{answer.label}</span>
                      <span className="tabular-nums">{answer.points}</span>
                    </li>
                  );
                })}
              </ul>
              <p className={`whitespace-nowrap text-center text-[16px] font-black leading-[22px] tabular-nums ${SOFT} ${THEME.accent} ${step > 1 ? "opacity-100" : "opacity-0"}`}>
                {best} × {RULES.closingMultiplier} = {best * RULES.closingMultiplier}
              </p>
            </div>
          );
        })}
      </div>
    </Picture>
  );
};

const CARDS = [Crowd, Turn, WrongGuesses, Swing, Final];

export const CrowdSourcedCardArt = ({ stepIndex }: { stepIndex: number }) => {
  const Card = CARDS[stepIndex];
  return Card ? <Card /> : null;
};
