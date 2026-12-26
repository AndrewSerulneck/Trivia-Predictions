#!/usr/bin/env node
// Puts the ready-made photos in lib/promo/readyPhotos.ts into storage (docs/instagram-growth-plan.md Phase B1b). The photos
// are never committed: each is fetched from the address on its entry, shrunk, stripped of hidden data and uploaded once.
//   npm run ready-photos:sync -- --dry-run   (fetch and shrink only; writes the results to --out <folder> when given)
//   npm run ready-photos:sync
// Only adds. A file already there is left alone (pictures are cached for a year: new artwork = new id).
const fs = require("node:fs");
const path = require("node:path");
const sharp = require("sharp");
const { READY_PHOTOS, readyPhotoPath } = require("@/lib/promo/readyPhotos");
const { BRAND_PICTURE_LIMITS, VENUE_BRAND_BUCKET } = require("@/lib/venueBrand");

const LIMIT = BRAND_PICTURE_LIMITS.photo;
/** A Story is 1920 tall, so the short side is kept, not the long one as for a bar's own photo. */
const SHORT_SIDE = 1600;
const USER_AGENT = "hightop-ready-photos/1.0";

const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/** Waits as long as the server asks when it says "too many requests". */
const download = async (url) => {
  for (let tries = 1; ; tries += 1) {
    const response = await fetch(url, { headers: { "User-Agent": USER_AGENT } });
    if (response.status !== 429 || tries === 5) return response;
    await pause(Math.min(Number(response.headers.get("retry-after")) || 30, 120) * 1000);
  }
};

const prepare = async (photo) => {
  const response = await download(photo.download);
  if (!response.ok) throw new Error(`${photo.id}: ${response.status} from ${photo.download}`);
  const bytes = await sharp(Buffer.from(await response.arrayBuffer()))
    .rotate()
    .resize({ width: SHORT_SIDE, height: SHORT_SIDE, fit: "outside", withoutEnlargement: true })
    .jpeg({ quality: 78, mozjpeg: true })
    .toBuffer();
  if (bytes.length > LIMIT.bytes) throw new Error(`${photo.id}: ${bytes.length} bytes is over the bucket's limit`);
  return bytes;
};

const main = async () => {
  const dryRun = process.argv.includes("--dry-run");
  const outIndex = process.argv.indexOf("--out");
  const outDir = outIndex === -1 ? null : process.argv[outIndex + 1];

  let storage = null;
  const there = new Set();
  if (!dryRun) {
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
    if (!url || !key) throw new Error("NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are needed to upload.");
    const { createClient } = require("@supabase/supabase-js");
    storage = createClient(url, key, { auth: { persistSession: false } }).storage.from(VENUE_BRAND_BUCKET);
    const { data, error } = await storage.list(path.posix.dirname(readyPhotoPath(READY_PHOTOS[0])), { limit: 1000 });
    if (error) throw new Error(`listing ready photos: ${error.message}`);
    for (const file of data) there.add(file.name);
  }

  let total = 0;
  let added = 0;
  for (const photo of READY_PHOTOS) {
    const target = readyPhotoPath(photo);
    if (!dryRun && there.has(path.posix.basename(target))) continue;
    const bytes = await prepare(photo);
    total += bytes.length;
    if (outDir) fs.writeFileSync(path.join(outDir, `${photo.id}.jpg`), bytes);
    if (!dryRun) {
      const { error } = await storage.upload(target, bytes, { contentType: "image/jpeg", cacheControl: "31536000", upsert: false });
      if (error) throw new Error(`uploading ${target}: ${error.message}`);
    }
    added += 1;
    // Wikimedia asks automated clients to go gently.
    await pause(5000);
  }
  console.log(`${dryRun ? "Prepared" : "Uploaded"} ${added} of ${READY_PHOTOS.length} photos, ${(total / 1e6).toFixed(1)} MB.`);
};

main().catch((error) => {
  console.error(error.message);
  process.exit(1);
});
