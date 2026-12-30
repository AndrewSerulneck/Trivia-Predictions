/** The funny filters. Which player gets which is decided elsewhere; a filter never names a game. */
export type FunnyFilterId = "brainiac" | "crown" | "nerd" | "genius" | "dunce" | "empty";

export const FUNNY_FILTER_NAMES: Record<FunnyFilterId, string> = {
  brainiac: "Brainiac",
  crown: "Crown",
  nerd: "Nerd",
  genius: "Mad Genius",
  dunce: "Dunce",
  empty: "Empty Head",
};

export const isFunnyFilter = (id: string): id is FunnyFilterId => id in FUNNY_FILTER_NAMES;

/** On the player's own photo; the others replace everything but the face. */
type OnPhotoId = "crown" | "genius";
export type SceneId = Exclude<FunnyFilterId, OnPhotoId>;
export const isWholeScene = (filter: FunnyFilterId): filter is SceneId => filter !== "crown" && filter !== "genius";

/** The moment (seconds) a photo shows of what moves live, so a redrawn photo never changes. */
export const STILL_MOMENT = 0.62;

/** Where a head goes: the middle of its eyes, in picture units (1080 wide), and how many of them make one head unit. */
export interface Seat {
  x: number;
  y: number;
  scale: number;
}

/**
 * On a Story, for one to four people. Our logo is top right (884 to 1024 across, 262 to 398 down): heads and lids stay
 * off it. In each row the last seat is the front one: drawn last, for whoever is nearest the camera.
 */
export const SEATS: Record<SceneId, readonly (readonly Seat[])[]> = {
  brainiac: [
    [{ x: 540, y: 800, scale: 2.2 }],
    [{ x: 290, y: 760, scale: 1.4 }, { x: 760, y: 880, scale: 1.55 }],
    [{ x: 225, y: 430, scale: 1.02 }, { x: 625, y: 430, scale: 1.02 }, { x: 800, y: 945, scale: 1.25 }],
    [{ x: 215, y: 425, scale: 0.96 }, { x: 660, y: 425, scale: 0.96 }, { x: 270, y: 935, scale: 1.12 }, { x: 785, y: 950, scale: 1.18 }],
  ],
  nerd: [
    [{ x: 540, y: 640, scale: 2.75 }],
    [{ x: 290, y: 640, scale: 1.85 }, { x: 770, y: 760, scale: 1.95 }],
    [{ x: 590, y: 400, scale: 1.45 }, { x: 215, y: 400, scale: 1.45 }, { x: 830, y: 865, scale: 1.6 }],
    [{ x: 250, y: 350, scale: 1.3 }, { x: 705, y: 370, scale: 1.3 }, { x: 300, y: 870, scale: 1.4 }, { x: 790, y: 890, scale: 1.4 }],
  ],
  // Small and high enough that the shirt can be read above the words.
  dunce: [
    [{ x: 540, y: 525, scale: 1.6 }],
    [{ x: 290, y: 620, scale: 1.3 }, { x: 790, y: 620, scale: 1.3 }],
    [{ x: 200, y: 520, scale: 1.05 }, { x: 800, y: 520, scale: 1.05 }, { x: 540, y: 690, scale: 1.15 }],
    [{ x: 180, y: 430, scale: 0.9 }, { x: 610, y: 430, scale: 0.9 }, { x: 395, y: 745, scale: 0.95 }, { x: 850, y: 745, scale: 0.95 }],
  ],
  empty: [
    [{ x: 436, y: 800, scale: 2.2 }],
    [{ x: 240, y: 720, scale: 1.45 }, { x: 740, y: 860, scale: 1.55 }],
    [{ x: 600, y: 420, scale: 1.25 }, { x: 205, y: 410, scale: 1.25 }, { x: 800, y: 930, scale: 1.4 }],
    [{ x: 230, y: 380, scale: 1.2 }, { x: 645, y: 400, scale: 1.2 }, { x: 290, y: 890, scale: 1.25 }, { x: 800, y: 910, scale: 1.25 }],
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

/** Each face at its seat, from above the eyebrows to the chin: what nothing may be drawn over. */
export const seatedFaces = (scene: SceneId, people: number, height: number): { x: number; y: number; width: number; height: number }[] =>
  stageOf(scene, people, height).seats.map(({ x, y, scale }) => ({ x: x - 62 * scale, y: y - 62 * scale, width: 124 * scale, height: 167 * scale }));
