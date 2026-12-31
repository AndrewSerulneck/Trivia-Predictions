"use client";

import { ButtonSpinner } from "@/components/ui/ButtonSpinner";

import React from "react";
import { InviteFriendButton } from "@/components/social-share/InviteFriendButton";
import { PushPermissionCard } from "@/components/push/PushPermissionCard";
import type { VenueGameCardConfig, VenueGameKey } from "@/lib/venueGameCards";
import { GameTileFace } from "@/components/game-themes/GameTileFace";
import { GAME_TILE_THEMES } from "@/components/game-themes/gameTileThemes";
import {
  formatBadgeCount,
  VENUE_HUB_TILE_SUBTITLE_BY_KEY,
  VENUE_HUB_TILE_TEASER_BY_KEY,
  type LiveTriviaStatus,
  type VenueArrivalStage,
} from "@/components/venue/venueHubShared";
import { LiveTriviaReminderRow } from "@/components/venue/LiveTriviaReminderRow";
import { AWAY_PLAY_LABEL } from "@/lib/venueAwayMode";
import { liveTriviaDay } from "@/lib/liveTriviaPhoneScreen";
import { isNativeApp, openInSystemBrowser } from "@/lib/nativeApp";

/** Away mode (away-mode plan, Phase C1): the player isn't at the bar, so this panel is view-only. */
export type VenueAwayView = {
  /** "1010 Pacific St · Brooklyn, NY", or null when the bar has no address. */
  addressLine: string | null;
  directionsUrl: string | null;
  /** A tap is re-checking location. */
  checking: boolean;
};

const openDirections = (url: string) => {
  if (isNativeApp()) {
    void openInSystemBrowser(url).then((opened) => {
      if (!opened) window.location.assign(url);
    });
    return;
  }
  window.open(url, "_blank", "noopener,noreferrer");
};

const WEEKDAY_LABELS: Record<string, string> = {
  sun: "Sunday",
  mon: "Monday",
  tue: "Tuesday",
  wed: "Wednesday",
  thu: "Thursday",
  fri: "Friday",
  sat: "Saturday",
};

const WEEKDAY_ORDER = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"];

function formatRecurringScheduleLabel(status: LiveTriviaStatus, nextStartAtMs: number | null): string | null {
  if (status.recurringType !== "weekly" && status.recurringType !== "daily") return null;
  const days = [...status.recurringDays].sort(
    (a, b) => WEEKDAY_ORDER.indexOf(a) - WEEKDAY_ORDER.indexOf(b)
  );

  let dayLabel: string;
  if (status.recurringType === "daily") {
    dayLabel = "every day";
  } else if (days.length === 1) {
    dayLabel = `every ${WEEKDAY_LABELS[days[0]] ?? days[0]}`;
  } else if (days.length > 1) {
    const names = days.map((d) => WEEKDAY_LABELS[d] ?? d);
    dayLabel = `every ${names.slice(0, -1).join(", ")} & ${names[names.length - 1]}`;
  } else {
    return null;
  }

  if (!nextStartAtMs) return `Live Trivia ${dayLabel}`;

  const timeStr = new Intl.DateTimeFormat("en-US", {
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  }).format(new Date(nextStartAtMs));

  return `Live Trivia ${dayLabel} at ${timeStr}`;
}

type VenueGamesPanelProps = {
  contentReady: boolean;
  showFastPathSkeleton: boolean;
  arrivalStatusText: string;
  arrivalStage: VenueArrivalStage;
  arrivalProgress: number;
  liveTriviaStatus: LiveTriviaStatus;
  nextLiveTriviaCountdownLabel: string;
  nextLiveTriviaCountdownSeconds: number | null;
  lobbyButtonShouldPulse: boolean;
  pendingDestination: VenueGameKey | null;
  orderedHomeCards: VenueGameCardConfig[];
  /** Seasonal cards shown before their game opens (lib/seasonalGames.ts): their tile says when it opens. */
  teaserGames: ReadonlySet<VenueGameKey>;
  visibleBadgeByGame: Map<VenueGameKey, string>;
  badgeError: string;
  categoryBlitzSessionActive?: boolean;
  /** A Snatchphrase match was on when Venue Home loaded. */
  snatchphraseLive?: boolean;
  onGoTo: (dest: VenueGameKey, sourceElement: HTMLElement | null) => void;
  onRetryBadges: () => void;
  /** The player has points here (has played a game): the app may ask about push now (Phase 5.1). */
  pushAskEligible?: boolean;
  /** Set when the player is away from the bar: view-only (away-mode plan, Phase C1). */
  away?: VenueAwayView | null;
  /** This bar: Remind me / Add to calendar on the next Live Trivia game (Phase C3). */
  venueId?: string;
};

function VenueGamesPanelInner({
  contentReady,
  showFastPathSkeleton,
  arrivalStatusText,
  arrivalStage,
  arrivalProgress,
  liveTriviaStatus,
  nextLiveTriviaCountdownLabel,
  nextLiveTriviaCountdownSeconds,
  lobbyButtonShouldPulse,
  pendingDestination,
  orderedHomeCards,
  teaserGames,
  visibleBadgeByGame,
  badgeError,
  categoryBlitzSessionActive = false,
  snatchphraseLive = false,
  onGoTo,
  onRetryBadges,
  pushAskEligible = false,
  away = null,
  venueId,
}: VenueGamesPanelProps) {
  const playDisabled = pendingDestination !== null || Boolean(away?.checking);
  // The same day the game's own page has a Join button (H21).
  const canJoinLiveTrivia =
    liveTriviaStatus.live ||
    (liveTriviaStatus.nextStartAtMs !== null &&
      nextLiveTriviaCountdownSeconds !== null &&
      liveTriviaDay({ startTime: new Date(liveTriviaStatus.nextStartAtMs).toISOString() }, nextLiveTriviaCountdownSeconds).isToday);
  return (
    <section className="venue-screen relative m-0 flex w-full shrink-0 basis-full snap-start flex-col items-center p-0 box-border">
      <div className={`venue-home-panel-content venue-home-games-fit w-full px-[clamp(1rem,3.2vw,1.5rem)] pb-4 pt-2 transition-opacity duration-300 ${contentReady ? "opacity-100" : "opacity-0"}`}>
        {showFastPathSkeleton ? (
          <div className="mx-auto mb-2 w-full max-w-[24rem] rounded-2xl border border-ht-field-border bg-ht-panel-soft px-3 py-2 text-center text-xs font-semibold text-ht-fg-soft">
            <p>{arrivalStatusText}</p>
            <p className="mt-0.5 text-caption uppercase tracking-[0.08em] text-ht-fg-muted">
              {arrivalStage} · {Math.round(arrivalProgress)}%
            </p>
          </div>
        ) : null}

        <div className="mx-auto w-full max-w-[24rem] space-y-3 sm:max-w-md">
          {away ? (
            <div
              data-venue-away-banner
              className="flex items-center gap-3 rounded-2xl border border-ht-border-hairline bg-ht-surface px-3 py-2.5 shadow-ht-card"
            >
              <div className="min-w-0 flex-1">
                <p className="text-footnote font-black uppercase tracking-[0.12em] text-ht-fg-primary">View only</p>
                {away.addressLine ? (
                  <p className="mt-0.5 truncate text-footnote text-ht-fg-muted">{away.addressLine}</p>
                ) : null}
              </div>
              {away.directionsUrl ? (
                <a
                  href={away.directionsUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={(event) => {
                    event.preventDefault();
                    openDirections(away.directionsUrl ?? "");
                  }}
                  className="tp-player-hit-target tp-player-pressable inline-flex min-h-[40px] shrink-0 items-center rounded-xl border border-ht-accent/40 bg-ht-accent/10 px-3 text-base font-black text-ht-accent-soft"
                >
                  Directions
                </a>
              ) : null}
            </div>
          ) : null}

          <div className="rounded-2xl border border-ht-countdown-edge/60 bg-ht-surface p-3 shadow-ht-card">
            <div className="flex items-stretch gap-3">
              <div className="min-w-0 flex-1">
                {(() => {
                  const recurringLabel = formatRecurringScheduleLabel(liveTriviaStatus, liveTriviaStatus.nextStartAtMs);
                  if (liveTriviaStatus.live) {
                    return (
                      <>
                        <p className="text-caption font-black uppercase tracking-[0.14em] text-ht-countdown-label">
                          {recurringLabel ?? "Live Trivia in progress!"}
                        </p>
                        <p className="mt-1 font-black text-ht-countdown text-[2.2rem] leading-none">
                          Live now!
                        </p>
                      </>
                    );
                  }
                  const isFarOut = recurringLabel != null &&
                    nextLiveTriviaCountdownSeconds != null &&
                    nextLiveTriviaCountdownSeconds >= 86400;
                  if (isFarOut) {
                    return (
                      <p className="font-black text-ht-countdown text-[1.35rem] leading-snug">
                        {recurringLabel}
                      </p>
                    );
                  }
                  return (
                    <>
                      <p className="text-caption font-black uppercase tracking-[0.14em] text-ht-countdown-label">
                        {recurringLabel ?? "Next Live Trivia In"}
                      </p>
                      <p className="mt-1 font-black tabular-nums text-ht-countdown text-[2.2rem] leading-none">
                        {nextLiveTriviaCountdownLabel}
                      </p>
                      {!recurringLabel && liveTriviaStatus.label ? (
                        <p className="mt-1 text-xs font-semibold text-ht-countdown-soft/90">{liveTriviaStatus.label}</p>
                      ) : null}
                    </>
                  );
                })()}
              </div>
              <button
                type="button"
                onClick={(event) => {
                  onGoTo("live_trivia", event.currentTarget);
                }}
                disabled={playDisabled}
                className={"tp-player-hit-target tp-player-pressable " + (`tp-clean-button min-w-[7.2rem] rounded-[12px] border px-4 py-2 text-lg font-black leading-tight transition-all motion-reduce:transition-none disabled:opacity-60 ${
                  lobbyButtonShouldPulse
                    ? "animate-pulse motion-reduce:animate-none border-ht-danger-fg/60 bg-ht-loss-fg/20 text-ht-danger-soft shadow-[0_0_0_1px_rgb(var(--ht-danger-ring-rgb)/0.3)]"
                    : "border-ht-accent/40 bg-ht-accent/10 text-ht-accent-soft shadow-[0_0_0_1px_rgb(var(--ht-accent-rgb)/0.28)] hover:bg-ht-accent/15"
                }`)} aria-busy={pendingDestination === "live_trivia"}
              >
                {pendingDestination === "live_trivia" ? (
                  <><ButtonSpinner /><br />Opening…</>
                ) : away ? (
                  <span className="block max-w-[7.2rem] text-base font-black">{away.checking ? "Checking…" : AWAY_PLAY_LABEL}</span>
                ) : canJoinLiveTrivia ? (
                  <>Join<br />game</>
                ) : (
                  "Details"
                )}
              </button>
            </div>
            {venueId && !liveTriviaStatus.live && liveTriviaStatus.scheduleId && liveTriviaStatus.nextStartAtMs ? (
              <LiveTriviaReminderRow
                key={`${liveTriviaStatus.scheduleId}@${liveTriviaStatus.nextStartAtMs}`}
                venueId={venueId}
                scheduleId={liveTriviaStatus.scheduleId}
                startMs={liveTriviaStatus.nextStartAtMs}
              />
            ) : null}
          </div>

          <PushPermissionCard eligible={pushAskEligible} />

          <div className="space-y-3">
            {orderedHomeCards.map((card) => {
              const isOpening = pendingDestination === card.key;
              const badge = visibleBadgeByGame.get(card.key);
              const isLiveTriviaCard = card.key === "live_trivia";
              const isCategoryBlitzLive = card.key === "category-blitz" && categoryBlitzSessionActive;
              const isSnatchphraseLive = card.key === "snatchphrase" && snatchphraseLive;
              const statusLabel =
                (isLiveTriviaCard && liveTriviaStatus.live) || isCategoryBlitzLive || isSnatchphraseLive ? "LIVE" : null;
              const subtitle = (teaserGames.has(card.key) && VENUE_HUB_TILE_TEASER_BY_KEY[card.key]) || VENUE_HUB_TILE_SUBTITLE_BY_KEY[card.key];
              // The game's theme (components/game-themes/gameTileThemes.tsx, docs/game-themes-plan.md).
              const theme = GAME_TILE_THEMES[card.key];
              return (
                <button
                  key={card.key}
                  type="button"
                  onClick={(event) => {
                    onGoTo(card.key, event.currentTarget);
                  }}
                  disabled={playDisabled}
                  data-venue-game-card={card.key}
                  className={`tp-player-hit-target tp-player-pressable tp-clean-button tp-game-card-btn group relative block w-full overflow-hidden rounded-[22px] text-left text-white shadow-ht-tile [container-type:inline-size] ${theme.surfaceClass} ${isOpening ? "is-opening" : ""}`}
                  aria-busy={isOpening}
                >
                  <GameTileFace gameKey={card.key}>
                    {isCategoryBlitzLive ? (
                      <>
                        <span className="mt-2 block text-[clamp(15px,4.8cqw,18px)] font-black uppercase tracking-[0.1em] text-amber-100">
                          Group game in progress!
                        </span>
                        <span className="mt-1 block text-[clamp(15px,4.6cqw,18px)] font-semibold leading-snug text-amber-50/90">
                          {VENUE_HUB_TILE_SUBTITLE_BY_KEY[card.key]}
                        </span>
                      </>
                    ) : (
                      <span className={`mt-2 block text-[clamp(15px,4.6cqw,18px)] font-bold leading-snug text-white/95 ${theme.subtitleClass ?? ""}`}>
                        {subtitle}
                      </span>
                    )}
                  </GameTileFace>

                  {isOpening ? <span role="status" className="absolute bottom-2 right-3 z-10 inline-flex items-center gap-2 rounded-full bg-black/45 px-3 py-1 text-sm font-black"><ButtonSpinner /> Opening…</span> : null}

                  {statusLabel || away ? (
                    <span className="absolute bottom-2 right-2 z-10 flex items-center gap-1">
                      {statusLabel ? (
                        <span className="inline-flex items-center gap-1 rounded-full border border-rose-300/60 bg-rose-500/15 px-3 py-1 text-caption font-black uppercase tracking-[0.12em] text-rose-200">
                          <span className="h-[7px] w-[7px] rounded-full bg-rose-500" />
                          {statusLabel}
                        </span>
                      ) : null}
                      {away ? (
                        <span data-venue-away-play className="inline-flex items-center rounded-full bg-black/55 px-3 py-1 text-caption font-black text-white">
                          {away.checking ? "Checking…" : AWAY_PLAY_LABEL}
                        </span>
                      ) : null}
                    </span>
                  ) : null}

                  {badge ? (
                    <span className="absolute right-2 top-2 z-10 inline-flex min-h-5 min-w-5 items-center justify-center rounded-full bg-rose-500 px-1.5 text-caption font-black leading-none text-white shadow-[0_2px_8px_rgba(15,23,42,0.45)]">
                      {badge}
                    </span>
                  ) : null}
                </button>
              );
            })}
          </div>
        </div>

        <div className="mt-3 flex justify-center">
          <InviteFriendButton />
        </div>

        {badgeError ? (
          <button
            type="button"
            onClick={onRetryBadges}
            className="tp-player-hit-target tp-player-pressable mx-auto mt-2 block max-w-[24rem] rounded-full border border-ht-edge-mid bg-ht-elevated px-3 py-1.5 text-center text-caption font-semibold text-ht-fg-soft"
          >
            {badgeError} Tap to retry
          </button>
        ) : null}
      </div>
    </section>
  );
}

export const VenueGamesPanel = React.memo(VenueGamesPanelInner);
VenueGamesPanel.displayName = "VenueGamesPanel";
