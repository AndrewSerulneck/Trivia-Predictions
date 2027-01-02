"use client";

import { useEffect, useRef } from "react";
import { useReducedMotion } from "framer-motion";
import { QRCodeSVG } from "qrcode.react";
import { useFxTier } from "@/components/venue-screen/fx/useFx";
import { TvSlideCanvas } from "@/components/venue-screen/TvSlideCanvas";
import {
  INVITE_CANVAS,
  INVITE_CONE_FLOOR_Y,
  INVITE_CONES,
  inviteFrame,
  inviteStillForMs,
  type InviteFrame,
} from "@/components/venue-screen/crowdSourcedInviteScene";
import { crowdSourcedStartUrl } from "@/lib/crowdSourced/lobby";
import { drawPerson } from "@/lib/crowdFigure";
import { getVenueScreenTheme } from "@/lib/venueScreenBrand";

/* ------------------------------------------------------------------ *
 * <TvCrowdSourcedSlide /> — the idle carousel's "Play Crowd Sourced" slide (docs/crowd-sourced-tv-display-plan.md D11,
 * Phase 7; Phase 1 mockup "Idle slide"). Only where the game is open here (`carouselSlidesOf`). One focal QR that opens
 * the game's start screen; the corner "Get the app" QR is off while this shows (one QR per screen). The QR plate never
 * moves and nothing covers it. The mini crowd runs on the wall clock (crowdSourcedInviteScene.ts), is drawn only while
 * somebody runs (30 times a second in the TV app), and stands still under reduced motion or when the frame watchdog has turned effects off. Layout in the 1920×1080 design frame; the bottom
 * 150 px stay free for the dots and ticker.
 * ------------------------------------------------------------------ */

const THEME = getVenueScreenTheme("crowd-sourced");
const CROWD = ["#7A3B5E", "#8C4A70", "#9A5A7E"] as const;
const LIT = { lime: "#BEF264", cream: "#FFF1C9" } as const;
const QR_SIZE = 360;
const QUIET = Math.round(QR_SIZE * 0.14);

/** Between two pictures in the TV app: about 30 a second (a little under two frames, so every other frame draws). */
const LITE_GAP_MS = 30;

const draw = (c: CanvasRenderingContext2D, frame: InviteFrame): void => {
  const { width, height } = INVITE_CANVAS;
  c.clearRect(0, 0, width, height);
  INVITE_CONES.forEach((x, i) => {
    const on = i === frame.cone ? frame.strength : 0;
    const beam = c.createLinearGradient(0, 0, 0, INVITE_CONE_FLOOR_Y);
    beam.addColorStop(0, `rgba(255,241,201,${0.05 + on * 0.3})`);
    beam.addColorStop(1, `rgba(255,241,201,${0.02 + on * 0.12})`);
    c.fillStyle = beam;
    c.beginPath();
    c.moveTo(x - 18, 0);
    c.lineTo(x + 18, 0);
    c.lineTo(x + 130, INVITE_CONE_FLOOR_Y);
    c.lineTo(x - 130, INVITE_CONE_FLOOR_Y);
    c.closePath();
    c.fill();
    c.fillStyle = `rgba(255,241,201,${0.06 + on * 0.18})`;
    c.beginPath();
    c.ellipse(x, INVITE_CONE_FLOOR_Y, 130, 22, 0, 0, Math.PI * 2);
    c.fill();
  });
  // Farthest first, so people in front cover those behind.
  for (const person of [...frame.people].sort((a, b) => a.y - b.y)) {
    c.save();
    c.translate(person.x, person.y);
    c.scale(person.scale, person.scale);
    drawPerson(c, person.lit ? LIT[person.lit] : CROWD[person.row], person.pose);
    c.restore();
  }
};

const MiniCrowd = () => {
  const canvas = useRef<HTMLCanvasElement>(null);
  const reduceMotion = Boolean(useReducedMotion());
  const tier = useFxTier();
  const still = reduceMotion || tier === "off";

  useEffect(() => {
    const c = canvas.current?.getContext("2d");
    if (!c) return undefined;
    if (still) {
      draw(c, inviteFrame(0, true));
      return undefined;
    }
    const gapMs = tier === "lite" ? LITE_GAP_MS : 0;
    let frame = 0;
    let timer = 0;
    let drawnAt = -Infinity;
    const tick = (t: number) => {
      const now = Date.now();
      const stillFor = inviteStillForMs(now);
      if (stillFor > 0 || t - drawnAt >= gapMs) {
        draw(c, inviteFrame(now, false));
        drawnAt = t;
      }
      // Everybody is standing: that was the last picture until the next run.
      if (stillFor > 0) timer = window.setTimeout(next, stillFor);
      else next();
    };
    const next = () => {
      frame = window.requestAnimationFrame(tick);
    };
    next();
    return () => {
      window.cancelAnimationFrame(frame);
      window.clearTimeout(timer);
    };
  }, [still, tier]);

  return (
    <canvas
      ref={canvas}
      aria-hidden
      data-testid="tv-crowd-sourced-crowd"
      width={INVITE_CANVAS.width}
      height={INVITE_CANVAS.height}
      style={{ width: INVITE_CANVAS.width, height: INVITE_CANVAS.height }}
    />
  );
};

/** `venueId`: this TV's bar. The QR opens the game there, signed in or not, saved at another bar or not (CR1.1). */
export const TvCrowdSourcedSlide = ({ venueId }: { venueId: string }) => (
  <TvSlideCanvas background={THEME.stageGradient} testId="tv-crowd-sourced-invite">
    <div className="absolute flex items-center" style={{ inset: "0 0 150px", padding: "80px 110px 0", gap: 70 }}>
      <div className="flex flex-1 flex-col" style={{ minWidth: 0, gap: 18 }}>
        <div style={{ fontSize: 120, fontWeight: 900, lineHeight: 0.95, letterSpacing: "-0.03em" }}>
          Play
          <br />
          <span style={{ color: THEME.accent }}>Crowd Sourced</span>
        </div>
        <div style={{ fontSize: 40, fontWeight: 800, color: THEME.accentSoft }}>Two teams. Guess what the crowd said.</div>
        <MiniCrowd />
      </div>
      <div className="flex flex-col items-center" style={{ gap: 24 }} data-testid="tv-crowd-sourced-qr">
        <div className="rounded-[28px] bg-white" style={{ padding: QUIET }}>
          <QRCodeSVG
            value={crowdSourcedStartUrl(venueId)}
            size={QR_SIZE}
            level="M"
            marginSize={0}
            bgColor="#ffffff"
            fgColor="#020617"
            title="Start a Crowd Sourced game"
          />
        </div>
        <div style={{ fontSize: 40, fontWeight: 900, color: THEME.accent }}>Scan to start a game</div>
      </div>
    </div>
  </TvSlideCanvas>
);
