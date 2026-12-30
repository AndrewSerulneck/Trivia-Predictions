"use client";

import { QRCodeSVG } from "qrcode.react";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { DISPLAY_CODE_ALPHABET, DISPLAY_CODE_LENGTH } from "@/lib/displayCode";
import { gameHref } from "@/lib/domainSplit";
import { readTvPerfFlags, searchWithoutChange, withTvDebugParams } from "@/lib/tvPerf";
import { TV_NEARBY_NONE_COPY, TvVenuePickerView, useTvVenuePicker } from "@/components/venue-screen/TvNearbyPicker";
import { useTvPairing, type TvPairing } from "@/components/venue-screen/useTvPairing";
import { useTvScreenReady } from "@/components/venue-screen/useTvScreenReady";
import {
  forgetTvVenueId,
  installTvTestKeys,
  readRememberedTvVenueId,
  registerTvRemote,
  rememberTvVenueId,
} from "@/lib/tvApp";
import {
  normalizeTvCode,
  parseTypedDisplayCode,
  TV_CONNECT_COPY,
  tvConnectUrl,
  type TvDisplayCodeResult,
} from "@/lib/tvConnectShared";
import { getVenueScreenTheme, SCREEN_COLORS, SCREEN_FOCUS_RING } from "@/lib/venueScreenBrand";

// The Hightop Challenge TV app's Connect screen, /tv-app (docs/fire-tv-app-plan.md Phase 3, D2, D10; mockups v2
// section A). Two equal choices: Option 1 scan the QR with any phone, OR Option 2 type the 4-character display code
// with the remote. Try demo sits top right. Authored at 1920×1080 and scaled to the viewport.
//
// A phone's scan sends its location and this screen lists the venues players can see within 100 m for the remote to
// pick (docs/tv-remote-control-plan.md Phase 8, D22; `TvNearbyPicker`). While that list or its confirm is up it takes
// every press, and Back (1.1.0 shells ask the page first) steps out of it. A typed code still connects at once.
//
// The QR's create-and-poll loop (and its cost) is `useTvPairing`, shared with the display menu's Change venue panel
// (docs/tv-remote-control-plan.md Phase 7), which also reuses this file's option cards, QR slot and "Connected." mark.

const CANVAS_W = 1920;
const CANVAS_H = 1080;
/** How long "Connected." shows before the display opens. */
export const TV_CONNECTED_HOLD_MS = 1_500;
const QR_PX = 380;
const QR_QUIET_PX = 32;

const theme = getVenueScreenTheme("idle");

export const tvDisplayHref = (venueId: string): string => gameHref(`/venue/${encodeURIComponent(venueId)}/screen`);

const FitCanvas = ({ children }: { children: ReactNode }) => {
  const [scale, setScale] = useState(1);
  useEffect(() => {
    const update = () => setScale(Math.min(window.innerWidth / CANVAS_W, window.innerHeight / CANVAS_H));
    update();
    window.addEventListener("resize", update);
    return () => window.removeEventListener("resize", update);
  }, []);
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center overflow-hidden bg-black text-white">
      <div
        className="relative shrink-0 origin-center overflow-hidden"
        style={{ width: CANVAS_W, height: CANVAS_H, transform: `scale(${scale})`, background: theme.stageGradient }}
      >
        <div
          aria-hidden
          className="absolute inset-x-0 top-0"
          style={{ height: 6, opacity: 0.5, background: `linear-gradient(90deg, ${SCREEN_COLORS.cyan500}, ${SCREEN_COLORS.amber500} 85%)` }}
        />
        {children}
      </div>
    </div>
  );
};

const Wordmark = ({ size }: { size: number }) => (
  <div
    className="whitespace-nowrap font-black"
    style={{
      fontSize: size,
      letterSpacing: "-0.045em",
      lineHeight: 0.94,
      paddingBottom: "0.22em",
      marginBottom: "-0.22em",
      backgroundImage: `linear-gradient(100deg, ${SCREEN_COLORS.white} 0%, ${SCREEN_COLORS.cyan400} 46%, ${SCREEN_COLORS.amber400} 100%)`,
      WebkitBackgroundClip: "text",
      backgroundClip: "text",
      color: "transparent",
    }}
  >
    Hightop Challenge
  </div>
);

export const TvOptionTag = ({ children }: { children: ReactNode }) => (
  <div
    className="rounded-full font-black uppercase"
    style={{
      fontSize: 30,
      letterSpacing: "0.16em",
      color: SCREEN_COLORS.cyan300,
      background: "rgba(34,211,238,0.12)",
      border: "2px solid rgba(103,232,249,0.35)",
      padding: "4px 26px",
    }}
  >
    {children}
  </div>
);

export const tvOptionCardStyle = {
  borderRadius: 36,
  border: "4px solid rgba(148,163,184,0.28)",
  background: "rgba(255,255,255,0.04)",
  padding: "36px 44px",
  gap: 28,
} as const;

/** The Connect screen's copy; the display's panel names the remote's middle button instead (D16 there). */
const CONNECT_SCREEN_RENEW = { expired: "Press OK for a new code", error: "Press OK to try again" };

export const TvPairingQr = ({
  pairing,
  size = QR_PX,
  renew = CONNECT_SCREEN_RENEW,
}: {
  pairing: TvPairing;
  size?: number;
  renew?: { expired: string; error: string };
}) => {
  const side = size + QR_QUIET_PX * 2;
  if (pairing.state === "ready") {
    return (
      <div className="shrink-0 rounded-[28px] bg-white" style={{ padding: QR_QUIET_PX }} data-testid="tv-connect-qr">
        <QRCodeSVG
          value={tvConnectUrl(pairing.pairCode)}
          size={size}
          level="M"
          marginSize={0}
          bgColor="#ffffff"
          fgColor={SCREEN_COLORS.canvas}
          title="Scan to connect this TV"
        />
      </div>
    );
  }
  const message =
    pairing.state === "loading"
      ? null
      : pairing.state === "expired"
        ? { title: "Code expired", body: renew.expired }
        : { title: "Can't connect.", body: renew.error };
  return (
    <div
      className="flex shrink-0 flex-col items-center justify-center text-center"
      style={{ width: side, height: side, borderRadius: 28, border: "4px dashed rgba(148,163,184,0.45)", gap: 18 }}
      data-testid="tv-connect-qr-placeholder"
    >
      {message ? (
        <>
          <div className="font-black" style={{ fontSize: 52 }}>
            {message.title}
          </div>
          <div className="font-bold" style={{ fontSize: 36, color: "#94a3b8" }}>
            {message.body}
          </div>
        </>
      ) : null}
    </div>
  );
};

export const TvConnectedNotice = () => (
  <div className="absolute inset-0 flex flex-col items-center justify-center" style={{ gap: 30 }} data-testid="tv-connected">
    <div
      className="flex items-center justify-center rounded-full"
      style={{ width: 220, height: 220, background: "rgba(110,231,183,0.15)", border: `8px solid ${SCREEN_COLORS.emerald300}` }}
    >
      <svg width="120" height="120" viewBox="0 0 24 24" fill="none" stroke={SCREEN_COLORS.emerald300} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        <path d="M5 12.5l4.5 4.5L19 7.5" />
      </svg>
    </div>
    <div className="font-black" style={{ fontSize: 110, letterSpacing: "-0.03em" }}>
      {TV_CONNECT_COPY.connected}
    </div>
  </div>
);

export const TvConnectScreen = () => {
  const router = useRouter();
  const [view, setView] = useState<"checking" | "connect" | "connected">("checking");
  const [code, setCode] = useState("");
  const [codeError, setCodeError] = useState<string | null>(null);
  const [codeBusy, setCodeBusy] = useState(false);
  const [focused, setFocused] = useState<"code" | "demo" | null>(null);
  // Focus lands on the code boxes (`boxesRef`, not editable), never straight on the hidden input: on a TV a focused
  // input opens the on-screen keyboard over the QR after any remote press (e.g. Back from Try demo), and that keyboard
  // eats the next Back. OK, a tap or a typed character moves focus into the input, which opens the keyboard then.
  // (`inputmode="none"` can't do this: Android's WebView keeps the remote's OK for itself on an input.) Phase 5.
  const boxesRef = useRef<HTMLLabelElement>(null);
  const codeRef = useRef<HTMLInputElement>(null);
  const demoRef = useRef<HTMLButtonElement>(null);
  const reopenKeyboardRef = useRef(false);

  const goToDisplay = useCallback((venueId: string) => {
    rememberTvVenueId(venueId);
    setView("connected");
    window.setTimeout(() => window.location.replace(withTvDebugParams(tvDisplayHref(venueId))), TV_CONNECTED_HOLD_MS);
  }, []);

  const { pairing, nearby, createPairing, canRenew } = useTvPairing({ active: view === "connect", onConnected: goToDisplay });
  const picker = useTvVenuePicker({ nearby, onConnect: goToDisplay });
  const picking = picker.pick !== null;
  // Not while "checking": a remembered venue is about to replace this page.
  useTvScreenReady(view === "connect");
  const pickerRef = useRef(picker);
  useEffect(() => {
    pickerRef.current = picker;
  }, [picker]);

  // Back from the list or its confirm steps out (1.1.0 shells ask the page first; older ones leave the app as before).
  // ☰ stays the shell's. In keyboard test mode (development) Escape is Back.
  useEffect(() => {
    const unregister = registerTvRemote({ back: () => pickerRef.current.back(), menu: () => false });
    const uninstallKeys = installTvTestKeys();
    return () => {
      unregister();
      uninstallKeys();
    };
  }, []);

  // While the list or confirm is up it takes every arrow and the middle button, before the code boxes or the renew
  // handler see them.
  useEffect(() => {
    if (!picking) return;
    const onKeyDown = (event: KeyboardEvent) => {
      // Keyboard test mode's Back (`installTvTestKeys`, a later listener). A shell calls `back()` itself.
      if (event.key === "Escape") return;
      if (!pickerRef.current.key(event.key, event.repeat)) return;
      event.preventDefault();
      event.stopPropagation();
    };
    window.addEventListener("keydown", onKeyDown, true);
    return () => window.removeEventListener("keydown", onKeyDown, true);
  }, [picking]);

  // First open: a remembered venue goes straight to its display. `?change=1` (the remote's Menu → Change venue)
  // forgets it and shows this screen.
  useEffect(() => {
    readTvPerfFlags(); // Remembers tvperf / tvsound / intro from this URL for the display it opens.
    const params = new URLSearchParams(window.location.search);
    if (params.has("change")) {
      forgetTvVenueId();
      window.history.replaceState(null, "", window.location.pathname + searchWithoutChange(window.location.search));
    } else {
      const remembered = readRememberedTvVenueId();
      if (remembered) {
        window.location.replace(withTvDebugParams(tvDisplayHref(remembered)));
        return;
      }
    }
    setView("connect");
    void createPairing();
  }, [createPairing]);

  // The list takes over from the code: close the TV keyboard while it's up, and give the boxes focus back after.
  useEffect(() => {
    if (view !== "connect") return;
    if (picking) {
      if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
    } else {
      boxesRef.current?.focus();
    }
  }, [picking, view]);

  // An expired or failed code renews only on OK / Enter (or a tap), and not before a 429's Retry-After has passed.
  useEffect(() => {
    if (view !== "connect" || picking || (pairing.state !== "expired" && pairing.state !== "error")) return;
    const renew = () => {
      if (canRenew()) void createPairing();
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Enter") renew();
    };
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("pointerdown", renew);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("pointerdown", renew);
    };
  }, [canRenew, createPairing, pairing.state, picking, view]);

  const submitCode = useCallback(
    async (value: string) => {
      const parsed = parseTypedDisplayCode(value);
      if (!parsed || codeBusy) return;
      setCodeBusy(true);
      setCodeError(null);
      try {
        const response = await fetch("/api/tv-app/display-code", {
          method: "POST",
          cache: "no-store",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ code: parsed }),
        });
        const json = (await response.json()) as TvDisplayCodeResult;
        if (json.ok) {
          goToDisplay(json.venueId);
          return;
        }
        setCodeError(json.error || TV_CONNECT_COPY.codeNotFound);
      } catch {
        setCodeError("Can't connect.");
      } finally {
        setCodeBusy(false);
      }
      setCode("");
      // The input was disabled while busy, which blurred it; reopen the keyboard once it's enabled again.
      reopenKeyboardRef.current = true;
    },
    [codeBusy, goToDisplay],
  );

  useEffect(() => {
    if (codeBusy || !reopenKeyboardRef.current) return;
    reopenKeyboardRef.current = false;
    codeRef.current?.focus();
  }, [codeBusy]);

  const onCodeChange = (raw: string) => {
    const cleaned = [...normalizeTvCode(raw)].filter((ch) => DISPLAY_CODE_ALPHABET.includes(ch)).join("");
    const next = cleaned.slice(0, DISPLAY_CODE_LENGTH);
    setCode(next);
    if (codeError) setCodeError(null);
    if (next.length === DISPLAY_CODE_LENGTH) void submitCode(next);
  };

  // Remote D-pad: Up from the code goes to Try demo; Down or Left from Try demo comes back.
  const onKeyDown = (event: React.KeyboardEvent) => {
    if (focused === "code" && event.key === "ArrowUp") {
      event.preventDefault();
      demoRef.current?.focus();
    } else if (focused === "demo" && (event.key === "ArrowDown" || event.key === "ArrowLeft")) {
      event.preventDefault();
      boxesRef.current?.focus();
    }
  };

  // On the boxes: OK opens the input (and the keyboard); a typed character (a real keyboard) goes straight in.
  // One OK does one thing (F66): on an expired / failed code it renews ("Press OK for a new code"), unless a 429's
  // Retry-After is still running, when it opens the input. Either way the window's renew handler doesn't also run.
  const onBoxesKeyDown = (event: React.KeyboardEvent) => {
    if (event.target !== event.currentTarget) return;
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      event.stopPropagation();
      if (canRenew()) void createPairing();
      else codeRef.current?.focus();
    } else if (event.key.length === 1 && !event.ctrlKey && !event.metaKey && !event.altKey) {
      event.preventDefault();
      codeRef.current?.focus();
      onCodeChange(code + event.key);
    }
  };

  if (view === "checking") return <FitCanvas>{null}</FitCanvas>;

  if (view === "connected") {
    return (
      <FitCanvas>
        <TvConnectedNotice />
      </FitCanvas>
    );
  }

  if (picking) {
    return (
      <FitCanvas>
        <TvVenuePickerView picker={picker} onConnect={goToDisplay} />
      </FitCanvas>
    );
  }

  const chars = Array.from({ length: DISPLAY_CODE_LENGTH }, (_, i) => code[i] ?? "");
  const activeBox = focused === "code" ? Math.min(code.length, DISPLAY_CODE_LENGTH - 1) : -1;
  const hint = codeError ?? (picker.empty ? TV_NEARBY_NONE_COPY : null);

  return (
    <FitCanvas>
      <div
        className="absolute inset-0 flex flex-col"
        style={{ padding: "64px 120px 76px", gap: 44 }}
        onKeyDown={onKeyDown}
        data-testid="tv-connect"
      >
        <div className="flex items-end justify-between" style={{ gap: 40 }}>
          <div>
            <Wordmark size={76} />
            <h1 className="font-black" style={{ fontSize: 100, letterSpacing: "-0.04em", lineHeight: 1, marginTop: 22 }}>
              Connect this TV
            </h1>
          </div>
          <button
            ref={demoRef}
            type="button"
            onClick={() => router.push("/tv-app/demo")}
            onFocus={() => setFocused("demo")}
            onBlur={() => setFocused(null)}
            className="whitespace-nowrap rounded-full font-extrabold outline-none"
            style={{
              fontSize: 40,
              borderRadius: 999,
              color: "#cbd5e1",
              border: "4px solid rgba(148,163,184,0.45)",
              padding: "12px 44px",
              ...(focused === "demo" ? { ...SCREEN_FOCUS_RING, color: SCREEN_COLORS.white } : null),
            }}
          >
            Try demo
          </button>
        </div>

        <div className="grid min-h-0 flex-1" style={{ gridTemplateColumns: "minmax(0, 1fr) 150px minmax(0, 1fr)" }}>
          <div className="flex min-w-0 flex-col items-center" style={tvOptionCardStyle}>
            <TvOptionTag>Option 1</TvOptionTag>
            <div className="whitespace-nowrap font-black" style={{ fontSize: 52, letterSpacing: "-0.02em" }}>
              Scan with your phone
            </div>
            <TvPairingQr pairing={pairing} />
          </div>

          <div
            className="flex items-center justify-center self-center justify-self-center rounded-full font-black"
            style={{
              width: 116,
              height: 116,
              fontSize: 46,
              background: SCREEN_COLORS.amber400,
              color: "#1b1203",
              boxShadow: "0 0 40px rgba(251,191,36,0.45)",
            }}
          >
            OR
          </div>

          <div className="flex min-w-0 flex-col items-center" style={tvOptionCardStyle}>
            <TvOptionTag>Option 2</TvOptionTag>
            <div className="whitespace-nowrap font-black" style={{ fontSize: 52, letterSpacing: "-0.02em" }}>
              Type your display code
            </div>
            <label
              ref={boxesRef}
              tabIndex={0}
              onKeyDown={onBoxesKeyDown}
              onFocus={(event) => {
                if (event.target === event.currentTarget) setFocused("code");
              }}
              onBlur={(event) => {
                if (event.target === event.currentTarget) setFocused(null);
              }}
              className="relative flex cursor-text outline-none"
              style={{ gap: 20 }}
              data-testid="tv-connect-code-boxes"
            >
              <span className="sr-only">Display code</span>
              {chars.map((ch, i) => (
                <span
                  key={i}
                  aria-hidden
                  className="flex items-center justify-center font-black"
                  style={{
                    width: 124,
                    height: 156,
                    borderRadius: 22,
                    fontSize: 98,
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
                onKeyDown={(event) => {
                  if (event.key === "Enter") void submitCode(code);
                }}
                onFocus={() => setFocused("code")}
                onBlur={(event) => {
                  setFocused(null);
                  // Back to the boxes so the remote still has a target (F66); never steal focus from Try demo.
                  if (event.relatedTarget !== demoRef.current) boxesRef.current?.focus();
                }}
                disabled={codeBusy}
                tabIndex={-1}
                inputMode="text"
                autoCapitalize="characters"
                autoComplete="off"
                autoCorrect="off"
                spellCheck={false}
                maxLength={8}
                aria-label="Display code"
                data-testid="tv-connect-code"
                // Invisible (opacity, not colour): global form CSS forces an !important border and focus ring on inputs.
                className="pointer-events-none absolute inset-0 h-full w-full opacity-0"
              />
            </label>
            <div className="font-bold" style={{ fontSize: 32, color: hint ? SCREEN_COLORS.amber300 : "#94a3b8" }} aria-live="polite">
              {hint ?? "On your dashboard under Display"}
            </div>
          </div>
        </div>
      </div>
    </FitCanvas>
  );
};
