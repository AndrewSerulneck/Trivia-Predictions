"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { textLinkClass } from "@/components/owner/account/accountUi";
import { useVenueBrand } from "@/components/owner/brand/useVenueBrand";
import { VenueBrandLoader } from "@/components/owner/brand/VenueBrandLoader";
import { Dropdown } from "@/components/ui/Dropdown";
import { HightopLoader } from "@/components/ui/HightopLoader";
import { ownerAuthRecoveryPath } from "@/lib/ownerAuthCodes";

// Account Settings, "Your brand" (docs/instagram-growth-plan.md Phase B1). Loaded only when the row is opened.

type Venue = { id: string; name: string };

const OneVenue = ({ venueId }: { venueId: string }) => (
  <VenueBrandLoader venueId={venueId} state={useVenueBrand(venueId)} withInstagram />
);

export const BrandRowPanel = () => {
  const router = useRouter();
  const [venues, setVenues] = useState<Venue[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [picked, setPicked] = useState<string | null>(null);

  const load = useCallback(async () => {
    setFailed(false);
    try {
      const response = await fetch("/api/owner/venues");
      const data = (await response.json().catch(() => ({}))) as { ok?: boolean; venues?: Venue[]; code?: string };
      if (response.status === 401) {
        router.push(ownerAuthRecoveryPath(data.code));
        return;
      }
      if (!response.ok || !data.ok) throw new Error("load failed");
      setVenues(data.venues ?? []);
    } catch {
      setFailed(true);
    }
  }, [router]);

  useEffect(() => {
    void load();
  }, [load]);

  if (failed) {
    return (
      <div className="flex flex-col">
        <p className="text-sm font-semibold text-ht-muted">Couldn&apos;t load your venues.</p>
        <button type="button" onClick={() => void load()} className={textLinkClass}>
          Try again
        </button>
      </div>
    );
  }
  if (!venues) return <HightopLoader size="md" className="py-4" />;
  const venueId = picked ?? venues[0]?.id;
  if (!venueId) return <p className="text-sm font-semibold text-ht-muted">No venue found for this account.</p>;

  return (
    <div className="space-y-4">
      {venues.length > 1 ? (
        <Dropdown
          value={venueId}
          onChange={setPicked}
          options={venues.map((venue) => ({ value: venue.id, label: venue.name }))}
          ariaLabel="Select venue"
          size="sm"
          className="min-h-11 rounded-xl border border-ht-elevated-2 bg-ht-elevated px-3 text-sm font-bold text-ht-primary outline-none focus:border-ht-cyan-400"
        />
      ) : null}
      <OneVenue key={venueId} venueId={venueId} />
    </div>
  );
};
