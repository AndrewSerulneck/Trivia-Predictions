"use client";

import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { AdminModalSheet } from "@/components/admin/AdminModalSheet";
import { postTopicStop } from "@/components/admin/sections/stopTopicClient";
import { adminField } from "@/lib/adminStyles";
import { getErrorMessage } from "@/lib/errors";
import { cleanTopic } from "@/lib/question-variety/topics.cjs";
import type { TopicMatch, TopicStopResult, TopicStopTarget } from "@/types/questionTopicStops";

// "Too much of this" (docs/question-topic-stop-plan.md Phase 3, D1 and D3): choose the topic, see which waiting
// questions it takes, Stop. Mount it only while open, so it starts empty each time.

const PREVIEW_DELAY_MS = 400;

/** The subject, then the answer unless it says the same or is only a number. */
const chipsFor = ({ subject, answer }: TopicStopTarget) => {
  const chips: string[] = [];
  const keys = new Set<string>();
  for (const value of [subject, answer]) {
    const topic = cleanTopic(value);
    if (!topic || keys.has(topic.key) || /^[\d ]+$/.test(topic.key)) continue;
    keys.add(topic.key);
    chips.push(topic.term);
  }
  return chips;
};

export const StopTopicSheet = ({ target, onClose, onStopped }: {
  target: TopicStopTarget;
  onClose: () => void;
  onStopped: (result: TopicStopResult) => void;
}) => {
  const [term, setTerm] = useState("");
  const [attempt, setAttempt] = useState(0); // each pick asks again, so a failed count can be retried
  const [preview, setPreview] = useState<{ term: string; questions: TopicMatch[] } | null>(null);
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  // One stop id per topic while the box is open: if the reply to Stop is lost, pressing it again is the same stop.
  const stopIds = useRef(new Map<string, string>());

  useEffect(() => {
    if (!cleanTopic(term)) return;
    let stale = false;
    const timer = window.setTimeout(() => {
      postTopicStop<{ questions: TopicMatch[] }>({ action: "preview", term, game: target.game, id: target.id })
        .then(({ questions }) => { if (!stale) setPreview({ term, questions }); })
        .catch((err) => { if (!stale) setError(getErrorMessage(err, "Try again.")); });
    }, PREVIEW_DELAY_MS);
    return () => {
      stale = true;
      window.clearTimeout(timer);
    };
  }, [term, attempt, target.game, target.id]);

  // Nothing is stopped before the count for this exact term is on screen.
  const ready = preview !== null && preview.term === term;
  const close = useCallback(() => { if (!busy) onClose(); }, [busy, onClose]);

  const stop = async (event: FormEvent) => {
    event.preventDefault();
    const key = cleanTopic(term)?.key;
    if (!ready || busy || !key) return;
    const stopId = stopIds.current.get(key) ?? crypto.randomUUID();
    stopIds.current.set(key, stopId);
    setBusy(true);
    setError("");
    try {
      onStopped(await postTopicStop<TopicStopResult>({ action: "stop", stopId, term, game: target.game, id: target.id }));
    } catch (err) {
      setError(getErrorMessage(err, "Try again."));
      setBusy(false);
    }
  };

  const pick = (value: string) => {
    setTerm(value);
    setAttempt((prev) => prev + 1);
    setError("");
  };
  const chips = chipsFor(target);
  return (
    <AdminModalSheet open onClose={close} titleId="stop-topic-title">
      <form className="space-y-3" onSubmit={(event) => void stop(event)}>
        <h3 id="stop-topic-title" className="text-base font-semibold text-slate-900">Stop writing about</h3>
        {chips.length ? (
          <div className="flex flex-wrap gap-2">
            {chips.map((chip) => (
              <button key={chip} type="button" aria-pressed={term === chip} disabled={busy} onClick={() => pick(chip)}
                className={`rounded-full px-3 py-1.5 text-sm font-medium ${term === chip ? "bg-slate-800 text-white" : "bg-slate-100 text-slate-700 hover:bg-slate-200"}`}>
                {chip}
              </button>
            ))}
          </div>
        ) : null}
        <input value={term} aria-label="Topic" maxLength={80} disabled={busy} className={adminField}
          onChange={(event) => pick(event.target.value)} />
        {ready ? (
          <div>
            <button type="button" aria-expanded={open} disabled={preview.questions.length === 0} onClick={() => setOpen((prev) => !prev)}
              className="text-sm font-semibold text-indigo-700 underline disabled:text-slate-500 disabled:no-underline">
              {preview.questions.length.toLocaleString()} waiting
            </button>
            {open ? (
              <ul className="mt-2 max-h-60 space-y-2 overflow-y-auto">
                {preview.questions.map((match) => (
                  <li key={`${match.game}-${match.id}`} className="text-footnote text-slate-700">
                    {match.question} <span className="text-slate-500">· {match.game === "live" ? "Live" : "Speed"}</span>
                  </li>
                ))}
              </ul>
            ) : null}
          </div>
        ) : null}
        {error ? <p className="text-sm text-red-700" role="alert">{error}</p> : null}
        <div className="flex justify-end gap-2">
          <button type="button" disabled={busy} onClick={onClose}
            className="rounded-lg bg-slate-100 px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-200 disabled:opacity-50">Cancel</button>
          <button type="submit" disabled={!ready || busy}
            className="rounded-lg bg-rose-600 px-3 py-2 text-sm font-semibold text-white hover:bg-rose-700 disabled:opacity-50">
            {busy ? "Stopping…" : "Stop"}
          </button>
        </div>
      </form>
    </AdminModalSheet>
  );
};
