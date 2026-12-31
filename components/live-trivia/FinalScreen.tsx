"use client";

import type { ReactNode } from "react";
import { motion } from "framer-motion";
import { InviteFriendButton } from "@/components/social-share/InviteFriendButton";
import { StoryShareLauncher } from "@/components/social-share/StoryShareLauncher";
import { ABOVE_BANNER } from "@/components/live-trivia/aboveBanner";
import type { FinalResults, LeaderboardEntry } from "@/components/live-trivia/types";
import { liveTriviaResult } from "@/lib/liveTriviaFinal";
import type { buildLiveTriviaStorySharePayload } from "@/lib/socialShare/storyPayloads";

/** The two share buttons at this screen's size: the selfie is the one thing to do here. */
const SHARE_BUTTONS = "shrink-0 flex-col [&>button]:w-full [&>button:first-child]:h-[56px] [&>button:first-child]:rounded-[14px] [&>button:first-child]:text-[22px] [&>button:last-child]:text-[18px] [&>button:last-child]:!text-slate-300";
const PLAIN_BUTTON = "h-[52px] w-full whitespace-nowrap !bg-transparent !px-[6px] !text-[clamp(14px,4.6vw,18px)] font-black !text-slate-300";

const Standings = ({ entries }: { entries: LeaderboardEntry[] }) => (
  <ol className="shrink-0 text-[17px] font-bold tabular-nums">
    {entries.map((entry) => (
      <li key={entry.userId} className="grid min-h-[40px] grid-cols-[30px_1fr_60px] items-center gap-[6px] px-[10px]">
        <span className="text-slate-400">{entry.rank}</span>
        <span className="font-extrabold leading-tight [overflow-wrap:anywhere]">{entry.username}</span>
        <span className="text-right font-extrabold">{entry.totalPoints}</span>
      </li>
    ))}
  </ol>
);

/** The result, which never moves, and under it what scrolls. */
const Frame = ({ head, children }: { head: ReactNode; children: ReactNode }) => (
  <motion.section initial={{ opacity: 0, x: 28 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }} className="flex h-full flex-col px-[16px]">
    <div className="shrink-0 pb-[14px] pt-[4px] text-center">{head}</div>
    <div className={`flex min-h-0 flex-1 touch-pan-y flex-col gap-[10px] overflow-y-auto pb-[20px] ${ABOVE_BANNER}`}>{children}</div>
  </motion.section>
);

/** The game is over: this player's place, the top 3, then sharing. Someone who didn't play sees who won. */
export const FinalScreen = ({ results, viewerId, sharePayload, onExit }: {
  /** null: the phone never heard how it ended. */
  results: FinalResults | null;
  viewerId: string;
  sharePayload: ReturnType<typeof buildLiveTriviaStorySharePayload> | null;
  onExit: () => void;
}) => {
  const result = results ? liveTriviaResult(results, viewerId) : null;
  const back = (
    <button type="button" onClick={onExit} className={`tp-clean-button ${PLAIN_BUTTON}`}>
      Back to venue
    </button>
  );

  if (!results) {
    return (
      <Frame head={<p className="pt-[40px] text-[clamp(44px,15vw,60px)] font-black leading-none">Game over</p>}>
        {back}
      </Frame>
    );
  }

  if (!result) {
    const winners = results.board.filter((entry) => entry.rank === 1);
    return (
      <Frame
        head={
          <div className="space-y-[6px] py-[16px]">
            <p className="text-[20px] font-bold leading-tight text-slate-300">{winners.length > 1 ? "Winners" : "Winner"}</p>
            {winners.slice(0, 3).map((winner) => (
              <p key={winner.userId} className="text-[clamp(28px,9vw,36px)] font-black leading-[1.1] [overflow-wrap:anywhere]">{winner.username}</p>
            ))}
            <p className="text-[28px] font-extrabold leading-tight">{winners[0]?.totalPoints ?? 0} points</p>
          </div>
        }
      >
        <Standings entries={results.board} />
        {back}
      </Frame>
    );
  }

  return (
    <Frame
      head={
        <>
          <p className="whitespace-nowrap text-[clamp(44px,17vw,70px)] font-black leading-[1.05] tabular-nums tracking-[-0.03em]">{result.place}</p>
          <p className="text-[30px] font-extrabold leading-tight tabular-nums">{result.points} points</p>
        </>
      }
    >
      <Standings entries={results.board.slice(0, 3)} />
      {/* The key, and one layout: an open share sheet, and the selfie in it, survive the game going off. */}
      {sharePayload ? <StoryShareLauncher key="share" payload={sharePayload} className={SHARE_BUTTONS} /> : null}
      {results.rounds.length ? (
        <ul className="shrink-0 border-t border-slate-800 pt-[6px] text-[17px] font-bold text-slate-300">
          {results.rounds.map((round) => (
            <li key={round.roundNumber} className="grid min-h-[40px] grid-cols-[76px_1fr_44px] items-center gap-[6px] px-[10px]">
              <span>Round {round.roundNumber}</span>
              <span className="leading-tight">{round.category}</span>
              <span className="text-right font-extrabold tabular-nums text-white">{round.points}</span>
            </li>
          ))}
        </ul>
      ) : null}
      <div className="grid shrink-0 grid-cols-[repeat(auto-fit,minmax(140px,1fr))] items-start gap-[8px]">
        <InviteFriendButton tone="game" className={PLAIN_BUTTON} />
        {back}
      </div>
    </Frame>
  );
};
