"use client";

import { useCallback, useEffect, useState } from "react";
import { adminField } from "@/lib/adminStyles";
import type {
  SurveyAnswerPage, SurveyOverview, SurveyQuestionProgress, SurveyRoundsReady, SurveyStatusChange,
} from "@/lib/crowdSourced/survey/adminTypes";
import type { TrancheStatus } from "@/lib/crowdSourced/survey/progress";

// Admin panel for the survey page (docs/crowd-sourced-plan.md §13, S4): how full each tranche is, the rounds ready,
// where people came from, and dropping a person or a link tag whose answers shouldn't count.

const API = "/api/admin/crowd-survey";
const STATUS: Record<TrancheStatus, string> = { full: "Full", open: "Asking", waiting: "Waiting" };
const NO_TAG = "No tag";

const button = "min-h-[44px] rounded-lg border border-slate-300 bg-white px-3 text-sm font-semibold text-slate-800 disabled:opacity-50";
const primary = "min-h-[44px] rounded-lg bg-indigo-600 px-4 text-sm font-semibold text-white disabled:opacity-50";
const link = "text-left text-indigo-700 underline disabled:opacity-50";
const head = "px-2 py-1 text-left text-caption font-semibold text-slate-600";
const cell = "px-2 py-1 text-sm text-slate-900";

const number = (n: number): string => n.toLocaleString("en-US");
const day = (ms: number): string => new Date(ms).toLocaleDateString("en-US", { month: "short", day: "numeric" });

const call = async <T,>(url: string, field: string, init?: RequestInit): Promise<T> => {
  const res = await fetch(url, { cache: "no-store", ...init });
  const json = (await res.json()) as Record<string, unknown>;
  if (json.ok !== true) throw new Error(typeof json.error === "string" ? json.error : "");
  return json[field] as T;
};

const Fact = ({ label, value }: { label: string; value: string }) => (
  <div>
    <dt className="text-caption font-semibold text-slate-600">{label}</dt>
    <dd className="text-sm font-bold text-slate-900">{value}</dd>
  </div>
);

const Table = ({ columns, children }: { columns: string[]; children: React.ReactNode }) => (
  <div className="overflow-x-auto rounded-lg border border-slate-200">
    <table className="w-full">
      <thead>
        <tr>{columns.map((c, i) => <th key={`${c}-${i}`} className={head}>{c}</th>)}</tr>
      </thead>
      <tbody className="divide-y divide-slate-100">{children}</tbody>
    </table>
  </div>
);

export const CrowdSurveySection = () => {
  const [overview, setOverview] = useState<SurveyOverview | null>(null);
  const [ready, setReady] = useState<SurveyRoundsReady | null>(null);
  const [tranche, setTranche] = useState<{ number: number; questions: SurveyQuestionProgress[] } | null>(null);
  const [open, setOpen] = useState<{ question: SurveyQuestionProgress; page: number; answers: SurveyAnswerPage } | null>(null);
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const run = useCallback(async (work: () => Promise<void>, failed = "Couldn’t load.") => {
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

  const load = useCallback(async () => setOverview(await call<SurveyOverview>(API, "overview")), []);

  useEffect(() => {
    void Promise.resolve().then(() => run(load));
  }, [load, run]);

  const showTranche = (n: number) =>
    run(async () => {
      setOpen(null);
      setTranche({ number: n, questions: await call<SurveyQuestionProgress[]>(`${API}?tranche=${n}`, "questions") });
    });

  const showAnswers = (question: SurveyQuestionProgress, page: number) =>
    run(async () => {
      const answers = await call<SurveyAnswerPage>(`${API}?question=${question.id}&page=${page}`, "answers");
      setOpen({ question, page, answers });
    });

  const change = (next: SurveyStatusChange, who: string) => {
    const verb = next.status === "dropped" ? "Drop" : "Restore";
    if (!window.confirm(`${verb} ${who}?`)) return;
    void run(async () => {
      await call<number>(API, "changed", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(next) });
      // Every count on screen may have moved.
      setReady(null);
      setCode("");
      await load();
      if (tranche) {
        setTranche({ number: tranche.number, questions: await call<SurveyQuestionProgress[]>(`${API}?tranche=${tranche.number}`, "questions") });
      }
      if (open) {
        const answers = await call<SurveyAnswerPage>(`${API}?question=${open.question.id}&page=${open.page}`, "answers");
        setOpen({ ...open, answers });
      }
    }, "Couldn’t save.");
  };

  if (!overview) {
    return (
      <section className="rounded-lg bg-white p-4">
        {error ? <p role="alert" className="text-sm font-semibold text-rose-700">{error}</p> : <p className="text-sm text-slate-600">Loading…</p>}
      </section>
    );
  }

  const pages = open ? Math.max(1, Math.ceil(open.answers.total / open.answers.pageSize)) : 1;

  return (
    <section className="space-y-4 rounded-lg bg-white p-4">
      {error ? <p role="alert" className="text-sm font-semibold text-rose-700">{error}</p> : null}

      {overview.tranches.filter((t) => t.addRounds).map((t) => (
        <p key={t.tranche} className="rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm font-bold text-amber-900">
          Tranche {t.tranche} is full: add its rounds
        </p>
      ))}

      <dl className="grid grid-cols-2 gap-3 rounded-lg border border-slate-200 p-4 sm:grid-cols-4">
        <Fact label="Survey" value={overview.enabled ? "On" : "Off"} />
        <Fact label="People" value={number(overview.people)} />
        <Fact label="Dropped" value={number(overview.dropped)} />
        <Fact label="Answers, 7 days" value={number(overview.weekAnswers)} />
      </dl>

      <div className="flex flex-wrap items-center gap-3">
        <button type="button" className={primary} disabled={busy} onClick={() => void run(async () => setReady(await call<SurveyRoundsReady>(`${API}?ready=1`, "ready")))}>
          Count rounds
        </button>
        {ready ? (
          <p className="text-sm font-bold text-slate-900">
            {ready.standard + ready.spicy} ready ({ready.standard} standard, {ready.spicy} spicy). {ready.needed} needed.
          </p>
        ) : null}
      </div>

      <Table columns={["Tranche", "Answers", "Status", "Full by"]}>
        {overview.tranches.map((t) => (
          <tr key={t.tranche}>
            <td className={cell}>
              <button type="button" className={`${link} min-h-[44px] min-w-[44px]`} disabled={busy} onClick={() => void showTranche(t.tranche)}>
                {t.tranche}
              </button>
            </td>
            <td className={cell}>{number(t.answers)} of {number(t.target)} ({Math.floor(t.fill * 100)}%)</td>
            <td className={cell}>{STATUS[t.status]}</td>
            <td className={cell}>{t.fillsAtMs === null ? "—" : day(t.fillsAtMs)}</td>
          </tr>
        ))}
      </Table>

      {tranche ? (
        <>
          <h3 className="text-sm font-black text-slate-900">Tranche {tranche.number}</h3>
          <Table columns={["Question", "People", "Status"]}>
            {tranche.questions.map((q) => (
              <tr key={q.id}>
                <td className={cell}>
                  <button type="button" className={link} disabled={busy} onClick={() => void showAnswers(q, 1)}>
                    {q.question}
                  </button>
                  <span className="ml-2 text-caption text-slate-500">{q.id}{q.spicy ? " · spicy" : ""}</span>
                </td>
                <td className={cell}>{number(q.people)}</td>
                <td className={cell}>{STATUS[q.status]}</td>
              </tr>
            ))}
          </Table>
        </>
      ) : null}

      {open ? (
        <>
          <h3 className="text-sm font-black text-slate-900">{open.question.question}</h3>
          <Table columns={["Answer", "Person", "Tag", ""]}>
            {open.answers.rows.map((row) => (
              <tr key={row.code}>
                <td className={`${cell} break-all`}>
                  {row.answer}
                  {row.flagged ? <span className="ml-2 text-caption font-bold text-rose-700">Flagged</span> : null}
                </td>
                <td className={`${cell} font-mono`}>{row.code}</td>
                <td className={cell}>{row.source ?? NO_TAG}</td>
                <td className={cell}>
                  <button
                    type="button"
                    className={button}
                    disabled={busy}
                    onClick={() => change({ status: row.status === "ok" ? "dropped" : "ok", code: row.code }, row.code)}
                  >
                    {row.status === "ok" ? "Drop" : "Restore"}
                  </button>
                </td>
              </tr>
            ))}
          </Table>
          <div className="flex items-center gap-3">
            <button type="button" className={button} disabled={busy || open.page <= 1} onClick={() => void showAnswers(open.question, open.page - 1)}>
              Back
            </button>
            <p className="text-sm text-slate-600">{open.page} of {pages}</p>
            <button type="button" className={button} disabled={busy || open.page >= pages} onClick={() => void showAnswers(open.question, open.page + 1)}>
              Next
            </button>
          </div>
        </>
      ) : null}

      <h3 className="text-sm font-black text-slate-900">Link tags</h3>
      <Table columns={["Tag", "People", "Dropped", ""]}>
        {overview.sources.map((s) => (
          <tr key={s.source ?? ""}>
            <td className={cell}>{s.source ?? NO_TAG}</td>
            <td className={cell}>{number(s.ok)}</td>
            <td className={cell}>{number(s.dropped)}</td>
            <td className={`${cell} space-x-2`}>
              {s.ok ? (
                <button type="button" className={button} disabled={busy} onClick={() => change({ status: "dropped", source: s.source }, `${number(s.ok)} from ${s.source ?? NO_TAG}`)}>
                  Drop
                </button>
              ) : null}
              {s.dropped ? (
                <button type="button" className={button} disabled={busy} onClick={() => change({ status: "ok", source: s.source }, `${number(s.dropped)} from ${s.source ?? NO_TAG}`)}>
                  Restore
                </button>
              ) : null}
            </td>
          </tr>
        ))}
      </Table>

      <h3 className="text-sm font-black text-slate-900">Chains</h3>
      <p className="text-sm text-slate-900">
        {overview.generations.length
          ? overview.generations.map((g) => `Step ${g.generation}: ${number(g.people)}`).join(" · ")
          : "None yet."}
      </p>
      {overview.chains.length ? (
        <Table columns={["Started by", "Tag", "Brought in", "Steps"]}>
          {overview.chains.map((c) => (
            <tr key={c.code}>
              <td className={`${cell} font-mono`}>{c.code}</td>
              <td className={cell}>{c.source ?? NO_TAG}</td>
              <td className={cell}>{number(c.people)}</td>
              <td className={cell}>{c.depth}</td>
            </tr>
          ))}
        </Table>
      ) : null}

      <div className="flex flex-wrap items-center gap-2">
        <input
          aria-label="Person’s code"
          placeholder="Person’s code"
          maxLength={6}
          value={code}
          onChange={(event) => setCode(event.target.value.toUpperCase())}
          className={`${adminField} max-w-[12rem]`}
        />
        <button type="button" className={button} disabled={busy || code.length !== 6} onClick={() => change({ status: "dropped", code }, code)}>
          Drop
        </button>
        <button type="button" className={button} disabled={busy || code.length !== 6} onClick={() => change({ status: "ok", code }, code)}>
          Restore
        </button>
      </div>
    </section>
  );
};
