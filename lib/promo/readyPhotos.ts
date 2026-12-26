// Our ready-made photos, for a bar that has none of its own (docs/instagram-growth-plan.md I26, Phase B1b). The files live in
// the venue-brand bucket under `_ready/`, never in this public repo; `npm run ready-photos:sync` puts them there.
//
// Rules for adding one: a real photo whose licence allows commercial use, editing and use by our customers in their own posts
// (read on the source page); no signs, brands, team or league marks, recognizable faces or menu-like dish close-ups; alcohol is
// never the subject. It must not pass for the bar's own place, and no words beside it may say or hint that it is.
// Changed artwork gets a new id (pictures are cached for a year).

import { VENUE_BRAND_BUCKET } from "@/lib/venueBrand";
import type { VenueGameKey } from "@/lib/venueGameCards";

/** CC0 1.0 (public domain): https://creativecommons.org/publicdomain/zero/1.0/ */
export const READY_PHOTO_LICENCE = "CC0 1.0";
/** When every source page below was read and listed the file as CC0. A photo added later gets its own `checked`. */
const CHECKED = "2026-12-26";

export type ReadyPhoto = {
  id: string;
  /** The games it suits. */
  games: readonly VenueGameKey[];
  /** The part to keep in view when cropping, in percent from the left and the top. */
  focus: { x: number; y: number };
  creator: string;
  /** The page that states the licence. */
  source: string;
  /** The file the sync script fetches. */
  download: string;
  licence: typeof READY_PHOTO_LICENCE;
  checked: string;
};

const PHOTOS: readonly Omit<ReadyPhoto, "licence" | "checked">[] = [
  {
    id: "tables-from-above",
    games: ["live_trivia", "crowd-sourced"],
    focus: { x: 55, y: 45 },
    creator: "Semenov Ivan attianart",
    source: "https://commons.wikimedia.org/wiki/File:Restaurant_1_(Unsplash).jpg",
    download: "https://thumb.wikimedia.org/wikipedia/commons/thumb/9/9e/Restaurant_1_%28Unsplash%29.jpg/3840px-Restaurant_1_%28Unsplash%29.jpg",
  },
  {
    id: "patio-from-above",
    games: ["crowd-sourced", "category-blitz", "speed-trivia"],
    focus: { x: 40, y: 55 },
    creator: "Abdullah Öğük abdullahoguk",
    source: "https://commons.wikimedia.org/wiki/File:Waterside_restaurant_(Unsplash).jpg",
    download: "https://thumb.wikimedia.org/wikipedia/commons/thumb/7/76/Waterside_restaurant_%28Unsplash%29.jpg/3840px-Waterside_restaurant_%28Unsplash%29.jpg",
  },
  {
    id: "crowd-red-light",
    games: ["live_trivia", "crowd-sourced", "speed-trivia"],
    focus: { x: 50, y: 60 },
    creator: "Arkady Lifshits overdriv3",
    source: "https://commons.wikimedia.org/wiki/File:Put_your_hands_in_the_air_(Unsplash).jpg",
    download: "https://thumb.wikimedia.org/wikipedia/commons/thumb/6/60/Put_your_hands_in_the_air_%28Unsplash%29.jpg/3840px-Put_your_hands_in_the_air_%28Unsplash%29.jpg",
  },
  {
    id: "friends-at-dusk",
    games: ["crowd-sourced", "category-blitz"],
    focus: { x: 30, y: 55 },
    creator: "Marcos Paixão marcosjtpx",
    source: "https://commons.wikimedia.org/wiki/File:Leiria_sunset_crowd_silhouette_(Unsplash).jpg",
    download: "https://thumb.wikimedia.org/wikipedia/commons/thumb/6/64/Leiria_sunset_crowd_silhouette_%28Unsplash%29.jpg/3840px-Leiria_sunset_crowd_silhouette_%28Unsplash%29.jpg",
  },
  {
    id: "raised-hands",
    games: ["crowd-sourced", "live_trivia"],
    focus: { x: 55, y: 55 },
    creator: "Hannah Rodrigo hannahrodrigo",
    source: "https://commons.wikimedia.org/wiki/File:Concert_crowd_(Unsplash).jpg",
    download: "https://upload.wikimedia.org/wikipedia/commons/b/bb/Concert_crowd_%28Unsplash%29.jpg",
  },
  {
    id: "stage-lights",
    games: ["crowd-sourced", "speed-trivia"],
    focus: { x: 50, y: 60 },
    creator: "Daniel Robert danielrobertdinu",
    source: "https://commons.wikimedia.org/wiki/File:Smoke_and_light_beams_(Unsplash).jpg",
    download: "https://thumb.wikimedia.org/wikipedia/commons/thumb/d/d3/Smoke_and_light_beams_%28Unsplash%29.jpg/3840px-Smoke_and_light_beams_%28Unsplash%29.jpg",
  },
  {
    id: "big-night-out",
    games: ["crowd-sourced"],
    focus: { x: 40, y: 60 },
    creator: "Boga Rín boga_rin",
    source: "https://commons.wikimedia.org/wiki/File:Boga_R%C3%ADn_2016_(Unsplash).jpg",
    download: "https://upload.wikimedia.org/wikipedia/commons/0/02/Boga_R%C3%ADn_2016_%28Unsplash%29.jpg",
  },
  {
    id: "fans-in-the-stands",
    games: ["fantasy", "pickem", "squares", "bingo"],
    focus: { x: 50, y: 50 },
    creator: "Robbie Noble rbbnbl",
    source: "https://commons.wikimedia.org/wiki/File:Spectator_in_bobble_hat_at_the_Yankee_stadium_(Unsplash).jpg",
    download: "https://upload.wikimedia.org/wikipedia/commons/thumb/5/5a/Spectator_in_bobble_hat_at_the_Yankee_stadium_%28Unsplash%29.jpg/1920px-Spectator_in_bobble_hat_at_the_Yankee_stadium_%28Unsplash%29.jpg",
  },
  {
    id: "packed-stand",
    games: ["nfl-pickem", "pickem", "fantasy", "squares", "bracket"],
    focus: { x: 50, y: 50 },
    creator: "davide ragusa davideragusa",
    source: "https://commons.wikimedia.org/wiki/File:Imtech_Arena_Stadium,_Hamburg,_Germany_(Unsplash).jpg",
    download: "https://thumb.wikimedia.org/wikipedia/commons/thumb/1/1a/Imtech_Arena_Stadium%2C_Hamburg%2C_Germany_%28Unsplash%29.jpg/3840px-Imtech_Arena_Stadium%2C_Hamburg%2C_Germany_%28Unsplash%29.jpg",
  },
  {
    id: "pitch-from-above",
    games: ["pickem", "bingo"],
    focus: { x: 50, y: 50 },
    creator: "Liane Metzler liane",
    source: "https://commons.wikimedia.org/wiki/File:Drone_aerial_view_of_the_soccer_stadium_(Unsplash).jpg",
    download: "https://thumb.wikimedia.org/wikipedia/commons/thumb/f/fa/Drone_aerial_view_of_the_soccer_stadium_%28Unsplash%29.jpg/3840px-Drone_aerial_view_of_the_soccer_stadium_%28Unsplash%29.jpg",
  },
  {
    id: "empty-seats",
    games: ["pickem", "fantasy", "squares"],
    focus: { x: 50, y: 55 },
    creator: "Paul Bergmeir paulbrgmr",
    source: "https://commons.wikimedia.org/wiki/File:Munich_Olympic_Stadium,_M%C3%BCnchen,_Germany_(Unsplash).jpg",
    download: "https://thumb.wikimedia.org/wikipedia/commons/thumb/5/58/Munich_Olympic_Stadium%2C_M%C3%BCnchen%2C_Germany_%28Unsplash%29.jpg/3840px-Munich_Olympic_Stadium%2C_M%C3%BCnchen%2C_Germany_%28Unsplash%29.jpg",
  },
  {
    id: "hoop-and-net",
    games: ["bracket", "squares", "bingo", "fantasy"],
    focus: { x: 38, y: 45 },
    creator: "Mark Solarski marksolarski",
    source: "https://commons.wikimedia.org/wiki/File:Hoop_Dream_(Unsplash).jpg",
    download: "https://thumb.wikimedia.org/wikipedia/commons/thumb/2/2d/Hoop_Dream_%28Unsplash%29.jpg/3840px-Hoop_Dream_%28Unsplash%29.jpg",
  },
  {
    id: "hoop-and-sky",
    games: ["bracket", "bingo"],
    focus: { x: 55, y: 45 },
    creator: "MarkBuckawicki",
    source: "https://commons.wikimedia.org/wiki/File:Angular_Basketball_Hoop.jpg",
    download: "https://thumb.wikimedia.org/wikipedia/commons/thumb/b/b8/Angular_Basketball_Hoop.jpg/3840px-Angular_Basketball_Hoop.jpg",
  },
  {
    id: "hoop-from-below",
    games: ["bracket", "pickem"],
    focus: { x: 50, y: 55 },
    creator: "MarkBuckawicki",
    source: "https://commons.wikimedia.org/wiki/File:A_Basketball_Hoop.jpg",
    download: "https://thumb.wikimedia.org/wikipedia/commons/thumb/9/90/A_Basketball_Hoop.jpg/3840px-A_Basketball_Hoop.jpg",
  },
  {
    id: "notes-and-coffee",
    games: ["live_trivia", "category-blitz", "snatchphrase", "speed-trivia"],
    focus: { x: 50, y: 50 },
    creator: "Freddy Castro readysetfreddy",
    source: "https://commons.wikimedia.org/wiki/File:Coffee,_notebooks_and_pen_(Unsplash).jpg",
    download: "https://thumb.wikimedia.org/wikipedia/commons/thumb/1/1f/Coffee%2C_notebooks_and_pen_%28Unsplash%29.jpg/3840px-Coffee%2C_notebooks_and_pen_%28Unsplash%29.jpg",
  },
  {
    id: "pen-and-notebook",
    games: ["category-blitz", "snatchphrase", "speed-trivia"],
    focus: { x: 62, y: 45 },
    creator: "Thomas Martinsen faceline",
    source: "https://commons.wikimedia.org/wiki/File:Pen_on_a_notebook_(Unsplash).jpg",
    download: "https://thumb.wikimedia.org/wikipedia/commons/thumb/8/88/Pen_on_a_notebook_%28Unsplash%29.jpg/3840px-Pen_on_a_notebook_%28Unsplash%29.jpg",
  },
  {
    id: "desk-notebook",
    games: ["category-blitz", "snatchphrase"],
    focus: { x: 50, y: 60 },
    creator: "FloorTwelve floortwelve",
    source: "https://commons.wikimedia.org/wiki/File:Working_From_Home_(Unsplash).jpg",
    download: "https://upload.wikimedia.org/wikipedia/commons/9/9c/Working_From_Home_%28Unsplash%29.jpg",
  },
  {
    id: "sliders-to-share",
    games: ["nfl-pickem", "squares", "bracket"],
    focus: { x: 40, y: 50 },
    creator: "Tom Sodoge tomsdg",
    source: "https://commons.wikimedia.org/wiki/File:Burgers_for_Dinner_(Unsplash).jpg",
    download: "https://thumb.wikimedia.org/wikipedia/commons/thumb/d/da/Burgers_for_Dinner_%28Unsplash%29.jpg/3840px-Burgers_for_Dinner_%28Unsplash%29.jpg",
  },
  {
    id: "red-stage",
    games: ["crowd-sourced", "live_trivia", "speed-trivia"],
    focus: { x: 50, y: 70 },
    creator: "Aaron Paul aaronpaulos",
    source: "https://commons.wikimedia.org/wiki/File:Young_The_Giant_Home_of_the_Strange_(Unsplash).jpg",
    download: "https://upload.wikimedia.org/wikipedia/commons/9/93/Young_The_Giant_Home_of_the_Strange_%28Unsplash%29.jpg",
  },
  {
    id: "sunset-crowd",
    games: ["crowd-sourced", "category-blitz"],
    focus: { x: 50, y: 50 },
    creator: "Mario Purisic mariopurisic",
    source: "https://commons.wikimedia.org/wiki/File:Crowd_at_a_party_(Unsplash).jpg",
    download: "https://upload.wikimedia.org/wikipedia/commons/f/f7/Crowd_at_a_party_%28Unsplash%29.jpg",
  },
  {
    id: "open-stadium",
    games: ["pickem", "nfl-pickem", "fantasy", "squares"],
    focus: { x: 50, y: 60 },
    creator: "Deklerk Basson dkbasson",
    source: "https://commons.wikimedia.org/wiki/File:Cape_Town_Stadium,_Cape_Town,_South_Africa_(Unsplash).jpg",
    download: "https://thumb.wikimedia.org/wikipedia/commons/thumb/0/0d/Cape_Town_Stadium%2C_Cape_Town%2C_South_Africa_%28Unsplash%29.jpg/3840px-Cape_Town_Stadium%2C_Cape_Town%2C_South_Africa_%28Unsplash%29.jpg",
  },
  {
    id: "sunlit-table",
    games: ["live_trivia", "category-blitz", "snatchphrase"],
    focus: { x: 60, y: 55 },
    creator: "Paweł Wojciechowski pawelwojciechowski",
    source: "https://commons.wikimedia.org/wiki/File:Dinner_at_a_bistro_(Unsplash).jpg",
    download: "https://upload.wikimedia.org/wikipedia/commons/c/c3/Dinner_at_a_bistro_%28Unsplash%29.jpg",
  },
];

export const READY_PHOTOS: readonly ReadyPhoto[] = PHOTOS.map((photo) => ({ ...photo, licence: READY_PHOTO_LICENCE, checked: CHECKED }));

/** Its place in the venue-brand bucket. No venue's folder can be `_ready`, so no venue's clean-up touches it. */
export const readyPhotoPath = (photo: Pick<ReadyPhoto, "id">): string => `_ready/${photo.id}.jpg`;

export const readyPhotoUrl = (photo: Pick<ReadyPhoto, "id">, supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL ?? ""): string =>
  `${supabaseUrl}/storage/v1/object/public/${VENUE_BRAND_BUCKET}/${readyPhotoPath(photo)}`;

export const readyPhotosFor = (game: VenueGameKey): ReadyPhoto[] => READY_PHOTOS.filter((photo) => photo.games.includes(game));
