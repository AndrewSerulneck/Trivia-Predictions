// Builds /info TV pictures from the Fire TV store screenshots. Run: node scripts/build-info-tv-images.cjs
const path = require("node:path");
const sharp = require("sharp");
const SRC = path.join(__dirname, "..", "docs", "fire-tv-store", "screenshots");
const OUT = path.join(__dirname, "..", "public", "info", "tv");
const MAP = {
  "tv-question": "01-question-1920x1080.jpg",
  "tv-leaderboard": "03-champion-1920x1080.jpg",
  "tv-pregame": "05-pregame-1920x1080.jpg",
  "tv-venue-home": "06-venue-home-1920x1080.jpg",
};
(async () => {
  for (const [name, file] of Object.entries(MAP)) {
    // One size, 1280 px: /info serves it as-is (components/info/TvShowcase.tsx), so no image-optimizer cost.
    await sharp(path.join(SRC, file)).resize(1280).webp({ quality: 78 }).toFile(path.join(OUT, `${name}.webp`));
  }
})();
