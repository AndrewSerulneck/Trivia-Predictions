import { describe } from "vitest";
import { matrixFor } from "./helpers/postMatrix";
import { itFollowsTheRules } from "./helpers/postRules";

// Every game and every prize in House Card (docs/instagram-growth-plan.md Phase B3). One file per style, so they run side by side.

describe("House Card: every game, prize, size and logo/photo case", () => itFollowsTheRules(matrixFor("house-card")));
