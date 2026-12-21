// Words and data for /info (docs/info-page-redesign-plan.md). Andrew's wording is frozen
// (tests/info-wording-contract.test.ts): move or restyle it, never reword it.

// Approved 2026-12-21 (D9, D12). Rendered by Phase 5 (Snatchphrase) and Phase 6 (Partner Tools).
export const SNATCHPHRASE_COPY = {
  name: "Snatchphrase",
  description:
    "A race to fill in the word or phrase. A new letter appears every few seconds and the first player to type the whole answer wins the puzzle.",
  callouts: [
    { label: "Everyone sees the same letters", description: "A new letter appears on every phone at the same time." },
    { label: "Solve it early, score more", description: "The fewer letters showing, the more points you win." },
    { label: "One guess per puzzle", description: "Guess wrong and you sit out until the next puzzle." },
  ],
} as const;

export const PARTNER_TOOLS_COPY = {
  eyebrow: "Partner Tools",
  heading: "Bring them back.",
  tools: [
    {
      name: "Prizes",
      description:
        "Set a challenge and a prize, like a menu item discount or a gift card. Guests see how close they are every time they play, and we keep track of the winners.",
    },
    {
      name: "Share to social",
      description: "Turn any game night or prize into a ready-to-post picture, Story or Reel for Instagram and Facebook.",
    },
  ],
} as const;
