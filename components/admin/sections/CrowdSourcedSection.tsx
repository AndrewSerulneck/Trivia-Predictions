"use client";

import { useCallback, useEffect, useState } from "react";
import { adminField } from "@/lib/adminStyles";
import type { AdminVerdict, CrowdSourcedAdminOverview } from "@/lib/crowdSourced/admin";

// Admin panel for Crowd Sourced (docs/crowd-sourced-plan.md Phase 11): is it on, what it costs today, and what the AI
// judge has decided, newest first. Changing a verdict changes how that answer is judged from then on.

const NO_MATCH = "Doesn’t count";
const keyOf = (v: AdminVerdict): string => `${v.boardId}:${v.textHash}`;
const dollars = (micros: number): string => `$${(micros / 1_000_000).toFixed(2)}`;

const Fact = ({ label, value }: { label: string; value: string }) => (
  <div>
    <dt className="text-caption font-semibold text-slate-600">{label}</dt>
    <dd className="text-sm font-bold text-slate-900">{value}</dd>
  </div>
);

export const CrowdSourcedSection = () => {
  const [overview, setOverview] = useState<CrowdSourcedAdminOverview | null>(null);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const res = await fetch("/api/admin/crowd-sourced", { cache: "no-store" });
      const json = (await res.json()) as { ok: boolean; overview?: CrowdSourcedAdminOverview; error?: string };
      if (!json.ok || !json.overview) throw new Error(json.error);
      setOverview(json.overview);
      setError("");
    } catch (err) {
      setError((err instanceof Error && err.message) || "Couldn’t load.");
    }
  }, []);

  useEffect(() => {
    void Promise.resolve().then(load);
  }, [load]);

  const correct = async (verdict: AdminVerdict, answerId: string | null) => {
    setSaving(keyOf(verdict));
    setError("");
    try {
      const { boardId, boardHash, textHash } = verdict;
      const res = await fetch("/api/admin/crowd-sourced", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ boardId, boardHash, textHash, answerId }),
      });
      const json = (await res.json()) as { ok: boolean; error?: string };
      if (!json.ok) throw new Error(json.error);
      setOverview((now) => now && {
        ...now,
        verdicts: now.verdicts.map((v) => (keyOf(v) === keyOf(verdict) ? { ...v, answerId, corrected: true } : v)),
      });
    } catch (err) {
      setError((err instanceof Error && err.message) || "Couldn’t save.");
    } finally {
      setSaving(null);
    }
  };

  return (
    <section className="space-y-4 rounded-lg bg-white p-4">
      {error ? <p role="alert" className="text-sm font-semibold text-rose-700">{error}</p> : null}
      {!overview ? (
        error ? null : <p className="text-sm text-slate-600">Loading…</p>
      ) : (
        <>
          <dl className="grid grid-cols-2 gap-3 rounded-lg border border-slate-200 p-4 sm:grid-cols-3">
            <Fact label="Game" value={overview.enabled ? "On" : overview.rehearsal ? "Rehearsal" : "Off"} />
            <Fact label="AI judge" value={overview.aiOff ? "Off" : "On"} />
            <Fact label="AI today" value={`${dollars(overview.spentTodayMicros)} of ${dollars(overview.capMicros)}`} />
            <Fact label="Questions" value={String(overview.boards)} />
            <Fact label="Live games" value={String(overview.live)} />
            <Fact label="Games this week" value={String(overview.week)} />
          </dl>

          <h3 className="text-sm font-black text-slate-900">Verdicts</h3>
          {overview.verdicts.length === 0 ? <p className="text-sm text-slate-600">None yet.</p> : null}
          <ul className="space-y-2">
            {overview.verdicts.map((verdict) => (
              <li key={keyOf(verdict)} className="grid gap-2 rounded-lg border border-slate-200 p-3 sm:grid-cols-[1fr_16rem] sm:items-center">
                <div className="min-w-0">
                  <p className="text-caption text-slate-600">
                    {verdict.question}
                    {verdict.corrected ? " · Corrected" : ""}
                  </p>
                  <p className="break-words text-sm font-bold text-slate-900">{verdict.text}</p>
                </div>
                <select
                  aria-label={`Verdict for ${verdict.text}`}
                  className={adminField}
                  value={verdict.answerId ?? ""}
                  disabled={saving !== null}
                  onChange={(event) => void correct(verdict, event.target.value || null)}
                >
                  <option value="">{NO_MATCH}</option>
                  {(overview.answers[verdict.boardId] ?? []).map((answer) => (
                    <option key={answer.id} value={answer.id}>{answer.label}</option>
                  ))}
                </select>
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
};
