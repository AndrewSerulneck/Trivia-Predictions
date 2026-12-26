"use client";

import { useEffect, useState } from "react";
import { AdminModalSheet } from "@/components/admin/AdminModalSheet";
import { STOP_TOPIC_ENDPOINT, postTopicStop } from "@/components/admin/sections/stopTopicClient";
import { getErrorMessage } from "@/lib/errors";
import type { TopicStop } from "@/types/questionTopicStops";

// The Stopped list (docs/question-topic-stop-plan.md Phase 3, D2 and D8). Mount it only while open.

export const StoppedTopicsSheet = ({ onClose, onRemoved }: { onClose: () => void; onRemoved: (id: string) => void }) => {
  const [stops, setStops] = useState<TopicStop[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let stale = false;
    fetch(STOP_TOPIC_ENDPOINT, { cache: "no-store" })
      .then(async (response) => {
        const payload = (await response.json().catch(() => ({}))) as { ok?: boolean; stops?: TopicStop[] };
        if (!response.ok || !payload.ok) throw new Error("Couldn't load.");
        if (!stale) setStops(payload.stops ?? []);
      })
      .catch(() => { if (!stale) setError("Couldn't load."); });
    return () => { stale = true; };
  }, []);

  const remove = async (id: string) => {
    setBusy(true);
    setError("");
    try {
      await postTopicStop({ action: "remove", id });
      setStops((prev) => prev?.filter((stop) => stop.id !== id) ?? null);
      onRemoved(id);
    } catch (err) {
      setError(getErrorMessage(err, "Try again."));
    } finally {
      setBusy(false);
    }
  };

  return (
    <AdminModalSheet open onClose={onClose} titleId="stopped-topics-title">
      <div className="space-y-3">
        <h3 id="stopped-topics-title" className="text-base font-semibold text-slate-900">Stopped</h3>
        {error ? <p className="text-sm text-red-700" role="alert">{error}</p> : null}
        {stops === null ? (error ? null : <p className="text-sm text-slate-400">Loading…</p>)
          : stops.length === 0 ? <p className="text-sm text-slate-500">None.</p>
          : (
            <ul className="divide-y divide-slate-100">
              {stops.map((stop) => (
                <li key={stop.id} className="flex items-center justify-between gap-3 py-2">
                  <span className="min-w-0 break-words text-sm text-slate-900">{stop.term}</span>
                  <button type="button" disabled={busy} aria-label={`Remove ${stop.term}`} onClick={() => void remove(stop.id)}
                    className="rounded-lg bg-slate-100 px-2.5 py-1 text-caption font-semibold text-slate-700 hover:bg-slate-200 disabled:opacity-50">Remove</button>
                </li>
              ))}
            </ul>
          )}
        <div className="flex justify-end">
          <button type="button" onClick={onClose} className="rounded-lg bg-slate-100 px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-200">Close</button>
        </div>
      </div>
    </AdminModalSheet>
  );
};
