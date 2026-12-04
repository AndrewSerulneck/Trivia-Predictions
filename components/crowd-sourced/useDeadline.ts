"use client";

import { useEffect, useRef } from "react";
import { advanceStagger, dueAt } from "@/lib/crowdSourced/seat";
import type { PublicView } from "@/lib/crowdSourced/view";

/** Asked again this much later each time, while the same phase is still on screen. */
export const DEADLINE_RETRY_MS = [600, 1_200, 2_400, 4_800] as const;

interface DeadlineInput {
  view: PublicView;
  seatId: string | null;
  /** Only so that a better guess at the server's clock plans again. */
  offsetMs: number;
  now: () => number;
  onDue: (phaseKey: string) => Promise<void>;
}

/**
 * Asks the server to move on when the clock on screen runs out (docs/crowd-sourced-plan.md §7). Every phone does, in seat
 * order, so the first usually wins; the new phase's message cancels the others. A hidden page asks nothing.
 */
export const useDeadline = ({ view, seatId, offsetMs, now, onDue }: DeadlineInput): void => {
  const latest = useRef({ view, now, onDue });
  useEffect(() => {
    latest.current = { view, now, onDue };
  });
  const { phaseKey } = view;
  const due = dueAt(view);
  useEffect(() => {
    if (due === null || seatId === null) return;
    let stopped = false;
    let tries = 0;
    let timer: ReturnType<typeof setTimeout>;
    const fire = async () => {
      if (document.visibilityState === "hidden") {
        timer = setTimeout(() => void fire(), DEADLINE_RETRY_MS[0]);
        return;
      }
      await latest.current.onDue(phaseKey);
      if (stopped) return;
      timer = setTimeout(() => void fire(), DEADLINE_RETRY_MS[Math.min(tries, DEADLINE_RETRY_MS.length - 1)]);
      tries += 1;
    };
    timer = setTimeout(() => void fire(), Math.max(0, due - latest.current.now()) + advanceStagger(latest.current.view, seatId));
    return () => {
      stopped = true;
      clearTimeout(timer);
    };
  }, [due, offsetMs, phaseKey, seatId]);
};
