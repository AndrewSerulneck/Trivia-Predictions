"use client";

import { useCallback, useEffect, useState } from "react";
import type { VenueBrand } from "@/lib/venueBrand";
import { fetchVenueBrand, type VenueBrandHost } from "@/lib/venueBrandClient";

/** A venue's brand, loaded once. `setBrand` is for the reply of a change; one for a venue left behind is ignored. */
export const useVenueBrand = (venueId: string, host: VenueBrandHost = "owner") => {
  const [loaded, setLoaded] = useState<{ venueId: string; brand: VenueBrand | null } | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!venueId) return;
    let cancelled = false;
    fetchVenueBrand(venueId, host).then(
      (brand) => !cancelled && setLoaded({ venueId, brand }),
      () => !cancelled && setLoaded({ venueId, brand: null }),
    );
    return () => {
      cancelled = true;
    };
  }, [venueId, host, attempt]);

  const mine = loaded?.venueId === venueId ? loaded : null;
  const setBrand = useCallback(
    (brand: VenueBrand) => setLoaded((current) => (current?.venueId === venueId ? { venueId, brand } : current)),
    [venueId],
  );
  const retry = useCallback(() => {
    setLoaded(null);
    setAttempt((n) => n + 1);
  }, []);
  return { brand: mine?.brand ?? null, failed: mine !== null && mine.brand === null, retry, setBrand };
};
