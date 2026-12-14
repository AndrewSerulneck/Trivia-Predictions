"use client";

import { useState } from "react";
import { QRCodeSVG } from "qrcode.react";
import { lobbyJoinUrl } from "@/lib/crowdSourced/lobby";
import { JOIN_QR_LEVEL, JOIN_QR_MARGIN } from "@/lib/joinQr";
import { getVenueId } from "@/lib/storage";
import { GAME_THEME } from "@/lib/themeTokens";

const THEME = GAME_THEME.crowdSourced;

/**
 * How friends get in: the code, and a QR on request. A player alone in a new lobby sees the QR without asking, if the
 * screen is tall enough.
 */
export const LobbyCode = ({ code, alone }: { code: string; alone: boolean }) => {
  /** Null until the player says. */
  const [asked, setAsked] = useState<boolean | null>(null);
  const open = asked ?? false;
  const auto = asked === null && alone;
  const spelled = code.split("").join(" ");

  return (
    <>
      <div className={`flex shrink-0 items-center justify-between gap-3 ${open ? "hidden" : ""} ${auto ? "[@media(min-height:700px)]:hidden" : ""}`}>
        <div>
          <div className="text-[13px] font-extrabold text-slate-400">Friends join with</div>
          <div aria-label={`Code ${spelled}`} className={`text-[30px] font-black leading-tight tracking-[0.08em] min-[380px]:text-[40px] ${THEME.accent}`}>
            {code}
          </div>
        </div>
        <button
          type="button"
          onClick={() => setAsked(true)}
          className={`tp-player-hit-target tp-player-pressable min-h-[48px] shrink-0 px-4 text-[15px] !font-extrabold ${THEME.secondary}`}
        >
          Show QR
        </button>
      </div>
      {open || auto ? (
        <div className={`shrink-0 flex-col items-center gap-1.5 py-1 ${open ? "flex" : "hidden [@media(min-height:700px)]:flex"}`}>
          <div className="overflow-hidden rounded-2xl bg-white">
            <QRCodeSVG value={lobbyJoinUrl(code, getVenueId())} size={150} level={JOIN_QR_LEVEL} marginSize={JOIN_QR_MARGIN} title="QR code to join" />
          </div>
          <div aria-label={`Code ${spelled}`} className={`text-[44px] font-black leading-[48px] tracking-[0.08em] ${THEME.accent}`}>
            {code}
          </div>
          {open ? (
            <button
              type="button"
              onClick={() => setAsked(false)}
              className={`tp-player-hit-target tp-player-pressable min-h-[44px] px-4 text-[15px] !font-extrabold ${THEME.secondary}`}
            >
              Hide QR
            </button>
          ) : null}
        </div>
      ) : null}
    </>
  );
};
