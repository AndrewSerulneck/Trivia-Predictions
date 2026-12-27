import "server-only";

import { supabaseAdmin } from "@/lib/supabaseAdmin";
import {
  BRAND_PICTURE_EXTENSIONS,
  BRAND_PICTURE_LIMITS,
  brandPathType,
  isBrandPictureKind,
  isBrandPictureType,
  MAX_BRAND_PHOTOS,
  parseBrandColor,
  VENUE_BRAND_BUCKET,
  VENUE_BRAND_COPY as COPY,
  type BrandPictureKind,
  type BrandPictureType,
  type VenueBrand,
  type VenueBrandChange,
} from "@/lib/venueBrand";
import { readPictureFacts } from "@/lib/venueBrandFile";

// The one reader and writer of venue_brand and its files (docs/instagram-growth-plan.md Phase B1). Callers check who may touch
// the venue first: the owner routes (`requireOwnerAuth` + `ownsVenue`) or the admin route. Nothing here checks ownership.
//
// An upload is three steps: the server hands out a signed address for one new file, the browser sends the file straight to
// storage, then the server opens it, checks what it really is, and only then puts it on the row. A file on no row is swept
// the next time that venue uploads.

const TABLE = "venue_brand";
const COLUMNS = "logo_path, photo_paths, color, updated_at";
/** A file nobody put on the row is abandoned after this long. */
const ABANDONED_MS = 60 * 60_000;
/** One logo and three photos, plus uploads under way. */
const MAX_FILES = 12;
/** Two tabs saving at once: the later one reads again and retries. */
const SAVE_TRIES = 4;
const MAX_REMOVE_ROUNDS = 20;

type Row = { logo_path: string | null; photo_paths: string[]; color: string | null; updated_at: string };
type Draft = Omit<Row, "updated_at">;

const EMPTY: Draft = { logo_path: null, photo_paths: [], color: null };

export class VenueBrandError extends Error {
  constructor(
    message: string,
    readonly status: 400 | 404 | 409 | 429 | 500,
  ) {
    super(message);
  }
}

const db = () => {
  if (!supabaseAdmin) throw new VenueBrandError("Server configuration error.", 500);
  return supabaseAdmin;
};

const files = () => db().storage.from(VENUE_BRAND_BUCKET);

const failed = (what: string, venueId: string, detail: string, message: string): VenueBrandError => {
  console.error(`[VenueBrand] ${what} venue=${venueId}: ${detail}`);
  return new VenueBrandError(message, 500);
};

const picture = (path: string) => ({ path, url: files().getPublicUrl(path).data.publicUrl });

const toBrand = (row: Draft): VenueBrand => ({
  logo: row.logo_path ? picture(row.logo_path) : null,
  photos: row.photo_paths.map(picture),
  color: row.color,
});

const readRow = async (venueId: string): Promise<Row | null> => {
  const { data, error } = await db().from(TABLE).select(COLUMNS).eq("venue_id", venueId).maybeSingle<Row>();
  if (error) throw failed("read-failed", venueId, error.message, COPY.loadFailed);
  return data;
};

export const getVenueBrand = async (venueId: string): Promise<VenueBrand> => toBrand((await readRow(venueId)) ?? EMPTY);

/** Best effort: the row no longer names these, so one left behind costs a little storage and is swept later. */
const removeFiles = async (venueId: string, paths: string[]): Promise<void> => {
  if (!paths.length) return;
  const { error } = await files().remove(paths);
  if (error) console.error(`[VenueBrand] file-remove-failed venue=${venueId}: ${error.message}`);
};

/** `change` returns the new row, or null when there is nothing to do. The write is refused if the row moved meanwhile. */
const saveRow = async (venueId: string, change: (row: Draft) => Draft | null): Promise<VenueBrand> => {
  for (let attempt = 0; attempt < SAVE_TRIES; attempt += 1) {
    const row = await readRow(venueId);
    const next = change(row ?? EMPTY);
    if (!next) return toBrand(row ?? EMPTY);
    const values = { logo_path: next.logo_path, photo_paths: next.photo_paths, color: next.color, updated_at: new Date().toISOString() };
    const { data, error } = row
      ? await db().from(TABLE).update(values).eq("venue_id", venueId).eq("updated_at", row.updated_at).select(COLUMNS).maybeSingle<Row>()
      : await db().from(TABLE).insert({ venue_id: venueId, ...values }).select(COLUMNS).maybeSingle<Row>();
    // 23505: another request made the row first.
    if (error && error.code !== "23505") throw failed("write-failed", venueId, error.message, COPY.saveFailed);
    if (data) return toBrand(data);
  }
  throw failed("write-raced", venueId, "gave up", COPY.saveFailed);
};

/** A signed address for one new file (it works for about two hours, and only once). */
export const createBrandUpload = async (
  venueId: string,
  kind: BrandPictureKind,
  type: BrandPictureType,
): Promise<{ path: string; uploadUrl: string }> => {
  const [row, listed] = await Promise.all([readRow(venueId), files().list(venueId, { limit: 100 })]);
  if (listed.error) throw failed("list-failed", venueId, listed.error.message, COPY.uploadFailed);
  if (kind === "photo" && (row?.photo_paths.length ?? 0) >= MAX_BRAND_PHOTOS) throw new VenueBrandError(COPY.photosFull, 409);

  const used = new Set([row?.logo_path, ...(row?.photo_paths ?? [])]);
  const all = (listed.data ?? []).map((file) => ({ path: `${venueId}/${file.name}`, createdAt: Date.parse(file.created_at ?? "") }));
  const abandoned = all.filter((file) => !used.has(file.path) && Date.now() - file.createdAt > ABANDONED_MS).map((file) => file.path);
  await removeFiles(venueId, abandoned);
  if (all.length - abandoned.length >= MAX_FILES) throw new VenueBrandError(COPY.tooMany, 429);

  const path = `${venueId}/${kind}-${crypto.randomUUID()}.${BRAND_PICTURE_EXTENSIONS[type]}`;
  const signed = await files().createSignedUploadUrl(path);
  if (signed.error || !signed.data?.signedUrl) throw failed("sign-failed", venueId, signed.error?.message ?? "no url", COPY.uploadFailed);
  return { path, uploadUrl: signed.data.signedUrl };
};

/** Opens the uploaded file and checks what it is. A bad one is deleted. */
const checkUpload = async (venueId: string, kind: BrandPictureKind, path: string): Promise<void> => {
  const type = brandPathType(venueId, kind, path);
  if (!type) throw new VenueBrandError(COPY.uploadFailed, 400);
  const { data, error } = await files().download(path);
  if (error || !data) throw new VenueBrandError(COPY.uploadFailed, 400);
  const bytes = new Uint8Array(await data.arrayBuffer());
  const facts = readPictureFacts(bytes);
  const limit = BRAND_PICTURE_LIMITS[kind];
  if (facts?.type === type && Math.max(facts.width, facts.height) <= limit.px && bytes.length <= limit.bytes) return;
  await removeFiles(venueId, [path]);
  throw new VenueBrandError(COPY.cantOpen, 400);
};

const addPicture = async (venueId: string, kind: BrandPictureKind, path: string): Promise<VenueBrand> => {
  await checkUpload(venueId, kind, path);
  let replaced: string | null = null;
  try {
    const brand = await saveRow(venueId, (row) => {
      if (kind === "logo") {
        replaced = row.logo_path;
        return row.logo_path === path ? null : { ...row, logo_path: path };
      }
      if (row.photo_paths.includes(path)) return null;
      if (row.photo_paths.length >= MAX_BRAND_PHOTOS) throw new VenueBrandError(COPY.photosFull, 409);
      return { ...row, photo_paths: [...row.photo_paths, path] };
    });
    if (replaced && replaced !== path) await removeFiles(venueId, [replaced]);
    return brand;
  } catch (error) {
    if (error instanceof VenueBrandError && error.status === 409) await removeFiles(venueId, [path]);
    throw error;
  }
};

const removePicture = async (venueId: string, path: string): Promise<VenueBrand> => {
  let found = false;
  const brand = await saveRow(venueId, (row) => {
    found = row.logo_path === path || row.photo_paths.includes(path);
    if (!found) return null;
    return { ...row, logo_path: row.logo_path === path ? null : row.logo_path, photo_paths: row.photo_paths.filter((entry) => entry !== path) };
  });
  // Only a path this venue's row held: the caller's text never picks the file on its own.
  if (found) await removeFiles(venueId, [path]);
  return brand;
};

export const applyVenueBrandChange = (venueId: string, change: VenueBrandChange): Promise<VenueBrand> => {
  if (change.type === "add") return addPicture(venueId, change.kind, change.path);
  if (change.type === "remove") return removePicture(venueId, change.path);
  return saveRow(venueId, (row) => (row.color === change.color ? null : { ...row, color: change.color }));
};

/**
 * Call after a venue is deleted (tests/venue-brand.test.ts finds every place). Its row goes with the venue; storage
 * has no such link. Never throws: a leftover picture must not stop a venue from being deleted.
 */
export const removeVenueBrandFiles = async (venueId: string): Promise<void> => {
  try {
    // Storage lists one page at a time. The limit is a stop in case a removed file keeps being listed.
    for (let round = 0; round < MAX_REMOVE_ROUNDS; round += 1) {
      const { data, error } = await files().list(venueId, { limit: 100 });
      if (error) throw error;
      if (!data?.length) return;
      const removed = await files().remove(data.map((file) => `${venueId}/${file.name}`));
      if (removed.error) throw removed.error;
    }
  } catch (error) {
    console.error(`[VenueBrand] venue-files-remove-failed venue=${venueId}:`, error instanceof Error ? error.message : error);
  }
};

// ── The routes' shared bodies. The caller has already checked access to `venueId`. ──

const NO_STORE = { "Cache-Control": "no-store" } as const;

const reply = async (work: () => Promise<Record<string, unknown>>, fallback: string): Promise<Response> => {
  try {
    return Response.json({ ok: true, ...(await work()) }, { headers: NO_STORE });
  } catch (error) {
    if (error instanceof VenueBrandError) return Response.json({ ok: false, error: error.message }, { status: error.status, headers: NO_STORE });
    console.error("[VenueBrand] unexpected", error instanceof Error ? error.message : error);
    return Response.json({ ok: false, error: fallback }, { status: 500, headers: NO_STORE });
  }
};

/** An untrusted `change`, or null. */
export const parseVenueBrandChange = (value: unknown): VenueBrandChange | null => {
  if (!value || typeof value !== "object") return null;
  const change = value as Record<string, unknown>;
  if (change.type === "color") {
    if (change.color === null) return { type: "color", color: null };
    const color = parseBrandColor(change.color);
    return color ? { type: "color", color } : null;
  }
  if (typeof change.path !== "string") return null;
  if (change.type === "remove") return { type: "remove", path: change.path };
  return change.type === "add" && isBrandPictureKind(change.kind) ? { type: "add", kind: change.kind, path: change.path } : null;
};

export const venueBrandGetResponse = (venueId: string): Promise<Response> =>
  reply(async () => ({ brand: await getVenueBrand(venueId) }), COPY.loadFailed);

export const venueBrandChangeResponse = (venueId: string, change: VenueBrandChange): Promise<Response> =>
  reply(async () => ({ brand: await applyVenueBrandChange(venueId, change) }), COPY.saveFailed);

export const venueBrandUploadResponse = async (venueId: string, body: Record<string, unknown>): Promise<Response> => {
  const { kind, type } = body;
  if (!isBrandPictureKind(kind) || !isBrandPictureType(type)) {
    return Response.json({ ok: false, error: COPY.cantOpen }, { status: 400, headers: NO_STORE });
  }
  return reply(() => createBrandUpload(venueId, kind, type), COPY.uploadFailed);
};
