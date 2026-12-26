import { PROMO_TEMPLATES } from "@/lib/promo/promoTemplates";
import { POST_FORMATS, type PostPrize, type PostStyleId } from "@/lib/promo/posts/postTypes";
import { gameSubject } from "@/lib/promo/posts/postWords";
import { prizesOf } from "./postPrizes";
import { JOES, LOGOS, LONG, PHOTO, type Case } from "./postRules";

// Every game × every prize × both sizes × the four logo/photo cases, in one style (docs/instagram-growth-plan.md Phase B3). Built
// from the game and prize registries, so a new game or prize is tested the day it is added.

const longest = (prizes: readonly PostPrize[]): PostPrize[] =>
  [...prizes].sort((a, b) => b.headline.length + b.howToWin.length - a.headline.length - a.howToWin.length);

export const matrixFor = (style: PostStyleId): Case[] =>
  PROMO_TEMPLATES.flatMap((game) => {
    const prizes = prizesOf(game.game);
    const worst = longest(prizes);
    // None; each one alone; three and more than three, ordinary and as long as they get.
    const sets = [[], ...prizes.map((prize) => [prize]), ...(prizes.length > 0 ? [prizes.slice(0, 3), worst.slice(0, 3), prizes.slice(0, 5), worst.slice(0, 7)] : [])];
    const when = game.standingWhen ? { days: game.standingWhen, time: null } : { days: "Every Mon, Wed, Thu, Fri & Sat", time: "11:30 PM" };
    return sets.flatMap((set, index) =>
      POST_FORMATS.flatMap((format) =>
        [LOGOS.none, LOGOS.badge].flatMap((logo) =>
          [PHOTO, null].map((photo): Case => ({
            label: `${game.game} ${format}, ${set.length} prizes (${set.map(({ headline, howToWin }) => `${headline}: ${howToWin}`).join("; ")}), ${logo ? "logo" : "no logo"}, ${photo ? "photo" : "artwork"}`,
            format,
            style,
            subject: gameSubject(game, when, set),
            // Every other set is for the bar with the longest name and address.
            bar: index % 2 === 0 ? LONG : JOES,
            color: null,
            logo,
            photo,
          })),
        ),
      ),
    );
  });
