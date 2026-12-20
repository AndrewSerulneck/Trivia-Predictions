"use client";

import { useState } from "react";
import { ScanLine } from "lucide-react";
import { Notice } from "@/components/crowd-sourced/Screen";
import { crowdSourcedVenueHop } from "@/lib/crowdSourced/joinReturn";
import { NOT_A_HIGHTOP_CODE_MESSAGE, scanLobbyQr } from "@/lib/nativeQrScan";
import { getVenueId } from "@/lib/storage";
import { GAME_THEME } from "@/lib/themeTokens";
import { useHasNativeCapability } from "@/lib/useIsNativeApp";

const THEME = GAME_THEME.crowdSourced;

const SCAN_MESSAGES: Partial<Record<string, string>> = {
  invalid: NOT_A_HIGHTOP_CODE_MESSAGE,
  denied: "Camera access is off. Turn it on in your phone’s Settings.",
  failed: "Couldn’t scan. Try again.",
};

/** The app's own scanner, for a friend's or the TV's lobby QR. App only: on the website the phone's camera opens the link. */
export const ScanLobbyRow = ({ className, onCode }: { className: string; onCode: (code: string) => void }) => {
  const [message, setMessage] = useState<string | null>(null);
  const canScan = useHasNativeCapability("CapacitorBarcodeScanner");
  if (!canScan) return null;

  const scan = async () => {
    setMessage(null);
    const outcome = await scanLobbyQr();
    if (outcome.status !== "scanned") {
      setMessage(SCAN_MESSAGES[outcome.status] ?? null);
      return;
    }
    // Another bar's TV (CR1.1): switch bars through the join flow first; Back returns to this game.
    const hop = crowdSourcedVenueHop({ currentVenueId: getVenueId(), v: outcome.venueId, code: outcome.code });
    if (hop) window.location.assign(hop);
    else onCode(outcome.code);
  };

  return (
    <li className="flex flex-col gap-2">
      <button type="button" onClick={() => void scan()} className={className}>
        <span className="text-[18px] font-black">Scan QR code</span>
        <ScanLine className={`h-6 w-6 shrink-0 ${THEME.accent}`} aria-hidden="true" />
      </button>
      {message ? <Notice>{message}</Notice> : null}
    </li>
  );
};
