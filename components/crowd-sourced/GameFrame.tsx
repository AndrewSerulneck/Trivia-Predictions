"use client";

import type { ReactNode } from "react";
import { ClockRing } from "@/components/crowd-sourced/ClockRing";
import { CrowdStage } from "@/components/crowd-sourced/CrowdStage";
import { TypingHeadline } from "@/components/crowd-sourced/Headline";
import { SoundToggle } from "@/components/crowd-sourced/fx/SoundToggle";
import { StageCountdown } from "@/components/crowd-sourced/fx/StageCountdown";
import type { CrowdStageEngine } from "@/components/crowd-sourced/fx/stage";
import { ReportButton } from "@/components/crowd-sourced/ReportSheet";
import { ScoreBar } from "@/components/crowd-sourced/ScoreBar";
import { HowToPlayButton, useHowToPlay } from "@/components/crowd-sourced/tutorial/HowToPlay";
import type { FrameMode } from "@/components/crowd-sourced/useGameFrame";
import { ExitBackButton } from "@/components/navigation/ExitBackButton";
import { isOpenPhase } from "@/lib/crowdSourced/seat";
import { clockSeconds, leaning, lightsOn, showsClock, stageGroups, type GameNow, type Words } from "@/lib/crowdSourced/words";
import { GAME_THEME } from "@/lib/themeTokens";

const THEME = GAME_THEME.crowdSourced;

/** A question this long takes a smaller size while the keyboard is up. */
const LONG_QUESTION = 90;

/**
 * What stays put from the first question to the last: scores and clock, the question, the stage. The phase on screen goes
 * underneath. With the keyboard up only the scores, the question, one row of clock, words and pot, and the input are left,
 * and nothing can scroll them away.
 */
export const GameFrame = ({
  game,
  words,
  stage,
  offsetMs,
  mode,
  offline,
  onBack,
  onReport,
  children,
}: {
  game: GameNow;
  words: Words | null;
  stage: CrowdStageEngine;
  offsetMs: number;
  mode: FrameMode;
  offline: boolean;
  onBack: () => void;
  /** Set when there is somebody to report. */
  onReport?: () => void;
  children: ReactNode;
}) => {
  const { view } = game;
  const compact = mode !== "full";
  const asked = view.closing ?? view.board;
  const paid = view.board?.paid;
  const countdown = view.phase === "closing_intro" ? view.deadlineAt : null;
  const rules = useHowToPlay(game.me?.canSubmit ? view.phaseKey : null);
  return (
    <div
      className={`fixed inset-x-0 top-[var(--cs-top,0px)] h-[var(--cs-height,100dvh)] overscroll-contain text-slate-50 ${
        // `clip`, not `hidden`: a browser still scrolls `hidden` to the box being typed in.
        mode === "typing" ? "overflow-clip" : "overflow-x-hidden overflow-y-auto"
      } ${THEME.pageBg}`}
    >
      <div
        data-moment={view.moment}
        className={`relative mx-auto flex w-full max-w-md flex-col px-3 pt-[max(env(safe-area-inset-top),8px)] min-[380px]:px-4 ${mode === "typing" ? "h-full" : "min-h-full"} ${compact ? "gap-1.5 pb-2" : "gap-2 pb-[max(env(safe-area-inset-bottom),12px)] min-[380px]:gap-3"}`}
      >
        <header className="flex shrink-0 items-center gap-1">
          <ExitBackButton onExit={onBack} className="-ml-2" />
          {words ? (
            <ScoreBar game={game} />
          ) : (
            <div className="-mr-2 ml-auto flex">
              {onReport ? <ReportButton onClick={onReport} /> : null}
              <HowToPlayButton icon onClick={rules.show} />
              <SoundToggle />
            </div>
          )}
        </header>
        {words ? (
          <div data-fx="question" className="relative flex shrink-0 flex-col gap-0.5">
            {compact ? null : (
              <>
                <p className={`${onReport ? "pr-[128px]" : "pr-[84px]"} text-footnote font-extrabold ${THEME.accent}`}>{words.eyebrow}</p>
                <div className="absolute -right-2 -top-[13px] flex">
                  {onReport ? <ReportButton onClick={onReport} /> : null}
                  <HowToPlayButton icon onClick={rules.show} />
                  <SoundToggle />
                </div>
              </>
            )}
            <h1 className={`text-pretty font-black leading-[1.16] ${!compact ? "text-[18px] min-[380px]:text-[24px]" : words.question.length > LONG_QUESTION ? "text-[16px]" : "text-[18px]"}`}>{words.question}</h1>
          </div>
        ) : null}
        {words && (compact ? isOpenPhase(view.phase) : showsClock(view)) ? (
          <div className={`flex shrink-0 items-center ${compact ? "my-auto gap-3" : "justify-center"}`}>
            {showsClock(view) && view.deadlineAt !== null ? (
              <ClockRing deadlineAt={view.deadlineAt} offsetMs={offsetMs} totalSeconds={clockSeconds(view)} small={compact} />
            ) : null}
            {compact ? <TypingHeadline words={words} retry={Boolean(game.me?.canSubmit && view.board?.retry)} /> : null}
            {compact && words.stake ? <span data-fx="pot" className={`shrink-0 text-[15px] font-extrabold ${THEME.warm}`}>{words.stake}</span> : null}
          </div>
        ) : null}
        {compact ? null : (
          <CrowdStage
            className="min-h-[96px] flex-1"
            groups={words ? stageGroups(view) : []}
            slots={words && asked ? asked.answers.length : 0}
            lights={words ? lightsOn(view) : undefined}
            lean={leaning(view)}
            leanLater={view.phase === "turn_result"}
            dark={view.phase === "closing_intro"}
            stage={stage}
          >
            {countdown !== null ? <StageCountdown deadlineAt={countdown} offsetMs={offsetMs} /> : null}
          </CrowdStage>
        )}
        {words && !compact && words.stake ? (
          <p data-fx="pot-line" className="flex shrink-0 justify-end text-[15px] font-extrabold">
            <span data-fx="pot" className={THEME.warm}>
              {words.stake}
            </span>
          </p>
        ) : null}
        {children}
        {paid && paid.points > 0 && words ? (
          // In a layer of its own, so that wherever it flies it never makes the screen scroll.
          <div aria-hidden="true" className="pointer-events-none absolute inset-0 z-10 overflow-hidden">
            <span
              data-fx="pot-chip"
              className={`absolute left-0 top-0 rounded-full px-3 py-1 text-[24px] font-black tabular-nums opacity-0 ${THEME.takeover[paid.team]}`}
            >
              +{paid.points}
            </span>
          </div>
        ) : null}
        {/* In the flow, not over the input: what was being typed stays in sight. */}
        <p
          role="status"
          className={`shrink-0 empty:sr-only ${offline ? `flex items-center justify-center px-3 text-center text-[16px] font-black ${compact ? "min-h-[32px]" : "min-h-[52px]"} ${THEME.offline}` : ""}`}
        >
          {offline ? (compact ? "Reconnecting" : "Reconnecting. Your seat is safe.") : null}
        </p>
      </div>
      {rules.sheet}
    </div>
  );
};
