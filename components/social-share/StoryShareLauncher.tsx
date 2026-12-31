"use client";

import { useMemo, useState } from "react";
import { Camera } from "lucide-react";
import type { StorySharePayload } from "@/lib/socialShare/contracts";
import { SHARE_DESIGN_LABEL, SHARE_SELFIE_LABEL, SHARE_VICTORY_DESIGN_LABEL, SHARE_VICTORY_SELFIE_LABEL } from "@/lib/socialShare/copyPresets";
import { applyShareVenue } from "@/lib/socialShare/shareVenue";
import { prepareStorySharePayload, storyPayloadContentKey } from "@/lib/socialShare/storyPayloads";
import { QuietButton } from "./QuietButton";
import { StoryCaptureModal, type StoryShareMode } from "./StoryCaptureModal";
import { useSelfieFilters } from "./useSelfieFilters";
import { useShareVenue } from "./useShareVenue";

interface StoryShareLauncherProps {
  payload: StorySharePayload;
  className?: string;
  /** For a win screen that would move on by itself: hold it while the sheet is open, or the sheet goes with it. */
  onOpenChange?: (open: boolean) => void;
}

/** A win, a prize or a podium place is a victory; 12th place isn't, and nor is any place on 0 points. */
const isVictory = ({ isChampion, finalRank, finalPoints }: StorySharePayload): boolean =>
  (finalPoints == null || finalPoints > 0) && (isChampion === true || (finalRank != null && finalRank >= 1 && finalRank <= 3));

/**
 * The open share sheet. Mounted only while open, so a closed button costs nothing (9f.3, R7) and every
 * open starts fresh. It holds the payload steady: the same content keeps the same prepared story however
 * often the host re-renders with a new object or a new `achievedAtIso`, so the pictures are drawn once and
 * a captured selfie survives (R5). `achievedAtIso` is pinned to the moment the sheet opened.
 */
function StoryShareSheet({ payload, startWith, onClose }: Pick<StoryShareLauncherProps, "payload"> & { startWith: StoryShareMode; onClose: () => void }) {
  const { venue, ready: venueReady } = useShareVenue(payload.venueId, true);
  const [openedAtIso] = useState(payload.achievedAtIso);
  const contentKey = storyPayloadContentKey(payload);
  // eslint-disable-next-line react-hooks/exhaustive-deps -- `contentKey` is the payload's content; the object's identity must not matter.
  const stablePayload = useMemo(() => ({ ...payload, achievedAtIso: openedAtIso }), [contentKey, openedAtIso]);
  const filters = useSelfieFilters(stablePayload);
  const preparedStory = useMemo(() => prepareStorySharePayload(applyShareVenue(stablePayload, venue)), [stablePayload, venue]);

  return (
    <StoryCaptureModal
      isOpen
      onClose={onClose}
      startWith={startWith}
      title={preparedStory.headline}
      subtitle={preparedStory.subheadline}
      preparedStory={preparedStory}
      venueReady={venueReady}
      filters={filters}
    />
  );
}

/** The two share buttons, the same on every win screen: the selfie first, a ready-made design second (I1, I5). */
export function StoryShareLauncher({ payload, className = "", onOpenChange }: StoryShareLauncherProps) {
  const [openWith, setOpenWith] = useState<StoryShareMode | null>(null);
  const changeOpen = (next: StoryShareMode | null) => {
    setOpenWith(next);
    onOpenChange?.(next !== null);
  };

  return (
    <>
      <div className={`flex flex-wrap items-center justify-center gap-x-1 ${className}`}>
        <button
          type="button"
          onClick={() => changeOpen("selfie")}
          className="tp-player-hit-target tp-player-pressable tp-clean-button inline-flex h-11 shrink-0 items-center justify-center gap-2 rounded-full border border-cyan-200/40 bg-cyan-300 px-4 text-sm font-black text-slate-950 shadow-[0_12px_28px_rgba(34,211,238,0.18)] transition hover:bg-cyan-200 "
        >
          <Camera className="h-4 w-4" aria-hidden="true" />
          {isVictory(payload) ? SHARE_VICTORY_SELFIE_LABEL : SHARE_SELFIE_LABEL}
        </button>
        <QuietButton tone="theme" onClick={() => changeOpen("designs")}>{isVictory(payload) ? SHARE_VICTORY_DESIGN_LABEL : SHARE_DESIGN_LABEL}</QuietButton>
      </div>

      {openWith ? <StoryShareSheet payload={payload} startWith={openWith} onClose={() => changeOpen(null)} /> : null}
    </>
  );
}
