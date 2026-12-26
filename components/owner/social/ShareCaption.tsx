"use client";

import { useState } from "react";
import { Heading, outlineButton } from "@/components/owner/social/shareUi";
import { SHARE_SOCIAL_COPY as COPY } from "@/lib/promo/promoCopy";

// The suggested caption, to copy (lib/promo/promoCaptions.ts). Instagram takes it pasted; nothing is copied unless tapped.

/** Keyed by the caption, so "Copied." never sits under words that have changed. */
export const ShareCaption = ({ caption }: { caption: string }) => {
  const [result, setResult] = useState<"copied" | "failed" | null>(null);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(caption);
      setResult("copied");
    } catch {
      setResult("failed");
    }
  };

  return (
    <section className="space-y-2" aria-label={COPY.captionHeading}>
      <Heading>{COPY.captionHeading}</Heading>
      <p className="select-text whitespace-pre-line break-words rounded-xl border border-ht-hairline bg-ht-elevated p-3 text-sm font-semibold text-ht-primary">
        {caption}
      </p>
      <button type="button" onClick={() => void copy()} className={`w-full ${outlineButton}`}>
        {COPY.copyCaption}
      </button>
      {result ? (
        <p role="status" className="text-xs font-semibold text-ht-muted">
          {result === "copied" ? COPY.captionCopied : COPY.captionCopyFailed}
        </p>
      ) : null}
    </section>
  );
};
