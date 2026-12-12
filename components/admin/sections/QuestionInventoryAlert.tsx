"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

export function QuestionInventoryAlert() {
  const [show, setShow] = useState(false);

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      try {
        const response = await fetch("/api/admin/venues/live-trivia-runway", { cache: "no-store" });
        const payload = (await response.json()) as { ok: boolean; runway?: { alert: boolean } };
        if (!cancelled && response.ok && payload.ok) setShow(Boolean(payload.runway?.alert));
      } catch {
        // Best-effort: never block the admin shell.
      }
    };
    void load();
    return () => {
      cancelled = true;
    };
  }, []);

  if (!show) return null;

  return (
    <div className="mb-4 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 shadow-sm">
      <p className="text-sm font-semibold text-amber-900">
        Live questions may repeat soon ·{" "}
        <Link href="/admin/live-trivia-inventory" className="font-bold underline hover:text-amber-700">
          Question Inventory
        </Link>
      </p>
    </div>
  );
}
