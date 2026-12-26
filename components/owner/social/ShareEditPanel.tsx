"use client";

import { Check, chipClass, Labelled, outlineButton } from "@/components/owner/social/shareUi";
import { SHARE_SOCIAL_COPY as COPY } from "@/lib/promo/promoCopy";
import type { PromoPrize } from "@/lib/promo/promoPrizes";
import { formatInstagramHandle, INSTAGRAM_HANDLE_INVALID_MESSAGE, SHARE_DETAILS_COPY } from "@/lib/venueShareDetails";

// What "Edit" opens in Share to social: the prize, address, Instagram handle and photo on THIS post. None of the ticks changes
// the venue's "On shared pictures" setting for players' share pictures (Andrew, 2026-11-04).

export type ShareEditPanelProps = {
  prizes: readonly PromoPrize[];
  hiddenPrizeIds: readonly string[];
  onTogglePrize: (id: string) => void;
  address: { value: string; on: boolean; onToggle: () => void } | null;
  /** Null until the venue's share details have loaded. */
  handle: {
    saved: string | null;
    on: boolean;
    onToggle: () => void;
    draft: string;
    onDraft: (value: string) => void;
    draftValid: boolean;
    canSave: boolean;
    saving: boolean;
    error: string | null;
    onSave: () => void;
  } | null;
  detailsFailed: boolean;
  onRetryDetails: () => void;
  onChangePhoto: () => void;
};

export const ShareEditPanel = ({
  prizes,
  hiddenPrizeIds,
  onTogglePrize,
  address,
  handle,
  detailsFailed,
  onRetryDetails,
  onChangePhoto,
}: ShareEditPanelProps) => (
  <div className="space-y-2">
    {prizes.map((prize) => {
      const on = !hiddenPrizeIds.includes(prize.id);
      return (
        <button key={prize.id} type="button" aria-pressed={on} onClick={() => onTogglePrize(prize.id)} className={chipClass(on)}>
          <Labelled label={COPY.prizeLabel} value={prize.headline} note={prize.howToWin} />
          <Check on={on} />
        </button>
      );
    })}
    {prizes.length > 0 && prizes.every((prize) => hiddenPrizeIds.includes(prize.id)) ? (
      <p className="text-xs font-semibold text-ht-muted">{COPY.noPrizeShown}</p>
    ) : null}
    {address ? (
      <button type="button" aria-pressed={address.on} onClick={address.onToggle} className={chipClass(address.on)}>
        <Labelled label={COPY.addressLabel} value={address.value} />
        <Check on={address.on} />
      </button>
    ) : null}
    {detailsFailed ? (
      <div role="alert" className="flex items-center justify-between gap-3">
        <p className="text-footnote font-semibold text-ht-muted">{COPY.detailsLoadFailed}</p>
        <button type="button" onClick={onRetryDetails} className="min-h-11 shrink-0 rounded-lg px-2 text-sm font-black text-ht-cyan-300">
          {COPY.detailsRetry}
        </button>
      </div>
    ) : null}
    {handle ? (
      <>
        <button type="button" aria-pressed={handle.on} onClick={handle.onToggle} className={chipClass(handle.on)}>
          <Labelled label={COPY.instagramHandle} value={handle.saved ? formatInstagramHandle(handle.saved) : undefined} />
          <Check on={handle.on} />
        </button>
        {handle.on && !handle.saved ? (
          <div className="space-y-1">
            <div className="flex gap-2">
              <input
                type="text"
                aria-label={COPY.instagramHandle}
                autoCapitalize="none"
                autoCorrect="off"
                spellCheck={false}
                value={handle.draft}
                onChange={(event) => handle.onDraft(event.target.value)}
                placeholder={SHARE_DETAILS_COPY.handlePlaceholder}
                className="min-w-0 flex-1 rounded-xl border border-ht-hairline bg-ht-elevated px-3 py-2.5 text-base font-semibold text-ht-primary"
              />
              <button type="button" onClick={handle.onSave} disabled={!handle.canSave} className={`shrink-0 ${outlineButton}`}>
                {handle.saving ? COPY.savingHandle : COPY.saveHandle}
              </button>
            </div>
            {handle.error || !handle.draftValid ? (
              <p role="alert" className="text-xs font-bold text-ht-rose-300">
                {handle.error ?? INSTAGRAM_HANDLE_INVALID_MESSAGE}
              </p>
            ) : null}
          </div>
        ) : null}
      </>
    ) : null}
    <button type="button" onClick={onChangePhoto} className={`w-full ${outlineButton}`}>
      {COPY.changePhoto}
    </button>
  </div>
);
