"use client";

import { useEffect, useState } from "react";
import type { LiveTriviaRunway } from "@/lib/liveTriviaRunway";

type LoadState = "loading" | "loaded" | "error";

const monthsLabel = (months: number | null): string => (months === null ? "—" : `${months} mo`);

export function LiveTriviaInventorySection() {
  const [state, setState] = useState<LoadState>("loading");
  const [runway, setRunway] = useState<LiveTriviaRunway | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;
    fetch("/api/admin/venues/live-trivia-runway", { cache: "no-store" })
      .then((res) => res.json())
      .then((payload: { ok: boolean; runway?: LiveTriviaRunway; error?: string }) => {
        if (cancelled) return;
        if (!payload.ok || !payload.runway) throw new Error(payload.error ?? "Failed to load.");
        setRunway(payload.runway);
        setState("loaded");
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        setError(err instanceof Error ? err.message : "Failed to load.");
        setState("error");
      });
    return () => {
      cancelled = true;
    };
  }, []);

  if (state === "loading") return <p className="text-sm text-slate-500">Loading…</p>;
  if (state === "error" || !runway) return <p className="text-sm text-red-700">{error}</p>;

  return (
    <div className="space-y-4">
      <div className="rounded-xl border border-slate-200 bg-white px-4 py-3 shadow-sm">
        <h2 className="mb-2 text-sm font-semibold text-slate-900">Published per month vs target</h2>
        <div className="space-y-1">
          {runway.categories.map((c) => (
            <p
              key={c.category}
              className={`flex flex-wrap gap-x-3 text-footnote ${c.belowFloor ? "font-semibold text-red-700" : c.behind ? "font-semibold text-amber-700" : "text-slate-700"}`}
            >
              <span className="min-w-40 font-semibold">{c.category}</span>
              <span>pace {c.pace}</span>
              <span>needed {c.floor}/mo</span>
              <span>target {c.target}</span>
            </p>
          ))}
        </div>
      </div>

      {runway.venues.map((venue) => (
        <div key={venue.venueId} className="rounded-xl border border-slate-200 bg-white px-4 py-3 shadow-sm">
          <div className="mb-2 flex items-baseline justify-between gap-3">
            <h3 className="text-sm font-semibold text-slate-900">{venue.venueName}</h3>
            {venue.repeats90 > 0 || venue.repeatNights90 > 0 ? (
              <span className="text-footnote font-semibold text-red-700">
                {venue.repeats90 > 0 ? `${venue.repeats90} repeats in 90 days` : ""}
                {venue.repeats90 > 0 && venue.repeatNights90 > 0 ? " · " : ""}
                {venue.repeatNights90 > 0 ? `${venue.repeatNights90} repeat nights` : ""}
              </span>
            ) : null}
          </div>
          <div className="space-y-1">
            {venue.categories.map((c) => (
              <p
                key={c.category}
                className={`flex flex-wrap gap-x-3 text-footnote ${
                  c.monthsLeft !== null && c.monthsLeft < 2 ? "font-semibold text-red-700" : "text-slate-700"
                }`}
              >
                <span className="min-w-40 font-semibold">{c.category}</span>
                <span>left {c.left}</span>
                <span>used {c.usePerMonth}/mo</span>
                <span>{monthsLabel(c.monthsLeft)} left</span>
              </p>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}
