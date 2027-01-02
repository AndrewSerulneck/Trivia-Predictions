// The "Play Crowd Sourced" slide's mini crowd (docs/crowd-sourced-tv-display-plan.md D11; Phase 1 mockup "Idle slide"):
// people stand in rows; every 3.2 s a group runs into one of three spotlights and back. Pure and wall-clock driven, so
// two TVs in one room move together and a remount lands mid-run, never back at the start. No randomness.

export const INVITE_CANVAS = { width: 1120, height: 380 } as const;

/** One run: out, a pause under the light, back home. */
export const INVITE_CYCLE_MS = 3_200;
const RUN_MS = 650;
const STAY_UNTIL_MS = 2_400;
const STAGGER_MS = 16;
const HOP_PX = 34;

const CONES = [0.2, 0.5, 0.8].map((x) => x * INVITE_CANVAS.width);
/** How many run into each light, in turn. */
const GROUPS = [14, 9, 6] as const;
const CONE_FLOOR_Y = 172;
const ROWS = [262, 308, 354] as const;
const PER_ROW = 20;
const SLOT_GAP = 30;
const GROUP_COLUMNS = 7;

export type InvitePerson = { x: number; y: number; scale: number; row: number; lit: "lime" | "cream" | null; pose: "stand" | "up" };
export type InviteFrame = { cone: number; strength: number; people: InvitePerson[] };

type Home = { x: number; y: number; scale: number; row: number };

const HOMES: Home[] = ROWS.flatMap((y, row) =>
  Array.from({ length: PER_ROW }, (_, i) => {
    const gap = INVITE_CANVAS.width / PER_ROW;
    // Back rows sit half a step over, so heads show between the shoulders in front.
    return { x: gap * (i + 0.5) + (row % 2 ? gap / 4 : -gap / 4), y, scale: 2.4 + row * 0.3, row };
  }),
);

/** The people nearest each light, closest first: the same ones run every time. */
const RUNNERS: number[][] = CONES.map((cx, i) =>
  HOMES.map((home, index) => ({ index, d: Math.abs(home.x - cx) + home.row * 12 }))
    .sort((a, b) => a.d - b.d || a.index - b.index)
    .slice(0, GROUPS[i])
    .map((p) => p.index),
);

/** Where person `k` of a group stands under light `cone`: a small block, front row first. */
const slotFor = (cone: number, k: number): { x: number; y: number } => {
  const row = Math.floor(k / GROUP_COLUMNS);
  const inRow = Math.min(GROUP_COLUMNS, GROUPS[cone] - row * GROUP_COLUMNS);
  const col = k % GROUP_COLUMNS;
  return { x: CONES[cone] + (col - (inRow - 1) / 2) * SLOT_GAP, y: CONE_FLOOR_Y - row * 22 };
};

const ease = (u: number): number => (u <= 0 ? 0 : u >= 1 ? 1 : 1 - (1 - u) ** 3);

/** How far along person `k`'s run is at `msIntoCycle`: 0 home, 1 under the light. */
const runOf = (msIntoCycle: number, k: number): number => {
  const out = ease((msIntoCycle - k * STAGGER_MS) / RUN_MS);
  const back = ease((msIntoCycle - STAY_UNTIL_MS - k * STAGGER_MS) / RUN_MS);
  return out * (1 - back);
};

/** How long nobody will move for, from this moment: 0 while anybody runs. */
export const inviteStillForMs = (nowMs: number): number => {
  const cycle = Math.floor(nowMs / INVITE_CYCLE_MS);
  const into = nowMs - cycle * INVITE_CYCLE_MS;
  const group = GROUPS[((cycle % GROUPS.length) + GROUPS.length) % GROUPS.length];
  const runMs = RUN_MS + (group - 1) * STAGGER_MS;
  if (into < runMs) return 0;
  if (into < STAY_UNTIL_MS) return STAY_UNTIL_MS - into;
  return into < STAY_UNTIL_MS + runMs ? 0 : INVITE_CYCLE_MS - into;
};

/** The whole crowd at a moment. `still`: everybody home, no light on (reduced motion, or a slow TV). */
export const inviteFrame = (nowMs: number, still: boolean): InviteFrame => {
  const cycle = Math.floor(nowMs / INVITE_CYCLE_MS);
  const cone = ((cycle % CONES.length) + CONES.length) % CONES.length;
  const into = nowMs - cycle * INVITE_CYCLE_MS;
  const runners = new Map(RUNNERS[cone].map((index, k) => [index, k]));
  const lit = cone === 1 ? "lime" : "cream";
  let strength = 0;
  const people = HOMES.map((home, index): InvitePerson => {
    const k = runners.get(index);
    if (still || k === undefined) return { ...home, lit: null, pose: "stand" };
    const u = runOf(into, k);
    strength = Math.max(strength, u);
    const slot = slotFor(cone, k);
    return {
      x: home.x + (slot.x - home.x) * u,
      y: home.y + (slot.y - home.y) * u - Math.sin(Math.PI * u) * HOP_PX * (u < 1 ? 1 : 0),
      scale: home.scale,
      row: home.row,
      lit: u > 0.5 ? lit : null,
      pose: u > 0.95 ? "up" : "stand",
    };
  });
  return { cone, strength: still ? 0 : strength, people };
};

export const INVITE_CONES = CONES;
export const INVITE_CONE_FLOOR_Y = CONE_FLOOR_Y;
