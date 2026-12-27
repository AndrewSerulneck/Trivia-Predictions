"use client";

import { useEffect, useState } from "react";
import { inputClass, labelClass, saveClass } from "@/components/owner/account/accountUi";
import { FeedbackNote } from "@/components/owner/account/FeedbackNote";
import { VENUE_BRAND_COPY as COPY } from "@/lib/venueBrand";
import { formatInstagramHandle, parseInstagramHandle, SHARE_DETAILS_COPY, type VenueShareDetails } from "@/lib/venueShareDetails";
import { fetchVenueShareDetails, patchVenueShareDetails } from "@/lib/venueShareDetailsClient";

/** The bar's Instagram @name: the same saved one as "On shared pictures", whose other choices go back unchanged. */
export const InstagramField = ({ venueId }: { venueId: string }) => {
  const [details, setDetails] = useState<VenueShareDetails | null>(null);
  const [draft, setDraft] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [note, setNote] = useState<{ kind: "success" | "error"; text: string } | null>(null);

  useEffect(() => {
    let cancelled = false;
    fetchVenueShareDetails(venueId).then(
      (next) => !cancelled && setDetails(next),
      () => !cancelled && setNote({ kind: "error", text: SHARE_DETAILS_COPY.loadFailed }),
    );
    return () => {
      cancelled = true;
    };
  }, [venueId]);

  const saved = details?.instagramHandle ? formatInstagramHandle(details.instagramHandle) : "";
  const value = draft ?? saved;

  const save = async () => {
    if (!details || saving) return;
    const handle = parseInstagramHandle(value);
    if (!handle.ok) return setNote({ kind: "error", text: handle.error });
    setSaving(true);
    setNote(null);
    try {
      setDetails(await patchVenueShareDetails(venueId, { ...details, instagramHandle: handle.handle }));
      setDraft(null);
      setNote({ kind: "success", text: COPY.saved });
    } catch (error) {
      setNote({ kind: "error", text: error instanceof Error ? error.message : COPY.saveFailed });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-2">
      <label htmlFor={`brand-instagram-${venueId}`} className={labelClass}>
        Instagram
      </label>
      <div className="flex gap-2">
        <input
          id={`brand-instagram-${venueId}`}
          type="text"
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          disabled={!details}
          value={value}
          placeholder={SHARE_DETAILS_COPY.handlePlaceholder}
          onChange={(event) => {
            setDraft(event.target.value);
            setNote(null);
          }}
          className={`${inputClass} min-w-0 flex-1`}
        />
        {draft !== null && draft !== saved ? (
          <button type="button" onClick={() => void save()} disabled={saving} className={`${saveClass} shrink-0`}>
            {COPY.save}
          </button>
        ) : null}
      </div>
      {note ? <FeedbackNote feedback={note} /> : null}
    </div>
  );
};
