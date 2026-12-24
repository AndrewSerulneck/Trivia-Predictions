"use client";

import { useState, type FormEvent } from "react";
import { AdminModalSheet } from "@/components/admin/AdminModalSheet";
import { monthLabel } from "@/components/admin/expenses/format";
import { adminField, adminLabel } from "@/lib/adminStyles";
import { MAX_PURPOSE, parsePrice, readFixedCostInput, type FixedCostInput } from "@/lib/expenses/fixedCostInput";
import { addMonths, currentExpenseMonth, monthOf } from "@/lib/expenses/months";
import { newPriceMonth } from "@/lib/expenses/summary";
import type { ExpenseCycle, ExpenseFixedCost } from "@/lib/expenses/types";

type Option = { value: string; label: string };

/** Native, so a long month list isn't cut off inside the sheet. This page is desktop only. */
const Select = ({ label, value, options, onChange }: { label: string; value: string; options: Option[]; onChange: (value: string) => void }) => (
  <label className="block">
    <span className={adminLabel}>{label}</span>
    <select className={adminField} value={value} onChange={(e) => onChange(e.target.value)}>
      {options.map((option) => (
        <option key={option.value} value={option.value}>
          {option.label}
        </option>
      ))}
    </select>
  </label>
);

const CYCLES: Option[] = [
  { value: "monthly", label: "Monthly" },
  { value: "yearly", label: "Yearly" },
];

/** A year back and two ahead, plus whatever the row already has. */
const monthOptions = (around: string, extra: (string | null)[]): Option[] => {
  const months = new Set(Array.from({ length: 37 }, (_, index) => addMonths(around, index - 12)));
  extra.forEach((month) => month && months.add(month));
  return [...months].sort().map((month) => ({ value: month, label: monthLabel(month) }));
};

type FixedCostFormProps = {
  /** null = a new one. */
  cost: ExpenseFixedCost | null;
  /** The month on screen: a new price applies from here. */
  month: string;
  groups: Option[];
  onClose: () => void;
  onSaved: () => void;
};

export const FixedCostForm = ({ cost, month, groups, onClose, onSaved }: FixedCostFormProps) => {
  const loadedStart = cost ? monthOf(cost.starts_on) : month;
  const loadedEnd = cost?.ends_on ? monthOf(cost.ends_on) : null;
  const [name, setName] = useState(cost?.name ?? "");
  const [purpose, setPurpose] = useState(cost?.purpose ?? "");
  const [isEstimate, setIsEstimate] = useState(cost?.is_estimate ?? false);
  const [groupId, setGroupId] = useState(cost?.group_id ?? groups[0]?.value ?? "");
  const [price, setPrice] = useState(cost && cost.amount_cents !== null ? (cost.amount_cents / 100).toFixed(2) : "");
  const [cycle, setCycle] = useState<ExpenseCycle>(cost?.cycle ?? "monthly");
  const [startsMonth, setStartsMonth] = useState(loadedStart);
  const [endsMonth, setEndsMonth] = useState(loadedEnd ?? "");
  /** A new cost's id, kept for every try at saving it. */
  const [newId] = useState(() => crypto.randomUUID());
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState("");

  const amountCents = parsePrice(price);
  const input: FixedCostInput | null =
    amountCents === undefined
      ? null
      : { name, groupId, amountCents, cycle, startsMonth, endsMonth: endsMonth || null, purpose, isEstimate };
  const currentMonth = currentExpenseMonth(new Date());
  const checked = input ? readFixedCostInput(input, groups.map((group) => group.value), currentMonth) : null;
  const appliesFrom = cost && checked && "values" in checked ? newPriceMonth(cost, checked.values, month) : null;

  const save = async (event: FormEvent) => {
    event.preventDefault();
    if (!checked) return setError("Check the price.");
    if ("error" in checked) return setError(checked.error);
    setIsSaving(true);
    setError("");
    try {
      const response = await fetch("/api/admin/expenses", {
        method: cost ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(cost ? { ...input, id: cost.id, month, loaded: cost } : { ...input, id: newId }),
      });
      const reply = (await response.json()) as { ok: boolean; error?: string };
      if (reply.ok) return onSaved();
      setError(reply.error ?? "Couldn't save.");
    } catch {
      setError("Couldn't save.");
    }
    setIsSaving(false);
  };

  return (
    <AdminModalSheet open onClose={onClose} titleId="expense-form-title">
      <form onSubmit={save} className="space-y-3">
        <h3 id="expense-form-title" className="text-base font-bold text-slate-900">
          {cost ? "Edit expense" : "Add expense"}
        </h3>
        <label className="block">
          <span className={adminLabel}>Name</span>
          <input className={adminField} value={name} maxLength={60} onChange={(e) => setName(e.target.value)} />
        </label>
        <label className="block">
          <span className={adminLabel}>What it&apos;s for</span>
          <input className={adminField} value={purpose} maxLength={MAX_PURPOSE} onChange={(e) => setPurpose(e.target.value)} />
        </label>
        <Select label="Group" value={groupId} options={groups} onChange={setGroupId} />
        <div className="grid grid-cols-2 gap-3">
          <label className="block">
            <span className={adminLabel}>Price ($)</span>
            <input className={adminField} inputMode="decimal" value={price} onChange={(e) => setPrice(e.target.value)} />
          </label>
          <Select
            label="Billed"
            value={cycle}
            options={CYCLES}
            onChange={(value) => setCycle(value === "yearly" ? "yearly" : "monthly")}
          />
          <Select
            label="Starts"
            value={startsMonth}
            options={monthOptions(month, [loadedStart]).filter((option) => option.value <= currentMonth)}
            onChange={setStartsMonth}
          />
          <Select
            label="Ends"
            value={endsMonth}
            options={[{ value: "", label: "Never" }, ...monthOptions(month, [loadedStart, loadedEnd])]}
            onChange={setEndsMonth}
          />
        </div>
        <label className="flex items-center gap-2 text-sm text-slate-700">
          <input type="checkbox" checked={isEstimate} onChange={(e) => setIsEstimate(e.target.checked)} />
          Estimate
        </label>
        {appliesFrom ? <p className="text-sm text-slate-500">Applies from {monthLabel(appliesFrom)}.</p> : null}
        {error ? <p className="text-sm text-rose-600">{error}</p> : null}
        <div className="flex justify-end gap-2 pt-1">
          <button type="button" className="rounded-lg px-4 py-2 text-sm font-semibold text-slate-600" onClick={onClose}>
            Cancel
          </button>
          <button
            type="submit"
            disabled={isSaving}
            className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50"
          >
            Save
          </button>
        </div>
      </form>
    </AdminModalSheet>
  );
};
