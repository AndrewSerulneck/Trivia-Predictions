/** The funny filters. Which player gets which is decided elsewhere; a filter never names a game. */
export type FunnyFilterId = "brainiac" | "crown" | "nerd" | "dunce" | "empty";

export const FUNNY_FILTER_NAMES: Record<FunnyFilterId, string> = {
  brainiac: "Brainiac",
  crown: "Crown",
  nerd: "Nerd",
  dunce: "Dunce",
  empty: "Empty Head",
};

/** Where a head goes: the middle of its eyes, in story units (1080 × 1920), and how many of them make one head unit. */
export interface Seat {
  x: number;
  y: number;
  scale: number;
}

type SceneId = Exclude<FunnyFilterId, "crown">;

/** For one to four people. In each row the last seat is the front one: drawn last, for whoever is nearest the camera. */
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
  dunce: [
    [{ x: 540, y: 626, scale: 2.02 }],
    [{ x: 290, y: 640, scale: 1.3 }, { x: 790, y: 640, scale: 1.3 }],
    [{ x: 200, y: 560, scale: 1.05 }, { x: 880, y: 560, scale: 1.05 }, { x: 540, y: 760, scale: 1.25 }],
    [{ x: 210, y: 480, scale: 0.95 }, { x: 820, y: 480, scale: 0.95 }, { x: 330, y: 850, scale: 1.05 }, { x: 760, y: 850, scale: 1.05 }],
  ],
  empty: [
    [{ x: 508, y: 800, scale: 2.42 }],
    [{ x: 240, y: 720, scale: 1.45 }, { x: 740, y: 860, scale: 1.55 }],
    [{ x: 858, y: 665, scale: 1.22 }, { x: 178, y: 625, scale: 1.22 }, { x: 490, y: 930, scale: 1.68 }],
    [{ x: 190, y: 560, scale: 1.1 }, { x: 800, y: 600, scale: 1.1 }, { x: 290, y: 950, scale: 1.2 }, { x: 760, y: 980, scale: 1.2 }],
  ],
};

export const MAX_FUNNY_FACES = 4;
