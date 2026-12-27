import { VENUE_BRAND_COPY as COPY, type BrandPictureKind, type VenueBrand, type VenueBrandChange } from "@/lib/venueBrand";
import { shrinkBrandPicture } from "@/lib/venueBrandImage";

// The browser's calls for a bar's logo, photos and color (docs/instagram-growth-plan.md Phase B1). One GET per venue per page
// visit, kept here and refreshed by every change. Everything rejects with a message that can be shown as it is.

export type VenueBrandHost = "owner" | "admin";

const ENDPOINTS: Record<VenueBrandHost, string> = { owner: "/api/owner/venues/brand", admin: "/api/admin/venues/brand" };

const cache = new Map<string, VenueBrand>();
const keyOf = (host: VenueBrandHost, venueId: string): string => `${host}:${venueId}`;

type Reply = { ok?: boolean; error?: string; brand?: VenueBrand; path?: string; uploadUrl?: string };

const request = async (url: string, fallback: string, init?: { method: string; body: unknown }): Promise<Reply> => {
  let reply: Reply = {};
  try {
    const response = await fetch(url, {
      cache: "no-store",
      ...(init ? { method: init.method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(init.body) } : {}),
    });
    // A signed-out reply says only "Unauthorized".
    reply = response.status === 401 ? {} : ((await response.json()) as Reply);
  } catch {
    // No connection, or not our reply: the fallback says enough.
  }
  if (!reply.ok) throw new Error(reply.error ?? fallback);
  return reply;
};

const keep = (host: VenueBrandHost, venueId: string, reply: Reply, fallback: string): VenueBrand => {
  if (!reply.brand) throw new Error(fallback);
  cache.set(keyOf(host, venueId), reply.brand);
  return reply.brand;
};

export const fetchVenueBrand = async (venueId: string, host: VenueBrandHost = "owner"): Promise<VenueBrand> => {
  const cached = cache.get(keyOf(host, venueId));
  if (cached) return cached;
  return keep(host, venueId, await request(`${ENDPOINTS[host]}?venueId=${encodeURIComponent(venueId)}`, COPY.loadFailed), COPY.loadFailed);
};

export const changeVenueBrand = async (
  venueId: string,
  change: VenueBrandChange,
  host: VenueBrandHost = "owner",
): Promise<VenueBrand> =>
  keep(host, venueId, await request(ENDPOINTS[host], COPY.saveFailed, { method: "PATCH", body: { venueId, change } }), COPY.saveFailed);

/** Shrinks the picture, sends it straight to storage, then asks the server to check it and put it on the bar's brand. */
export const uploadBrandPicture = async (venueId: string, kind: BrandPictureKind, file: Blob): Promise<VenueBrand> => {
  const picture = await shrinkBrandPicture(file, kind).catch(() => {
    throw new Error(COPY.cantOpen);
  });
  const { path, uploadUrl } = await request(`${ENDPOINTS.owner}/upload`, COPY.uploadFailed, {
    method: "POST",
    body: { venueId, kind, type: picture.type },
  });
  if (!path || !uploadUrl) throw new Error(COPY.uploadFailed);
  // What supabase-js uploadToSignedUrl sends. A year: a new picture always has a new name.
  const form = new FormData();
  form.append("cacheControl", "31536000");
  form.append("", picture.blob, path.slice(path.lastIndexOf("/") + 1));
  const sent = await fetch(uploadUrl, { method: "PUT", headers: { "x-upsert": "false" }, body: form }).catch(() => null);
  if (!sent?.ok) throw new Error(COPY.uploadFailed);
  return changeVenueBrand(venueId, { type: "add", kind, path });
};
