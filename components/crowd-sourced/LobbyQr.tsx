"use client";

import { useState } from "react";
import { QRCodeSVG } from "qrcode.react";
import { lobbyJoinUrl } from "@/lib/crowdSourced/lobby";
import { JOIN_QR_LEVEL, JOIN_QR_MARGIN } from "@/lib/joinQr";
import { getVenueId } from "@/lib/storage";
import { GAME_THEME } from "@/lib/themeTokens";

const THEME = GAME_THEME.crowdSourced;

/**
 * A QR for friends to scan, shown only when asked: a QR on your own phone reads as one for you to scan (D126). No code
 * on screen: friends tap the game in "Open games here" or scan (D127).
 */
export const LobbyQr = ({ code }: { code: string }) => {
  const [open, setOpen] = useState(false);

  return open ? (
    <div className="flex shrink-0 flex-col items-center gap-1.5 py-1">
      <div className="overflow-hidden rounded-2xl bg-white">
        <QRCodeSVG value={lobbyJoinUrl(code, getVenueId())} size={150} level={JOIN_QR_LEVEL} marginSize={JOIN_QR_MARGIN} title="QR code to join" />
      </div>
      <button
        type="button"
        onClick={() => setOpen(false)}
        className={`tp-player-hit-target tp-player-pressable min-h-[44px] px-4 text-[15px] !font-extrabold ${THEME.secondary}`}
      >
        Hide QR
      </button>
    </div>
  ) : (
    <button
      type="button"
      onClick={() => setOpen(true)}
      className={`tp-player-hit-target tp-player-pressable min-h-[48px] w-full shrink-0 px-4 text-[15px] !font-extrabold ${THEME.secondary}`}
    >
      QR for friends
    </button>
  );
};
