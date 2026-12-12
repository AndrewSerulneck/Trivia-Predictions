"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import type { StuckRun } from "@/lib/questionWriterStuckRuns";

export function QuestionInventoryAlert() {
  const [show, setShow] = useState(false);
  const [dismissed, setDismissed] = useState(false);
  const [stuck, setStuck] = useState<StuckRun[]>([]);

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      try {
        const response = await fetch("/api/admin/venues/live-trivia-runway", { cache: "no-store" });
        const payload = (await response.json()) as { ok: boolean; runway?: { alert: boolean }; stuckRuns?: StuckRun[] };
        if (cancelled || !response.ok || !payload.ok) return;
        setShow(Boolean(payload.runway?.alert));
        setStuck(payload.stuckRuns ?? []);
      } catch {
        // Best-effort: never block the admin shell.
      }
    };
    void load();
    return () => {
      cancelled = true;
    };
  }, []);

  if (dismissed || (!show && !stuck.length)) return null;

  return (
    <div className="relative mb-4 space-y-1 rounded-xl border border-amber-300 bg-amber-50 py-3 pl-4 pr-10 shadow-sm">
      <button
        type="button"
        aria-label="Dismiss"
        onClick={() => setDismissed(true)}
        className="absolute right-3 top-2 text-base font-bold text-amber-900 hover:text-amber-700"
      >
        ✕
      </button>
      {show ? (
        <p className="text-sm font-semibold text-amber-900">
          Live questions may repeat soon ·{" "}
          <Link href="/admin/live-trivia-inventory" className="font-bold underline hover:text-amber-700">
            Question Inventory
          </Link>
        </p>
      ) : null}
      {stuck.length ? (
        <p className="text-sm font-semibold text-amber-900">
          Writer questions not checked:{" "}
          {stuck.map((run) => `${run.game === "live" ? "Live" : "Speed"} ${run.runDate} (${run.count})`).join(", ")}
        </p>
      ) : null}
    </div>
  );
}
