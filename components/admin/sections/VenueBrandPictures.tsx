"use client";

import { useState } from "react";
import { useVenueBrand } from "@/components/owner/brand/useVenueBrand";
import { VENUE_BRAND_COPY as COPY } from "@/lib/venueBrand";
import { changeVenueBrand } from "@/lib/venueBrandClient";

/** The bar's own logo and photos on the admin venue form, each with Remove. Nothing when it has none. */
export const VenueBrandPictures = ({ venueId }: { venueId: string }) => {
  const { brand, setBrand } = useVenueBrand(venueId, "admin");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const pictures = brand ? [...(brand.logo ? [brand.logo] : []), ...brand.photos] : [];
  if (!pictures.length) return null;

  const remove = async (path: string) => {
    setBusy(true);
    setError(null);
    try {
      setBrand(await changeVenueBrand(venueId, { type: "remove", path }, "admin"));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : COPY.saveFailed);
    } finally {
      setBusy(false);
    }
  };

  return (
    <section aria-label="Logo and photos" className="mt-6 rounded-lg border border-slate-200 bg-white px-4 py-3">
      <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Logo and photos</p>
      <div className="mt-2 flex flex-wrap gap-3">
        {pictures.map((picture, index) => (
          <div key={picture.path} className="w-24 text-center">
            <img src={picture.url} crossOrigin="anonymous" alt={`Picture ${index + 1}`} className="h-24 w-24 rounded-lg bg-slate-400 object-contain" />
            <button
              type="button"
              disabled={busy}
              onClick={() => void remove(picture.path)}
              aria-label={`${COPY.remove} picture ${index + 1}`}
              className="min-h-11 text-sm font-semibold text-red-700 disabled:opacity-50"
            >
              {COPY.remove}
            </button>
          </div>
        ))}
      </div>
      {error ? (
        <p role="alert" className="text-xs font-semibold text-red-700">
          {error}
        </p>
      ) : null}
    </section>
  );
};
