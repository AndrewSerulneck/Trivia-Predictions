// The setup screens after a partner's first payment (docs/instagram-growth-plan.md Phase D3): a game night, a logo,
// Instagram. The one home for which steps a venue has, which is still to do, and the words. Safe for the browser.

export const OWNER_SETUP_STEPS = ["game", "logo", "instagram"] as const;
export type OwnerSetupStep = (typeof OWNER_SETUP_STEPS)[number];

export const OWNER_WELCOME_PATH = "/owner/welcome";

/** Instagram is a step only where the venue can connect it (`isSocialPostNowLive`): never offer what isn't there. */
export const ownerSetupSteps = (advertiseLive: boolean): OwnerSetupStep[] =>
  OWNER_SETUP_STEPS.filter((step) => step !== "instagram" || advertiseLive);

export const ownerWelcomePath = (venueId: string, step?: OwnerSetupStep): string =>
  `${OWNER_WELCOME_PATH}?venueId=${encodeURIComponent(venueId)}${step ? `&at=${step}` : ""}`;

/** What the server knows is done, for a newly signed-up venue. `advertise` is null where there is no Instagram step. */
export type OwnerSetupFacts = { logo: boolean; advertise: boolean | null };

/** The first step still to do, for the dashboard's one line. Null when nothing is left. */
export const pendingSetupStep = (hasGame: boolean, facts: OwnerSetupFacts): OwnerSetupStep | null => {
  if (!hasGame) return "game";
  if (!facts.logo) return "logo";
  return facts.advertise === false ? "instagram" : null;
};

export const OWNER_SETUP_COPY = {
  title: "Welcome",
  subscribed: "You're subscribed.",
  stepOf: (number: number, total: number) => `Step ${number} of ${total}`,
  headings: {
    game: "Pick a game night",
    logo: "Add your logo",
    instagram: "We'll advertise your games",
  } satisfies Record<OwnerSetupStep, string>,
  gameScheduled: "Game night scheduled.",
  pickNight: "Pick a night",
  logoHint: "It goes on your posts.",
  skip: "Skip",
  next: "Next",
  done: "Done",
  loadFailed: "Couldn't load your venue.",
  retry: "Try again",
  reminder: "Finish setting up:",
  reminderAction: {
    game: "Pick a game night",
    logo: "Add your logo",
    instagram: "Advertise your games",
  } satisfies Record<OwnerSetupStep, string>,
} as const;
