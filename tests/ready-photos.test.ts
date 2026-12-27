import { describe, expect, it } from "vitest";
import { READY_PHOTOS, READY_PHOTO_LICENCE, readyPhotoPath, readyPhotosFor, readyPhotoUrl } from "@/lib/promo/readyPhotos";
import { brandPathType } from "@/lib/venueBrand";
import { VENUE_HOME_GAME_KEYS } from "@/lib/venueGameCards";

// Ready-made photos for a bar with none of its own (docs/instagram-growth-plan.md I26, Phase B1b).

describe("ready-made photos", () => {
  it("has at least 3 for every Venue Home game", () => {
    const short = VENUE_HOME_GAME_KEYS.filter((game) => readyPhotosFor(game).length < 3);
    expect(short).toEqual([]);
  });

  it("records where each came from and on what licence", () => {
    for (const photo of READY_PHOTOS) {
      expect(photo.licence, photo.id).toBe(READY_PHOTO_LICENCE);
      expect(photo.source, photo.id).toMatch(/^https:\/\/commons\.wikimedia\.org\/wiki\/File:/);
      expect(photo.download, photo.id).toMatch(/^https:\/\/(upload|thumb)\.wikimedia\.org\//);
      expect(photo.checked, photo.id).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(photo.creator, photo.id).not.toBe("");
    }
  });

  it("has a different id and source for each, and a focus inside the picture", () => {
    expect(new Set(READY_PHOTOS.map((photo) => photo.id)).size).toBe(READY_PHOTOS.length);
    expect(new Set(READY_PHOTOS.map((photo) => photo.source)).size).toBe(READY_PHOTOS.length);
    for (const { id, focus } of READY_PHOTOS) {
      expect(id).toMatch(/^[a-z]+(-[a-z]+)*$/);
      for (const value of [focus.x, focus.y]) {
        expect(value, id).toBeGreaterThanOrEqual(0);
        expect(value, id).toBeLessThanOrEqual(100);
      }
    }
  });

  it("never shows a concert: these are for bars, restaurants, hotels and social clubs", () => {
    for (const { id, source } of READY_PHOTOS) expect(`${id} ${source}`, id).not.toMatch(/concert|stage|festival|party|crowd|hands_in_the_air/i);
  });

  it("lives in a folder that is no venue's own", () => {
    const [photo] = READY_PHOTOS;
    expect(readyPhotoPath(photo)).toBe(`_ready/${photo.id}.jpg`);
    expect(brandPathType("venue-1", "photo", readyPhotoPath(photo))).toBeNull();
    expect(readyPhotoUrl(photo, "https://x.supabase.co")).toBe(
      `https://x.supabase.co/storage/v1/object/public/venue-brand/_ready/${photo.id}.jpg`,
    );
  });
});
