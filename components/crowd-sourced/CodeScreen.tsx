"use client";

import { useState, type FormEvent } from "react";
import { ScanLine } from "lucide-react";
import { Notice, PrimaryButton, Screen } from "@/components/crowd-sourced/Screen";
import { crowdSourcedVenueHop } from "@/lib/crowdSourced/joinReturn";
import { CODE_LENGTH, CODE_LETTERS, cleanCode } from "@/lib/crowdSourced/live";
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

/** Only letters a code can hold. */
const typed = (raw: string): string =>
  [...raw.toUpperCase()].filter((c) => CODE_LETTERS.includes(c)).join("").slice(0, CODE_LENGTH);

export const CodeScreen = ({ onBack, onCode }: { onBack: () => void; onCode: (code: string) => void }) => {
  const [text, setText] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const canScan = useHasNativeCapability("CapacitorBarcodeScanner");
  const code = cleanCode(text);

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (code) onCode(code);
  };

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
    <Screen onBack={onBack}>
      <form onSubmit={submit} className="flex flex-col gap-3">
        <h1 className="text-[28px] font-black">
          <label htmlFor="crowd-sourced-code">Enter the code</label>
        </h1>
        <input
          id="crowd-sourced-code"
          value={text}
          onChange={(event) => setText(typed(event.target.value))}
          autoFocus
          autoComplete="off"
          autoCapitalize="characters"
          autoCorrect="off"
          spellCheck={false}
          enterKeyHint="go"
          className={`h-20 w-full rounded-2xl bg-slate-900 text-center !text-[44px] font-black uppercase tracking-[0.2em] ${THEME.accent}`}
        />
        <button
          type="submit"
          disabled={!code}
          className={`tp-player-hit-target tp-player-pressable min-h-[54px] w-full text-[18px] !font-black ${code ? THEME.primary : THEME.inactive}`}
        >
          Join
        </button>
      </form>
      {canScan ? (
        <button
          type="button"
          onClick={() => void scan()}
          className={`tp-player-hit-target tp-player-pressable flex min-h-[48px] w-full shrink-0 items-center justify-center gap-2 text-[16px] !font-black ${THEME.secondary}`}
        >
          <ScanLine className="h-5 w-5" aria-hidden="true" />
          Scan QR code
        </button>
      ) : null}
      <Notice>{message}</Notice>
    </Screen>
  );
};
