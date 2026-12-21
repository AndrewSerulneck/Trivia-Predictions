"use client";

import { useState } from "react";
import { QRCodeSVG } from "qrcode.react";
import { lobbyJoinUrl } from "@/lib/crowdSourced/lobby";
import { JOIN_QR_LEVEL, JOIN_QR_MARGIN } from "@/lib/joinQr";
import { getVenueId } from "@/lib/storage";
import { GAME_THEME } from "@/lib/themeTokens";

const BUTTON = `tp-player-hit-target tp-player-pressable shrink-0 px-4 text-[15px] !font-extrabold ${GAME_THEME.crowdSourced.secondary}`;

/**
 * How friends get in, besides the open games list: a QR for them to scan, shown only when asked. Never unasked: a QR
 * on your own phone reads as one for you to scan (D146). The code inside it is never shown (D127).
 */
export const LobbyQr = ({ code }: { code: string }) => {
  const [open, setOpen] = useState(false);

  return open ? (
    <div className="flex shrink-0 flex-col items-center gap-1.5 py-1">
      <div className="overflow-hidden rounded-2xl bg-white">
        <QRCodeSVG value={lobbyJoinUrl(code, getVenueId())} size={150} level={JOIN_QR_LEVEL} marginSize={JOIN_QR_MARGIN} title="QR code to join" />
      </div>
      <button type="button" onClick={() => setOpen(false)} className={`${BUTTON} min-h-[44px]`}>
        Hide QR
      </button>
    </div>
  ) : (
    <button type="button" onClick={() => setOpen(true)} className={`${BUTTON} min-h-[48px] w-full`}>
      QR for friends
    </button>
  );
};
