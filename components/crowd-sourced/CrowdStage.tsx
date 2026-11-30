// The crowd of 100 on its stage, standing still (docs/crowd-sourced-plan.md D20). Phase 8's canvas engine replaces the
// drawing; what it shows stays: who has joined, the three spotlights, and the lean of the Swing.
import { CROWD_SOURCED_RULES as RULES } from "@/lib/crowdSourced/rules";
import type { TeamId } from "@/lib/crowdSourced/types";
import { stageLabel, type StageGroup } from "@/lib/crowdSourced/words";
import { GAME_THEME } from "@/lib/themeTokens";

const THEME = GAME_THEME.crowdSourced;

const PEOPLE = Array.from({ length: RULES.crowdSize }, (_, i) => {
  const row = Math.floor(i / 25);
  const col = i % 25;
  const jitter = ((i * 73) % 7) - 3;
  return {
    x: 14 + (col + (row % 2 ? 0.5 : 0)) * (328 / 24.5) + jitter * 0.5,
    y: 292 - (3 - row) * 17 + jitter * 0.4,
    fill: ["#8C4A70", "#7A3B5E", "#9A5A7E"][i % 3],
    /** Joins the stage in this order, so a group comes from all over the crowd. */
    turn: (i * 37) % RULES.crowdSize,
  };
});

/** Across the stage, in hundredths of its width. */
const SPOTLIGHTS = [20, 50, 80];

const PERSON = "M-3.4 0V-3Q-3.4-6 0-6T3.4-3V0Z";

/** The group standing above its answer. A short stage has no room for it and lights those people in the crowd instead. */
const Group = ({ group, wide }: { group: StageGroup; wide: boolean }) => {
  const rows = group.points <= 12 ? 1 : group.points <= 28 ? 2 : group.points <= 54 ? 3 : 4;
  const perRow = Math.ceil(group.points / rows);
  const pitch = Math.min(9, 162 / perRow);
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 170 60"
      preserveAspectRatio="xMidYMax meet"
      className={`min-h-0 flex-1 ${wide ? "w-1/2" : "w-full"} [@media(max-height:700px)]:hidden ${group.latest ? THEME.personNew : THEME.personLit}`}
    >
      {Array.from({ length: group.points }, (_, j) => {
        const row = Math.floor(j / perRow);
        const inRow = row === rows - 1 ? group.points - row * perRow : perRow;
        return (
          <g key={j} transform={`translate(${85 + ((j % perRow) - (inRow - 1) / 2) * pitch} ${58 - (rows - 1 - row) * 14}) scale(1.15)`}>
            <circle cy="-9" r="2.7" />
            <path d={PERSON} />
          </g>
        );
      })}
    </svg>
  );
};

const LEAN: Record<TeamId, string> = { regulars: "-rotate-[4deg] scale-[0.94]", walk_ins: "rotate-[4deg] scale-[0.94]" };

export const CrowdStage = ({
  className = "",
  groups = [],
  slots = 0,
  lights = SPOTLIGHTS.length,
  lean = null,
}: {
  className?: string;
  groups?: StageGroup[];
  /** Answers in all, so each group keeps its place as others join. */
  slots?: number;
  lights?: number;
  lean?: TeamId | null;
}) => {
  const onStage = groups.reduce((sum, g) => sum + g.points, 0);
  const litBy = (turn: number): StageGroup | undefined => {
    let before = 0;
    return groups.find((g) => turn < (before += g.points));
  };
  return (
    <div
      role={slots ? "img" : undefined}
      aria-label={slots ? stageLabel(groups) : undefined}
      aria-hidden={slots ? undefined : true}
      data-lights={lights}
      data-lean={lean ?? undefined}
      className={`relative w-full overflow-hidden rounded-[20px] ${THEME.stageFill} ${className}`}
    >
      <svg aria-hidden="true" viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 h-full w-full">
        <defs>
          <radialGradient id="cs-stage" cx="0.5" cy="0.35" r="0.8">
            <stop offset="0" stopColor="#5C1440" />
            <stop offset="1" stopColor="#22081A" />
          </radialGradient>
        </defs>
        <rect width="100" height="100" fill="url(#cs-stage)" />
      </svg>
      <div className={`absolute inset-0 origin-bottom transition-transform duration-500 motion-reduce:transition-none ${lean ? LEAN[lean] : ""}`}>
        {/* Stretched to the stage, so each beam falls from its own lamp whatever the stage's shape. */}
        <svg aria-hidden="true" viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 h-full w-full">
          <defs>
            <linearGradient id="cs-beam" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#FFF1C9" stopOpacity="0.3" />
              <stop offset="1" stopColor="#FFF1C9" stopOpacity="0" />
            </linearGradient>
          </defs>
          {SPOTLIGHTS.slice(0, lights).map((x) => (
            <polygon key={x} points={`${x - 2},3 ${x + 2},3 ${x + 20},100 ${x - 20},100`} fill="url(#cs-beam)" />
          ))}
        </svg>
        {/* Never cropped: all of the crowd is always on show. */}
        <svg aria-hidden="true" viewBox="0 222 358 74" className="absolute inset-x-0 bottom-0 w-full">
          {PEOPLE.map((p, i) => {
            const group = p.turn < onStage ? litBy(p.turn) : undefined;
            const lit = group ? `[@media(min-height:701px)]:hidden ${group.latest ? THEME.personNew : THEME.personLit}` : undefined;
            return (
              <g key={i} transform={`translate(${p.x} ${p.y}) scale(1.45)`} fill={p.fill} className={lit}>
                <circle cy="-9" r="2.7" />
                <path d={PERSON} />
              </g>
            );
          })}
        </svg>
        <div aria-hidden="true" className="absolute inset-x-0 top-1.5 grid grid-cols-3 justify-items-center px-[5%]">
          {SPOTLIGHTS.map((x, i) => (
            <svg key={x} viewBox="0 0 20 10" className="h-2.5 w-5" data-lit={i < lights || undefined}>
              <ellipse cx="10" cy="5" rx="9" ry="4" fill={i < lights ? "#FFF1C9" : "none"} stroke={i < lights ? "none" : "#B7799B"} strokeWidth="1.5" />
            </svg>
          ))}
        </div>
        {slots ? (
          <ul
            aria-hidden="true"
            className="absolute inset-x-1 bottom-[58px] top-5 grid auto-rows-fr grid-cols-2 gap-x-1 min-[340px]:bottom-[72px] [@media(min-height:701px)]:bottom-[88px] [@media(min-height:701px)]:top-7"
          >
            {Array.from({ length: slots }, (_, i) => {
              const group = groups[i];
              const wide = i === slots - 1 && slots % 2 === 1;
              return (
                <li key={i} className={`flex min-h-0 min-w-0 flex-col items-center justify-end ${wide ? "col-span-2" : ""}`}>
                  {group ? (
                    <>
                      <Group group={group} wide={wide} />
                      <span
                        className={`flex max-w-full items-baseline gap-1 text-[14px] font-extrabold leading-[18px] min-[340px]:text-[16px] ${group.latest ? THEME.accent : THEME.stageText}`}
                      >
                        <span className="truncate">{group.label}</span>
                        <span className={`font-black tabular-nums ${THEME.accent}`}>{group.points}</span>
                      </span>
                    </>
                  ) : null}
                </li>
              );
            })}
          </ul>
        ) : null}
      </div>
    </div>
  );
};
