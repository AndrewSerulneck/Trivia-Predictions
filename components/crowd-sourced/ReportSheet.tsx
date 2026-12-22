"use client";

import { useCallback, useState, type ReactNode } from "react";
import { ChevronRight, Flag } from "lucide-react";
import { BottomSheet } from "@/components/crowd-sourced/BottomSheet";
import type { SafetyRequest } from "@/components/crowd-sourced/useSafety";
import { TeamMark } from "@/components/crowd-sourced/TeamMark";
import type { TeamId } from "@/lib/crowdSourced/types";
import { haptic } from "@/lib/haptics";
import { GAME_THEME } from "@/lib/themeTokens";

const THEME = GAME_THEME.crowdSourced;

const BUTTON = "tp-player-hit-target tp-player-pressable min-h-[52px] w-full shrink-0 px-4 text-[17px] !font-black disabled:opacity-60";

/** Somebody else in this game, under their real name even when hidden, so they can be shown again. */
export interface OtherPlayer {
  seatId: string;
  team: TeamId;
  name: string;
  blocked: boolean;
}

/**
 * Report and block (docs/crowd-sourced-plan.md Phase 12.1): pick the player, then what to do. `show` opens it, `sheet`
 * goes anywhere on the screen. `asked` names the answer the player is being asked for: a player who is newly asked has the
 * sheet shut, because the clock doesn't wait.
 */
export const useReport = ({
  others,
  asked,
  send,
}: {
  others: readonly OtherPlayer[];
  asked: string | null;
  /** True when it got there. */
  send: (action: SafetyRequest) => Promise<boolean>;
}): { show: (() => void) | undefined; sheet: ReactNode } => {
  const [openedAt, setOpenedAt] = useState<string | null | undefined>(undefined);
  const [picked, setPicked] = useState<string | null>(null);
  const [reported, setReported] = useState<ReadonlySet<string>>(new Set());
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const show = useCallback(() => {
    setPicked(null);
    setFailed(false);
    setOpenedAt(asked);
  }, [asked]);
  const close = useCallback(() => setOpenedAt(undefined), []);
  const interrupted = openedAt !== undefined && asked !== null && asked !== openedAt;
  if (interrupted) setOpenedAt(undefined);

  const act = async (action: SafetyRequest): Promise<void> => {
    setBusy(true);
    setFailed(false);
    haptic("commit");
    const sent = await send(action);
    setBusy(false);
    setFailed(!sent);
    if (sent && action.type === "report") setReported((before) => new Set(before).add(action.seatId));
  };

  const player = others.find((p) => p.seatId === picked);
  const done = player ? reported.has(player.seatId) : false;
  return {
    show: others.length > 0 ? show : undefined,
    sheet:
      openedAt === undefined || interrupted ? null : (
        <BottomSheet id="crowd-sourced-report" title={player ? player.name : "Report or block"} onClose={close}>
          {player ? (
            <>
              <button
                type="button"
                disabled={busy || done}
                onClick={() => void act({ type: "report", seatId: player.seatId })}
                className={`${BUTTON} !rounded-2xl !border-0 bg-rose-600 text-white`}
              >
                {done ? "Reported" : "Report"}
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => void act({ type: "block", seatId: player.seatId, block: !player.blocked })}
                className={`${BUTTON} ${THEME.secondary}`}
              >
                {player.blocked ? "Unblock" : "Block"}
              </button>
              <p role="status" className={`text-center text-[15px] font-bold ${THEME.sub}`}>
                {failed ? "Didn’t send. Try again." : player.blocked ? "You won’t see what they type." : "Blocking hides what they type from you."}
              </p>
            </>
          ) : (
            <ul className="flex min-h-0 flex-col gap-2 overflow-y-auto overscroll-contain">
              {others.map((other) => (
                <li key={other.seatId}>
                  <button
                    type="button"
                    onClick={() => setPicked(other.seatId)}
                    className={`flex items-center gap-2 text-left ${BUTTON} ${THEME.secondary}`}
                  >
                    <TeamMark team={other.team} className="h-2.5 w-2.5 shrink-0" />
                    <span className="min-w-0 flex-1 truncate">{other.name}</span>
                    {other.blocked ? <span className={`shrink-0 text-footnote ${THEME.sub}`}>Blocked</span> : null}
                    <ChevronRight aria-hidden="true" className="h-5 w-5 shrink-0" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </BottomSheet>
      ),
  };
};

export const ReportButton = ({ onClick }: { onClick: () => void }) => (
  <button
    type="button"
    aria-label="Report or block a player"
    aria-haspopup="dialog"
    onClick={onClick}
    className="tp-player-hit-target tp-player-pressable flex h-11 w-11 shrink-0 items-center justify-center !border-0 !bg-transparent text-slate-300"
  >
    <Flag aria-hidden="true" className="h-5 w-5" />
  </button>
);
