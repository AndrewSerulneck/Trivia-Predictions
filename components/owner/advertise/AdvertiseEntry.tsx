"use client";

import { ChevronRight, Megaphone } from "lucide-react";
import { ADVERTISE_COPY as COPY } from "@/lib/promo/promoCopy";

// The dashboard's way into "We'll advertise your games" (docs/instagram-growth-plan.md Phase C4): one card that opens
// `?sheet=advertise`. It asks the server nothing; the sheet does when it opens.
export const AdvertiseEntry = ({ onOpen }: { onOpen: () => void }) => (
  <button
    type="button"
    onClick={onOpen}
    className="flex w-full items-center gap-3 rounded-2xl border border-ht-hairline bg-ht-surface p-4 text-left shadow-ht-card transition active:translate-y-px"
  >
    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-ht-cyan-500/15 text-ht-cyan-300">
      <Megaphone aria-hidden="true" className="h-5 w-5" />
    </span>
    <span className="min-w-0 flex-1">
      <span className="block text-dashboard-heading font-extrabold text-ht-primary">{COPY.entry}</span>
      <span className="block text-xs font-semibold text-ht-muted">{COPY.entryHint}</span>
    </span>
    <ChevronRight aria-hidden="true" className="h-5 w-5 shrink-0 text-ht-muted" />
  </button>
);
