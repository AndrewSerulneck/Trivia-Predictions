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
import { TV_NEARBY_NONE_COPY, TvVenuePickerView, useTvVenuePicker } from "@/components/venue-screen/TvNearbyPicker";
import { useTvPairing } from "@/components/venue-screen/useTvPairing";
import { withTvDebugParams, withTvIntroSkipped } from "@/lib/tvPerf";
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

// Change venue, from the display's menu (docs/tv-remote-control-plan.md Phases 7 and 8, D17, D22; frames 3A and 3C).
// Two ways: scan the QR with any phone (it sends its location and this TV lists the venues players can see within
// 100 m: one → "Connect to <name>?", several → a list, then the confirm; `TvNearbyPicker`), or type the display code with
// the remote, then the same confirm. The TV keeps its venue until one is confirmed, so Back always returns to the
// display as it was. The only list is the scan's (D22); no venue search.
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

type Step = "entry" | "checking" | "connected";

/** D16: name the button in plain words; never "OK" on this TV screen. */
const RENEW_COPY = { expired: "Press the middle button for a new code", error: "Press the middle button to try again" };
const QR_SIZE = 440;
const theme = getVenueScreenTheme("idle");

type TvChangeVenueProps = {
  controlsRef: RefObject<TvChangeVenueControls | null>;
  onClose: () => void;
};

export const TvChangeVenue = ({ controlsRef, onClose }: TvChangeVenueProps) => {
  const [step, setStep] = useState<Step>("entry");
  const [code, setCode] = useState("");
  const [codeError, setCodeError] = useState<string | null>(null);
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
      window.setTimeout(() => window.location.replace(withTvIntroSkipped(withTvDebugParams(tvDisplayHref(venueId)))), TV_CONNECTED_HOLD_MS);
    },
    [go],
  );

  const { pairing, nearby, createPairing, canRenew } = useTvPairing({ active: step !== "connected", onConnected: connect });
  const picker = useTvVenuePicker({ nearby, onConnect: connect });
  const { confirm: confirmVenue } = picker;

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
          // Cancel or Back from the confirm returns to empty boxes.
          setCode("");
          go("entry");
          confirmVenue({ venueId: json.venueId, name: json.venueName || parsed });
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
    [confirmVenue, go],
  );

  useEffect(() => {
    if (step !== "entry" || !reopenKeyboardRef.current) return;
    reopenKeyboardRef.current = false;
    codeRef.current?.focus();
  }, [step]);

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
        if (current === "connected" || picker.key(key, repeat)) return true;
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
        if (stepRef.current === "connected") return true;
        // Confirm → the list it came from → the QR and code; from there, Back closes the panel.
        return picker.back();
      },
    }),
    [canRenew, code, createPairing, picker, submitCode],
  );

  const shownStep = step === "connected" ? step : (picker.pick?.kind ?? step);

  const chars = Array.from({ length: DISPLAY_CODE_LENGTH }, (_, i) => code[i] ?? "");
  const activeBox = step === "entry" ? Math.min(code.length, DISPLAY_CODE_LENGTH - 1) : -1;

  return (
    <TvDesignFrame className="z-[70] overflow-hidden">
      <div
        className="absolute inset-0 text-white"
        style={{ background: theme.stageGradient }}
        data-testid="tv-change-venue"
        data-step={shownStep}
      >
        <div
          aria-hidden
          className="absolute inset-x-0 top-0"
          style={{ height: 6, opacity: 0.5, background: `linear-gradient(90deg, ${SCREEN_COLORS.cyan500}, ${SCREEN_COLORS.amber500} 85%)` }}
        />
        {step === "connected" ? <TvConnectedNotice /> : null}

        {step !== "connected" ? <TvVenuePickerView picker={picker} onConnect={connect} /> : null}

        {(step === "entry" || step === "checking") && !picker.pick ? (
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
                  {codeError ?? (picker.empty ? TV_NEARBY_NONE_COPY : null)}
                </div>
              </div>
            </div>
          </div>
        ) : null}
      </div>
    </TvDesignFrame>
  );
};
