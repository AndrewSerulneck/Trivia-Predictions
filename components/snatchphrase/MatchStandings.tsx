"use client";

import { ShareWinButton } from "@/components/social-share/ShareWinButton";
import { useSecondsUntil } from "@/components/snatchphrase/useSecondsUntil";
import { GAME_THEME } from "@/lib/themeTokens";
import type { SnatchphraseStanding } from "@/types";

const THEME = GAME_THEME.snatchphrase;

/** The finished match, best first, and when the next one starts. */
export const MatchStandings = ({
  standings,
  nextAtMs,
  offsetMs,
  onSharing,
}: {
  standings: SnatchphraseStanding[];
  nextAtMs: number | null;
  offsetMs: number;
  /** The winner opened or closed the share sheet; the next match must not take it away. */
  onSharing: (open: boolean) => void;
}) => {
  const winner = standings[0]?.isMe && standings[0].points > 0 ? standings[0] : null;
  const seconds = useSecondsUntil(nextAtMs ?? 0, offsetMs);
  return (
    <div className="flex w-full flex-col gap-3">
      <h2 className="text-center text-[22px] font-black text-slate-50">Standings</h2>
      {standings.length === 0 ? (
        <p className={`text-center text-[15px] font-bold ${THEME.sub}`}>No one scored.</p>
      ) : (
        <ol className="flex flex-col gap-1.5">
          {standings.map((row, index) => (
            <li
              key={`${index}-${row.name ?? ""}`}
              data-me={row.isMe ? "true" : undefined}
              className={`flex items-center gap-3 rounded-xl px-3 py-2 text-[16px] font-extrabold ${row.isMe ? THEME.mine : "bg-slate-900 text-slate-50"}`}
            >
              <span className="w-6 shrink-0 tabular-nums">{index + 1}</span>
              <span className="min-w-0 flex-1 truncate">{row.isMe ? "You" : (row.name ?? "Someone")}</span>
              <span className="shrink-0 tabular-nums">{row.points}</span>
            </li>
          ))}
        </ol>
      )}
      {winner ? (
        <ShareWinButton
          gameType="snatchphrase"
          result={{ finalRank: 1, finalPoints: winner.points }}
          className="flex justify-center"
          onOpenChange={onSharing}
        />
      ) : null}
      {nextAtMs !== null && seconds > 0 ? (
        <p className={`text-center text-footnote font-bold tabular-nums ${THEME.sub}`}>Next match in {seconds}s</p>
      ) : null}
    </div>
  );
};
