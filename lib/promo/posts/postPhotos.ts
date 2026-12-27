import { PROMO_TEMPLATES, promoTemplateFor, type PromoGameId } from "@/lib/promo/promoTemplates";
import type { PostPhoto, PostStyleId, PostSubject } from "@/lib/promo/posts/postTypes";
import { READY_PHOTOS, readyPhotosFor, readyPhotoUrl, type ReadyPhoto } from "@/lib/promo/readyPhotos";
import type { VenueBrand } from "@/lib/venueBrand";

// Which photos a post can use (docs/instagram-growth-plan.md I26, Phase B2): the bar's own first, then our ready-made ones that
// fit the game. Posting code steps through the list, so weekly posts don't repeat.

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

/** Every photo a post about `subject` can use in `style`, best first. Never empty. */
export const postPhotoChoices = (subject: PostSubject, style: PostStyleId, own: VenueBrand["photos"], supabaseUrl?: string): PostPhotoChoice[] => {
  const fits = ({ windowOnly }: ReadyPhoto) => style !== "full-photo" || !windowOnly;
  const fitting = gamesOf(subject).map((game) => readyPhotosFor(promoTemplateFor(game).venueKey).filter(fits));
  // One from each game in turn, so a mixed list doesn't open on three of the same kind.
  const mixed = Array.from({ length: Math.max(0, ...fitting.map((photos) => photos.length)) }, (_, turn) => fitting.flatMap((photos) => photos[turn] ?? [])).flat();
  const ready = mixed.length > 0 ? [...new Set(mixed)] : READY_PHOTOS.filter(fits);
  return [
    ...own.map((picture): PostPhotoChoice => ({ id: picture.path, own: true, src: picture.url, focus: MIDDLE })),
    ...ready.map((photo) => readyChoice(photo, supabaseUrl)),
  ];
};
