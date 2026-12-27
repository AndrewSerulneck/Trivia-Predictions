import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { describe, expect, it } from "vitest";
import { measurePictureText, PICTURE_FONTS, pictureFont, pictureFontOf } from "@/lib/socialShare/pictureFonts";

// docs/instagram-growth-plan.md I28: these typefaces are for the pictures people share. The website is Nunito only.

const root = join(__dirname, "..");
const HOME = "lib/socialShare/pictureFonts.ts";
/** Names the folder, so the build packs the files with the function that draws on the server. */
const SERVER = "lib/promo/server/renderPromoJpeg.ts";

const filesUnder = (folder: string): string[] =>
  readdirSync(join(root, folder)).flatMap((name) => {
    const path = join(root, folder, name);
    if (statSync(path).isDirectory()) return filesUnder(relative(root, path));
    return /\.(ts|tsx|css)$/.test(name) ? [relative(root, path)] : [];
  });

const SOURCES = ["app", "components", "lib"].flatMap(filesUnder).map((file) => ({ file, code: readFileSync(join(root, file), "utf8") }));

describe("picture typefaces", () => {
  it("each is our own file with its licence beside it, and no file is left over", () => {
    const named = Object.values(PICTURE_FONTS).flatMap(({ src, licence }) => [src, licence]);
    for (const path of named) expect(existsSync(join(root, "public", path)), path).toBe(true);
    for (const { licence } of Object.values(PICTURE_FONTS)) {
      expect(readFileSync(join(root, "public", licence), "utf8")).toContain("SIL OPEN FONT LICENSE Version 1.1");
    }
    expect(readdirSync(join(root, "public/fonts/picture")).map((name) => `/fonts/picture/${name}`).sort()).toEqual([...new Set(named)].sort());
  });

  it("only one file names them: no screen, stylesheet or theme can set text in one", () => {
    // As a stylesheet or next/font would write them (the lower-case ids in the picture code are ours).
    const names = /League[ _]Gothic|Archivo|Abril|Fraunces|fonts\/picture/;
    expect(SOURCES.filter(({ file, code }) => file !== HOME && file !== SERVER && names.test(code.replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, ""))).map(({ file }) => file)).toEqual([]);
  });

  it("only the picture code imports them", () => {
    const users = SOURCES.filter(({ code }) => /from "[^"]*\/pictureFonts"/.test(code)).map(({ file }) => file);
    expect(users.length).toBeGreaterThan(0);
    expect(users.filter((file) => !/^lib\/(socialShare|promo)\//.test(file))).toEqual([]);
  });

  it("a page load never fetches one: they are registered while a picture is drawn", () => {
    const code = SOURCES.find(({ file }) => file === HOME)!.code;
    expect(code).toContain("new FontFace(");
    expect(SOURCES.filter(({ file }) => file.endsWith(".css")).some(({ code: css }) => css.includes("Hightop Picture"))).toBe(false);
  });

  it("reads back the font it wrote, and measures wider text as wider", () => {
    expect(pictureFontOf(pictureFont("archivo", 800, 64))).toEqual({ id: "archivo", weight: 800, px: 64 });
    expect(pictureFontOf("900 84px Nunito")).toBeNull();
    expect(measurePictureText("LIVE TRIVIA", "league-gothic", 400, 100)).toBeGreaterThan(measurePictureText("LIVE", "league-gothic", 400, 100));
    expect(measurePictureText("Entrée", "archivo", 700, 50)).toBe(measurePictureText("Entree", "archivo", 700, 50));
  });
});
