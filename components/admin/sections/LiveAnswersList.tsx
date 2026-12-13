"use client";

import { useCallback, useEffect, useState } from "react";
import { getErrorMessage } from "@/lib/errors";
import type { AnswerDisagreement } from "@/types/liveTriviaReview";

// Question Review → Answers (docs/admin-simplification-plan.md Phase 13 step 3, D14): Live answers the two AI checks
// disagree on. Usually empty. Accept joins the key at the next Publish; Reject keeps it marked wrong.

const ENDPOINT = "/api/admin/trivia/live-answers";

const keyOf = (item: AnswerDisagreement) => `${item.questionSlug}\n${item.keyHash}\n${item.normalizedAnswer}\n${item.promptVersion}`;

type Props = { onTotal: (total: number) => void; onError: (message: string | null) => void };

export const LiveAnswersList = ({ onTotal, onError }: Props) => {
  const [items, setItems] = useState<AnswerDisagreement[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  // A failed decision reloads the list (F-D6, CR-D.3): what is still waiting may have changed elsewhere.
  const [reload, setReload] = useState(0);

  useEffect(() => {
    let live = true;
    (async () => {
      try {
        const response = await fetch(ENDPOINT, { cache: "no-store" });
        const payload = (await response.json().catch(() => ({}))) as { ok?: boolean; error?: string; items?: AnswerDisagreement[] };
        if (!response.ok || !payload.ok) throw new Error(payload.error ?? "Couldn't load answers.");
        if (!live) return;
        setItems(payload.items ?? []);
        onTotal((payload.items ?? []).length);
        onError(null);
      } catch (err) {
        if (!live) return;
        const message = getErrorMessage(err, "Couldn't load answers.");
        setError(message);
        onError(message);
      } finally {
        if (live) setLoading(false);
      }
    })();
    return () => { live = false; };
  }, [onTotal, onError, reload]);

  const decide = useCallback(async (item: AnswerDisagreement, action: "accept" | "reject") => {
    if (busy) return;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const { questionSlug, keyHash, normalizedAnswer, promptVersion } = item;
      const response = await fetch(ENDPOINT, {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, key: { questionSlug, keyHash, normalizedAnswer, promptVersion } }),
      });
      const payload = (await response.json().catch(() => ({}))) as { ok?: boolean; error?: string };
      if (!response.ok || !payload.ok) throw new Error(payload.error ?? "Save failed.");
      const next = items.filter((other) => keyOf(other) !== keyOf(item));
      setItems(next);
      onTotal(next.length);
      setNotice("Saved.");
    } catch (err) {
      setError(getErrorMessage(err, "Save failed."));
      setReload((prev) => prev + 1);
    } finally {
      setBusy(false);
    }
  }, [busy, items, onTotal]);

  const small = "rounded-lg px-2.5 py-1 text-xs font-semibold disabled:opacity-50";

  return (
    <div className="space-y-4">
      {error ? <div className="rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">{error}</div> : null}
      {notice ? <p className="text-sm text-slate-600" role="status">{notice}</p> : null}
      <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-sm">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-slate-200 bg-slate-50 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
              <th className="px-4 py-3">Question</th>
              <th className="px-4 py-3">Typed</th>
              <th className="px-4 py-3" />
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr><td colSpan={3} className="px-4 py-12 text-center text-slate-400">Loading…</td></tr>
            ) : items.length === 0 ? (
              <tr><td colSpan={3} className="px-4 py-12 text-center text-slate-500">Nothing waiting.</td></tr>
            ) : items.map((item) => (
              <tr key={keyOf(item)} className="border-b border-slate-100 align-top last:border-b-0" data-testid={`answer-row-${item.questionSlug}`}>
                <td className="px-4 py-3">
                  <p className="font-medium text-slate-900">{item.question || item.questionSlug}</p>
                  <p className="mt-1 font-semibold text-emerald-700">{item.answer}</p>
                </td>
                <td className="px-4 py-3 font-semibold text-slate-900">{item.normalizedAnswer}</td>
                <td className="px-4 py-3">
                  <div className="flex justify-end gap-1.5">
                    <button type="button" disabled={busy} onClick={() => void decide(item, "accept")} className={`${small} bg-emerald-600 text-white hover:bg-emerald-700`}>Accept</button>
                    <button type="button" disabled={busy} onClick={() => void decide(item, "reject")} className={`${small} bg-rose-600 text-white hover:bg-rose-700`}>Reject</button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};
