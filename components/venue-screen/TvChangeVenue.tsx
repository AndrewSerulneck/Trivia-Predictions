"use client";

import { useCallback, useEffect, useImperativeHandle, useRef, useState, type RefObject } from "react";
import { TvDesignFrame } from "@/components/venue-screen/TvSlideCanvas";
import {
  TV_CONNECTED_HOLD_MS,
  TvConnectedNotice,
  tvDisplayHref,
  TvOptionTag,
  tvOptionCardStyle,
  TvPairingQr,
} from "@/components/venue-screen/TvConnectScreen";
import { useTvPairing } from "@/components/venue-screen/useTvPairing";
import { DISPLAY_CODE_ALPHABET, DISPLAY_CODE_LENGTH } from "@/lib/displayCode";
import { rememberTvVenueId } from "@/lib/tvApp";
import {
  normalizeTvCode,
  parseTypedDisplayCode,
  TV_CONNECT_COPY,
  TV_PAIR_TTL_MS,
  type TvDisplayCodeResult,
} from "@/lib/tvConnectShared";
import { getVenueScreenTheme, SCREEN_COLORS, SCREEN_FOCUS_RING } from "@/lib/venueScreenBrand";

// Change venue, from the display's menu (docs/tv-remote-control-plan.md Phase 7, D8, D17; mockup frames 3A and 3C).
// Two ways: scan the QR with a phone (the Connect page there switches this TV; no confirm on the TV, the phone is the
// confirm), or type the display code with the remote, then "Connect to <name>?". The TV keeps its venue until one is
// confirmed, so Back always returns to the display as it was. No list of venues on the TV (D17).
//
// Every remote press reaches this panel through `useTvMenu` (`TvChangeVenueControls`); only the hidden code input
// takes real focus, and only on the middle button, because a focused input opens the TV's on-screen keyboard.
//
// Cost: the Connect screen's (`useTvPairing`): one code per opening, a status read every 3 s while it's up. The panel
// closes itself when the code expires, or 10 minutes after the last press if no code could be made.

/** No press for this long and the panel closes (the QR's code lasts as long). */
export const TV_CHANGE_VENUE_IDLE_MS = TV_PAIR_TTL_MS;

export type TvChangeVenueControls = {
  /** The middle button (Enter) or an arrow. True when used. */
  key: (key: string, repeat: boolean) => boolean;
  /** Back. True when handled inside (the confirm step goes back to the code); false closes the panel. */
  back: () => boolean;
};

type Step = "entry" | "checking" | "confirm" | "connected";
type Found = { venueId: string; venueName: string };

/** D16: name the button in plain words; never "OK" on this TV screen. */
const RENEW_COPY = { expired: "Press the middle button for a new code", error: "Press the middle button to try again" };
const QR_SIZE = 440;
const theme = getVenueScreenTheme("idle");

const pillStyle = (focused: boolean) => ({
  width: 420,
  height: 124,
  borderRadius: 999,
  fontSize: 52,
  // Inline, or the global button styles thin it.
  fontWeight: 900,
  border: "4px solid rgba(148,163,184,0.45)",
  ...(focused ? { ...SCREEN_FOCUS_RING, color: SCREEN_COLORS.white } : null),
});

type TvChangeVenueProps = {
  controlsRef: RefObject<TvChangeVenueControls | null>;
  onClose: () => void;
};

export const TvChangeVenue = ({ controlsRef, onClose }: TvChangeVenueProps) => {
  const [step, setStep] = useState<Step>("entry");
  const [code, setCode] = useState("");
  const [codeError, setCodeError] = useState<string | null>(null);
  const [found, setFound] = useState<Found | null>(null);
  const [onConnect, setOnConnect] = useState(true);
  const [presses, setPresses] = useState(0);
  const codeRef = useRef<HTMLInputElement>(null);
  const stepRef = useRef<Step>("entry");
  const aliveRef = useRef(true);
  const reopenKeyboardRef = useRef(false);

  const go = useCallback((next: Step) => {
    stepRef.current = next;
    setStep(next);
  }, []);

  const connect = useCallback(
    (venueId: string) => {
      if (stepRef.current === "connected") return;
      rememberTvVenueId(venueId);
      go("connected");
      window.setTimeout(() => window.location.replace(tvDisplayHref(venueId)), TV_CONNECTED_HOLD_MS);
    },
    [go],
  );

  const { pairing, createPairing, canRenew } = useTvPairing({ active: step !== "connected", onConnected: connect });

  useEffect(() => {
    aliveRef.current = true;
    void createPairing();
    return () => {
      aliveRef.current = false;
    };
  }, [createPairing]);

  // An expired code ends the panel: the TV goes back to its display rather than wait for someone to renew it.
  useEffect(() => {
    if (pairing.state === "expired" && step !== "connected") onClose();
  }, [onClose, pairing.state, step]);

  useEffect(() => {
    if (step === "connected") return;
    const id = window.setTimeout(onClose, TV_CHANGE_VENUE_IDLE_MS);
    return () => window.clearTimeout(id);
  }, [onClose, presses, step]);

  const submitCode = useCallback(
    async (value: string) => {
      const parsed = parseTypedDisplayCode(value);
      if (!parsed || stepRef.current !== "entry") return;
      go("checking");
      setCodeError(null);
      let error: string = TV_CONNECT_COPY.codeNotFound;
      try {
        const response = await fetch("/api/tv-app/display-code", {
          method: "POST",
          cache: "no-store",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ code: parsed }),
        });
        const json = (await response.json()) as TvDisplayCodeResult;
        if (!aliveRef.current || (stepRef.current as Step) !== "checking") return;
        if (json.ok) {
          setFound({ venueId: json.venueId, venueName: json.venueName || parsed });
          setOnConnect(true);
          go("confirm");
          return;
        }
        error = json.error || error;
      } catch {
        if (!aliveRef.current || (stepRef.current as Step) !== "checking") return;
        error = "Can't connect.";
      }
      setCodeError(error);
      setCode("");
      go("entry");
      // The input was disabled while checking, which closed the keyboard; open it again to retype.
      reopenKeyboardRef.current = true;
    },
    [go],
  );

  useEffect(() => {
    if (step !== "entry" || !reopenKeyboardRef.current) return;
    reopenKeyboardRef.current = false;
    codeRef.current?.focus();
  }, [step]);

  const backToCode = useCallback(() => {
    setFound(null);
    setCode("");
    go("entry");
  }, [go]);

  const onCodeChange = (raw: string) => {
    setPresses((count) => count + 1);
    const cleaned = [...normalizeTvCode(raw)].filter((ch) => DISPLAY_CODE_ALPHABET.includes(ch)).join("");
    const next = cleaned.slice(0, DISPLAY_CODE_LENGTH);
    setCode(next);
    if (codeError) setCodeError(null);
    if (next.length === DISPLAY_CODE_LENGTH) void submitCode(next);
  };

  useImperativeHandle(
    controlsRef,
    () => ({
      key: (key, repeat) => {
        setPresses((count) => count + 1);
        const current = stepRef.current;
        if (current === "confirm") {
          if (key === "ArrowLeft") setOnConnect(true);
          else if (key === "ArrowRight") setOnConnect(false);
          else if (key === "Enter" && !repeat) {
            if (onConnect && found) connect(found.venueId);
            else backToCode();
          }
          return true;
        }
        if (current === "entry" && key === "Enter" && !repeat) {
          // One press does one thing (as the Connect screen, F66): renew a failed QR, else open the keyboard.
          if (document.activeElement === codeRef.current) void submitCode(code);
          else if (canRenew()) void createPairing();
          else codeRef.current?.focus();
        }
        return true;
      },
      back: () => {
        setPresses((count) => count + 1);
        const current = stepRef.current;
        if (current === "confirm") {
          backToCode();
          return true;
        }
        return current === "connected";
      },
    }),
    [backToCode, canRenew, code, connect, createPairing, found, onConnect, submitCode],
  );

  const chars = Array.from({ length: DISPLAY_CODE_LENGTH }, (_, i) => code[i] ?? "");
  const activeBox = step === "entry" ? Math.min(code.length, DISPLAY_CODE_LENGTH - 1) : -1;

  return (
    <TvDesignFrame className="z-[70] overflow-hidden">
      <div
        className="absolute inset-0 text-white"
        style={{ background: theme.stageGradient }}
        data-testid="tv-change-venue"
        data-step={step}
      >
        <div
          aria-hidden
          className="absolute inset-x-0 top-0"
          style={{ height: 6, opacity: 0.5, background: `linear-gradient(90deg, ${SCREEN_COLORS.cyan500}, ${SCREEN_COLORS.amber500} 85%)` }}
        />
        {step === "connected" ? <TvConnectedNotice /> : null}

        {step === "confirm" && found ? (
          <div className="absolute inset-0 flex flex-col items-center justify-center text-center" style={{ gap: 40, padding: "0 120px" }} data-testid="tv-change-venue-confirm">
            <div className="font-extrabold" style={{ fontSize: 56, color: "#94a3b8" }}>
              Connect to
            </div>
            <div className="max-w-full font-black" style={{ fontSize: 130, letterSpacing: "-0.035em", lineHeight: 1.05, overflowWrap: "anywhere" }}>
              {found.venueName}?
            </div>
            <div className="flex" style={{ gap: 36, marginTop: 30 }}>
              <button type="button" data-focused={onConnect} onClick={() => connect(found.venueId)} className="flex items-center justify-center outline-none" style={pillStyle(onConnect)}>
                Connect
              </button>
              <button type="button" data-focused={!onConnect} onClick={backToCode} className="flex items-center justify-center outline-none" style={pillStyle(!onConnect)}>
                Cancel
              </button>
            </div>
          </div>
        ) : null}

        {step === "entry" || step === "checking" ? (
          <div className="absolute inset-0 flex flex-col" style={{ padding: "56px 100px 60px", gap: 30 }}>
            <h1 className="font-black" style={{ fontSize: 84, letterSpacing: "-0.04em", lineHeight: 1 }}>
              Change venue
            </h1>
            <div className="grid min-h-0 flex-1" style={{ gridTemplateColumns: "minmax(0, 1fr) 140px minmax(0, 1fr)" }}>
              <div className="flex min-w-0 flex-col items-center justify-center" style={{ ...tvOptionCardStyle, padding: "26px 30px", gap: 22 }}>
                <TvOptionTag>Option 1</TvOptionTag>
                <div className="text-center">
                  <div className="whitespace-nowrap font-black" style={{ fontSize: 46 }}>
                    Scan with your phone
                  </div>
                  <div className="font-extrabold" style={{ fontSize: 34, color: "#94a3b8" }}>
                    to see the venues near you
                  </div>
                </div>
                <TvPairingQr pairing={pairing} size={QR_SIZE} renew={RENEW_COPY} />
              </div>

              <div
                className="flex items-center justify-center self-center justify-self-center rounded-full font-black"
                style={{ width: 108, height: 108, fontSize: 42, background: SCREEN_COLORS.amber400, color: "#1b1203" }}
              >
                OR
              </div>

              <div className="flex min-w-0 flex-col items-center justify-center" style={{ ...tvOptionCardStyle, padding: "26px 30px", gap: 22 }}>
                <TvOptionTag>Option 2</TvOptionTag>
                <div className="whitespace-nowrap font-black" style={{ fontSize: 46 }}>
                  Type the display code
                </div>
                <label className="relative flex cursor-text" style={{ gap: 20 }} data-testid="tv-change-venue-code-boxes">
                  <span className="sr-only">Display code</span>
                  {chars.map((ch, i) => (
                    <span
                      key={i}
                      aria-hidden
                      className="flex items-center justify-center font-black"
                      style={{
                        width: 118,
                        height: 148,
                        borderRadius: 22,
                        fontSize: 90,
                        border: "4px solid rgba(148,163,184,0.45)",
                        background: "rgba(255,255,255,0.05)",
                        ...(i === activeBox ? SCREEN_FOCUS_RING : null),
                      }}
                    >
                      {ch}
                    </span>
                  ))}
                  <input
                    ref={codeRef}
                    value={code}
                    onChange={(event) => onCodeChange(event.target.value)}
                    disabled={step !== "entry"}
                    tabIndex={-1}
                    inputMode="text"
                    autoCapitalize="characters"
                    autoComplete="off"
                    autoCorrect="off"
                    spellCheck={false}
                    maxLength={8}
                    aria-label="Display code"
                    data-testid="tv-change-venue-code"
                    // Invisible (opacity, not colour): global form CSS forces an !important border and focus ring on inputs.
                    className="pointer-events-none absolute inset-0 h-full w-full opacity-0"
                  />
                </label>
                <div className="font-bold" style={{ fontSize: 32, minHeight: "1.3em", color: SCREEN_COLORS.amber300 }} aria-live="polite">
                  {codeError}
                </div>
              </div>
            </div>
          </div>
        ) : null}
      </div>
    </TvDesignFrame>
  );
};
