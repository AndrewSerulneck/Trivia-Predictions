"use client";

import type { ReactNode } from "react";
import { ClockRing } from "@/components/crowd-sourced/ClockRing";
import { CrowdStage } from "@/components/crowd-sourced/CrowdStage";
import { SoundToggle } from "@/components/crowd-sourced/fx/SoundToggle";
import { StageCountdown } from "@/components/crowd-sourced/fx/StageCountdown";
import type { CrowdStageEngine } from "@/components/crowd-sourced/fx/stage";
import { ReportButton } from "@/components/crowd-sourced/ReportSheet";
import { ScoreBar } from "@/components/crowd-sourced/ScoreBar";
import { HowToPlayButton, useHowToPlay } from "@/components/crowd-sourced/tutorial/HowToPlay";
import { ExitBackButton } from "@/components/navigation/ExitBackButton";
import { clockSeconds, leaning, lightsOn, showsClock, stageGroups, type GameNow, type Words } from "@/lib/crowdSourced/words";
import { GAME_THEME } from "@/lib/themeTokens";

const THEME = GAME_THEME.crowdSourced;

const LINE = "flex shrink-0 justify-between gap-3 text-[15px] font-extrabold";

/**
 * What stays put from the first question to the last: scores and clock, the question, the stage. The phase on screen goes
 * underneath. With the keyboard up only the scores, clock, question and input are left.
 */
export const GameFrame = ({
  game,
  words,
  stage,
  offsetMs,
  compact,
  offline,
  onBack,
  onReport,
  children,
}: {
  game: GameNow;
  words: Words | null;
  stage: CrowdStageEngine;
  offsetMs: number;
  compact: boolean;
  offline: boolean;
  onBack: () => void;
  /** Set when there is somebody to report. */
  onReport?: () => void;
  children: ReactNode;
}) => {
  const { view } = game;
  const asked = view.closing ?? view.board;
  const paid = view.board?.paid;
  const countdown = view.phase === "closing_intro" ? view.deadlineAt : null;
  const rules = useHowToPlay(game.me?.canSubmit ? view.phaseKey : null);
  return (
    <div
      className={`fixed inset-x-0 top-[var(--cs-top,0px)] h-[var(--cs-height,100dvh)] overflow-x-hidden overflow-y-auto overscroll-contain text-slate-50 ${THEME.pageBg}`}
    >
      <div
        data-moment={view.moment}
        className={`relative mx-auto flex min-h-full w-full max-w-md flex-col px-3 pt-[max(env(safe-area-inset-top),8px)] min-[380px]:px-4 ${compact ? "gap-1.5 pb-2" : "gap-2 pb-[max(env(safe-area-inset-bottom),12px)] min-[380px]:gap-3"}`}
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
            <h1 className="text-pretty text-[18px] font-black leading-[1.16] min-[380px]:text-[24px]">{words.question}</h1>
          </div>
        ) : null}
        {words && showsClock(view) && view.deadlineAt !== null ? (
          <div className="flex shrink-0 justify-center">
            <ClockRing deadlineAt={view.deadlineAt} offsetMs={offsetMs} totalSeconds={clockSeconds(view)} small={compact} />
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
        {words && !compact && (words.left || words.stake) ? (
          <p data-fx="pot-line" className={LINE}>
            <span>{words.left}</span>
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
