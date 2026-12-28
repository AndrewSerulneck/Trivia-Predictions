import type { PromoTemplate } from "@/lib/promo/promoTemplates";
import type { GameSubject, PostPrize, PostRow, WhatsOnSubject } from "@/lib/promo/posts/postTypes";
import type { PromoWhen } from "@/lib/promo/promoSubjects";

// The words on a bar's post (docs/instagram-growth-plan.md Phase B2). Prize wording comes from promoPrizes.ts and is only placed
// here, never written here.

/** The one place Hightop appears (I2). A bar can't remove it (I17). */
export const POWERED_BY = ["Powered by", "Hightop Challenge"] as const;

/** Curly apostrophes and quotes, as printed type has them. */
export const typeset = (text: string): string =>
  text
    .replace(/\s+/g, " ")
    .trim()
    .replace(/(^|[\s(])"/g, "$1“")
    .replace(/"/g, "”")
    .replace(/(^|[\s(])'(?=[^\s]*')/g, "$1‘")
    .replace(/'/g, "’");

/** "Every Thursday, 8 PM"; "Thursday, Nov 6 at 8 PM"; "Make your picks every week". */
export const whenLine = ({ days, time }: PromoWhen): string => (time ? `${days}${days.includes(",") ? " at " : ", "}${time}` : days);

/** The game's name broken where its big title is ("LIVE" / "TRIVIA"), in its on-screen spelling. */
const titleOf = ({ name, titleLines }: Pick<PromoTemplate, "name" | "titleLines">): string[] => {
  const words = name.split(" ");
  const first = titleLines[0].split(" ").length;
  return [words.slice(0, first), words.slice(first)].map((line) => line.join(" ")).filter(Boolean);
};

export const gameSubject = (
  template: Pick<PromoTemplate, "game" | "name" | "titleLines">,
  when: PromoWhen,
  prizes: readonly PostPrize[],
): GameSubject => ({ design: template.game, title: titleOf(template), when, prizes });

export const MAX_WHATS_ON_ROWS = 5;

/** `period`: "this week", "in January". */
export const whatsOnSubject = (rows: readonly PostRow[], period: string): WhatsOnSubject => ({
  design: "whats_on",
  title: ["What's on", period],
  rows: rows.slice(0, MAX_WHATS_ON_ROWS),
  more: Math.max(0, rows.length - MAX_WHATS_ON_ROWS),
});

/** A prize as a post lists it: what you win, and how. `how` is null when it would only repeat "win". */
export type PrizeEntry = { win: string; how: string | null };

export const MAX_POST_PRIZES = 3;

/** One prize reads "Win a $50 gift card"; several are listed by name, each with how to win it. `note` is said once, under them all. */
export const prizeEntries = (prizes: readonly PostPrize[], listed: number): { entries: PrizeEntry[]; more: string | null; note: string | null } => {
  const note = prizes.find((prize) => prize.note)?.note ?? null;
  if (prizes.length === 1) {
    const [{ inSentence, howToWin }] = prizes;
    return { entries: [{ win: `Win ${inSentence}`, how: /^win\b/i.test(howToWin) ? null : howToWin }], more: null, note };
  }
  const shown = prizes.slice(0, listed);
  const left = prizes.length - shown.length;
  return {
    entries: shown.map(({ headline, howToWin }) => ({ win: headline, how: howToWin })),
    more: left > 0 ? `+ ${left} more prize${left === 1 ? "" : "s"}` : null,
    note,
  };
};

/** "+ 2 more games" under a full "What's on" list. */
export const moreGames = (more: number): string | null => (more > 0 ? `+ ${more} more game${more === 1 ? "" : "s"}` : null);
