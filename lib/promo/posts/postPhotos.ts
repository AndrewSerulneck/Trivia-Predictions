import type { PostPhoto, PostSubject } from "@/lib/promo/posts/postTypes";
import { READY_PHOTOS, readyPhotosFor, readyPhotoUrl, type ReadyPhoto } from "@/lib/promo/readyPhotos";
import { PROMO_TEMPLATES, type PromoGameId } from "@/lib/promo/promoTemplates";
import type { VenueBrand } from "@/lib/venueBrand";
import type { VenueGameKey } from "@/lib/venueGameCards";

// Which photos a post can use (docs/instagram-growth-plan.md I26, Phase B2): the bar's own first, then our ready-made ones that
// fit the game. Posting code steps through the list, so weekly posts don't repeat.

/** Share to social's game ids and Venue Home's, which are spelled differently. */
export const VENUE_GAME_OF: Record<PromoGameId, VenueGameKey> = {
  live_trivia: "live_trivia",
  category_blitz: "category-blitz",
  pickem: "pickem",
  nfl_pickem: "nfl-pickem",
  squares: "squares",
  bracket: "bracket",
  crowd_sourced: "crowd-sourced",
  snatchphrase: "snatchphrase",
};

export type PostPhotoChoice = PostPhoto & { id: string; own: boolean };

const MIDDLE = { x: 0.5, y: 0.5 } as const;

const readyChoice = (photo: ReadyPhoto, supabaseUrl?: string): PostPhotoChoice => ({
  id: photo.id,
  own: false,
  src: readyPhotoUrl(photo, supabaseUrl),
  focus: { x: photo.focus.x / 100, y: photo.focus.y / 100 },
});

/** The games in a "What's on" list, by the names it shows. */
const gamesOf = (subject: PostSubject): PromoGameId[] =>
  subject.design === "whats_on"
    ? PROMO_TEMPLATES.filter(({ name }) => subject.rows.some((row) => row.name === name)).map(({ game }) => game)
    : [subject.design];

/** Every photo a post about `subject` can use, best first. Never empty. */
export const postPhotoChoices = (subject: PostSubject, own: VenueBrand["photos"], supabaseUrl?: string): PostPhotoChoice[] => {
  const fitting = gamesOf(subject).map((game) => readyPhotosFor(VENUE_GAME_OF[game]));
  // One from each game in turn, so a mixed list doesn't open on three of the same kind.
  const mixed = Array.from({ length: Math.max(0, ...fitting.map((photos) => photos.length)) }, (_, turn) => fitting.flatMap((photos) => photos[turn] ?? [])).flat();
  const ready = mixed.length > 0 ? [...new Set(mixed)] : READY_PHOTOS;
  return [
    ...own.map((picture): PostPhotoChoice => ({ id: picture.path, own: true, src: picture.url, focus: MIDDLE })),
    ...ready.map((photo) => readyChoice(photo, supabaseUrl)),
  ];
};
