import "server-only";

import type { QuestionMedia } from "@/lib/questionMedia";
import manifest from "@/data/live-trivia/question-media.json";

// Live Trivia pictures are served small, from our own site, under names that don't give the answer away
// (docs/tv-live-game-polish-plan.md Phase 2). `npm run live-trivia:pictures` writes the files and the manifest.
// Server only: the manifest's picture links name the answers.

type SmallPicture = { file: string; credit: string | null; fit: QuestionMedia["fit"] };

const PICTURES = new Map(Object.entries(manifest as Record<string, SmallPicture>));

/** What a question says about its picture. The credit and fit are there only when the link alone no longer tells them. */
export type QuestionPicture = { imageUrl: string | null; imageCredit?: string | null; imageFit?: QuestionMedia["fit"] };

/** The small copy of a question's picture, or the link itself when it has none (Unsplash, or a picture added since the last run). */
export const questionPicture = (link: string | null | undefined): QuestionPicture => {
  const small = PICTURES.get(String(link ?? "").trim());
  if (!small) return { imageUrl: link ?? null };
  return { imageUrl: `/question-media/${small.file}`, imageCredit: small.credit, imageFit: small.fit };
};
