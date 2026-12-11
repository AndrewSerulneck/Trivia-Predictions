"use client";

import { type FormEvent, useCallback, useEffect, useRef, useState } from "react";
import { adminField } from "@/lib/adminStyles";
import { SURVEY_RULES } from "@/lib/crowdSourced/survey/rules";
import type {
  SurveyAdminQuestion, SurveyQuestionList, SurveyQuestionSaved,
} from "@/lib/crowdSourced/survey/adminTypes";

// The survey's questions: add, reword, switch on or off, delete (docs/crowd-survey-question-admin-plan.md Phase 4,
// D110–D115). Everything goes through /api/admin/crowd-survey/questions, which holds the rules.

const API = "/api/admin/crowd-survey/questions";

const button = "min-h-[44px] rounded-lg border border-slate-300 bg-white px-3 text-sm font-semibold text-slate-800 disabled:opacity-50";
const primary = "min-h-[44px] rounded-lg bg-indigo-600 px-4 text-sm font-semibold text-white disabled:opacity-50";
const head = "px-2 py-1 text-left text-caption font-semibold text-slate-600";
const cell = "px-2 py-1 text-sm text-slate-900";
const label = "text-caption font-semibold text-slate-600";
const COLUMNS = ["Id", "Question", "Topic", "Style", "Tranche", "Answers", "On/Off", ""];

interface Query {
  tranche: number | null;
  search: string;
  page: number;
}

interface Draft {
  question: string;
  topic: string;
  style: SurveyAdminQuestion["style"];
  tranche: string;
}

interface Reply {
  ok?: boolean;
  error?: string;
  problems?: string[];
}

const call = async <T,>(url: string, init?: RequestInit): Promise<T> => {
  const res = await fetch(url, { cache: "no-store", ...init });
  const json = (await res.json()) as T & Reply;
  if (json.ok !== true) {
    const problems = json.problems?.map((p) => `${p.charAt(0).toUpperCase()}${p.slice(1)}.`).join(" ");
    throw new Error(problems || json.error || "");
  }
  return json;
};

const send = <T,>(method: "POST" | "PATCH" | "DELETE", body: unknown): Promise<T> =>
  call<T>(API, { method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });

const fetchList = (query: Query): Promise<SurveyQuestionList> => {
  const params = new URLSearchParams({ page: String(query.page) });
  if (query.tranche !== null) params.set("tranche", String(query.tranche));
  if (query.search) params.set("search", query.search);
  return call<SurveyQuestionList>(`${API}?${params}`);
};

const fieldsOf = (draft: Draft) => ({
  question: draft.question,
  topic: draft.topic,
  style: draft.style,
  tranche: Number(draft.tranche),
});

const QuestionForm = ({ name, draft, topics, busy, onChange, onSave, onCancel }: {
  name: string;
  draft: Draft;
  topics: string[];
  busy: boolean;
  onChange: (draft: Draft) => void;
  onSave: () => void;
  onCancel: () => void;
}) => {
  const submit = (event: FormEvent) => {
    event.preventDefault();
    onSave();
  };
  const topicsId = `survey-topics-${name.replace(/\W+/g, "-")}`;
  return (
    <form aria-label={name} onSubmit={submit} className="flex flex-wrap items-end gap-2">
      <label className={`${label} w-full`}>
        Question
        <textarea
          rows={2}
          maxLength={SURVEY_RULES.questionMax}
          value={draft.question}
          onChange={(event) => onChange({ ...draft, question: event.target.value })}
          className={`${adminField} block`}
        />
      </label>
      <label className={label}>
        Topic
        <input
          list={topicsId}
          maxLength={SURVEY_RULES.topicMax}
          value={draft.topic}
          onChange={(event) => onChange({ ...draft, topic: event.target.value })}
          className={`${adminField} block`}
        />
        <datalist id={topicsId}>{topics.map((t) => <option key={t} value={t} />)}</datalist>
      </label>
      <label className={label}>
        Style
        <select
          value={draft.style}
          onChange={(event) => onChange({ ...draft, style: event.target.value as Draft["style"] })}
          className={`${adminField} block`}
        >
          <option value="standard">standard</option>
          <option value="spicy">spicy</option>
        </select>
      </label>
      <label className={label}>
        Tranche
        <input
          type="number"
          min={1}
          step={1}
          value={draft.tranche}
          onChange={(event) => onChange({ ...draft, tranche: event.target.value })}
          className={`${adminField} block w-24`}
        />
      </label>
      <button type="submit" className={primary} disabled={busy || !draft.question.trim() || !draft.topic.trim() || !draft.tranche}>
        Save
      </button>
      <button type="button" className={button} disabled={busy} onClick={onCancel}>
        Cancel
      </button>
    </form>
  );
};

export const CrowdSurveyQuestions = ({ openTranche, onChanged }: {
  /** The highest tranche being asked now: where a new question goes. */
  openTranche: number | null;
  /** After any save or delete: the panel's counts may have moved. */
  onChanged: () => void;
}) => {
  const [list, setList] = useState<SurveyQuestionList | null>(null);
  const [query, setQuery] = useState<Query>({ tranche: null, search: "", page: 1 });
  const [search, setSearch] = useState("");
  const [adding, setAdding] = useState<Draft | null>(null);
  const [editing, setEditing] = useState<{ id: string; draft: Draft } | null>(null);
  const [notice, setNotice] = useState("");
  const [similar, setSimilar] = useState<SurveyQuestionSaved["similar"]>([]);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const run = useCallback(async (work: () => Promise<void>, failed: string) => {
    setBusy(true);
    setError("");
    try {
      await work();
    } catch (err) {
      setError((err instanceof Error && err.message) || failed);
    } finally {
      setBusy(false);
    }
  }, []);

  const load = useCallback(async (next: Query) => {
    let at = next;
    let found = await fetchList(at);
    // The last row of the last page was just deleted.
    if (!found.questions.length && at.page > 1) {
      at = { ...at, page: at.page - 1 };
      found = await fetchList(at);
    }
    setList(found);
    setQuery(at);
  }, []);

  const first = useRef(false);
  useEffect(() => {
    if (first.current) return;
    first.current = true;
    void Promise.resolve().then(() => run(() => load({ tranche: null, search: "", page: 1 }), "Couldn’t load."));
  }, [load, run]);

  const show = (next: Query) => {
    setEditing(null);
    setNotice("");
    setSimilar([]);
    void run(() => load(next), "Couldn’t load.");
  };

  const saved = (text: string, near: SurveyQuestionSaved["similar"] = []) => {
    setNotice(text);
    setSimilar(near);
    onChanged();
  };

  const write = (work: () => Promise<void>) => {
    setNotice("");
    setSimilar([]);
    void run(work, "Couldn’t save.");
  };

  const add = (draft: Draft) =>
    write(async () => {
      const done = await send<SurveyQuestionSaved>("POST", fieldsOf(draft));
      setAdding(null);
      setSearch(done.id);
      saved(`Saved. ${done.id}`, done.similar);
      await load({ tranche: null, search: done.id, page: 1 });
    });

  const edit = (id: string, draft: Draft, ask: boolean) =>
    write(async () => {
      const done = await send<SurveyQuestionSaved>("PATCH", { id, ...fieldsOf(draft), ask });
      setEditing(null);
      saved("Saved.", done.similar);
      await load(query);
    });

  const remove = (q: SurveyAdminQuestion) => {
    const answers = q.answers === 1 ? "1 answer" : `${q.answers.toLocaleString("en-US")} answers`;
    const ask = `Deletes the question and its ${answers}.${q.inGame ? " Also a round in the game." : ""}`;
    if (!window.confirm(ask)) return;
    write(async () => {
      try {
        await send("DELETE", { id: q.id, answers: q.answers });
      } catch (err) {
        // Refused: the count may have moved, so show it as it is now.
        await load(query);
        throw err;
      }
      setEditing(null);
      saved("Deleted.");
      await load(query);
    });
  };

  const draftOf = (q: SurveyAdminQuestion): Draft => ({
    question: q.question,
    topic: q.topic,
    style: q.style,
    tranche: String(q.tranche),
  });

  const pages = list ? Math.max(1, Math.ceil(list.total / list.pageSize)) : 1;

  return (
    <div className="space-y-3">
      {error ? <p role="alert" className="text-sm font-semibold text-rose-700">{error}</p> : null}
      {notice ? <p role="status" className="text-sm font-semibold text-slate-900">{notice}</p> : null}
      {similar.length ? (
        <ul className="rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">
          {similar.map((s) => <li key={s.id}>Similar: {s.id} {s.question}</li>)}
        </ul>
      ) : null}

      {!list ? (
        error ? null : <p className="text-sm text-slate-600">Loading…</p>
      ) : (
        <>
          <div className="flex flex-wrap items-end gap-2">
            <label className={label}>
              Show tranche
              <select
                value={query.tranche ?? ""}
                disabled={busy}
                onChange={(event) => show({ ...query, tranche: event.target.value ? Number(event.target.value) : null, page: 1 })}
                className={`${adminField} block`}
              >
                <option value="">All</option>
                {list.tranches.map((t) => <option key={t} value={t}>{t}</option>)}
              </select>
            </label>
            <form
              role="search"
              onSubmit={(event) => {
                event.preventDefault();
                show({ ...query, search: search.trim(), page: 1 });
              }}
              className="flex items-end gap-2"
            >
              <input
                type="search"
                aria-label="Search"
                placeholder="Search"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                className={adminField}
              />
              <button type="submit" className={button} disabled={busy}>
                Search
              </button>
            </form>
            <button
              type="button"
              className={primary}
              disabled={busy || adding !== null}
              onClick={() => setAdding({
                question: "",
                topic: "",
                style: "standard",
                tranche: String(openTranche ?? Math.max(1, ...list.tranches)),
              })}
            >
              Add
            </button>
          </div>

          {adding ? (
            <div className="rounded-lg border border-slate-200 p-3">
              <QuestionForm
                name="New question"
                draft={adding}
                topics={list.topics}
                busy={busy}
                onChange={setAdding}
                onSave={() => add(adding)}
                onCancel={() => setAdding(null)}
              />
            </div>
          ) : null}

          <div className="overflow-x-auto rounded-lg border border-slate-200">
            <table className="w-full">
              <thead>
                <tr>{COLUMNS.map((c) => <th key={c} className={head}>{c}</th>)}</tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {list.questions.map((q) =>
                  editing?.id === q.id ? (
                    <tr key={q.id}>
                      <td className={`${cell} whitespace-nowrap align-top`}>{q.id}</td>
                      <td className={cell} colSpan={COLUMNS.length - 1}>
                        <p className="text-caption text-slate-600">Answers: {q.answers.toLocaleString("en-US")}</p>
                        <QuestionForm
                          name={`Edit ${q.id}`}
                          draft={editing.draft}
                          topics={list.topics}
                          busy={busy}
                          onChange={(draft) => setEditing({ id: q.id, draft })}
                          onSave={() => edit(q.id, editing.draft, q.ask)}
                          onCancel={() => setEditing(null)}
                        />
                      </td>
                    </tr>
                  ) : (
                    <tr key={q.id}>
                      <td className={`${cell} whitespace-nowrap`}>{q.id}</td>
                      <td className={`${cell} min-w-[16rem]`}>{q.question}</td>
                      <td className={cell}>{q.topic}</td>
                      <td className={cell}>{q.style}</td>
                      <td className={cell}>{q.tranche}</td>
                      <td className={cell}>{q.answers.toLocaleString("en-US")}</td>
                      <td className={cell}>
                        <button
                          type="button"
                          aria-label={`${q.id} on`}
                          aria-pressed={q.ask}
                          className={q.ask ? primary : button}
                          disabled={busy}
                          onClick={() => edit(q.id, draftOf(q), !q.ask)}
                        >
                          {q.ask ? "On" : "Off"}
                        </button>
                      </td>
                      <td className={`${cell} whitespace-nowrap`}>
                        <div className="flex gap-2">
                          <button type="button" className={button} disabled={busy} onClick={() => setEditing({ id: q.id, draft: draftOf(q) })}>
                            Edit
                          </button>
                          <button type="button" className={button} disabled={busy} onClick={() => remove(q)}>
                            Delete
                          </button>
                        </div>
                      </td>
                    </tr>
                  ),
                )}
              </tbody>
            </table>
          </div>

          {list.questions.length ? (
            <div className="flex items-center gap-3">
              <button type="button" className={button} disabled={busy || query.page <= 1} onClick={() => show({ ...query, page: query.page - 1 })}>
                Back
              </button>
              <p className="text-sm text-slate-600">{query.page} of {pages}</p>
              <button type="button" className={button} disabled={busy || query.page >= pages} onClick={() => show({ ...query, page: query.page + 1 })}>
                Next
              </button>
            </div>
          ) : (
            <p className="text-sm text-slate-900">None.</p>
          )}
        </>
      )}
    </div>
  );
};
