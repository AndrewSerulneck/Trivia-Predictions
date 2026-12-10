"use client";

import { useCallback, useState, type ReactNode } from "react";
import { CircleHelp } from "lucide-react";
import { BottomSheet } from "@/components/crowd-sourced/BottomSheet";
import { CROWD_SOURCED_RULES_SHEET } from "@/lib/crowdSourced/howToPlay";
import { GAME_THEME } from "@/lib/themeTokens";

const THEME = GAME_THEME.crowdSourced;

const RulesSheet = ({ onClose }: { onClose: () => void }) => (
  <BottomSheet id="crowd-sourced-rules" title="How to play" onClose={onClose}>
    <div className="flex min-h-0 flex-col gap-3 overflow-y-auto overscroll-contain">
      {CROWD_SOURCED_RULES_SHEET.map((section) => (
        <section key={section.title} className="flex flex-col gap-1">
          <h3 className={`text-[16px] font-black ${THEME.accent}`}>{section.title}</h3>
          {section.lines.map((line) => (
            <p key={line} className={`text-[15px] font-bold leading-[21px] ${THEME.sub}`}>
              {line}
            </p>
          ))}
        </section>
      ))}
    </div>
    <button
      type="button"
      autoFocus
      onClick={onClose}
      className={`tp-player-hit-target tp-player-pressable min-h-[52px] w-full shrink-0 px-4 text-[17px] !font-black ${THEME.secondary}`}
    >
      Close
    </button>
  </BottomSheet>
);

/**
 * The rules sheet's switch: `show` opens it, `sheet` goes anywhere on the screen. `asked` names the answer the player is
 * being asked for, if any: a player who is newly asked has the sheet shut, because the clock doesn't wait while they read.
 */
export const useHowToPlay = (asked: string | null = null): { show: () => void; sheet: ReactNode } => {
  /** What the player was being asked when they opened it. Undefined while shut. */
  const [openedAt, setOpenedAt] = useState<string | null | undefined>(undefined);
  const show = useCallback(() => setOpenedAt(asked), [asked]);
  const close = useCallback(() => setOpenedAt(undefined), []);
  const interrupted = openedAt !== undefined && asked !== null && asked !== openedAt;
  if (interrupted) setOpenedAt(undefined);
  return { show, sheet: openedAt !== undefined && !interrupted ? <RulesSheet onClose={close} /> : null };
};

export const HowToPlayButton = ({
  icon = false,
  onClick,
  className = "",
}: {
  /** A question mark, where there's no room for the words. */
  icon?: boolean;
  onClick: () => void;
  className?: string;
}) => (
  <button
    type="button"
    aria-label={icon ? "How to play" : undefined}
    aria-haspopup="dialog"
    onClick={onClick}
    className={`tp-player-hit-target tp-player-pressable flex h-11 shrink-0 items-center justify-center whitespace-nowrap !border-0 !bg-transparent ${icon ? "w-11 text-slate-300" : `!px-0 text-[14px] !font-extrabold min-[340px]:text-[15px] ${THEME.accent}`} ${className}`}
  >
    {icon ? <CircleHelp aria-hidden="true" className="h-5 w-5" /> : "How to play"}
  </button>
);
