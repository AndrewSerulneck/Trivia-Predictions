import type { PromoPrize } from "@/lib/promo/promoPrizes";
import type { PostRow, PostSubject } from "@/lib/promo/posts/postTypes";

// The suggested caption beside a bar's post (docs/instagram-growth-plan.md Phase B4): what, when, the prize and the address, in
// the bar's own voice, with at most three hashtags. Plain text to copy and edit. On screen it is always "prize", never "reward"
// (tests/prizes-wording-contract.test.ts). Pure.

export const MAX_CAPTION_HASHTAGS = 3;
/** "What's on" is about no single game. */
export const WHATS_ON_HASHTAGS = ["gamenight", "bargames"] as const;

export type PromoCaptionInput = {
  /** What the post is about, as the picture has it. */
  subject: PostSubject;
  /** The game's hashtags, best first; the last place goes to the bar's own. */
  hashtags: readonly string[];
  venueName: string;
  /** One line, "1010 Pacific St · Brooklyn, NY"; null when the venue has none. */
  address: string | null;
  prizes: readonly Pick<PromoPrize, "inSentence" | "howToWin" | "note">[];
};

/** "every Thursday at 8 PM", "Thursday, Nov 6 at 8 PM", "play any time". */
const whenInSentence = ({ days, time }: { days: string; time: string | null }): string => {
  const lowered = /^(Every|Make|Play|Claim|Fill|Pick) /.test(days) ? `${days[0].toLowerCase()}${days.slice(1)}` : days;
  return time ? `${lowered} at ${time}` : lowered;
};

/** "Thu 8 PM: Live Trivia"; a game that is always open says only its day ("Daily: Speed Trivia"). */
const rowLine = ({ day, name, time }: PostRow): string => `${day}${time && time !== "Any time" ? ` ${time}` : ""}: ${name}`;

const whatLines = (subject: PostSubject): string[] => {
  if (subject.design === "whats_on") {
    const more = subject.more > 0 ? [`And ${subject.more} more ${subject.more === 1 ? "game" : "games"}.`] : [];
    return [`${subject.title.join(" ")}:`, ...subject.rows.map(rowLine), ...more];
  }
  const name = subject.title.join(" ");
  const when = whenInSentence(subject.when);
  return [subject.when.time ? `${name}, ${when}.` : `${name}: ${when}.`];
};

/** One prize says how to win it, unless that would only say "win" again. */
const prizeLine = (prizes: PromoCaptionInput["prizes"]): string | null => {
  if (prizes.length === 0) return null;
  const [{ inSentence, howToWin }] = prizes;
  const note = prizes.find((prize) => prize.note)?.note;
  const said = note ? ` ${note}.` : "";
  if (prizes.length > 1) return `Win ${inSentence}, and more prizes.${said}`;
  return `${/^win\b/i.test(howToWin) ? `Win ${inSentence}.` : `Win ${inSentence}. ${howToWin}.`}${said}`;
};

/** "Café Peña" → "cafepena": an accent is taken off its letter, not the letter off the name. */
const hashtagOf = (text: string): string =>
  text.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "");

export const promoCaption = ({ subject, hashtags, venueName, address, prizes }: PromoCaptionInput): string => {
  const venueTag = hashtagOf(venueName);
  const tags = [...hashtags.slice(0, venueTag ? MAX_CAPTION_HASHTAGS - 1 : MAX_CAPTION_HASHTAGS), ...(venueTag ? [venueTag] : [])];
  return [
    ...whatLines(subject),
    prizeLine(prizes),
    // The picture's dot between street and town reads oddly in a sentence.
    address ? `Come play with us at ${address.replaceAll(" · ", ", ")}.` : "Come play with us.",
    "",
    tags.map((tag) => `#${tag}`).join(" "),
  ]
    .filter((line): line is string => line !== null)
    .join("\n");
};
