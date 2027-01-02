// Small, self-hosted copies of the Live Trivia question pictures (docs/tv-live-game-polish-plan.md Phase 2), and who took
// each photo. Unsplash photos stay linked (`mustStayLinked`): they get a credit here and no file.
//
//   npm run live-trivia:pictures              converts new links, re-checks our own maps, removes files nothing uses
//   npm run live-trivia:pictures -- --force   downloads and converts everything again
//
// Run it after adding or changing a picture in data/live-trivia/categories, and commit what it writes:
//   public/question-media/<hash>.webp         what TVs and phones load
//   data/live-trivia/question-media.json      picture link → { file, credit, fit }, read by lib/questionPictures.ts
//
// The credit comes from the question's own `imageCredit`: "Photo by <name> on Unsplash" or "Photo: <name> via Wikimedia
// Commons". A name that hints at the answer is left out (SpaceX, on a question about the Kennedy Space Center).
//
// File names are hashes because a name like geography-map-texas.png gives the answer away. The hash covers the picture
// too, so a changed picture gets a new name and the one-year cache (next.config.ts) never shows the old one.
// No keys and no database. A link that fails keeps its old copy, or is left out: the game then uses the link itself.

import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import sharp from "sharp";
// The project's TypeScript loads as CommonJS, so its exports arrive on the default import.
import questionMedia from "../lib/questionMedia.ts";

const { mustStayLinked, toQuestionMedia } = questionMedia;

const QUESTIONS_DIR = "data/live-trivia/categories";
const MANIFEST = "data/live-trivia/question-media.json";
const OUT_DIR = "public/question-media";
/** The TV's frame is about 767×575 real pixels on a 1080p screen; a phone's is smaller but sharper. */
const BOX = { width: 960, height: 720 };
const TARGET_BYTES = 150 * 1024;
const QUALITIES = [82, 74, 66, 58, 50];
const DOWNLOAD_GAP_MS = 1_500;
const ATTEMPTS = 5;
const LOCAL_WORKERS = 4;
const FORCE = process.argv.includes("--force");

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/** Every picture link, with the credits and the answers of the questions that use it. */
const pictureLinks = () => {
  const links = new Map();
  for (const file of readdirSync(QUESTIONS_DIR).filter((name) => name.endsWith(".json")).sort()) {
    const { questions = [] } = JSON.parse(readFileSync(path.join(QUESTIONS_DIR, file), "utf8"));
    for (const question of questions) {
      const link = String(question.imageUrl ?? "").trim();
      if (!link) continue;
      const about = links.get(link) ?? { credits: new Set(), answers: [] };
      if (question.imageCredit) about.credits.add(question.imageCredit.trim());
      about.answers.push(question.answer, ...(question.acceptableAnswers ?? []));
      links.set(link, about);
    }
  }
  return links;
};

const wordsOf = (text) => String(text).toLowerCase().split(/[^\p{L}\p{N}]+/u).filter((word) => word.length > 3);

/** "Photo: Annie Spratt / Unsplash". Only the site when nobody is named, or when the name hints at the answer. */
const creditOf = (link, standard) => {
  const { credits, answers } = all.get(link);
  if (credits.size > 1) problems.push(`${link}: questions disagree on its credit (${[...credits].join("; ")})`);
  const [, name, source] = [...credits][0]?.match(/^(?:Photo(?: by|:) (.+)|\w+) (?:on|via) (Unsplash|Wikimedia Commons)$/) ?? [];
  const site = source ?? (mustStayLinked(link) ? "Unsplash" : standard);
  if (!name) return site;
  const hints = wordsOf(name).some((word) => answers.flatMap(wordsOf).some((a) => word.includes(a) || a.includes(word)));
  return hints ? site : `Photo: ${name} / ${site}`;
};

/** Wikimedia originals run to 94 MB, so ask for its 1280-wide copy. Small originals have none: then use the original. */
const downloadUrls = (link) => {
  const original = link.match(/^(https:\/\/upload\.wikimedia\.org\/wikipedia\/[^/]+)\/(\w\/\w\w)\/([^/]+)$/);
  return original ? [`${original[1]}/thumb/${original[2]}/${original[3]}/1280px-${original[3]}`, link] : [link];
};

const download = async (url) => {
  for (let attempt = 1; ; attempt += 1) {
    await sleep(DOWNLOAD_GAP_MS);
    const response = await fetch(url, {
      headers: { "User-Agent": "question-media-builder/1.0" },
      signal: AbortSignal.timeout(60_000),
    });
    if (response.ok) return Buffer.from(await response.arrayBuffer());
    const busy = response.status === 429 || response.status >= 500;
    if (!busy || attempt === ATTEMPTS) throw new Error(`HTTP ${response.status}`);
    await sleep(Math.max(Number(response.headers.get("retry-after")) || 0, 5 * 2 ** attempt) * 1000);
  }
};

const readPicture = async (link) => {
  if (link.startsWith("/")) return readFileSync(path.join("public", link));
  let failure;
  for (const url of downloadUrls(link)) {
    try {
      return await download(url);
    } catch (error) {
      failure = error;
    }
  }
  throw failure;
};

const toWebp = async (source, fit) => {
  const { format, width, height } = await sharp(source).metadata();
  // A drawing has no pixels of its own: draw it at the size it will be shown.
  const isDrawing = format === "svg";
  const density = isDrawing ? 72 * Math.min(BOX.width / width, BOX.height / height) : undefined;
  const pixels = await sharp(source, { density })
    .rotate()
    // A photo that fills its frame must still cover it, so a tall one stays wide enough.
    .resize({ ...BOX, fit: fit === "cover" ? "outside" : "inside", withoutEnlargement: !isDrawing })
    .png()
    .toBuffer();
  let webp;
  for (const quality of QUALITIES) {
    webp = await sharp(pixels).webp({ quality, smartSubsample: true, effort: 6 }).toBuffer();
    if (webp.length <= TARGET_BYTES) break;
  }
  return webp;
};

const previous = existsSync(MANIFEST) ? JSON.parse(readFileSync(MANIFEST, "utf8")) : {};
const manifest = {};
const problems = [];
let written = 0;
mkdirSync(OUT_DIR, { recursive: true });

const convert = async (link) => {
  const media = toQuestionMedia(link);
  if (media?.kind !== "image") {
    problems.push(`${link}: not a picture, left as it is`);
    return;
  }
  const { fit } = media;
  const credit = creditOf(link, media.credit);
  if (mustStayLinked(link)) {
    manifest[link] = { credit, fit };
    return;
  }
  const old = previous[link];
  const oldIsHere = old && existsSync(path.join(OUT_DIR, old.file));
  if (oldIsHere && old.fit === fit && !link.startsWith("/") && !FORCE) {
    manifest[link] = { file: old.file, credit, fit };
    return;
  }
  try {
    const webp = await toWebp(await readPicture(link), fit);
    const file = `${createHash("sha256").update(link).update(webp).digest("hex").slice(0, 20)}.webp`;
    if (!existsSync(path.join(OUT_DIR, file))) {
      writeFileSync(path.join(OUT_DIR, file), webp);
      written += 1;
    }
    manifest[link] = { file, credit, fit };
  } catch (error) {
    problems.push(`${link}: ${error.message}${oldIsHere ? " (kept the old copy)" : ""}`);
    if (oldIsHere) manifest[link] = { file: old.file, credit, fit };
  }
};

const convertAll = async (links) => {
  for (const link of links) await convert(link);
};
const all = pictureLinks();
const links = [...all.keys()];
const ours = links.filter((link) => link.startsWith("/"));
await Promise.all([
  // Downloads go one at a time: Wikimedia turns away bursts.
  convertAll(links.filter((link) => !link.startsWith("/"))),
  ...Array.from({ length: LOCAL_WORKERS }, (_, worker) => convertAll(ours.filter((_link, i) => i % LOCAL_WORKERS === worker))),
]);

const sorted = Object.fromEntries(Object.entries(manifest).sort(([a], [b]) => (a < b ? -1 : 1)));
writeFileSync(MANIFEST, `${JSON.stringify(sorted, null, 2)}\n`);
const used = new Set(Object.values(sorted).flatMap(({ file }) => file ?? []));
const unused = readdirSync(OUT_DIR).filter((file) => file.endsWith(".webp") && !used.has(file));
for (const file of unused) rmSync(path.join(OUT_DIR, file));

console.log(`${used.size} pictures ready, ${written} written, ${unused.length} removed.`);
if (problems.length) {
  console.error(problems.join("\n"));
  process.exitCode = 1;
}
