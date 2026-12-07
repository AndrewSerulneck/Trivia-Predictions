"use client";

import type { VenueScreenState } from "@/lib/venueScreen";

// Catchphrase on the venue TV (docs/catchphrase-plan.md). Phase 4.1 ships this plain board so the mode is visible and
// testable end to end; Phase 4.2 replaces it with the full TV look (tile flips, next-letter ring, winner callout, QR).

type CatchphraseState = Extract<VenueScreenState, { mode: "catchphrase" }>;

export function CatchphraseScreen({ state, accent }: { state: CatchphraseState; accent: string }) {
  const room = state.catchphrase;
  const puzzle = room.puzzle;
  if (!puzzle) return null;

  if (room.phase === "standings") {
    return (
      <section className="flex flex-1 flex-col items-center justify-center gap-8 px-16">
        <ol className="flex w-full max-w-5xl flex-col gap-4">
          {room.standings.map((row, index) => (
            <li
              key={`${row.name ?? "gone"}:${index}`}
              className="flex items-center justify-between rounded-2xl bg-slate-900/80 px-10 py-5 text-5xl font-black text-white"
            >
              <span className="truncate">
                {index + 1}. {row.name ?? "—"}
              </span>
              <span style={{ color: accent }}>{row.points}</span>
            </li>
          ))}
        </ol>
      </section>
    );
  }

  const letters = new Map(puzzle.revealed.map((cell) => [cell.position, cell.letter]));
  return (
    <section className="flex flex-1 flex-col items-center justify-center gap-12 px-16">
      <p className="text-4xl font-black uppercase tracking-[0.18em]" style={{ color: accent }}>
        {puzzle.category} · {puzzle.index}/{room.puzzlesPerMatch}
      </p>
      <div className="flex max-w-full flex-wrap justify-center gap-x-16 gap-y-8">
        {puzzle.layout.map((word, wordIndex) => (
          <div key={wordIndex} className="flex gap-3">
            {word.word.map((cell, cellIndex) =>
              cell.kind === "punct" ? (
                <span key={cellIndex} className="flex h-32 w-12 items-end justify-center text-7xl font-black text-white">
                  {cell.ch}
                </span>
              ) : (
                <span
                  key={cellIndex}
                  className="flex h-32 w-24 items-center justify-center rounded-xl border-4 text-7xl font-black"
                  style={
                    letters.has(cell.i)
                      ? { background: accent, borderColor: accent, color: "#020617" }
                      : { background: "#1e1b4b", borderColor: "rgba(129,140,248,0.5)", color: "#f8fafc" }
                  }
                >
                  {letters.get(cell.i) ?? ""}
                </span>
              ),
            )}
          </div>
        ))}
      </div>
      {puzzle.status !== "open" ? (
        <p className="text-5xl font-black text-white">
          {puzzle.winner ? `${puzzle.winner.name ?? "—"} +${puzzle.winner.points}` : puzzle.phrase}
        </p>
      ) : null}
    </section>
  );
}
