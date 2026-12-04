import type { TeamId } from "@/lib/crowdSourced/types";

/** A side is never told apart by colour alone: Regulars are a circle, Walk-Ins a diamond. */
const MARK: Record<TeamId, string> = {
  regulars: "M6 0a6 6 0 1 1 0 12a6 6 0 1 1 0-12z",
  walk_ins: "M6 0L12 6L6 12L0 6z",
};

export const TeamMark = ({ team, className = "h-3 w-3" }: { team: TeamId; className?: string }) => (
  <svg aria-hidden="true" viewBox="0 0 12 12" className={`shrink-0 fill-current ${className}`}>
    <path d={MARK[team]} />
  </svg>
);
