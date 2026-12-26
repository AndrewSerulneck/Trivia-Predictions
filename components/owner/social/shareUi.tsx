"use client";

// The small pieces Share to social's parts share.

export const chipClass = (on: boolean): string =>
  `flex min-h-11 w-full items-center justify-between gap-3 rounded-xl border px-3 py-2 text-left text-sm font-bold transition ${
    on ? "border-ht-cyan-500 bg-ht-cyan-500/10 text-ht-primary" : "border-ht-hairline bg-ht-elevated text-ht-muted"
  }`;

export const outlineButton = "min-h-11 rounded-xl border border-ht-hairline px-4 text-sm font-black text-ht-primary disabled:opacity-50";

export const Check = ({ on }: { on: boolean }) => (
  <span
    aria-hidden="true"
    className={`inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full border text-caption font-black ${
      on ? "border-ht-cyan-500 bg-ht-cyan-500 text-slate-950" : "border-ht-hairline text-transparent"
    }`}
  >
    ✓
  </span>
);

/** A tick's label ("Address") over what it puts on the picture. */
export const Labelled = ({ label, value, note }: { label: string; value?: string; note?: string }) => (
  <span className="min-w-0">
    <span className="block text-caption font-black uppercase tracking-wider text-ht-muted">{label}</span>
    {value ? <span className="block break-words text-ht-primary">{value}</span> : null}
    {note ? <span className="block break-words text-xs font-semibold text-ht-muted">{note}</span> : null}
  </span>
);

export const Heading = ({ children }: { children: string }) => (
  <h3 className="text-xs font-black uppercase tracking-[0.12em] text-ht-muted">{children}</h3>
);
