"use client";

import type { PopupAd } from "@/components/live-trivia/types";
import { useAdTracking } from "@/components/ui/AdBanner";

/** The sponsor's picture. In a break it lies over the leaderboard only, so the countdown stays in sight (S5). */
export const SponsorAd = ({ ad, isInBreak, onClose }: { ad: PopupAd; isInBreak: boolean; onClose: () => void }) => {
  const link = useAdTracking(ad.id);
  const card = (
    <section
      aria-label="Sponsor"
      className={`flex w-full flex-col bg-slate-900 px-[16px] pb-[12px] ${isInBreak ? "h-full rounded-t-[24px]" : "max-h-full max-w-md rounded-[24px]"}`}
    >
      <div className="flex shrink-0 items-center justify-between">
        <p className="text-[15px] font-bold text-slate-400">Sponsor</p>
        <button type="button" onClick={onClose} className="min-h-[44px] !border-0 bg-transparent px-[8px] text-[18px] !font-extrabold text-white">
          Close
        </button>
      </div>
      <a href={link.href} onClick={link.onClick} target="_blank" rel="noreferrer noopener" className={`flex min-h-0 justify-center ${isInBreak ? "flex-1 items-start" : ""}`}>
        <img src={ad.imageUrl} alt={ad.altText || ad.advertiserName} className="max-h-full max-w-full rounded-[14px] object-contain" />
      </a>
    </section>
  );
  if (isInBreak) return card;
  return <div className="fixed inset-0 z-[1250] flex items-center justify-center bg-black/80 p-[16px]">{card}</div>;
};
