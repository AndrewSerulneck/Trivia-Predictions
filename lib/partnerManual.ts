import {
  PARTNER_MANUAL_POS_BODY,
  PARTNER_MANUAL_STAFF_INTRO,
  STAFF_DISCOUNT_STEPS,
  STAFF_FALLBACK_TEXT,
  STAFF_GIFT_CARD_STEPS,
} from "@/lib/posStaffInstructions";

type PartnerManualSubsection = {
  heading: string;
  body?: string;
  /** Numbered steps, shown under the body. */
  steps?: readonly string[];
};

type PartnerManualSection = PartnerManualSubsection & {
  subsections?: readonly PartnerManualSubsection[];
  /** A live picture drawn by PartnerManual.tsx under the body (the sample prize card). */
  figure?: "prize-card";
};

/**
 * PARTNER MANUAL COPY
 *
 * Edit the `intro` and each section's `body` below to update the Partner
 * Manual. You do not need to change any dashboard or modal code.
 */
export const PARTNER_MANUAL: {
  intro: string;
  sections: readonly PartnerManualSection[];
} = {
  intro:
    "Hightop Challenge is a digital gaming and prizes platform designed to drive repeat visits and increase business for our partner venues.",
  sections: [
    {
      heading: "Schedule Group Games",
      body: "Schedule group games like Live Trivia and Category Blitz using the Partner Dashboard. These are games that the whole room plays together at the same time. They are designed to foster a sense of community through friendly competion and shared experiences. Your users can just play to have fun, or you can offer prizes as an extra incentive to drive up dwell time and repeat visits (more on prizes below). ",
      subsections: [
                {
          heading: "Live Trivia",
          body: "Classic bar trivia the whole room plays together. Users must type out their answers. Each correct answer is worth 10 points. ",
        },
        {
          heading: "Category Blitz",
          body: "A fast-paced word game that the whole room plays together. Each round, a letter is revealed and users must race to name something in every category that starts with that letter. But be careful: Some rounds, the point is to list what they think the most popular answer will be. Other rounds, the point is to give what they think is a unique response. Each valid answer is worth 4 points.",
        }
      ],
    },
        {
      heading: "Other Games",
      body: "In addition to our group games, we also offer the following: ",
      subsections: [
        {
          heading: "NFL Pick 'Em",
          body: "Your guests compete to pick the most winners each week of the NFL season. Correct predictions are worth 10 points each.",
        },
        {
          heading: "Speed Trivia",
          body: "Multiple choice quizes that users can play solo, any time. Users are limited to 3 rounds every 30 minutes, and correct answers are worth 2 points each.",
        },
                {
          heading: "Prop Bingo",
          body: "Randomized Bingo boards are automatically generated where every square is a prop bet. Squares fill up as users watch the games on TV. 5 squares in a row means Bingo! A winning board is worth 50 points.",
        },
        {
          heading: "Fantasy Sports",
          body: "Users draft a roster using players in todays games. Fantasy points are awarded to the user based on how well their roster performs, just like traditional fantasy sports.",
        },
        {
          heading: "Pick 'Em",
          body: "Your guests compete to pick the most winners across every sport that day. Correct predictions are worth 10 points each.",
        },
        {
          heading: "Pick Windows",
          body: "In Game Settings, you can choose when picks open and close for each sport, for example College Football picks from Monday to Wednesday. While picks are open, guests at your venue can pick that week's games ahead of time. Each game still locks at kickoff.",
        },
      ],
    },
    {
      heading: "Offer Prizes",
      body: "Incentivize guests to visit by offering prizes for playing games and winning points. Using our platform, partners can offer coupons or discounts to guests who perform well in games. Schedule a Live Trivia game and offer a gift card to the winner. Or, offer a free appetizer to the guest who predicts the most NFL winners that week. NFL Pick 'Em prizes can run every week, all season, or for a single NFL week you choose. These are just some ideas! You're free to use our platform however you want to bring guests in the door. Tap Active Prizes on your dashboard to get started.",
    },
    {
      heading: "Where Guests Find Their Prizes",
      body: "When a guest wins a prize from you, we let them know right away. It appears as a digital gift card in Redeem Prizes, in the Hightop Challenge menu. To use it, they tap the card to flip it over (the back shows what it was won for, its terms and when it expires), then tap Redeem on the back. Your staff tap the card (it sparkles and shows the live time, so a screenshot won't work), and the guest taps Confirm Redemption. Once a prize is redeemed, the back of the card shows when, so you can always tell if it was used early. If you use Square, gift cards can be rung up like any other Square gift card.",
      figure: "prize-card",
    },
    {
      heading: "Point of Sale (Square)",
      body: PARTNER_MANUAL_POS_BODY,
    },
    {
      heading: "How Staff Take a Prize (Square)",
      body: PARTNER_MANUAL_STAFF_INTRO,
      subsections: [
        { heading: "Square gift card", steps: STAFF_GIFT_CARD_STEPS },
        { heading: "Green box: Square discount", steps: STAFF_DISCOUNT_STEPS },
        { heading: "No green box or gift card?", body: STAFF_FALLBACK_TEXT },
      ],
    },
    {
      heading: "Your TVs",
      body: "A Hightop Challenge subscription puts group games like Live Trivia and Category Blitz on your TVs, so people who aren't playing on their phones can follow along. On a Fire TV, get the Hightop Challenge app, then scan the code on the TV with your phone or type in your TV code. On any other TV, open your TV address in its web browser. To find your code and address, tap the arrow in the top-left corner to open the menu, then tap Account Settings, then TVs.",
    },
    {
      heading: "Billing",
      body: "Hightop Challenge is a subscription-based service. Partners pay monthly. All features only become available once you have entered your payment information.The Partner Dashboard includes a billing section where you can view your current plan, update your payment method, and manage your subscription.",
    },
    {
      heading: "More than one venue",
      body: "Running more than one location? Open the venue switcher on the dashboard and tap Add a venue. You pay one monthly bill for all of your venues, and the price per venue goes down as you add more. A new venue is charged for the rest of the current month, and it appears for players as soon as the payment goes through. To drop a venue, open Billing and tap Remove at end of month. It keeps running until your current billing period ends, and you can undo the removal any time before then.",
    },
  ],
} as const;
