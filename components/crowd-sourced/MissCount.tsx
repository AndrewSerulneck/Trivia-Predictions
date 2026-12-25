import { CROWD_SOURCED_RULES as RULES } from "@/lib/crowdSourced/rules";
import { GAME_THEME } from "@/lib/themeTokens";

const THEME = GAME_THEME.crowdSourced;

/** How many misses the team answering has had. Lamps only (crowd-sourced-plan.md §4). */
export const MissCount = ({ misses, className = "" }: { misses: number; className?: string }) => (
  <p role="img" aria-label={`Misses: ${misses} of ${RULES.missesPerBoard}`} className={`flex flex-wrap items-center gap-x-2 gap-y-1 ${className}`}>
    <span>Misses</span>
    <span className="flex gap-[5px]">
      {Array.from({ length: RULES.missesPerBoard }, (_, i) => (
        <span key={i} data-miss={i < misses || undefined} className={`h-[13px] w-[13px] rounded-full border-2 transition-colors duration-300 ${i < misses ? THEME.miss.on : THEME.miss.off}`} />
      ))}
    </span>
  </p>
);

/** The same lamps on a banner, in its own ink. The newest has a name, so that it can land after the words. */
export const BannerMisses = ({ misses }: { misses: number }) => (
  <span className="flex shrink-0 gap-2.5">
    {Array.from({ length: RULES.missesPerBoard }, (_, i) => (
      <span
        key={i}
        data-fx={i === misses - 1 ? "callout-miss" : undefined}
        className={`h-[22px] w-[22px] rounded-full border-[3px] border-current group-data-[tight]/callout:h-4 group-data-[tight]/callout:w-4 ${i < misses ? "bg-current" : ""}`}
      />
    ))}
  </span>
);
