import { describe } from "vitest";
import { matrixFor } from "./helpers/postMatrix";
import { itFollowsTheRules } from "./helpers/postRules";

// Every game and every prize in Bold Color (docs/instagram-growth-plan.md Phase B3). One file per style, so they run side by side.

describe("Bold Color: every game, prize, size and logo/photo case", () => itFollowsTheRules(matrixFor("bold-color")));
