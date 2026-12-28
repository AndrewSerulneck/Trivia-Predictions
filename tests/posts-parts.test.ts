import { describe, expect, it } from "vitest";
import { FULL_BOUNDS, logoPlate, logoReadsOn, readLogoLook } from "@/lib/promo/posts/logoLook";
import { lightestIn, readPhotoLook, shadeFor } from "@/lib/promo/posts/photoLook";
import { boldColors, fullColors, houseColors, quiet } from "@/lib/promo/posts/postColors";
import { PROMO_TEMPLATES, promoTemplateFor } from "@/lib/promo/promoTemplates";
import { postPhotoChoices } from "@/lib/promo/posts/postPhotos";
import { POST_DESIGN_IDS, postThemeFor } from "@/lib/promo/posts/postThemes";
import { gameSubject, moreGames, prizeEntries, typeset, whatsOnSubject, whenLine } from "@/lib/promo/posts/postWords";
import { READY_PHOTOS, readyPhotosFor } from "@/lib/promo/readyPhotos";
import { contrastRatio } from "@/lib/venueBrand";

// The parts of a bar's post (docs/instagram-growth-plan.md Phase B2): reading logos and photos, colors, words, photo choice.

type Rgba = readonly [number, number, number, number];
/** A `size` × `size` picture of `ground` with a square of `mark` from `from` to `to`. */
const pixels = (size: number, ground: Rgba, mark: Rgba, from: number, to: number): number[] =>
  Array.from({ length: size * size }, (_, index) => {
    const [x, y] = [index % size, Math.floor(index / size)];
    return x >= from && x < to && y >= from && y < to ? mark : ground;
  }).flat();
const CLEAR: Rgba = [0, 0, 0, 0];
const WHITE: Rgba = [255, 255, 255, 255];
const NAVY: Rgba = [20, 30, 70, 255];

describe("reading a logo", () => {
  it("cuts empty margins off, and puts a dark logo on a white plate only where it wouldn't read", () => {
    const look = readLogoLook(pixels(20, CLEAR, NAVY, 5, 15), 20, 20);
    expect(look.background).toBeNull();
    expect(look.bounds.x).toBeCloseTo(0.2);
    expect(look.bounds.width).toBeCloseTo(0.6);
    expect(logoPlate(look, "#0c0618")).toBe("#ffffff");
    expect(logoPlate(look, "#ffffff")).toBeNull();
  });

  it("puts a white logo on a dark plate on a light color, and on nothing on a dark one", () => {
    const look = readLogoLook(pixels(20, CLEAR, WHITE, 5, 15), 20, 20);
    expect(logoPlate(look, "#ffd100")).toBe("#14110f");
    expect(logoPlate(look, "#123524")).toBeNull();
  });

  it("keeps the box a logo was saved on as its plate", () => {
    const look = readLogoLook(pixels(20, WHITE, NAVY, 5, 15), 20, 20);
    expect(look.background).toBe("#ffffff");
    expect(logoPlate(look, "#ffffff")).toBe("#ffffff");
    expect(look.bounds.width).toBeCloseTo(0.6);
  });

  it("draws an edge-to-edge picture and an empty file whole", () => {
    const photo = Array.from({ length: 400 }, (_, index): Rgba => [index % 20 > 9 ? 250 : 10, 90, 90, 255]).flat();
    const look = readLogoLook(photo, 20, 20);
    expect(look.bounds).toEqual(FULL_BOUNDS);
    // No frame in one of its own colors: it is already a finished picture (F11).
    expect(look.background).toBeNull();
    for (const surface of ["#0c0618", "#ffd100", "#ffffff"]) expect(logoPlate(look, surface)).toBeNull();
    expect(readLogoLook(pixels(4, CLEAR, CLEAR, 0, 0), 4, 4).bounds).toEqual(FULL_BOUNDS);
  });

  it("a red wordmark doesn't count as readable on near-black", () => {
    expect(logoReadsOn(readLogoLook(pixels(20, CLEAR, [160, 12, 30, 255], 5, 15), 20, 20), "#35302d")).toBe(false);
  });
});

describe("shading a photo", () => {
  const half = Array.from({ length: 400 }, (_, index): Rgba => (index < 200 ? WHITE : [10, 10, 10, 255])).flat();
  const look = readPhotoLook(half, 20, 20, 2000, 2000);
  const box = { x: 0, y: 0, width: 1000, height: 1000 };

  it("finds the light half and the dark half", () => {
    expect(lightestIn(look, { x: 0.5, y: 0.5 }, box, { x: 0, y: 0, width: 1000, height: 300 })).toBe(1);
    expect(lightestIn(look, { x: 0.5, y: 0.5 }, box, { x: 0, y: 700, width: 1000, height: 300 })).toBeLessThan(0.2);
  });

  it("follows the focus when the photo is cropped", () => {
    const wide = { x: 0, y: 0, width: 1000, height: 500 };
    expect(lightestIn(look, { x: 0.5, y: 1 }, wide, wide)).toBeLessThan(0.2);
    expect(lightestIn(look, { x: 0.5, y: 0 }, wide, wide)).toBe(1);
  });

  it("sees a small bright lamp in a dark room", () => {
    // A lamp 3 px across in 128: its square's average stays dark, but it would hide part of a letter.
    const lamp = readPhotoLook(pixels(128, [12, 12, 12, 255], WHITE, 50, 53), 128, 128, 2000, 2000);
    const shade = shadeFor(lightestIn(lamp, { x: 0.5, y: 0.5 }, box, box));
    const grey = Math.round(255 * (1 - shade)).toString(16).padStart(2, "0");
    expect(contrastRatio("#ffffff", `#${grey.repeat(3)}`)).toBeGreaterThanOrEqual(3);
  });

  it("darkens white enough for white words, a dim photo not at all, and takes an unread photo as white", () => {
    const grey = Math.round(255 * (1 - shadeFor(1))).toString(16).padStart(2, "0");
    expect(contrastRatio("#ffffff", `#${grey.repeat(3)}`)).toBeGreaterThanOrEqual(4.5);
    expect(shadeFor(0.2)).toBe(0);
    expect(lightestIn(undefined, { x: 0.5, y: 0.5 }, box, box)).toBe(1);
  });
});

describe("colors", () => {
  const BRANDS = ["#000000", "#ffffff", "#0b1f4b", "#c8102e", "#ffd100", "#1f6feb", "#7a7a7a", "#808080", "#f5f0e1", "#00a86b", "#ff6fb5", "#ff5a36", "#6b4226", "#00ffff", "#800080"];

  it("every pair that carries words reads at 4.5:1, in every design, whatever the bar's color", () => {
    const poor: string[] = [];
    for (const design of POST_DESIGN_IDS) {
      const theme = postThemeFor(design);
      for (const color of [null, ...BRANDS]) {
        const check = (what: string, words: string, ground: string) => contrastRatio(words, ground) < 4.5 && poor.push(`${design} ${color} ${what} ${contrastRatio(words, ground).toFixed(2)}`);
        const full = fullColors(theme, color);
        check("full accent", full.accent, full.scrim);
        check("full accent on artwork", full.accent, theme.full.ground);
        const bold = boldColors(theme, color);
        check("bold ink", bold.ink, bold.ground);
        check("bold day", bold.day, bold.ground);
        check("bold quiet", bold.quiet, bold.ground);
        check("bold label", bold.onPop, bold.pop);
        const house = houseColors(theme, color);
        check("house ink", house.ink, house.ground);
        check("house gold", house.gold, house.ground);
        check("house quiet", house.quiet, house.ground);
      }
    }
    expect(poor).toEqual([]);
  });

  it("uses the bar's color: the whole of Bold Color, and House Card's card or its trim", () => {
    const theme = postThemeFor("live_trivia");
    expect(boldColors(theme, "#1f6feb").ground).toBe("#1f6feb");
    expect(houseColors(theme, "#0b1f4b").ground).toBe("#0b1f4b");
    expect(houseColors(theme, "#ffd100")).toMatchObject({ ground: theme.house.ground, gold: "#ffd100" });
  });

  it("never fades words below 4.5:1", () => {
    expect(contrastRatio(quiet("#000000", "#7a7a7a", 0.5), "#7a7a7a")).toBeGreaterThanOrEqual(4.5);
  });
});

describe("words", () => {
  it("sets apostrophes and quotes as printed type does", () => {
    expect(typeset(`NFL Pick 'Em`)).toBe("NFL Pick ’Em");
    expect(typeset(`Joe's  "Big" Night`)).toBe("Joe’s “Big” Night");
    expect(typeset("a 'free' one")).toBe("a ‘free’ one");
  });

  it("says when", () => {
    expect(whenLine({ days: "Every Thursday", time: "8 PM" })).toBe("Every Thursday, 8 PM");
    expect(whenLine({ days: "Thursday, Nov 6", time: "8 PM" })).toBe("Thursday, Nov 6 at 8 PM");
    expect(whenLine({ days: "Make your picks every week", time: null })).toBe("Make your picks every week");
  });

  it("breaks a game's name where its big title does, in its on-screen spelling", () => {
    expect(gameSubject(promoTemplateFor("live_trivia"), { days: "", time: null }, []).title).toEqual(["Live", "Trivia"]);
    for (const template of PROMO_TEMPLATES) expect(gameSubject(template, { days: "", time: null }, []).title.join(" ")).toBe(template.name);
  });

  it("one prize is a sentence; several are listed with how to win each, and the rest are counted", () => {
    const gift = { headline: "$50 gift card", inSentence: "a $50 gift card", howToWin: "Win the Live Trivia game" };
    const points = { headline: "Free appetizer", inSentence: "a free appetizer", howToWin: "Earn 500 points in Live Trivia" };
    expect(prizeEntries([gift], 3)).toEqual({ entries: [{ win: "Win a $50 gift card", how: null }], more: null, note: null });
    expect(prizeEntries([points], 3).entries).toEqual([{ win: "Win a free appetizer", how: "Earn 500 points in Live Trivia" }]);
    expect(prizeEntries([gift, points], 1)).toEqual({ entries: [{ win: "$50 gift card", how: "Win the Live Trivia game" }], more: "+ 1 more prize", note: null });
    // Said once for the whole list, even when the prize it is about isn't the first.
    expect(prizeEntries([points, { ...gift, note: "Not valid for alcohol" }], 1).note).toBe("Not valid for alcohol");
  });

  it("lists 5 games and counts the rest", () => {
    const rows = Array.from({ length: 7 }, (_, index) => ({ day: "Thu", name: `Game ${index}`, time: null }));
    const subject = whatsOnSubject(rows, "this week");
    expect([subject.rows.length, subject.more]).toEqual([5, 2]);
    expect([moreGames(2), moreGames(1), moreGames(0)]).toEqual(["+ 2 more games", "+ 1 more game", null]);
  });
});

describe("which photos a post can use", () => {
  const own = [{ url: "https://x.test/1.jpg", path: "v1/photo-1.jpg" }];
  const trivia = gameSubject(promoTemplateFor("live_trivia"), { days: "Every Thursday", time: "8 PM" }, []);

  it("the bar's own first, then ready-made ones that fit the game, each once", () => {
    const choices = postPhotoChoices(trivia, "full-photo", own, "https://db.test");
    expect(choices[0]).toMatchObject({ own: true, src: "https://x.test/1.jpg" });
    expect(choices.slice(1).map(({ id }) => id)).toEqual(readyPhotosFor("live_trivia").map(({ id }) => id));
    expect(choices.slice(1).every(({ own: mine, focus }) => !mine && focus.x <= 1 && focus.y <= 1)).toBe(true);
  });

  it("a What's on list draws on its games' photos in turn, without repeats, and is never empty", () => {
    const rows = ["Live Trivia", "Crowd Sourced"].map((name) => ({ day: "Thu", name, time: null }));
    const choices = postPhotoChoices(whatsOnSubject(rows, "this week"), "bold-color", [], "https://db.test");
    expect(choices[0].id).toBe(readyPhotosFor("live_trivia")[0].id);
    expect(new Set(choices.map(({ id }) => id)).size).toBe(choices.length);
    expect(postPhotoChoices(whatsOnSubject([{ day: "Thu", name: "Something new", time: null }], "this week"), "bold-color", []).length).toBe(READY_PHOTOS.length);
  });

  it("keeps a photo too pale for words out of Full Photo, and still has 3 for every game", () => {
    for (const game of PROMO_TEMPLATES) {
      const ids = postPhotoChoices(gameSubject(game, { days: "", time: null }, []), "full-photo", []).map(({ id }) => id);
      expect(ids.length, game.game).toBeGreaterThanOrEqual(3);
      expect(ids, game.game).not.toContain("sliders-to-share");
    }
  });
});
