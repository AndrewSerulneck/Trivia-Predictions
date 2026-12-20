"use client";

import { useState } from "react";
import { QRCodeSVG } from "qrcode.react";
import { lobbyJoinUrl } from "@/lib/crowdSourced/lobby";
import { JOIN_QR_LEVEL, JOIN_QR_MARGIN } from "@/lib/joinQr";
import { getVenueId } from "@/lib/storage";
import { GAME_THEME } from "@/lib/themeTokens";

const BUTTON = `tp-player-hit-target tp-player-pressable shrink-0 px-4 text-[15px] !font-extrabold ${GAME_THEME.crowdSourced.secondary}`;

/**
 * How friends get in, besides the open games list: a QR on request. A player alone in a new lobby sees it without
 * asking, if the screen is tall enough. The code inside it is never shown: there is nowhere to type one (D126).
 */
export const LobbyQr = ({ code, alone }: { code: string; alone: boolean }) => {
  /** Null until the player says. */
  const [asked, setAsked] = useState<boolean | null>(null);
  const open = asked ?? false;
  const auto = asked === null && alone;

  return (
    <>
      {open ? null : (
        <button
          type="button"
          onClick={() => setAsked(true)}
          className={`${BUTTON} min-h-[48px] w-full ${auto ? "[@media(min-height:700px)]:hidden" : ""}`}
        >
          Show QR
        </button>
      )}
      {open || auto ? (
        <div className={`shrink-0 flex-col items-center gap-1.5 py-1 ${open ? "flex" : "hidden [@media(min-height:700px)]:flex"}`}>
          <div className="text-[18px] font-black">Scan to join</div>
          <div className="overflow-hidden rounded-2xl bg-white">
            <QRCodeSVG value={lobbyJoinUrl(code, getVenueId())} size={150} level={JOIN_QR_LEVEL} marginSize={JOIN_QR_MARGIN} title="QR code to join" />
          </div>
          {open ? (
            <button type="button" onClick={() => setAsked(false)} className={`${BUTTON} min-h-[44px]`}>
              Hide QR
            </button>
          ) : null}
        </div>
      ) : null}
    </>
  );
};
