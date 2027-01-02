"use client";

import { useEffect, useState } from "react";
import { motion, PresenceContext, useReducedMotion } from "framer-motion";
import { QRCodeSVG } from "qrcode.react";
import { TvSlideCanvas, TvSlideHeader } from "@/components/venue-screen/TvSlideCanvas";
import { useFxMoment } from "@/components/venue-screen/fx/useFx";
import { useHydrated } from "@/components/venue-screen/fx/useHydrated";
import { gameScanUrl, type GameScanGame } from "@/lib/gameScan";
import {
  boardGamesOf,
  boardTileOf,
  fitTeamCode,
  formatKickoff,
  formatLeaderRecord,
  pickEmTitle,
  pickLockOf,
  picksOpenText,
  picksStillOpen,
  prizeCardOf,
  scanGameOf,
  tileShowsDay,
  TV_SPREAD_GAP,
  TV_SPREAD_SIZE,
  type TvBoardSide,
  type TvBoardTile,
  type TvPickLock,
  type TvScoreFlash,
} from "@/lib/tvPickEmBoard";
import type { TvPickEmGame, TvPickEmLeader } from "@/lib/tvSportsRelevance";
import { SCREEN_COLORS, TV_SLIDE_BACKGROUNDS } from "@/lib/venueScreenBrand";
import type { TvPickEmPrize } from "@/lib/venueScreenCarouselShared";

/* ------------------------------------------------------------------ *
 * <TvPickEmBoard /> — the Pick 'Em screen: the Pick 'Em channel, and carousel slide 2
 * (docs/tv-pickem-channel-plan.md Phase 5; the approved mockups, `_PHASE_1_MOCKUPS.src.html`).
 *
 * Four equal games on the left, today's top three under them once someone has a result; the prize and one "Scan to pick"
 * code on the right, in the same place in every state. Before kickoff a tile shows who picked what, never a score; once
 * started, the score and the names. The words and rules are lib/tvPickEmBoard.ts.
 *
 * The code never moves, animates or is covered (the carousel hides its "Get the app" corner on this slide). The bottom
 * 150 px (ticker + dots) stay empty. The score flash is a moment: it plays only through `useFxMoment`, so a poll tick
 * that repeats the same score never plays it again.
 * ------------------------------------------------------------------ */

type TvPickEmBoardProps = {
  venueName: string;
  /** The bar the code opens; null (Try demo) leaves the bar out of it. */
  venueId: string | null;
  /** The ranked games (first four are the board). */
  games: readonly TvPickEmGame[];
  /** Today's top players here; null: nobody has a settled pick yet. */
  leaders: readonly TvPickEmLeader[] | null;
  prize?: TvPickEmPrize | null;
  pickGame?: GameScanGame | null;
  /** With nothing to pick: when the next picks open, if known. */
  opensAt?: string | null;
  nflWeek?: string | null;
  /** The TV's ticking clock. */
  nowMs: number;
  /** The score change up next (usePickEmScoreFlash), played once through useFxMoment. */
  flash?: TvScoreFlash | null;
  /** The flash's turn is over (played, or not on this board): the next one can come up. */
  onFlashEnd?: (token: string) => void;
};

const FLASH_ON_MS = 6_500;
const LEADERS_SHOWN = 3;
/** The code's side and its quiet zone, in design px: a 384 plate (mockups). */
const QR_SIDE_PX = 300;
const QR_QUIET_PX = 42;

const COLORS = {
  white: "#f8fafc",
  slate: "#94a3b8",
  slateLight: "#e2e8f0",
  soft: "#cbd5e1",
  live: SCREEN_COLORS.emerald300,
  gold: SCREEN_COLORS.amber300,
  cyan: SCREEN_COLORS.cyan300,
};

const LOCK_TONES: Record<TvPickLock["tone"], string> = {
  plain: COLORS.soft,
  soon: SCREEN_COLORS.amber400,
  hot: SCREEN_COLORS.rose400,
};

const ONE_LINE = { minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" } as const;
const lines = (count: number) =>
  ({ display: "-webkit-box", WebkitBoxOrient: "vertical", WebkitLineClamp: count, overflow: "hidden" }) as const;

/** The room for a team in one pick box, and beside the score on a started tile (design px). */
const PICK_SIDE_WIDTH = 252;
const SCORE_ROW_WIDTH = 390;

/** A team's largest size: smaller beside a spread ("MTSU +13.5"), and for a team with no short code, so its name fits. */
const teamSize = (side: TvBoardSide, size: number): number => {
  if (side.label.length > 5) return Math.round(size * 0.6);
  if (!side.spread || side.label.length < 3) return size;
  return Math.round(size * (side.label.length === 3 ? 0.86 : 0.72));
};

/** The team and its spread. A short code is set to fit and never cut; a full name (no code) may be. */
const Team = ({ side, size, width }: { side: TvBoardSide; size: number; width: number }) => {
  const named = side.label.length > 5;
  const fitted = named ? { size: teamSize(side, size), stack: false } : fitTeamCode(side.label, side.spread, teamSize(side, size), width);
  return (
    <div
      className={fitted.stack ? "flex flex-col items-center" : "flex items-baseline justify-center"}
      style={{ gap: fitted.stack ? 2 : TV_SPREAD_GAP, maxWidth: "100%", lineHeight: 1 }}
    >
      <span
        data-testid="pickem-team"
        style={{
          ...(named ? ONE_LINE : { flex: "none", whiteSpace: "nowrap" }),
          maxWidth: "100%",
          fontSize: fitted.size,
          fontWeight: 900,
          letterSpacing: "0.02em",
        }}
      >
        {side.label}
      </span>
      {side.spread ? (
        <span style={{ flex: "none", fontSize: TV_SPREAD_SIZE, fontWeight: 800, color: COLORS.soft }}>{side.spread}</span>
      ) : null}
    </div>
  );
};

/** Before kickoff: the two choices side by side, so a pick count never looks like a score. */
const PickSides = ({ view }: { view: TvBoardTile }) => (
  <div className="grid flex-1" style={{ gridTemplateColumns: "minmax(0,1fr) minmax(0,1fr)", gap: 20, minHeight: 0 }}>
    {[view.away, view.home].map((side, index) => (
      <div
        key={index}
        data-testid="pickem-side"
        data-more={side.more ? "true" : "false"}
        className="flex flex-col items-center justify-center"
        style={{
          minWidth: 0,
          gap: 4,
          padding: "0 4px",
          borderRadius: 20,
          border: `3px solid ${side.more ? "rgba(103,232,249,0.75)" : "transparent"}`,
          background: side.more ? "rgba(34,211,238,0.12)" : "rgba(2,6,23,0.45)",
        }}
      >
        <Team side={side} size={side.count === null ? 96 : 70} width={PICK_SIDE_WIDTH} />
        {side.count === null ? null : (
          <div className="flex items-baseline" style={{ gap: 12, lineHeight: 1, whiteSpace: "nowrap" }}>
            <b style={{ fontSize: 76, fontWeight: 900, fontVariantNumeric: "tabular-nums", color: side.more ? COLORS.cyan : undefined }}>
              {side.count}
            </b>
            {side.counted ? <span style={{ fontSize: 34, fontWeight: 800, color: COLORS.soft }}>picked</span> : null}
          </div>
        )}
      </div>
    ))}
  </div>
);

/** After kickoff: the score, with who picked each team under it. */
const ScoreRow = ({ side }: { side: TvBoardSide }) => (
  <div className="grid items-center" style={{ gridTemplateColumns: "minmax(0,1fr) auto", columnGap: 20 }}>
    <div style={{ minWidth: 0, justifySelf: "start", maxWidth: "100%" }}>
      <Team side={side} size={58} width={SCORE_ROW_WIDTH} />
    </div>
    <span
      style={{ fontSize: 76, lineHeight: 1, fontWeight: 900, fontVariantNumeric: "tabular-nums", color: side.lead ? COLORS.gold : undefined }}
    >
      {side.score}
    </span>
    <span
      data-testid="pickem-who"
      style={{
        ...ONE_LINE,
        gridColumn: "1 / -1",
        minHeight: 33,
        lineHeight: 1.1,
        fontSize: 30,
        fontWeight: side.right ? 900 : 700,
        color: side.right ? COLORS.gold : COLORS.slate,
      }}
    >
      {side.who}
    </span>
  </div>
);

type TileProps = {
  view: TvBoardTile;
  /** "Sun 1:00 PM" or "Q3 4:12"; empty until the TV's clock is known. */
  when: string;
  flash: TvScoreFlash | null;
  flashOn: boolean;
  reduceMotion: boolean;
};

const Tile = ({ view, when, flash, flashOn, reduceMotion }: TileProps) => {
  const live = view.status === "live";
  const flashing = flashOn && flash !== null;

  return (
    <div
      data-testid="pickem-tile"
      data-flash={flashing ? "on" : "off"}
      className="relative flex flex-col justify-between"
      style={{
        minHeight: 0,
        minWidth: 0,
        gap: view.showsPicks ? 8 : 4,
        borderRadius: 28,
        // A started tile is two rows of score and names: it needs the height.
        padding: view.showsPicks ? "18px 28px" : "12px 28px",
        border: `3px solid ${flashing ? COLORS.gold : "rgba(255,255,255,0.12)"}`,
        background: flashing ? "rgba(252,211,77,0.12)" : "rgba(255,255,255,0.05)",
      }}
    >
      {flashing && !reduceMotion ? (
        // The glow is drawn once and only fades in and out. Without the provider it never shows on the first slide: framer
        // passes TvCarousel's `initial={false}` down to it.
        <PresenceContext.Provider value={null}>
          <motion.span
            aria-hidden
            data-testid="pickem-flash-glow"
            className="pointer-events-none absolute"
            style={{ inset: -3, borderRadius: 28, boxShadow: "0 0 60px rgba(252,211,77,0.7)", opacity: 0 }}
            animate={{ opacity: [0, 1, 0] }}
            transition={{ duration: 1.6, repeat: 3, ease: ["easeInOut", "easeInOut"] }}
          />
        </PresenceContext.Provider>
      ) : null}
      {flashing ? (
        <div
          data-testid="pickem-ribbon"
          style={{
            position: "absolute",
            top: -28,
            left: "50%",
            transform: "translateX(-50%)",
            whiteSpace: "nowrap",
            background: COLORS.gold,
            color: "#1b1203",
            fontSize: 32,
            fontWeight: 900,
            letterSpacing: "0.08em",
            padding: "4px 22px",
            borderRadius: 999,
          }}
        >
          {flash?.ribbon}
        </div>
      ) : null}

      <div className="flex justify-between" style={{ gap: 16, fontSize: 32, fontWeight: 800, color: COLORS.slate, whiteSpace: "nowrap" }}>
        <span style={{ minWidth: 0, overflow: "hidden", textOverflow: "ellipsis" }}>
          <span style={{ color: COLORS.slateLight, fontWeight: 900, marginRight: 14 }}>{view.league}</span>
          <span style={{ color: live ? COLORS.live : undefined }}>
            {live ? "● " : ""}
            {when}
          </span>
        </span>
        {flashing && flash ? (
          <span style={{ flex: "none", color: COLORS.white, fontWeight: 900 }}>{flash.caption}</span>
        ) : view.note ? (
          <span style={{ flex: "none" }}>{view.note}</span>
        ) : null}
      </div>

      {view.showsPicks ? (
        <>
          <PickSides view={view} />
          {view.ask ? (
            <div style={{ textAlign: "center", whiteSpace: "nowrap", fontSize: 32, fontWeight: 800 }}>
              No picks yet. <span style={{ color: COLORS.cyan, fontWeight: 900 }}>Be the first.</span>
            </div>
          ) : null}
        </>
      ) : (
        <div className="flex flex-1 flex-col justify-evenly" style={{ minHeight: 0 }}>
          <ScoreRow side={view.away} />
          <ScoreRow side={view.home} />
        </div>
      )}
    </div>
  );
};

const Leaders = ({ leaders }: { leaders: readonly TvPickEmLeader[] }) => (
  <div className="flex items-center" style={{ flex: "none", height: 70, gap: 14 }}>
    <b style={{ marginRight: 6, fontSize: 30, fontWeight: 900, letterSpacing: "0.18em", color: COLORS.gold }}>TODAY</b>
    {leaders.slice(0, LEADERS_SHOWN).map((leader, index) => (
      <div
        key={`${leader.rank}-${leader.username}`}
        data-testid="pickem-leader"
        className="flex flex-1 items-center"
        style={{
          minWidth: 0,
          height: 70,
          gap: 10,
          padding: "0 14px",
          borderRadius: 18,
          fontSize: 30,
          fontWeight: 800,
          background: index === 0 ? "rgba(252,211,77,0.18)" : "rgba(255,255,255,0.06)",
          border: index === 0 ? "2px solid rgba(252,211,77,0.6)" : "2px solid transparent",
        }}
      >
        <span>{leader.rank}</span>
        <span style={{ ...ONE_LINE, flex: 1 }}>{leader.username}</span>
        <span style={{ color: COLORS.gold, fontWeight: 900, fontVariantNumeric: "tabular-nums" }}>{formatLeaderRecord(leader)}</span>
      </div>
    ))}
  </div>
);

/** The prize and how to win it; with none, what a right pick pays. A long prize name is set smaller, on three lines. */
const PrizeCard = ({ prize }: { prize: TvPickEmPrize | null | undefined }) => {
  const card = prizeCardOf(prize);
  const long = card.headline.length > 34;
  const headlineSize = card.headline.length > 50 ? 30 : long ? 34 : 44;
  return (
    <div
      data-testid="pickem-prize"
      className="flex flex-col items-center justify-center"
      style={{
        height: 200,
        gap: card.won ? 8 : 0,
        padding: "0 24px",
        borderRadius: 28,
        textAlign: "center",
        background: card.won ? "linear-gradient(135deg, rgba(252,211,77,0.26), rgba(245,158,11,0.08))" : "rgba(255,255,255,0.05)",
        border: `3px solid ${card.won ? "rgba(252,211,77,0.6)" : "rgba(255,255,255,0.12)"}`,
      }}
    >
      <b
        style={{
          ...lines(long ? 3 : 2),
          fontSize: card.won ? headlineSize : 84,
          fontWeight: 900,
          lineHeight: 1.08,
          color: card.won ? SCREEN_COLORS.amber200 : COLORS.white,
        }}
      >
        {card.headline}
      </b>
      <span style={{ ...lines(long ? 1 : 2), fontSize: card.won ? 28 : 34, fontWeight: 800, lineHeight: 1.15 }}>{card.how}</span>
    </div>
  );
};

export const TvPickEmBoard = ({
  venueName,
  venueId,
  games,
  leaders,
  prize = null,
  pickGame = null,
  opensAt = null,
  nflWeek = null,
  nowMs,
  flash = null,
  onFlashEnd,
}: TvPickEmBoardProps) => {
  const reduceMotion = Boolean(useReducedMotion());
  const hydrated = useHydrated();
  const boardGames = boardGamesOf(games);
  const board = boardGames.map((game) => ({ view: boardTileOf(game, hydrated ? nowMs : undefined), withDay: tileShowsDay(game, boardGames) }));
  const canPick = pickGame !== null && (!hydrated || picksStillOpen(games, pickGame, nowMs));
  const scanTitle = canPick ? "Scan to pick" : "Scan to play";
  // Times only once the TV's own clock is known: the countdown, or with nothing to pick, when the next picks open.
  const lock = pickGame && hydrated ? pickLockOf(games, pickGame, nowMs) : null;
  const opens = pickGame || !hydrated ? null : picksOpenText(opensAt, nowMs);

  // Two four-letter teams would run past the column into the screen's margin.
  const lockSize = lock && lock.lead.length + lock.time.length > 24 ? 30 : 34;

  // The flash plays once, only if it happens while the room is watching, and only on a game that is on the board.
  const onBoard = flash !== null && board.some(({ view }) => view.key === flash.gameKey);
  const played = useFxMoment(onBoard ? flash.token : null);
  const [flashOn, setFlashOn] = useState(false);
  useEffect(() => {
    if (!played) return undefined;
    const onId = window.setTimeout(() => setFlashOn(true), 0);
    const offId = window.setTimeout(() => setFlashOn(false), FLASH_ON_MS);
    return () => {
      window.clearTimeout(onId);
      window.clearTimeout(offId);
    };
  }, [played]);

  // The flash leaves the queue after its turn (or at once when its game isn't on this board), so the next one comes up.
  const flashToken = flash?.token ?? null;
  useEffect(() => {
    if (!flashToken || !onFlashEnd) return undefined;
    const id = window.setTimeout(() => onFlashEnd(flashToken), onBoard ? FLASH_ON_MS : 0);
    return () => window.clearTimeout(id);
  }, [flashToken, onBoard, onFlashEnd]);

  return (
    <TvSlideCanvas testId="tv-pickem-board" background={TV_SLIDE_BACKGROUNDS.pickEm}>
      <div className="absolute" style={{ left: 78, right: 78, top: 50 }}>
        <TvSlideHeader title={pickEmTitle(games, nflWeek)} subtitle={venueName} />
      </div>
      <div
        className="absolute grid"
        style={{ left: 78, right: 78, top: 206, bottom: 150, gridTemplateColumns: "minmax(0,1fr) 440px", gap: 44 }}
      >
        <div className="flex flex-col" style={{ gap: 16, minHeight: 0 }}>
          <div
            className="grid flex-1"
            style={{ gridTemplateColumns: "minmax(0,1fr) minmax(0,1fr)", gridTemplateRows: "minmax(0,1fr) minmax(0,1fr)", gap: 24, minHeight: 0 }}
          >
            {board.map(({ view, withDay }) => (
              <Tile
                key={view.key}
                view={view}
                when={view.statusText ?? (hydrated ? formatKickoff(view.startsAt, withDay) : "")}
                flash={played && flash?.gameKey === view.key ? flash : null}
                flashOn={flashOn}
                reduceMotion={reduceMotion}
              />
            ))}
          </div>
          {leaders && leaders.length > 0 ? <Leaders leaders={leaders} /> : null}
        </div>

        <div className="flex flex-col justify-between" style={{ minHeight: 0 }}>
          <PrizeCard prize={prize} />
          <div className="flex flex-col items-center" data-testid="tv-pickem-qr">
            <div style={{ marginBottom: 8, fontSize: 54, fontWeight: 900, lineHeight: 1.1 }}>{scanTitle}</div>
            <div className="bg-white" style={{ padding: QR_QUIET_PX, borderRadius: 28 }}>
              <QRCodeSVG
                value={gameScanUrl(scanGameOf(pickGame, games), venueId)}
                size={QR_SIDE_PX}
                level="M"
                marginSize={0}
                bgColor="#ffffff"
                fgColor="#020617"
                title={scanTitle}
              />
            </div>
            <div
              data-testid="pickem-under-qr"
              style={{
                marginTop: 8,
                height: 44,
                fontSize: lockSize,
                fontWeight: 900,
                color: COLORS.soft,
                whiteSpace: "nowrap",
                fontVariantNumeric: "tabular-nums",
              }}
            >
              {lock ? (
                <>
                  {lock.lead} <span style={{ color: LOCK_TONES[lock.tone] }}>{lock.time}</span>
                </>
              ) : (
                opens
              )}
            </div>
          </div>
        </div>
      </div>
    </TvSlideCanvas>
  );
};
