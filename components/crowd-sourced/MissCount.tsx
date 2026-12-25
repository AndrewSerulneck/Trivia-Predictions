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
