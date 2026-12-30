// The round pictures in the filter row (components/social-share/FilterTray.tsx): each look on the AI-made person, drawn by the
// share sheet's own renderer and cropped. Never a real person. Run: node scripts/face-filters/tray-pictures.mjs
// They are cached for good (/brand/web/*): once released, a change needs a new name (v2) here and in FilterTray.tsx.
import { execFileSync } from "node:child_process";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import sharp from "sharp";

/** Left, top and side of the square to keep, on the 1080 × 1920 picture. */
const SQUARES = {
  crown: [150, 90, 660],
  brainiac: [30, 60, 960],
  nerd: [80, 90, 900],
  genius: [60, 150, 850],
  dunce: [170, 100, 770],
  empty: [10, 180, 900],
  "house-lights": [130, 190, 720],
  "champion-card": [30, 350, 1010],
  "bar-print": [40, 470, 990],
};
const temp = await mkdtemp(join(tmpdir(), "tray-"));
try {
  const sheet = join(temp, "all.jpg");
  const looks = Object.keys(SQUARES);
  execFileSync(process.execPath, ["scripts/face-filters/contact-sheet.mjs", sheet, looks.join(","), "story", "solo", "1080"]);
  await Promise.all(looks.map((look, i) => {
    const [left, top, side] = SQUARES[look];
    return sharp(sheet).extract({ left: i * 1090 + left, top, width: side, height: side }).resize(180, 180).sharpen({ sigma: 0.6 }).webp({ quality: 80 }).toFile(`public/brand/web/selfie-${look}-v1.webp`);
  }));
} finally {
  await rm(temp, { recursive: true, force: true });
}
