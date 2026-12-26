"use client";

import { useState } from "react";

/**
 * A setting that saves as it is flipped. It moves at once, and moves back (saying so) when the save fails.
 * `onChange` holds the value; `onSave` resolves to whether it was saved.
 */
export const AccountSwitch = ({
  label,
  ariaLabel,
  on,
  onChange,
  onSave,
  row = false,
}: {
  label: string;
  ariaLabel?: string;
  on: boolean;
  onChange: (on: boolean) => void;
  onSave: (on: boolean) => Promise<boolean>;
  /** A line of the Account Settings list itself, rather than a setting inside an open row. */
  row?: boolean;
}) => {
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState(false);

  const toggle = async () => {
    if (saving) return;
    setSaving(true);
    setFailed(false);
    onChange(!on);
    if (!(await onSave(!on).catch(() => false))) {
      onChange(on);
      setFailed(true);
    }
    setSaving(false);
  };

  return (
    <div>
      <button
        type="button"
        role="switch"
        aria-checked={on}
        aria-label={ariaLabel}
        onClick={() => void toggle()}
        disabled={saving}
        className={`block w-full !rounded-none !border-0 text-left [&:not(:disabled)]:!px-0 disabled:opacity-70 ${row ? "" : "mt-1"}`}
      >
        <span className={`flex items-center justify-between gap-3 ${row ? "min-h-14" : "min-h-11"}`}>
          <span className={row ? "text-base font-black text-ht-primary" : "text-sm font-bold text-ht-primary"}>{label}</span>
          <span
            aria-hidden="true"
            className={`inline-flex h-7 w-12 shrink-0 items-center rounded-full p-1 transition-colors motion-reduce:transition-none ${
              on ? "bg-ht-cyan-500" : "bg-ht-elevated-2"
            }`}
          >
            <span
              className={`h-5 w-5 rounded-full bg-white transition-transform motion-reduce:transition-none ${
                on ? "translate-x-5" : "translate-x-0"
              }`}
            />
          </span>
        </span>
      </button>
      {failed ? (
        <p role="alert" className={`text-sm font-semibold text-ht-rose-300 ${row ? "pb-4" : ""}`}>
          Couldn&apos;t save. Try again.
        </p>
      ) : null}
    </div>
  );
};
