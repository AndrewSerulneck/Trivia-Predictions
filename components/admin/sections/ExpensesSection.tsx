"use client";

import { useCallback, useEffect, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { FixedCostForm } from "@/components/admin/expenses/FixedCostForm";
import { expenseMoney, monthLabel, shortDate } from "@/components/admin/expenses/format";
import { addMonths, currentExpenseMonth } from "@/lib/expenses/months";
import type { ExpenseLine, ExpenseMonthSummary } from "@/lib/expenses/summary";
import type { ExpenseFixedCost } from "@/lib/expenses/types";

type MonthReply = { ok: boolean; error?: string; summary?: ExpenseMonthSummary; earliestMonth?: string };

const arrow =
  "rounded-lg border border-slate-300 bg-white p-2 text-slate-700 hover:bg-slate-50 disabled:opacity-30";

const Amount = ({ cents }: { cents: number | null }) =>
  cents === null ? (
    <span className="text-slate-500">Unavailable</span>
  ) : (
    <span className="tabular-nums">{expenseMoney(cents)}</span>
  );

const Line = ({ line, onEdit }: { line: ExpenseLine; onEdit: (cost: ExpenseFixedCost) => void }) => {
  const { fixed } = line;
  const row = (
    <>
      <span>
        {line.name}
        {line.readAt ? <span className="ml-2 text-xs text-slate-500">{shortDate(line.readAt)}</span> : null}
      </span>
      <Amount cents={line.amountCents} />
    </>
  );
  const layout = "flex w-full items-center justify-between gap-4 px-3 py-2 text-left text-sm text-slate-700";
  return (
    <li>
      {fixed ? (
        <button type="button" className={`${layout} rounded-lg hover:bg-slate-100`} onClick={() => onEdit(fixed)}>
          {row}
        </button>
      ) : (
        <div className={layout}>{row}</div>
      )}
    </li>
  );
};

export const ExpensesSection = () => {
  const [month, setMonth] = useState(() => currentExpenseMonth(new Date()));
  const [reply, setReply] = useState<MonthReply | null>(null);
  const [version, setVersion] = useState(0);
  /** A fixed cost being edited, "new" for + Add, or closed. */
  const [editing, setEditing] = useState<ExpenseFixedCost | "new" | null>(null);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    // A reply for a month we've left is dropped, so it can't overwrite the one on screen.
    let stale = false;
    const load = async () => {
      try {
        const response = await fetch(`/api/admin/expenses?month=${month}`, { cache: "no-store" });
        const next = (await response.json()) as MonthReply;
        if (!stale) setReply(next);
      } catch {
        if (!stale) setReply({ ok: false });
      }
    };
    void load();
    return () => {
      stale = true;
    };
  }, [month, version]);

  // Saved figures show first; this reads the services behind them, then reloads whatever month is on screen.
  useEffect(() => {
    const refresh = async () => {
      try {
        const response = await fetch("/api/admin/expenses?refresh=1", { cache: "no-store" });
        const result = (await response.json()) as { changed?: boolean };
        if (result.changed) setVersion((current) => current + 1);
      } catch {
        // The saved figures stay, with their dates.
      }
    };
    void refresh();
  }, []);

  const goTo = (next: string) => {
    setSaved(false);
    setMonth(next);
  };

  const onSaved = useCallback(() => {
    setEditing(null);
    setSaved(true);
    setVersion((current) => current + 1);
  }, []);
  const onClose = useCallback(() => setEditing(null), []);

  const summary = reply?.summary?.month === month ? reply.summary : null;
  const earliest = reply?.earliestMonth ?? month;
  const groups = reply?.summary?.groups ?? [];

  return (
    <div className="max-w-xl space-y-5 rounded-2xl border border-slate-200 bg-white p-5">
      <div className="flex items-center gap-3">
        <button
          type="button"
          className={arrow}
          aria-label="Previous month"
          disabled={month <= earliest}
          onClick={() => goTo(addMonths(month, -1))}
        >
          <ChevronLeft className="h-4 w-4" aria-hidden="true" />
        </button>
        <h2 className="min-w-40 text-center text-base font-bold text-slate-900">{monthLabel(month)}</h2>
        <button
          type="button"
          className={arrow}
          aria-label="Next month"
          disabled={month >= currentExpenseMonth(new Date())}
          onClick={() => goTo(addMonths(month, 1))}
        >
          <ChevronRight className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>

      {reply && !reply.ok ? <p className="text-sm text-rose-600">{reply.error ?? "Couldn't load."}</p> : null}
      {!reply ? <p className="text-sm text-slate-500">Loading…</p> : null}

      {summary ? (
        <>
          <div>
            <p className="text-4xl font-black tabular-nums text-slate-900">{expenseMoney(summary.totalCents)}</p>
            <p className="mt-1 text-sm text-slate-500">
              {[summary.isCurrent ? "So far" : null, summary.incomplete ? "Incomplete" : null]
                .filter(Boolean)
                .join(" · ")}
            </p>
          </div>

          {summary.groups.map((group) => (
            <section key={group.id}>
              <h3 className="flex justify-between gap-4 border-b border-slate-200 px-3 pb-2 text-sm font-bold text-slate-900">
                <span>{group.label}</span>
                <span className="tabular-nums">{expenseMoney(group.totalCents)}</span>
              </h3>
              <ul className="pt-1">
                {group.lines.map((line) => (
                  <Line key={line.key} line={line} onEdit={setEditing} />
                ))}
              </ul>
            </section>
          ))}

          <div className="flex items-center gap-4 px-3">
            <button
              type="button"
              className="text-sm font-semibold text-indigo-600 hover:text-indigo-700"
              onClick={() => {
                setSaved(false);
                setEditing("new");
              }}
            >
              + Add
            </button>
            {saved ? (
              <p role="status" className="text-sm text-slate-500">
                Saved.
              </p>
            ) : null}
            <a
              className="ml-auto text-sm font-semibold text-indigo-600 hover:text-indigo-700"
              href={`/api/admin/expenses/export?year=${month.slice(0, 4)}`}
              download
            >
              Download {month.slice(0, 4)}
            </a>
          </div>
        </>
      ) : null}

      {editing ? (
        <FixedCostForm
          cost={editing === "new" ? null : editing}
          month={month}
          groups={groups.map((group) => ({ value: group.id, label: group.label }))}
          onClose={onClose}
          onSaved={onSaved}
        />
      ) : null}
    </div>
  );
};
