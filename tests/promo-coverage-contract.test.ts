import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ALLOWED_PROMO_SOUND_LICENCES, PROMO_MUSIC, PROMO_SOUNDS } from "@/lib/promo/promoSounds";
import { PROMO_SYNTHS } from "@/lib/promo/promoSynth";
import { supportedOwnerScheduleGameTypes } from "@/lib/ownerSchedule";
import { PROMO_TEMPLATES, promoGameForPrizeGameType, promoGameForSchedule } from "@/lib/promo/promoTemplates";
import { REWARD_DEFINITIONS } from "@/lib/rewardDefinitions";
import { POST_GAMES } from "@/lib/promo/posts/postGames";
import { POST_DESIGN_IDS, postThemeFor } from "@/lib/promo/posts/postThemes";
import { VENUE_HOME_GAME_KEYS } from "@/lib/venueGameCards";
import { EVERY_PRIZE, prizesOf } from "./helpers/postPrizes";

// Share to social coverage (docs/partner-social-promo-plan.md D12, §9): every game a partner can
// schedule, and every game a prize can be offered for, has a design — so the "Share to social" step
// never meets a game it can't draw. Prizes ride on their game's design (D13); a new prize KIND needs
// nothing here. If this fails: add one entry to lib/promo/promoTemplates.ts.

describe("Share to social design coverage", () => {
  afterEach(() => vi.unstubAllEnvs());

  it("every schedulable game has a design", () => {
    vi.stubEnv("NEXT_PUBLIC_CROWD_SOURCED_ENABLED", "true");
    vi.stubEnv("NEXT_PUBLIC_CROWD_SOURCED_PRIZES_ENABLED", "true");
    const missing = supportedOwnerScheduleGameTypes().filter((gameType) => promoGameForSchedule(gameType) === null);
    expect(missing).toEqual([]);
  });

  it("every prize definition's game has a design that shows its prizes", () => {
    const missing = REWARD_DEFINITIONS.filter((definition) => promoGameForPrizeGameType(definition.gameType) === null).map(
      (definition) => definition.id,
    );
    expect(missing).toEqual([]);
  });

  it("each game has exactly one design", () => {
    const games = PROMO_TEMPLATES.map((template) => template.game);
    expect(new Set(games).size).toBe(games.length);
  });

  it("a design without a schedule engine has a standing 'when' line", () => {
    const missing = PROMO_TEMPLATES.filter((template) => !template.scheduleGameType && !template.standingWhen).map((t) => t.game);
    expect(missing).toEqual([]);
  });

  it("designs never say Reward (wording rule)", () => {
    for (const template of PROMO_TEMPLATES) {
      expect(JSON.stringify(template)).not.toMatch(/reward/i);
    }
  });
});

// The bars' posts (docs/instagram-growth-plan.md Phase B3). If this fails: add the game to lib/promo/posts/postGames.ts and
// postThemes.ts, then run `npm run posts:preview` and look at it. tests/posts-matrix-*.test.ts lays every one of these out.
describe("bar post coverage", () => {
  it("every Venue Home game has a bar post, once", () => {
    expect(POST_GAMES.map(({ venueKey }) => venueKey).sort()).toEqual([...VENUE_HOME_GAME_KEYS].sort());
  });

  it("every game, and What's on, has its own colors", () => {
    expect([...POST_DESIGN_IDS].sort()).toEqual([...POST_GAMES.map(({ game }) => game), "whats_on"].sort());
    for (const style of ["full", "bold", "house"] as const) {
      expect(new Set(POST_DESIGN_IDS.map((design) => postThemeFor(design)[style].ground)).size, style).toBe(POST_DESIGN_IDS.length);
    }
  });

  it("every prize a bar can offer reaches its game's post", () => {
    for (const { gameType, id } of REWARD_DEFINITIONS) {
      expect(prizesOf(promoGameForPrizeGameType(gameType)!).length, id).toBeGreaterThanOrEqual(EVERY_PRIZE.length);
    }
  });

  it("the styles never name a game", () => {
    for (const file of ["fullPhoto", "boldColor", "houseCard"]) {
      const source = readFileSync(path.join(process.cwd(), `lib/promo/posts/styles/${file}.ts`), "utf8");
      for (const { game } of POST_GAMES) expect(source, file).not.toContain(`"${game}"`);
    }
  });
});

// Sounds (plan §4.2, §6, D7): free libraries only, a licence record on every sound, and a Content ID
// check before a music FILE can be offered. If this fails: fix the entry in lib/promo/promoSounds.ts.
describe("Share to social sound licences", () => {
  const DATE = /^\d{4}-\d{2}-\d{2}$/;

  it("every sound has an allowed licence", () => {
    const bad = PROMO_SOUNDS.filter((sound) => !ALLOWED_PROMO_SOUND_LICENCES.includes(sound.license.licence)).map((s) => s.id);
    expect(bad).toEqual([]);
  });

  it("a downloaded sound records where it came from and when", () => {
    for (const sound of PROMO_SOUNDS) {
      if (sound.license.licence === "hightop-original") {
        expect(sound.audio.kind, sound.id).toBe("synth");
        continue;
      }
      expect(sound.license.sourceUrl, sound.id).toMatch(/^https:\/\//);
      expect(sound.license.downloadedOn, sound.id).toMatch(DATE);
    }
  });

  it("a music file passed the 48-hour Content ID test (§6 step 2)", () => {
    const unchecked = PROMO_MUSIC.filter((sound) => sound.audio.kind === "file" && !DATE.test(sound.license.contentIdChecked ?? "")).map(
      (sound) => sound.id,
    );
    expect(unchecked).toEqual([]);
  });

  it("each file is served from /promo/sounds under a versioned name, and exists", () => {
    for (const sound of PROMO_SOUNDS) {
      if (sound.audio.kind !== "file") continue;
      expect(sound.audio.file, sound.id).toMatch(/^\/promo\/sounds\/[a-z0-9-]+-v\d+\.m4a$/);
      expect(existsSync(path.join(process.cwd(), "public", sound.audio.file)), sound.audio.file).toBe(true);
    }
  });

  it("the /promo files are cached forever by name (a changed sound = a new file name)", () => {
    const config = readFileSync(path.join(process.cwd(), "next.config.ts"), "utf8");
    expect(config).toMatch(/source: "\/promo\/:path\*",\s*headers: \[\s*\{\s*key: "Cache-Control",\s*value: "public, max-age=31536000, immutable"/);
  });

  it("every sound made in code has its code; ids are unique; there is music to pick", () => {
    for (const sound of PROMO_SOUNDS) {
      if (sound.audio.kind === "synth") expect(typeof PROMO_SYNTHS[sound.audio.synth], sound.id).toBe("function");
    }
    const ids = PROMO_SOUNDS.map((sound) => sound.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(PROMO_MUSIC.length).toBeGreaterThan(0);
  });

  it("sound names never say Reward (wording rule)", () => {
    expect(JSON.stringify(PROMO_SOUNDS)).not.toMatch(/reward/i);
  });
});
