/** The funny filters. Which player gets which is decided elsewhere; a filter never names a game. */
export type FunnyFilterId = "brainiac" | "crown" | "nerd" | "dunce" | "empty";

export const FUNNY_FILTER_NAMES: Record<FunnyFilterId, string> = {
  brainiac: "Brainiac",
  crown: "Crown",
  nerd: "Nerd",
  dunce: "Dunce",
  empty: "Empty Head",
};

export const isFunnyFilter = (id: string): id is FunnyFilterId => id in FUNNY_FILTER_NAMES;

/** Crown sits on the player's own photo; the others replace everything but the face. */
export const isWholeScene = (filter: FunnyFilterId): boolean => filter !== "crown";

/** The moment (seconds) a photo shows of what moves live, so a redrawn photo never changes. */
export const STILL_MOMENT = 0.62;

/** Where a head goes: the middle of its eyes, in picture units (1080 wide), and how many of them make one head unit. */
export interface Seat {
  x: number;
  y: number;
  scale: number;
}

type SceneId = Exclude<FunnyFilterId, "crown">;

/** On a Story, for one to four people. In each row the last seat is the front one: drawn last, for whoever is nearest the camera. */
export const SEATS: Record<SceneId, readonly (readonly Seat[])[]> = {
  brainiac: [
    [{ x: 540, y: 818, scale: 2.06 }],
    [{ x: 290, y: 760, scale: 1.4 }, { x: 760, y: 850, scale: 1.55 }],
    [{ x: 192, y: 680, scale: 1.24 }, { x: 888, y: 680, scale: 1.24 }, { x: 540, y: 965, scale: 1.5 }],
    [{ x: 210, y: 560, scale: 1.1 }, { x: 850, y: 600, scale: 1.1 }, { x: 290, y: 930, scale: 1.25 }, { x: 770, y: 960, scale: 1.3 }],
  ],
  nerd: [
    [{ x: 540, y: 640, scale: 2.75 }],
    [{ x: 290, y: 640, scale: 1.85 }, { x: 770, y: 760, scale: 1.95 }],
    [{ x: 850, y: 560, scale: 1.55 }, { x: 230, y: 560, scale: 1.55 }, { x: 540, y: 850, scale: 2 }],
    [{ x: 230, y: 470, scale: 1.4 }, { x: 830, y: 500, scale: 1.4 }, { x: 310, y: 850, scale: 1.55 }, { x: 770, y: 880, scale: 1.6 }],
  ],
  // Small and high enough that the shirt can be read above the words.
  dunce: [
    [{ x: 540, y: 525, scale: 1.6 }],
    [{ x: 290, y: 620, scale: 1.3 }, { x: 790, y: 620, scale: 1.3 }],
    [{ x: 200, y: 520, scale: 1.05 }, { x: 880, y: 520, scale: 1.05 }, { x: 540, y: 690, scale: 1.15 }],
    [{ x: 210, y: 440, scale: 0.9 }, { x: 820, y: 440, scale: 0.9 }, { x: 330, y: 760, scale: 0.95 }, { x: 760, y: 760, scale: 0.95 }],
  ],
  empty: [
    [{ x: 508, y: 800, scale: 2.42 }],
    [{ x: 240, y: 720, scale: 1.45 }, { x: 740, y: 860, scale: 1.55 }],
    [{ x: 858, y: 665, scale: 1.22 }, { x: 178, y: 625, scale: 1.22 }, { x: 490, y: 930, scale: 1.68 }],
    [{ x: 190, y: 560, scale: 1.1 }, { x: 800, y: 600, scale: 1.1 }, { x: 290, y: 950, scale: 1.2 }, { x: 760, y: 980, scale: 1.2 }],
  ],
};

export const MAX_FUNNY_FACES = 4;

/** A Post (1080 × 1350) shows the same scene, smaller and moved up, so the heads still clear the words. */
const POST = { zoom: 0.72, up: 40, backgroundUp: 228 };

/** The seats for `people` at a picture height, and how far up the scene's background moves. */
export const stageOf = (scene: SceneId, people: number, height: number): { seats: readonly Seat[]; up: number } => {
  const seats = SEATS[scene][Math.min(people, MAX_FUNNY_FACES) - 1];
  if (height >= 1920) return { seats, up: 0 };
  const { zoom, up, backgroundUp } = POST;
  return { seats: seats.map(({ x, y, scale }) => ({ x: 540 + (x - 540) * zoom, y: y * zoom - up, scale: scale * zoom })), up: backgroundUp };
};
