"use client";

import { useState } from "react";
import { ChevronDown, ChevronUp, X } from "lucide-react";
import type { useVenueBrand } from "@/components/owner/brand/useVenueBrand";
import { VenueBrandLoader } from "@/components/owner/brand/VenueBrandLoader";
import { brandNudge, VENUE_BRAND_COPY as COPY } from "@/lib/venueBrand";

// "Your brand" beside the finished picture in Share to social (docs/instagram-growth-plan.md Phase B1). While the logo or the
// photos are missing it is one line and one button (I27); dismissed or done, a quiet row that opens the same panel. It never
// blocks sharing, and a brand that can't load says nothing here.

const dismissedKey = (venueId: string): string => `ht:brand-nudge-off:${venueId}`;

const readDismissed = (venueId: string): boolean => {
  try {
    return window.localStorage.getItem(dismissedKey(venueId)) === "1";
  } catch {
    return false;
  }
};

/** Mounted only while the sheet is open, and keyed by venue. `state` is the sheet's, so a change redraws its pictures. */
export const ShareBrandSection = ({ venueId, state }: { venueId: string; state: ReturnType<typeof useVenueBrand> }) => {
  const [open, setOpen] = useState(false);
  const [dismissed, setDismissed] = useState(() => readDismissed(venueId));
  const nudge = state.brand && !open && !dismissed ? brandNudge(state.brand) : null;

  const dismiss = () => {
    setDismissed(true);
    try {
      window.localStorage.setItem(dismissedKey(venueId), "1");
    } catch {
      // Private browsing: gone until the sheet is opened again.
    }
  };

  if (nudge) {
    return (
      <section aria-label={COPY.heading} className="flex items-center gap-2 rounded-xl border border-ht-hairline bg-ht-elevated py-2 pl-3 pr-1">
        <p className="min-w-0 flex-1 text-sm font-bold text-ht-primary">{nudge}</p>
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="min-h-11 shrink-0 !border-0 text-sm !font-black text-ht-cyan-300 [&:not(:disabled)]:!px-2"
        >
          {COPY.addYours}
        </button>
        <button
          type="button"
          onClick={dismiss}
          aria-label={COPY.dismiss}
          className="flex h-11 w-9 shrink-0 items-center justify-center !border-0 text-ht-muted [&:not(:disabled)]:!px-0"
        >
          <X className="h-4 w-4" aria-hidden />
        </button>
      </section>
    );
  }

  const Chevron = open ? ChevronUp : ChevronDown;
  return (
    <section aria-label={COPY.heading} className="rounded-xl border border-ht-hairline px-3">
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((on) => !on)}
        className="block w-full !rounded-none !border-0 text-left [&:not(:disabled)]:!px-0"
      >
        <span className="flex min-h-11 items-center justify-between gap-3 text-sm font-black text-ht-primary">
          {COPY.heading}
          <Chevron className="h-5 w-5 shrink-0 text-ht-muted" aria-hidden />
        </span>
      </button>
      {open ? (
        <div className="pb-4 pt-2">
          <VenueBrandLoader venueId={venueId} state={state} />
        </div>
      ) : null}
    </section>
  );
};
