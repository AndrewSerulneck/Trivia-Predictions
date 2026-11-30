// The crowd of 100 on its stage, standing still (docs/crowd-sourced-plan.md D20). Phase 8's canvas engine replaces it.
// Decoration, so hidden from screen readers.

const PEOPLE = Array.from({ length: 100 }, (_, i) => {
  const row = Math.floor(i / 25);
  const col = i % 25;
  const jitter = ((i * 73) % 7) - 3;
  return {
    x: 14 + (col + (row % 2 ? 0.5 : 0)) * (328 / 24.5) + jitter * 0.5,
    y: 292 - (3 - row) * 17 + jitter * 0.4,
    fill: ["#8C4A70", "#7A3B5E", "#9A5A7E"][i % 3],
  };
});

const SPOTLIGHTS = [72, 179, 286];

export const CrowdStage = ({ className = "" }: { className?: string }) => (
  <svg aria-hidden="true" viewBox="0 0 358 300" preserveAspectRatio="xMidYMax slice" className={`block w-full rounded-[20px] ${className}`}>
    <defs>
      <radialGradient id="cs-stage" cx="0.5" cy="0.35" r="0.8">
        <stop offset="0" stopColor="#5C1440" />
        <stop offset="1" stopColor="#22081A" />
      </radialGradient>
      <linearGradient id="cs-beam" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#FFF1C9" stopOpacity="0.3" />
        <stop offset="1" stopColor="#FFF1C9" stopOpacity="0" />
      </linearGradient>
    </defs>
    <rect width="358" height="300" fill="url(#cs-stage)" />
    {SPOTLIGHTS.map((x) => (
      <g key={x}>
        <polygon points={`${x - 7},8 ${x + 7},8 ${x + 70},300 ${x - 70},300`} fill="url(#cs-beam)" />
        <ellipse cx={x} cy="8" rx="9" ry="4" fill="#FFF1C9" />
      </g>
    ))}
    {PEOPLE.map((p, i) => (
      <g key={i} transform={`translate(${p.x} ${p.y}) scale(1.45)`} fill={p.fill}>
        <circle cy="-9" r="2.7" />
        <path d="M-3.4 0V-3Q-3.4-6 0-6T3.4-3V0Z" />
      </g>
    ))}
  </svg>
);
