"use client";

import { useRef, type ReactNode } from "react";
import { Callout } from "@/components/crowd-sourced/Callout";
import { ClockRing } from "@/components/crowd-sourced/ClockRing";
import { Countdown } from "@/components/crowd-sourced/Countdown";
import { CrowdStage } from "@/components/crowd-sourced/CrowdStage";
import { Duo, Openers } from "@/components/crowd-sourced/Duo";
import { FoundAnswers } from "@/components/crowd-sourced/FoundAnswers";
import { Headline, ShortHeadline } from "@/components/crowd-sourced/Headline";
import { MissCount } from "@/components/crowd-sourced/MissCount";
import { SoundToggle } from "@/components/crowd-sourced/fx/SoundToggle";
import { StageCountdown } from "@/components/crowd-sourced/fx/StageCountdown";
import type { CrowdStageEngine } from "@/components/crowd-sourced/fx/stage";
import { ReportButton } from "@/components/crowd-sourced/ReportSheet";
import { ScoreBar } from "@/components/crowd-sourced/ScoreBar";
import { HowToPlayButton, useHowToPlay } from "@/components/crowd-sourced/tutorial/HowToPlay";
import type { FrameMode } from "@/components/crowd-sourced/useGameFrame";
import { useSqueeze } from "@/components/crowd-sourced/useSqueeze";
import { ExitBackButton } from "@/components/navigation/ExitBackButton";
import { calloutFor, type Callout as Said } from "@/lib/crowdSourced/callouts";
import { hasBox, isOpenPhase } from "@/lib/crowdSourced/seat";
import { clockSeconds, duoCards, leaning, openerCards, showsClock, stageGroups, waitingOnAway, type GameNow, type Words } from "@/lib/crowdSourced/words";
import { GAME_THEME } from "@/lib/themeTokens";

const THEME = GAME_THEME.crowdSourced;

/** A question this long takes a smaller size while the keyboard is up. */
const LONG_QUESTION = 90;

/** Down the strip's sides, over the crowd's heads. Never as far as the clock: on a narrow phone the words fold. */
const STRIP_SIDE = `absolute top-[9px] max-w-[calc(50%-48px)] text-[15px] font-extrabold leading-[18px] group-data-[give~=strip]/frame:top-[5px] ${THEME.warm}`;

type FrameProps = { game: GameNow; words: Words; offsetMs: number };

/** On a short screen: the clock, whose turn it is and the pot in one row, which is also the panel. */
const ShortRow = ({ game, words, offsetMs, panel }: FrameProps & { panel: Said | null }) => {
  const { view } = game;
  return (
    <div
      data-panel={panel ? true : undefined}
      data-fx={panel ? "panel" : undefined}
      className={`flex shrink-0 items-center gap-3 ${panel ? `flex-1 rounded-[20px] px-3 py-1.5 ${THEME.callout[panel.tone]}` : "my-auto"}`}
    >
      {showsClock(view) && view.deadlineAt !== null ? (
        <ClockRing deadlineAt={view.deadlineAt} offsetMs={offsetMs} totalSeconds={clockSeconds(view)} size="short" />
      ) : null}
      <ShortHeadline words={words} retry={Boolean(game.me?.canSubmit && view.board?.retry)} filled={Boolean(panel)} />
      {words.stake ? <span data-fx="pot" className={`shrink-0 text-[15px] font-extrabold ${panel ? "" : THEME.warm}`}>{words.stake}</span> : null}
    </div>
  );
};

/** With the keyboard up: why the player has to type again, under the box. Nothing else that is happening is said there. */
const TryAgain = ({ words }: { words: Words }) => (
  <p data-try-again className={`order-2 shrink-0 text-pretty text-center text-[15px] font-bold leading-[18px] ${THEME.tone[words.tone]}`}>
    {words.headline}. {words.sub}
  </p>
);

/** The crowd, with the misses, the clock and the pot on it. */
const PlayStrip = ({ game, words, offsetMs, stage }: FrameProps & { stage: CrowdStageEngine }) => {
  const { view } = game;
  return (
    <CrowdStage
      fit="strip"
      className="h-[88px] shrink-0 group-data-[give~=strip]/frame:h-[56px]"
      lean={leaning(view)}
      dark={view.phase === "closing_intro"}
      stage={stage}
    >
      {view.board && !view.closing ? <MissCount misses={view.board.misses} className={`left-3.5 ${STRIP_SIDE}`} /> : null}
      {showsClock(view) && view.deadlineAt !== null ? (
        <div data-clock className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2">
          <ClockRing deadlineAt={view.deadlineAt} offsetMs={offsetMs} totalSeconds={clockSeconds(view)} size="strip" />
        </div>
      ) : null}
      {words.stake ? (
        <p data-fx="pot-line" className={`right-3.5 text-right ${STRIP_SIDE}`}>
          <span data-fx="pot">{words.stake}</span>
        </p>
      ) : null}
      {view.phase === "closing_intro" && view.deadlineAt !== null ? <StageCountdown deadlineAt={view.deadlineAt} offsetMs={offsetMs} /> : null}
    </CrowdStage>
  );
};

/**
 * The game's one screen (docs/crowd-sourced-phone-clarity-plan.md, "Layout"): scores, question, crowd strip, found
 * answers, what is happening, and the box, in fixed rows that always fit. `useSqueeze` says what gives way when they don't.
 * With the keyboard up a player sees only the question, the clock beside Back, the box and ideas, in that order
 * (docs/crowd-sourced-typing-plan.md T1, T2). The rows are moved by `order-*` (`data-typing`), never drawn somewhere else: a
 * new `<input>` would close the keyboard in the middle of a word.
 * Nothing scrolls while there's a question, so nothing can be scrolled away, unless the words are too large to fit at all.
 */
export const GameFrame = ({
  game,
  words,
  stage,
  offsetMs,
  mode,
  offline,
  notice,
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
  /** There's a message under the rows, which a banner must not cover. */
  notice: boolean;
  onBack: () => void;
  /** Set when there is somebody to report. */
  onReport?: () => void;
  /** The rows under what is happening: ideas and the box, or halftime's and the finish's own. */
  children: ReactNode;
}) => {
  const { view } = game;
  const compact = mode !== "full";
  const typing = mode.startsWith("typing") && hasBox(view.phase, game.me);
  const short = compact && !typing && isOpenPhase(view.phase);
  const paid = view.board?.paid;
  // All the answers come out: they take the crowd's room too.
  const reveal = view.phase === "board_reveal" || view.phase === "closing_reveal";
  const cards = words ? duoCards(game) : [];
  const openers = words ? openerCards(game) : [];
  // With no room for their cards (the keyboard up, or a short screen), the line names the two instead: until their
  // answers are being checked, and never over the line that says the other team has gone.
  const naming = compact && (view.phase === "board_intro" || view.phase === "tip_off") && !waitingOnAway(game);
  const names = naming && openers.length && openers.every((o) => o.who !== "You") ? openers.map((o) => o.who).join(" vs. ") : null;
  const said = words && names ? { ...words, headline: names } : words;
  const callout = words ? calloutFor(game) : null;
  const panel = callout?.form === "panel" ? callout : null;
  // With the connection gone, or a message to read, a full-screen banner keeps to the middle like the others.
  const full = Boolean(callout?.full) && !offline && !notice;
  const frame = useRef<HTMLDivElement>(null);
  useSqueeze(frame, !words ? "still" : typing ? "typing" : short ? "short" : "play", `${mode}:${view.phaseKey}`);
  const rules = useHowToPlay(game.me?.canSubmit ? view.phaseKey : null);
  // `clip`, not `hidden`: a browser still scrolls `hidden` to the box being typed in.
  const clip = Boolean(words) && !mode.endsWith("tight");
  return (
    <div
      ref={frame}
      className={`fixed inset-x-0 top-[var(--cs-top,0px)] h-[var(--cs-height,100dvh)] overscroll-contain text-slate-50 ${
        clip ? "overflow-clip data-[scroll]:overflow-x-hidden data-[scroll]:overflow-y-auto" : "overflow-x-hidden overflow-y-auto"
      } ${THEME.pageBg}`}
    >
      <div
        data-moment={view.moment}
        data-typing={typing || undefined}
        className={`group/frame relative mx-auto flex w-full max-w-md flex-col px-4 pt-[max(env(safe-area-inset-top),8px)] ${clip ? "h-full data-[give~=scroll]:h-auto data-[give~=scroll]:min-h-full" : "min-h-full"} ${
          compact ? "gap-1.5 pb-2" : "gap-3 pb-[max(env(safe-area-inset-bottom),12px)] data-[give~=small]:gap-2 data-[give~=small]:pb-[max(env(safe-area-inset-bottom),8px)]"
        }`}
      >
        <header className="flex shrink-0 items-center gap-1">
          <ExitBackButton onExit={onBack} className="-ml-2" />
          {typing ? (
            showsClock(view) && view.deadlineAt !== null ? (
              <div className="ml-auto">
                <ClockRing deadlineAt={view.deadlineAt} offsetMs={offsetMs} totalSeconds={clockSeconds(view)} size="typing" />
              </div>
            ) : null
          ) : words ? (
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
                <p className={`${onReport ? "pr-[128px]" : "pr-[84px]"} group-data-[give~=name]/frame:hidden text-footnote font-extrabold ${THEME.accent}`}>{words.eyebrow}</p>
                <div className="absolute -right-2 -top-[13px] flex">
                  {onReport ? <ReportButton onClick={onReport} /> : null}
                  <HowToPlayButton icon onClick={rules.show} />
                  <SoundToggle />
                </div>
              </>
            )}
            <h1
              className={`text-pretty break-words font-black leading-[1.16] ${
                compact
                  ? `${words.question.length > LONG_QUESTION ? "text-[16px]" : "text-[18px]"} group-data-[give~=question]/frame:text-[16px]`
                  : "text-[24px] group-data-[give~=small]/frame:text-[20px] group-data-[give~=question]/frame:text-[18px]"
              }`}
            >
              {/* With the round's name gone, the buttons are beside the first line. */}
              {compact ? null : <span className={`float-right hidden h-px group-data-[give~=name]/frame:block ${onReport ? "w-[128px]" : "w-[84px]"}`} />}
              {words.question}
            </h1>
          </div>
        ) : null}
        {words ? (
          // From here to the box is what a banner covers. With the keyboard up it is what is left under the box and the ideas.
          <div
            data-area
            className={`relative flex flex-[1_0_auto] flex-col ${compact ? "gap-1.5" : "gap-3 group-data-[give~=small]/frame:gap-2"} group-data-[give~=list]/frame:min-h-0 group-data-[give~=list]/frame:shrink ${typing ? "order-4" : ""}`}
          >
            {short ? <ShortRow game={game} words={said ?? words} offsetMs={offsetMs} panel={panel} /> : null}
            {compact || reveal ? null : <PlayStrip game={game} words={words} offsetMs={offsetMs} stage={stage} />}
            {cards.length ? <Duo cards={cards} /> : null}
            {openers.length && !compact ? <Openers cards={openers} /> : null}
            {typing || (cards.length && !reveal) ? null : <FoundAnswers groups={stageGroups(view)} as={short ? "short" : view.phase === "board_reveal" ? "all" : "play"} over={reveal} />}
            {typing || short ? null : (
              <div
                data-panel={panel ? true : undefined}
                data-fx={panel ? "panel" : undefined}
                className={`flex min-h-[72px] flex-[1_0_auto] flex-col items-center justify-center group-data-[give~=status]/frame:min-h-0 ${
                  panel
                    ? `rounded-[20px] px-[18px] py-3.5 group-data-[give~=small]/frame:py-2 ${THEME.callout[panel.tone]}`
                    : words.tint
                      ? `rounded-[20px] px-3.5 py-2 group-data-[give~=small]/frame:py-1 ${THEME.tint[words.tint]}`
                      : ""
                } ${callout?.form === "banner" ? "opacity-0" : ""}`}
              >
                <Headline
                  words={said ?? words}
                  filled={Boolean(panel)}
                  clock={words.foot && view.deadlineAt !== null ? <Countdown deadlineAt={view.deadlineAt} offsetMs={offsetMs} /> : null}
                />
              </div>
            )}
            {callout && !panel && !full ? <Callout key={callout.key} callout={callout} optional={typing} under={typing ? "short" : offline || notice || isOpenPhase(view.phase) ? "rows" : compact ? "short" : "edge"} /> : null}
          </div>
        ) : compact ? null : (
          <CrowdStage className="min-h-[96px] flex-1 group-data-[give~=stage]/frame:min-h-[56px]" stage={stage} />
        )}
        {children}
        {typing && words && game.me?.canSubmit && view.board?.retry ? <TryAgain words={words} /> : null}
        {/* In the flow, not over the input: what was being typed stays in sight. */}
        <p
          role="status"
          className={`shrink-0 empty:sr-only group-data-[typing]/frame:order-2 ${offline ? `flex items-center justify-center px-3 text-center text-[16px] font-black ${compact ? "min-h-[32px]" : "min-h-[52px] group-data-[give~=chips]/frame:min-h-[32px]"} ${THEME.offline}` : ""}`}
        >
          {offline ? (compact ? "Reconnecting" : "Reconnecting. Your seat is safe.") : null}
        </p>
      </div>
      {paid && paid.points > 0 && words ? (
        // In a layer of its own, so that wherever it flies it moves no row.
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 z-10 overflow-hidden">
          <span
            data-fx="pot-chip"
            className={`absolute left-0 top-0 rounded-full px-3 py-1 text-[24px] font-black tabular-nums opacity-0 ${THEME.takeover[paid.team]}`}
          >
            +{paid.points}
          </span>
        </div>
      ) : null}
      {callout && full ? <Callout key={callout.key} callout={callout} under="rows" full /> : null}
      {rules.sheet}
    </div>
  );
};
