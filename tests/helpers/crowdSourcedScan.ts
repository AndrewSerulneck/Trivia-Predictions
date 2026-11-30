import { CROWD_SOURCED_RULES } from "@/lib/crowdSourced/rules";
import type { GameState } from "@/lib/crowdSourced/types";

export const RULES_UNDER_TEST = CROWD_SOURCED_RULES;

/**
 * Words in `text` that its reader may not know yet, worked out from the stored state and separately from view.ts. Hidden
 * answers start with HIDDEN and typed ones with TYPED (tests/helpers/crowdSourcedSim.ts). `seatId` null: a broadcast.
 */
export const hiddenWords = (
  state: GameState,
  boards: readonly { id: string; answers: { label: string }[] }[],
  text: string,
  seatId: string | null,
): string[] => {
  const b = state.board;
  const allowed = new Set<string>();
  const board = boards.find((x) => x.id === (b?.boardId ?? state.closing?.boardId));
  const all = ["board_reveal", "halftime", "closing_reveal"].includes(state.phase) || (state.phase === "complete" && state.closing?.result);
  board?.answers.forEach((a, i) => {
    // openWorld's boards give every answer the id "<board>-a<rank>".
    if (all || b?.revealed.some((r) => r.answerId === `${board.id}-a${i + 1}`)) allowed.add(a.label);
  });
  // The finish names one answer from an earlier question, and only one somebody found.
  if (state.phase === "complete" && state.bestAnswer) {
    const { boardId, answerId } = state.bestAnswer;
    const from = boards.find((x) => x.id === boardId);
    from?.answers.forEach((a, i) => { if (answerId === `${boardId}-a${i + 1}`) allowed.add(a.label); });
  }
  const results = [b?.turnResult, b?.swingResult];
  for (const r of results) if (r?.text) allowed.add(r.text);
  for (const j of [...(b?.tipOffResult?.judged ?? []), ...(state.closing?.result?.judged ?? [])]) if (!j.unsafe) allowed.add(j.text);
  if (seatId) {
    const own = [...(state.judging?.submissions ?? []), ...(b?.tipOff ?? []), ...(state.closing?.submissions ?? [])];
    for (const x of own) if (x.seatId === seatId) allowed.add(x.text);
  }
  const team = state.seats.find((s) => s.id === seatId)?.team;
  return (text.match(/(HIDDEN|HIDDENALIAS|TYPED) [^"]*/g) ?? []).filter(
    (word) => !allowed.has(word) && !(team && word.startsWith(`TYPED idea ${team}`)),
  );
};
