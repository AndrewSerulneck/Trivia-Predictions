"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { STOP_TOPIC_LABEL, useTopicChange } from "@/components/admin/sections/stopTopicClient";
import { adminField, adminLabel } from "@/lib/adminStyles";
import { getErrorMessage } from "@/lib/errors";
import { LIVE_FLAG_LABELS } from "@/lib/questionReviewLabels";
import type { LivePublishResult, LiveReviewItem, LiveReviewPage } from "@/types/liveTriviaReview";

// Question Review, Live list (docs/admin-simplification-plan.md Phase 8, D4). The same queue as Live Quick Review
// (question_candidates, game 'live', pending_review; readLiveReviewQueue): Keep / Reject / Edit per row or for the
// selected rows, and Publish (publishLive) of what is kept. D12: nothing here keeps a question without Andrew's click.
import type { TopicChange, TopicStopTarget } from "@/types/questionTopicStops";

const ENDPOINT = "/api/admin/trivia/live-review";

type Draft = { id: string; answer: string; acceptable: string };

const postJson = async <T,>(body: unknown): Promise<T> => {
  const response = await fetch(ENDPOINT, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  const payload = (await response.json().catch(() => ({}))) as T & { ok?: boolean; error?: string };
  if (!response.ok || !payload.ok) throw new Error(payload.error ?? "Try again.");
  return payload;
};

type ListProps = {
  onTotal: (total: number) => void;
  onBusy?: (busy: boolean) => void;
  onStopTopic?: (target: TopicStopTarget) => void;
  topicChange?: TopicChange | null;
};

export const LiveReviewList = ({ onTotal, onBusy, onStopTopic, topicChange }: ListProps) => {
  const [category, setCategory] = useState("");
  const [categories, setCategories] = useState<string[]>([]);
  const [items, setItems] = useState<LiveReviewItem[]>([]);
  const [total, setTotal] = useState(0);
  const [kept, setKept] = useState(0);
  const [waiting, setWaiting] = useState<LiveReviewPage["waiting"]>({ waiting: 0, prUrl: "" });
  const [selected, setSelected] = useState<Record<string, boolean>>({});
  const [draft, setDraft] = useState<Draft | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [prUrl, setPrUrl] = useState("");
  const [whyOpen, setWhyOpen] = useState<Record<string, boolean>>({});
  const seq = useRef(0);

  useEffect(() => {
    onBusy?.(busy);
  }, [busy, onBusy]);

  const reload = useCallback(async (quiet = false) => {
    const mine = ++seq.current;
    if (!quiet) {
      setLoading(true);
      setError("");
      setDraft(null);
      setSelected({});
      setItems([]);
    }
    try {
      const params = new URLSearchParams();
      if (category) params.set("category", category);
      const response = await fetch(`${ENDPOINT}?${params.toString()}`, { cache: "no-store" });
      const payload = (await response.json().catch(() => ({}))) as Partial<LiveReviewPage> & { ok?: boolean; error?: string };
      if (!response.ok || !payload.ok) throw new Error(payload.error ?? "Couldn't load questions.");
      if (mine !== seq.current) return;
      const loaded = payload.items ?? [];
      setItems(loaded);
      setDraft((prev) => (prev && loaded.some((item) => item.id === prev.id) ? prev : null));
      setTotal(payload.total ?? loaded.length);
      setKept(payload.kept ?? 0);
      setWaiting(payload.waiting ?? { waiting: 0, prUrl: "" });
      if (payload.categories) setCategories(payload.categories);
      if (!category) onTotal(payload.total ?? loaded.length);
    } catch (err) {
      if (mine === seq.current) setError(getErrorMessage(err, "Couldn't load questions."));
    } finally {
      if (mine === seq.current) setLoading(false);
    }
  }, [category, onTotal]);

  useEffect(() => {
    void reload();
  }, [reload]);

  // A stop (or its Undo) changed the queue: drop what was rejected at once, then reread without blanking the table.
  useTopicChange(topicChange, ({ rejected }) => {
    const gone = new Set(rejected);
    setItems((prev) => prev.filter((item) => !gone.has(item.id)));
    setSelected((prev) => Object.fromEntries(Object.entries(prev).filter(([id]) => !gone.has(id))));
    setDraft((prev) => (prev && gone.has(prev.id) ? null : prev));
    void reload(true);
  });

  // The page holds the best 200; when they are all decided and more wait, load the next best.
  useEffect(() => {
    if (!loading && !busy && !error && items.length === 0 && total > 0) void reload();
  }, [loading, busy, error, items.length, total, reload]);

  const selectedIds = useMemo(() => items.filter((item) => selected[item.id]).map((item) => item.id), [items, selected]);
  const allSelected = items.length > 0 && selectedIds.length === items.length;

  const decide = useCallback(async (ids: string[], decision: "keep" | "reject") => {
    if (ids.length === 0 || busy || loading || draft) return;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const { decidedIds } = await postJson<{ decidedIds: string[] }>({ action: decision, ids });
      const gone = new Set(ids);
      const decided = decidedIds.length;
      setItems((prev) => prev.filter((item) => !gone.has(item.id)));
      setSelected((prev) => Object.fromEntries(Object.entries(prev).filter(([id]) => !gone.has(id))));
      const next = Math.max(0, total - ids.length);
      setTotal(next);
      if (!category) onTotal(next);
      if (decision === "keep") setKept((prev) => prev + decided);
      const label = decision === "keep" ? "Kept" : "Rejected";
      setNotice(decided === ids.length ? `${label} ${decided.toLocaleString()}.`
        : `${label} ${decided.toLocaleString()}. ${(ids.length - decided).toLocaleString()} already decided.`);
    } catch (err) {
      setError(getErrorMessage(err, decision === "keep" ? "Keep failed." : "Reject failed."));
    } finally {
      setBusy(false);
    }
  }, [busy, loading, draft, total, category, onTotal]);

  const saveEdit = useCallback(async () => {
    if (!draft) return;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const acceptableAnswers = draft.acceptable.split("\n").map((line) => line.trim()).filter(Boolean);
      const saved = await postJson<{ answer: string; acceptableAnswers: string[] }>({ action: "edit", id: draft.id, answer: draft.answer, acceptableAnswers });
      setItems((prev) => prev.map((item) => (item.id === draft.id ? { ...item, answer: saved.answer, acceptableAnswers: saved.acceptableAnswers, edited: true } : item)));
      setDraft(null);
      setNotice("Saved.");
    } catch (err) {
      setError(getErrorMessage(err, "Save failed."));
    } finally {
      setBusy(false);
    }
  }, [draft]);

  const publish = useCallback(async () => {
    if (busy || loading || draft || kept === 0) return;
    if (!window.confirm(`Publish ${kept.toLocaleString()} to Live Trivia?`)) return;
    setBusy(true);
    setError("");
    setNotice("");
    setPrUrl("");
    try {
      const result = await postJson<LivePublishResult>({ action: "publish" });
      setPrUrl(result.prUrl);
      const count = result.published + result.already;
      setNotice(!result.waiting ? `Published ${count.toLocaleString()}.`
        : result.published ? "Waiting on GitHub." : "A Publish PR is waiting on GitHub.");
      if (result.refused) setError(`${result.refused.toLocaleString()} couldn't be published.`);
      await reload();
    } catch (err) {
      setError(getErrorMessage(err, "Publish failed."));
    } finally {
      setBusy(false);
    }
  }, [busy, loading, draft, kept, reload]);

  const locked = busy || loading || Boolean(draft);
  const button = "rounded-lg px-3 py-1.5 text-sm font-semibold disabled:opacity-50";
  const small = "rounded-lg px-2.5 py-1 text-xs font-semibold disabled:opacity-50";

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end gap-2">
        <div className="min-w-48">
          <label className={adminLabel} htmlFor="live-review-category">Category</label>
          <select id="live-review-category" className={adminField} value={category} disabled={locked} onChange={(event) => setCategory(event.target.value)}>
            <option value="">All Categories</option>
            {categories.map((name) => <option key={name} value={name}>{name}</option>)}
          </select>
        </div>
        <button type="button" disabled={locked || selectedIds.length === 0} onClick={() => void decide(selectedIds, "keep")}
          className={`${button} bg-emerald-600 text-white hover:bg-emerald-700`}>
          Keep selected{selectedIds.length ? ` (${selectedIds.length})` : ""}
        </button>
        <button type="button" disabled={locked || selectedIds.length === 0} onClick={() => void decide(selectedIds, "reject")}
          className={`${button} bg-rose-600 text-white hover:bg-rose-700`}>
          Reject selected{selectedIds.length ? ` (${selectedIds.length})` : ""}
        </button>
        <button type="button" disabled={locked || kept === 0} onClick={() => void publish()}
          className={`${button} ml-auto bg-indigo-600 text-white hover:bg-indigo-700`}>
          Publish ({kept.toLocaleString()})
        </button>
      </div>

      {!loading && waiting.waiting > 0 ? (
        <p className="text-sm text-amber-700" data-testid="live-list-waiting">
          {waiting.waiting.toLocaleString()} waiting on GitHub
          {waiting.prUrl ? <a href={waiting.prUrl} target="_blank" rel="noreferrer" className="ml-2 font-semibold underline">PR</a> : null}
        </p>
      ) : null}
      {error ? <div className="rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">{error}</div> : null}
      {notice ? (
        <p className="text-sm text-slate-600" role="status">
          {notice}
          {prUrl ? <a href={prUrl} target="_blank" rel="noreferrer" className="ml-2 font-semibold underline">PR</a> : null}
        </p>
      ) : null}

      <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-sm">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-slate-200 bg-slate-50 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
              <th className="px-4 py-3">
                <input type="checkbox" aria-label="Select all" disabled={locked || items.length === 0} checked={allSelected}
                  onChange={() => setSelected(allSelected ? {} : Object.fromEntries(items.map((item) => [item.id, true])))} />
              </th>
              <th className="px-4 py-3">Question</th>
              <th className="px-4 py-3">Answer</th>
              <th className="px-4 py-3" />
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr><td colSpan={4} className="px-4 py-12 text-center text-slate-400">Loading…</td></tr>
            ) : items.length === 0 ? (
              <tr><td colSpan={4} className="px-4 py-12 text-center text-slate-500">Nothing waiting.</td></tr>
            ) : items.map((item) => {
              const editing = draft?.id === item.id;
              return (
                <tr key={item.id} className="border-b border-slate-100 align-top last:border-b-0" data-testid={`live-row-${item.id}`}>
                  <td className="px-4 py-3">
                    <input type="checkbox" aria-label={`Select ${item.question}`} disabled={locked} checked={Boolean(selected[item.id])}
                      onChange={() => setSelected((prev) => ({ ...prev, [item.id]: !prev[item.id] }))} />
                  </td>
                  <td className="px-4 py-3">
                    <p className="font-medium text-slate-900">{item.question}</p>
                    <p className="mt-1 text-xs text-slate-500">
                      {item.category}{item.audience ? ` · Score ${item.audience.score}` : ""}
                    </p>
                    {item.possibleRepeat ? (
                      <p className="mt-1 text-xs text-amber-700">Possible repeat of: {item.possibleRepeat.question} ({item.possibleRepeat.answer})</p>
                    ) : null}
                    {item.fromSpeed ? <p className="mt-1 text-xs text-slate-500">From Speed: {item.fromSpeed.question} ({item.fromSpeed.answer})</p> : null}
                    {item.overStarCap ? <p className="mt-1 text-xs text-amber-700">Over star cap</p> : null}
                    {item.keyNote ? <p className="mt-1 text-xs text-amber-700">{item.keyNote}</p> : null}
                    {item.audience && item.audience.flags.length > 0 ? (
                      <p className="mt-1 text-xs text-slate-500">{item.audience.flags.map((flag) => LIVE_FLAG_LABELS[flag] ?? flag).join(" · ")}</p>
                    ) : null}
                    {item.sourceUrl || item.whyTrue ? (
                      <div className="mt-1 flex flex-wrap items-center gap-3">
                        {item.sourceUrl ? (
                          <a href={item.sourceUrl} target="_blank" rel="noopener noreferrer nofollow" className="text-xs font-semibold text-indigo-700 underline">Source</a>
                        ) : null}
                        {item.whyTrue ? (
                          <button type="button" aria-expanded={Boolean(whyOpen[item.id])} className="text-xs font-semibold text-indigo-700 underline"
                            onClick={() => setWhyOpen((prev) => ({ ...prev, [item.id]: !prev[item.id] }))}>Why</button>
                        ) : null}
                      </div>
                    ) : null}
                    {item.whyTrue && whyOpen[item.id] ? <p className="mt-1 text-xs text-slate-600">{item.whyTrue}</p> : null}
                  </td>
                  <td className="px-4 py-3 text-slate-700">
                    {editing && draft ? (
                      <div className="min-w-48 space-y-2">
                        <input value={draft.answer} aria-label="Answer" className={adminField}
                          onChange={(event) => setDraft((prev) => (prev ? { ...prev, answer: event.target.value } : prev))} />
                        <textarea value={draft.acceptable} rows={3} aria-label="Also accept (one per line)" placeholder="Also accept (one per line)" className={adminField}
                          onChange={(event) => setDraft((prev) => (prev ? { ...prev, acceptable: event.target.value } : prev))} />
                      </div>
                    ) : (
                      <>
                        <p className="font-semibold text-emerald-700">{item.answer}</p>
                        {item.acceptableAnswers.length ? <p className="mt-1 text-xs text-slate-500">Also accept: {item.acceptableAnswers.join(" · ")}</p> : null}
                      </>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex min-w-40 flex-wrap justify-end gap-1.5">
                      {editing ? (
                        <>
                          <button type="button" disabled={busy} onClick={() => void saveEdit()} className={`${small} bg-indigo-600 text-white hover:bg-indigo-700`}>Save</button>
                          <button type="button" disabled={busy} onClick={() => setDraft(null)} className={`${small} bg-slate-100 text-slate-700 hover:bg-slate-200`}>Cancel</button>
                        </>
                      ) : (
                        <>
                          <button type="button" disabled={locked} onClick={() => void decide([item.id], "keep")} className={`${small} bg-emerald-600 text-white hover:bg-emerald-700`}>Keep</button>
                          <button type="button" disabled={locked} onClick={() => void decide([item.id], "reject")} className={`${small} bg-rose-600 text-white hover:bg-rose-700`}>Reject</button>
                          <button type="button" disabled={locked}
                            onClick={() => { setNotice(""); setError(""); setDraft({ id: item.id, answer: item.answer, acceptable: item.acceptableAnswers.join("\n") }); }}
                            className={`${small} bg-slate-100 text-slate-700 hover:bg-slate-200`}>Edit</button>
                          {onStopTopic ? (
                            <button type="button" disabled={locked} className={`${small} whitespace-nowrap bg-slate-100 text-slate-700 hover:bg-slate-200`}
                              onClick={() => onStopTopic({ game: "live", id: item.id, subject: item.subject ?? null, answer: item.answer })}>{STOP_TOPIC_LABEL}</button>
                          ) : null}
                        </>
                      )}
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {!loading && total > items.length ? (
        <p className="text-sm text-slate-500">Showing {items.length.toLocaleString()} of {total.toLocaleString()}.</p>
      ) : null}
    </div>
  );
};
