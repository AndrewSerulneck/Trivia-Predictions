"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { GitPullRequest } from "lucide-react";
import { STOP_TOPIC_LABEL, useTopicChange } from "@/components/admin/sections/stopTopicClient";
import { adminField, adminLabel } from "@/lib/adminStyles";
import { getErrorMessage } from "@/lib/errors";
import { SPEED_FLAG_LABELS } from "@/lib/questionReviewLabels";
import { TRIVIA_CATEGORIES } from "@/lib/triviaCategories";
import type { QuickReviewItem, QuickReviewKeepOutcome } from "@/types/speedTriviaQuickReview";

// Question Review, Speed list (docs/admin-simplification-plan.md Phase 8, D4). The same queue as Speed Quick Review
// (RPC speed_trivia_review_queue, view "waiting"); Keep and Reject go through the same RPCs (speed_trivia_quick_keep /
// speed_trivia_quick_reject), which hold the repeat and admission checks. Never a plain status update.
import type { TopicChange, TopicStopTarget } from "@/types/questionTopicStops";

const ENDPOINT = "/api/admin/trivia/quick-review";
const PAGE_SIZE = 50; // QUICK_REVIEW_PAGE_LIMIT on the server
const BATCH = 200; // QUICK_REVIEW_BATCH_LIMIT on the server (server-only, so not imported)

type Draft = { id: string; question: string; options: string[]; correctAnswer: number };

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

export const SpeedReviewList = ({ onTotal, onBusy, onStopTopic, topicChange }: ListProps) => {
  const [category, setCategory] = useState("");
  const [items, setItems] = useState<QuickReviewItem[]>([]);
  const [total, setTotal] = useState(0);
  const [more, setMore] = useState(false);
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

  const fetchPage = useCallback(async (after: QuickReviewItem | null) => {
    const params = new URLSearchParams({ source: "all", sort: "best", view: "waiting" });
    if (category) params.set("category", category);
    if (after) {
      params.set("afterId", after.id);
      params.set("afterCreated", after.createdAt);
      params.set("afterScore", String(after.audience?.score ?? 0));
    }
    const response = await fetch(`${ENDPOINT}?${params.toString()}`, { cache: "no-store" });
    const payload = (await response.json().catch(() => ({}))) as { ok?: boolean; total?: number; items?: QuickReviewItem[]; error?: string };
    if (!response.ok || !payload.ok) throw new Error(payload.error ?? "Couldn't load questions.");
    return { total: payload.total ?? 0, items: payload.items ?? [] };
  }, [category]);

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
      const page = await fetchPage(null);
      if (mine !== seq.current) return;
      setItems(page.items);
      setDraft((prev) => (prev && page.items.some((item) => item.id === prev.id) ? prev : null));
      setTotal(page.total);
      setMore(page.items.length >= PAGE_SIZE);
      if (!category) onTotal(page.total);
    } catch (err) {
      if (mine === seq.current) setError(getErrorMessage(err, "Couldn't load questions."));
    } finally {
      if (mine === seq.current) setLoading(false);
    }
  }, [fetchPage, category, onTotal]);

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

  const loadMore = useCallback(async () => {
    const last = items[items.length - 1];
    if (!last || busy || loading) return;
    const mine = seq.current;
    setBusy(true);
    setError("");
    try {
      const page = await fetchPage(last);
      if (mine !== seq.current) return;
      setItems((prev) => {
        const seen = new Set(prev.map((item) => item.id));
        return [...prev, ...page.items.filter((item) => !seen.has(item.id))];
      });
      setMore(page.items.length >= PAGE_SIZE);
    } catch (err) {
      setError(getErrorMessage(err, "Couldn't load questions."));
    } finally {
      setBusy(false);
    }
  }, [items, busy, loading, fetchPage]);

  const selectedItems = useMemo(() => items.filter((item) => selected[item.id]), [items, selected]);
  const allSelected = items.length > 0 && selectedItems.length === items.length;

  const removeRows = useCallback((ids: string[]) => {
    if (ids.length === 0) return;
    const gone = new Set(ids);
    setItems((prev) => prev.filter((item) => !gone.has(item.id)));
    setSelected((prev) => Object.fromEntries(Object.entries(prev).filter(([id]) => !gone.has(id))));
    const next = Math.max(0, total - ids.length);
    setTotal(next);
    if (!category) onTotal(next);
  }, [total, category, onTotal]);

  const keep = useCallback(async (rows: QuickReviewItem[]) => {
    if (rows.length === 0 || busy || loading || draft) return;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const results: { id: string; outcome: QuickReviewKeepOutcome }[] = [];
      try {
        for (let at = 0; at < rows.length; at += BATCH) {
          const reply = await postJson<{ rows: { id: string; outcome: QuickReviewKeepOutcome }[] }>({
            action: "keep", rows: rows.slice(at, at + BATCH).map(({ id, contentHash }) => ({ id, contentHash })),
          });
          results.push(...reply.rows);
        }
      } catch (err) {
        // Stop at the first error; what was already decided leaves the list.
        removeRows(results.filter((row) => ["approved", "queued", "not_pending"].includes(row.outcome)).map((row) => row.id));
        throw err;
      }
      const result = { rows: results };
      const count = (outcome: QuickReviewKeepOutcome) => result.rows.filter((row) => row.outcome === outcome).length;
      // approved / queued are decided; not_pending was decided elsewhere. subject_full / untagged / changed stay waiting.
      removeRows(result.rows.filter((row) => ["approved", "queued", "not_pending"].includes(row.outcome)).map((row) => row.id));
      const parts = [`Kept ${(count("approved") + count("queued")).toLocaleString()}.`];
      if (count("queued")) parts.push(`${count("queued").toLocaleString()} approved after the repeat check.`);
      if (count("subject_full")) parts.push(`${count("subject_full").toLocaleString()} subject full.`);
      if (count("untagged")) parts.push(`${count("untagged").toLocaleString()} couldn't tag.`);
      if (count("not_pending")) parts.push(`${count("not_pending").toLocaleString()} already decided.`);
      setNotice(parts.join(" "));
      if (count("changed")) {
        await reload();
        setError("Some changed since they loaded. Check them and keep again.");
      }
    } catch (err) {
      setError(getErrorMessage(err, "Keep failed."));
    } finally {
      setBusy(false);
    }
  }, [busy, loading, draft, removeRows, reload]);

  const reject = useCallback(async (rows: QuickReviewItem[]) => {
    if (rows.length === 0 || busy || loading || draft) return;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const ids = rows.map((row) => row.id);
      const rejected: string[] = [];
      try {
        for (let at = 0; at < ids.length; at += BATCH) {
          const reply = await postJson<{ rejected: string[] }>({ action: "reject", ids: ids.slice(at, at + BATCH), reason: "quality" });
          rejected.push(...reply.rejected);
        }
      } catch (err) {
        removeRows(rejected);
        throw err;
      }
      removeRows(ids);
      setNotice(rejected.length === ids.length ? `Rejected ${rejected.length.toLocaleString()}.`
        : `Rejected ${rejected.length.toLocaleString()}. ${(ids.length - rejected.length).toLocaleString()} already decided.`);
    } catch (err) {
      setError(getErrorMessage(err, "Reject failed."));
    } finally {
      setBusy(false);
    }
  }, [busy, loading, draft, removeRows]);

  const saveEdit = useCallback(async () => {
    if (!draft) return;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const response = await fetch(`/api/admin/trivia/questions/${encodeURIComponent(draft.id)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ question: draft.question.trim(), options: draft.options.map((option) => option.trim()), correctAnswer: draft.correctAnswer }),
      });
      const payload = (await response.json().catch(() => ({}))) as { ok?: boolean; error?: string };
      if (!response.ok || !payload.ok) throw new Error(payload.error ?? "Save failed.");
      setBusy(false);
      // The edit changed the content hash; reload so Keep acts on what is shown.
      await reload();
      setNotice("Saved.");
    } catch (err) {
      setError(getErrorMessage(err, "Save failed."));
    } finally {
      setBusy(false);
    }
  }, [draft, reload]);

  // Approved Speed questions go to the canonical export through a PR (CLAUDE.md: Admin Review PR flow).
  const exportJson = useCallback(async () => {
    setBusy(true);
    setError("");
    setNotice("");
    setPrUrl("");
    try {
      const response = await fetch("/api/admin/trivia/questions/export-speed-json", { method: "POST", headers: { "Content-Type": "application/json" } });
      const payload = (await response.json().catch(() => ({}))) as { ok?: boolean; prUrl?: string; alreadyUpToDate?: boolean; totalQuestions?: number; error?: string };
      if (!response.ok || !payload.ok) throw new Error(payload.error ?? "Export failed.");
      if (payload.alreadyUpToDate) {
        setNotice("Up to date.");
        return;
      }
      setPrUrl(payload.prUrl ?? "");
      setNotice(`Export PR: ${(payload.totalQuestions ?? 0).toLocaleString()} questions.`);
    } catch (err) {
      setError(getErrorMessage(err, "Export failed."));
    } finally {
      setBusy(false);
    }
  }, []);

  const locked = busy || loading || Boolean(draft);
  const button = "rounded-lg px-3 py-1.5 text-sm font-semibold disabled:opacity-50";
  const small = "rounded-lg px-2.5 py-1 text-xs font-semibold disabled:opacity-50";

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end gap-2">
        <div className="min-w-48">
          <label className={adminLabel} htmlFor="speed-review-category">Category</label>
          <select id="speed-review-category" className={adminField} value={category} disabled={locked} onChange={(event) => setCategory(event.target.value)}>
            <option value="">All Categories</option>
            {TRIVIA_CATEGORIES.map((entry) => <option key={entry.dbValue} value={entry.dbValue}>{entry.label}</option>)}
          </select>
        </div>
        <button type="button" disabled={locked || selectedItems.length === 0} onClick={() => void keep(selectedItems)}
          className={`${button} bg-emerald-600 text-white hover:bg-emerald-700`}>
          Keep selected{selectedItems.length ? ` (${selectedItems.length})` : ""}
        </button>
        <button type="button" disabled={locked || selectedItems.length === 0} onClick={() => void reject(selectedItems)}
          className={`${button} bg-rose-600 text-white hover:bg-rose-700`}>
          Reject selected{selectedItems.length ? ` (${selectedItems.length})` : ""}
        </button>
        <button type="button" disabled={locked} onClick={() => void exportJson()}
          className={`${button} ml-auto inline-flex items-center gap-2 bg-slate-800 text-white hover:bg-slate-900`}>
          <GitPullRequest className="h-4 w-4" aria-hidden="true" />
          Export PR
        </button>
      </div>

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
              <th className="px-4 py-3">Options</th>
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
                <tr key={item.id} className="border-b border-slate-100 align-top last:border-b-0" data-testid={`speed-row-${item.id}`}>
                  <td className="px-4 py-3">
                    <input type="checkbox" aria-label={`Select ${item.question}`} disabled={locked} checked={Boolean(selected[item.id])}
                      onChange={() => setSelected((prev) => ({ ...prev, [item.id]: !prev[item.id] }))} />
                  </td>
                  <td className="px-4 py-3">
                    {editing && draft ? (
                      <textarea value={draft.question} rows={2} aria-label="Question" className={`${adminField} min-w-64`}
                        onChange={(event) => setDraft((prev) => (prev ? { ...prev, question: event.target.value } : prev))} />
                    ) : (
                      <p className="font-medium text-slate-900">{item.question}</p>
                    )}
                    <p className="mt-1 text-xs text-slate-500">
                      {item.category ?? "—"}{item.audience ? ` · Score ${item.audience.score}` : ""}
                    </p>
                    {item.match ? <p className="mt-1 text-xs text-slate-700">Repeats: {item.match.question} ({item.match.answer})</p> : null}
                    {item.note && !item.match ? <p className="mt-1 text-xs text-amber-700">{item.note}</p> : null}
                    {item.audience && item.audience.flags.length > 0 ? (
                      <p className="mt-1 text-xs text-slate-500">{item.audience.flags.map((flag) => SPEED_FLAG_LABELS[flag] ?? flag).join(" · ")}</p>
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
                  <td className="px-4 py-3">
                    {editing && draft ? (
                      <div className="min-w-48 space-y-1">
                        {draft.options.map((option, index) => (
                          <div key={index} className="flex items-center gap-2">
                            <input type="radio" name={`correct-${item.id}`} checked={draft.correctAnswer === index} aria-label={`Option ${index + 1} correct`}
                              onChange={() => setDraft((prev) => (prev ? { ...prev, correctAnswer: index } : prev))} />
                            <input value={option} aria-label={`Option ${index + 1}`} className={adminField}
                              onChange={(event) => setDraft((prev) => {
                                if (!prev) return prev;
                                const options = [...prev.options];
                                options[index] = event.target.value;
                                return { ...prev, options };
                              })} />
                          </div>
                        ))}
                      </div>
                    ) : (
                      <div className="space-y-0.5">
                        {item.options.map((option, index) => (
                          <p key={index} className={index === item.correctAnswer ? "font-semibold text-emerald-700" : "text-slate-600"}>
                            {index === item.correctAnswer ? "✓ " : ""}{option}
                          </p>
                        ))}
                      </div>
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
                          <button type="button" disabled={locked} onClick={() => void keep([item])} className={`${small} bg-emerald-600 text-white hover:bg-emerald-700`}>Keep</button>
                          <button type="button" disabled={locked} onClick={() => void reject([item])} className={`${small} bg-rose-600 text-white hover:bg-rose-700`}>Reject</button>
                          <button type="button" disabled={locked}
                            onClick={() => { setNotice(""); setError(""); setDraft({ id: item.id, question: item.question, options: [...item.options], correctAnswer: item.correctAnswer }); }}
                            className={`${small} bg-slate-100 text-slate-700 hover:bg-slate-200`}>Edit</button>
                          {onStopTopic ? (
                            <button type="button" disabled={locked} className={`${small} whitespace-nowrap bg-slate-100 text-slate-700 hover:bg-slate-200`}
                              onClick={() => onStopTopic({ game: "speed", id: item.id, subject: item.subject ?? null, answer: item.options[item.correctAnswer] ?? "" })}>{STOP_TOPIC_LABEL}</button>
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
      {!loading && more ? (
        <button type="button" disabled={locked} onClick={() => void loadMore()} className={`${button} bg-slate-100 text-slate-700 hover:bg-slate-200`}>
          More ({Math.max(0, total - items.length).toLocaleString()})
        </button>
      ) : null}
    </div>
  );
};
