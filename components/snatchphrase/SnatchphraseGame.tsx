"use client";

import { useRef, useState } from "react";
import { SnatchphraseBoard } from "@/components/snatchphrase/SnatchphraseBoard";
import { EliminatedBanner } from "@/components/snatchphrase/EliminatedBanner";
import { MatchStandings } from "@/components/snatchphrase/MatchStandings";
import { NextLetterRing } from "@/components/snatchphrase/NextLetterRing";
import { SolvedCard } from "@/components/snatchphrase/SolvedCard";
import { TileKeyboardInput, type TileKeyboardHandle } from "@/components/snatchphrase/TileKeyboardInput";
import { useGameFrame } from "@/components/crowd-sourced/useGameFrame";
import { ExitBackButton } from "@/components/navigation/ExitBackButton";
import { HightopLoader } from "@/components/ui/HightopLoader";
import { useVenuePresence } from "@/components/venue/VenuePresenceBoundary";
import {
  applyInput,
  applyReveal,
  emptyBoard,
  isComplete,
  setCursor,
  toGuess,
  typeText,
  type SnatchphraseBoardState,
} from "@/lib/snatchphraseBoard";
import { useSnatchphraseGame } from "@/lib/snatchphraseRealtime";
import { SNATCHPHRASE_NAME } from "@/lib/snatchphraseShared";
import type { SnatchphraseTransport } from "@/lib/snatchphraseTransport";
import { GAME_THEME } from "@/lib/themeTokens";
import type { SnatchphraseStanding } from "@/types";
import { extractVenuePresenceFailure } from "@/lib/venuePresenceClient";

const THEME = GAME_THEME.snatchphrase;

const NOT_SENT = "Not sent. Try again.";
const TOO_LATE = "Too late.";

/**
 * The playing screen: Back and the count, the category and clock, the board, then one thing to do. A phone on its side
 * with the keyboard up has under 300px to show it in, so there (the `max-height:299px` classes, which follow the frame
 * and not the page, because iPhones draw the keyboard over the page) Back, category and clock share one row.
 */
export const SnatchphraseGame = ({ transport }: { transport: SnatchphraseTransport }) => {
  const { state, offsetMs, offline, sending, submit } = useSnatchphraseGame(transport);
  const { capturePresenceFailure } = useVenuePresence();
  const compact = useGameFrame();
  const keyboard = useRef<TileKeyboardHandle>(null);

  const puzzle = state?.puzzle ?? null;
  const phase = state?.phase ?? null;
  const eliminated = Boolean(state?.viewer?.eliminated);
  // Standings the winner is sharing. The next match starts by itself; these stay up until they close the sheet.
  const [sharing, setSharing] = useState<SnatchphraseStanding[] | null>(null);
  const standings = sharing ?? (phase === "standings" && state ? state.standings : null);
  const playing = phase === "open" && puzzle?.status === "open" && !sharing;
  const editing = playing && !eliminated;

  // What the player has typed, kept per puzzle. The server's letters are laid over it on every render.
  const [entry, setEntry] = useState<{ puzzleId: string; board: SnatchphraseBoardState } | null>(null);
  const boardFor = (stored: typeof entry): SnatchphraseBoardState =>
    puzzle
      ? applyReveal(stored?.puzzleId === puzzle.id ? stored.board : emptyBoard(puzzle.letterCount), puzzle.revealed)
      : emptyBoard(0);
  const board = boardFor(entry);
  const edit = (change: (current: SnatchphraseBoardState) => SnatchphraseBoardState) => {
    if (!puzzle || !editing) return;
    setEntry((stored) => ({ puzzleId: puzzle.id, board: change(boardFor(stored)) }));
  };

  /** A word about the last guess, shown only while its puzzle is on screen. */
  const [notice, setNotice] = useState<{ puzzleId: string; text: string } | null>(null);
  const noticeText = notice && notice.puzzleId === puzzle?.id ? notice.text : null;

  const canSubmit = editing && !sending && isComplete(board);
  const send = async () => {
    if (!canSubmit || !puzzle) return;
    setNotice(null);
    const reply = await submit(puzzle.id, toGuess(board));
    if (!reply) return;
    if (!reply.ok) {
      if (extractVenuePresenceFailure(reply.payload)) capturePresenceFailure(reply.payload);
      else setNotice({ puzzleId: puzzle.id, text: NOT_SENT });
      return;
    }
    // Solved, wrong, out and beaten to it all show themselves from the new state.
    if (reply.outcome === "closed" || reply.outcome === "stale") {
      setNotice({ puzzleId: reply.state.puzzle?.id ?? puzzle.id, text: TOO_LATE });
    } else if (reply.outcome === "invalid" || reply.outcome === "not_found" || reply.outcome === "not_started") {
      setNotice({ puzzleId: puzzle.id, text: NOT_SENT });
    }
  };

  const showBoard = Boolean(puzzle) && !standings && (phase === "open" || phase === "hold");
  const status = offline ? "Reconnecting" : noticeText;

  return (
    <div
      className={`fixed inset-x-0 top-[var(--cs-top,0px)] h-[var(--cs-height,100dvh)] overflow-hidden text-[16px] text-slate-50 [container-type:size] ${THEME.pageBg}`}
    >
      <div
        className={`relative mx-auto flex h-full w-full max-w-md flex-col [@container(max-height:299px)]:max-w-3xl px-3 pt-[max(env(safe-area-inset-top),8px)] min-[380px]:px-4 ${compact ? "gap-1 pb-2" : "gap-2 pb-[max(env(safe-area-inset-bottom),12px)]"}`}
      >
        <div
          className={`flex shrink-0 flex-col [@container(max-height:299px)]:flex-row [@container(max-height:299px)]:items-center ${compact ? "gap-1" : "gap-2"}`}
        >
          <header className="flex shrink-0 items-center gap-1.5">
            <ExitBackButton venueHomeFallback className="-ml-2" />
            <h1
              className={`min-w-0 flex-1 truncate text-[18px] font-black ${showBoard ? "[@container(max-height:299px)]:sr-only" : ""}`}
            >
              {SNATCHPHRASE_NAME}
            </h1>
            {puzzle && state && showBoard ? (
              <span className={`shrink-0 text-footnote font-black tabular-nums [@container(max-height:299px)]:hidden ${THEME.sub}`}>
                {puzzle.index} / {state.puzzlesPerMatch}
              </span>
            ) : null}
          </header>

          {puzzle && showBoard ? (
            <div className="flex min-h-[36px] shrink-0 items-center justify-between gap-3 [@container(max-height:299px)]:min-w-0 [@container(max-height:299px)]:flex-1">
              <p className={`min-w-0 truncate text-[17px] font-black ${THEME.accent}`}>{puzzle.category}</p>
              {playing && state?.phaseEndsAtMs != null ? (
                <NextLetterRing dueAtMs={state.phaseEndsAtMs} offsetMs={offsetMs} intervalMs={puzzle.revealIntervalMs} />
              ) : null}
            </div>
          ) : null}
        </div>

        <TileKeyboardInput
          ref={keyboard}
          // Kept open between puzzles, closed for a player who is out or looking at the standings.
          disabled={(eliminated && phase === "open") || standings !== null}
          onChange={(before, after) => edit((current) => applyInput(current, before, after))}
          onPasteText={(text) => edit((current) => typeText(current, text))}
          onEnter={() => void send()}
        />

        <main className="flex min-h-0 flex-1 flex-col overflow-y-auto overscroll-contain">
          <div className="my-auto flex w-full flex-col items-center gap-3">
            {puzzle && showBoard ? (
              <>
                <SnatchphraseBoard
                  layout={puzzle.layout}
                  board={board}
                  editing={editing}
                  showTyped={!eliminated}
                  won={Boolean(puzzle.winner?.isMe)}
                  onTap={(position) => {
                    if (!editing) return;
                    keyboard.current?.focus();
                    if (position !== null) edit((current) => setCursor(current, position));
                  }}
                />
                {puzzle.status !== "open" ? <SolvedCard winner={puzzle.winner} /> : null}
              </>
            ) : standings ? (
              <MatchStandings
                standings={standings}
                nextAtMs={phase === "standings" ? (state?.phaseEndsAtMs ?? null) : null}
                offsetMs={offsetMs}
                onSharing={(open) => setSharing(open ? standings : null)}
              />
            ) : (
              <HightopLoader
                label={phase === "idle" ? "Waiting for the next puzzle" : "Loading"}
                showLabel={phase === "idle"}
              />
            )}
          </div>
        </main>

        <p role="status" className={`min-h-[20px] shrink-0 text-center text-footnote font-black [@container(max-height:299px)]:empty:hidden ${THEME.accent}`}>
          {status}
        </p>

        {playing ? (
          <div className="shrink-0">
            {eliminated ? (
              <EliminatedBanner />
            ) : (
              <button
                type="button"
                disabled={!canSubmit}
                aria-busy={sending}
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => void send()}
                className={`tp-player-hit-target tp-player-pressable w-full text-[18px] !font-black ${compact ? "min-h-[44px]" : "min-h-[52px]"} ${canSubmit ? THEME.primary : THEME.inactive}`}
              >
                Submit
              </button>
            )}
          </div>
        ) : null}
      </div>
    </div>
  );
};
