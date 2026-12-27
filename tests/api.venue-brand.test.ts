import sharp from "sharp";
import { beforeEach, describe, expect, it, vi } from "vitest";

// The brand routes and their store (docs/instagram-growth-plan.md Phase B1) over an in-memory table and bucket: who may touch
// a venue, what an uploaded file must be, and that a replaced or removed picture leaves no file behind.

vi.mock("server-only", () => ({}));

type Row = { venue_id: string; logo_path: string | null; photo_paths: string[]; color: string | null; updated_at: string };

const state = vi.hoisted(() => ({
  rows: new Map<string, unknown>(),
  files: new Map<string, { bytes: Uint8Array; createdAt: string }>(),
  signed: [] as string[],
  reads: 0,
  /** Runs once, between a request's read and its write. */
  meanwhile: null as null | (() => void),
  requireOwnerAuth: vi.fn(),
  requireAdminAuth: vi.fn(),
}));
const rows = state.rows as Map<string, Row>;

vi.mock("@/lib/requireOwnerAuth", () => ({ requireOwnerAuth: state.requireOwnerAuth }));
vi.mock("@/lib/adminAuth", () => ({ requireAdminAuth: state.requireAdminAuth }));
vi.mock("@/lib/supabaseAdmin", () => {
  const query = () => {
    const where: Record<string, unknown> = {};
    let write: { kind: "insert" | "update"; values: Record<string, unknown> } | null = null;
    const chain = {
      select: () => chain,
      eq: (column: string, value: unknown) => ((where[column] = value), chain),
      update: (values: Record<string, unknown>) => ((write = { kind: "update", values }), chain),
      insert: (values: Record<string, unknown>) => ((write = { kind: "insert", values }), chain),
      maybeSingle: async () => {
        if (!write) {
          state.reads += 1;
          const row = state.rows.get(String(where.venue_id)) ?? null;
          const run = state.meanwhile;
          state.meanwhile = null;
          run?.();
          return { data: row, error: null };
        }
        const id = String(write.kind === "insert" ? write.values.venue_id : where.venue_id);
        const now = state.rows.get(id) as Record<string, unknown> | undefined;
        if (write.kind === "insert" && now) return { data: null, error: { code: "23505", message: "duplicate" } };
        if (write.kind === "update" && now?.updated_at !== where.updated_at) return { data: null, error: null };
        const next = { ...now, ...write.values };
        state.rows.set(id, next);
        return { data: next, error: null };
      },
    };
    return chain;
  };
  const bucket = {
    getPublicUrl: (path: string) => ({ data: { publicUrl: `https://files.test/${path}` } }),
    // Like storage, one page at a time: 100 files unless asked otherwise.
    list: async (folder: string, options?: { limit?: number }) => ({
      data: [...state.files].filter(([path]) => path.startsWith(`${folder}/`)).slice(0, options?.limit ?? 100).map(([path, file]) => ({ name: path.slice(folder.length + 1), created_at: file.createdAt })),
      error: null,
    }),
    remove: async (paths: string[]) => (paths.forEach((path) => state.files.delete(path)), { error: null }),
    download: async (path: string) => {
      const file = state.files.get(path);
      return file ? { data: new Blob([file.bytes as BlobPart]), error: null } : { data: null, error: { message: "Object not found" } };
    },
    createSignedUploadUrl: async (path: string) => (state.signed.push(path), { data: { signedUrl: `https://files.test/upload/${path}` }, error: null }),
  };
  return { supabaseAdmin: { from: query, storage: { from: () => bucket } } };
});

import { GET, PATCH } from "@/app/api/owner/venues/brand/route";
import { POST } from "@/app/api/owner/venues/brand/upload/route";
import { GET as ADMIN_GET, PATCH as ADMIN_PATCH } from "@/app/api/admin/venues/brand/route";
import { removeVenueBrandFiles } from "@/lib/venueBrandStore";

const url = "http://localhost/api/owner/venues/brand";
const send = (method: string, body: unknown) => new Request(url, { method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
const patch = (change: unknown, venueId = "bar-1") => PATCH(send("PATCH", { venueId, change }));

const picture = (width: number, height: number) => sharp({ create: { width, height, channels: 3, background: "#c81e28" } });
const put = (path: string, bytes: Uint8Array, minutesAgo = 0) =>
  state.files.set(path, { bytes, createdAt: new Date(Date.now() - minutesAgo * 60_000).toISOString() });

const uploadUrl = async (kind: string, type: string) => {
  const response = await POST(send("POST", { venueId: "bar-1", kind, type }));
  return { status: response.status, body: (await response.json()) as { path?: string; uploadUrl?: string; error?: string } };
};
/** The whole trip: ask for an address, send the file, put it on the brand. */
const upload = async (kind: "logo" | "photo", bytes?: Uint8Array) => {
  const file = bytes ?? (kind === "logo" ? await picture(512, 300).png().toBuffer() : await picture(1600, 900).jpeg().toBuffer());
  const { body } = await uploadUrl(kind, kind === "logo" ? "image/png" : "image/jpeg");
  put(body.path!, file);
  return { path: body.path!, response: await patch({ type: "add", kind, path: body.path }) };
};

beforeEach(() => {
  rows.clear();
  state.files.clear();
  state.signed.length = 0;
  state.reads = 0;
  state.meanwhile = null;
  state.requireOwnerAuth.mockReset().mockResolvedValue({ ownerId: "owner-1", venueIds: ["bar-1"] });
  state.requireAdminAuth.mockReset().mockResolvedValue({ ok: true });
});

describe("who may touch a bar's brand", () => {
  it("nobody signed out, and nothing is read", async () => {
    state.requireOwnerAuth.mockImplementation(async () => {
      throw new Response(JSON.stringify({ ok: false }), { status: 401 });
    });
    const replies = [await GET(new Request(`${url}?venueId=bar-1`)), await patch({ type: "color", color: "#112233" }), await POST(send("POST", { venueId: "bar-1", kind: "logo", type: "image/png" }))];
    expect(replies.map((reply) => reply.status)).toEqual([401, 401, 401]);
    expect(state.reads).toBe(0);
  });

  it("not another partner", async () => {
    const replies = [await GET(new Request(`${url}?venueId=bar-2`)), await patch({ type: "color", color: "#112233" }, "bar-2"), await POST(send("POST", { venueId: "bar-2", kind: "logo", type: "image/png" }))];
    expect(replies.map((reply) => reply.status)).toEqual([403, 403, 403]);
    expect(state.reads).toBe(0);
    expect(state.signed).toEqual([]);
  });

  it("not with another bar's file, even one that exists", async () => {
    const path = "bar-2/logo-0f8fad5b-d9cb-469f-a165-70867728950e.png";
    put(path, await picture(100, 100).png().toBuffer());
    expect((await patch({ type: "add", kind: "logo", path })).status).toBe(400);
    expect((await patch({ type: "remove", path })).status).toBe(200);
    expect(state.files.has(path)).toBe(true);
    expect(rows.size).toBe(0);
  });

  it("an admin can look and remove, and nothing else", async () => {
    const { path } = await upload("logo");
    const seen = await ADMIN_GET(new Request(`http://localhost/api/admin/venues/brand?venueId=bar-1`));
    expect(((await seen.json()) as { brand: { logo: { path: string } } }).brand.logo.path).toBe(path);
    for (const change of [{ type: "color", color: "#112233" }, { type: "add", kind: "logo", path }]) {
      expect((await ADMIN_PATCH(send("PATCH", { venueId: "bar-1", change }))).status).toBe(400);
    }
    expect((await ADMIN_PATCH(send("PATCH", { venueId: "bar-1", change: { type: "remove", path } }))).status).toBe(200);
    expect(state.files.size).toBe(0);

    state.requireAdminAuth.mockResolvedValue({ ok: false, status: 401, error: "No." });
    expect((await ADMIN_PATCH(send("PATCH", { venueId: "bar-1", change: { type: "remove", path } }))).status).toBe(401);
  });
});

describe("adding pictures", () => {
  it("a bar with nothing yet has an empty brand", async () => {
    const response = await GET(new Request(`${url}?venueId=bar-1`));
    expect(response.headers.get("Cache-Control")).toBe("no-store");
    expect(await response.json()).toEqual({ ok: true, brand: { logo: null, photos: [], color: null } });
  });

  it("a new logo takes the old one's place, and the old file goes", async () => {
    const first = await upload("logo");
    expect(first.response.status).toBe(200);
    const second = await upload("logo");
    expect(second.path).not.toBe(first.path);
    expect(await second.response.json()).toEqual({
      ok: true,
      brand: { logo: { path: second.path, url: `https://files.test/${second.path}` }, photos: [], color: null },
    });
    expect([...state.files.keys()]).toEqual([second.path]);
  });

  it("sending the same picture twice changes nothing and keeps its file", async () => {
    const { path } = await upload("logo");
    expect((await patch({ type: "add", kind: "logo", path })).status).toBe(200);
    expect(state.files.has(path)).toBe(true);
  });

  it("up to three photos; a fourth is refused before it is sent", async () => {
    for (let n = 0; n < 3; n += 1) expect((await upload("photo")).response.status).toBe(200);
    expect(await uploadUrl("photo", "image/jpeg")).toEqual({ status: 409, body: { ok: false, error: "Remove a photo first." } });
    expect(rows.get("bar-1")?.photo_paths).toHaveLength(3);
  });

  it("a fourth that raced past that check is refused, and its file goes", async () => {
    const late = (await uploadUrl("photo", "image/jpeg")).body.path!;
    for (let n = 0; n < 3; n += 1) await upload("photo");
    put(late, await picture(100, 100).jpeg().toBuffer());
    expect((await patch({ type: "add", kind: "photo", path: late })).status).toBe(409);
    expect(state.files.has(late)).toBe(false);
  });

  it.each([
    ["a web page named .png", async () => Buffer.from("<html><script>alert(1)</script></html>".padEnd(200))],
    ["a JPEG named .png", async () => picture(100, 100).jpeg().toBuffer()],
    ["a logo larger than the browser would send", async () => picture(513, 100).png().toBuffer()],
  ])("%s is refused and deleted", async (_name, bytes) => {
    const { path, response } = await upload("logo", await bytes());
    expect(response.status).toBe(400);
    expect(state.files.has(path)).toBe(false);
    expect(rows.size).toBe(0);
  });

  it("a file that never arrived is refused", async () => {
    const { body } = await uploadUrl("logo", "image/png");
    expect((await patch({ type: "add", kind: "logo", path: body.path })).status).toBe(400);
    expect(rows.size).toBe(0);
  });

  it("only PNG, JPEG or WebP gets an address", async () => {
    for (const type of ["image/svg+xml", "image/gif", "text/html", undefined]) expect((await uploadUrl("logo", type as string)).status).toBe(400);
    expect((await uploadUrl("cover", "image/png")).status).toBe(400);
    expect(state.signed).toEqual([]);
  });

  it("two tabs adding at once both keep their photo", async () => {
    const path = (await uploadUrl("photo", "image/jpeg")).body.path!;
    put(path, await picture(100, 100).jpeg().toBuffer());
    const other = "bar-1/photo-11111111-1111-4111-8111-111111111111.jpg";
    state.meanwhile = () => rows.set("bar-1", { venue_id: "bar-1", logo_path: null, photo_paths: [other], color: null, updated_at: "2026-12-26T00:00:00.123456+00:00" });
    expect((await patch({ type: "add", kind: "photo", path })).status).toBe(200);
    expect(rows.get("bar-1")?.photo_paths).toEqual([other, path]);
  });
});

describe("files nobody uses", () => {
  it("are swept an hour later by the next upload; the brand's own and fresh ones stay", async () => {
    const { path: logo } = await upload("logo");
    state.files.get(logo)!.createdAt = "2026-01-01T00:00:00Z";
    put("bar-1/photo-old.jpg", new Uint8Array(1), 61);
    put("bar-1/photo-new.jpg", new Uint8Array(1), 5);
    put("bar-2/photo-old.jpg", new Uint8Array(1), 61);
    await uploadUrl("photo", "image/jpeg");
    expect([...state.files.keys()].sort()).toEqual([logo, "bar-1/photo-new.jpg", "bar-2/photo-old.jpg"].sort());
  });

  it("can't pile up", async () => {
    for (let n = 0; n < 12; n += 1) put(`bar-1/photo-${n}.jpg`, new Uint8Array(1), 5);
    expect((await uploadUrl("photo", "image/jpeg")).status).toBe(429);
  });

  it("all go with the venue, and a storage failure never throws", async () => {
    await upload("logo");
    await upload("photo");
    put("bar-2/photo-old.jpg", new Uint8Array(1));
    await removeVenueBrandFiles("bar-1");
    expect([...state.files.keys()]).toEqual(["bar-2/photo-old.jpg"]);
  });

  it("go with the venue even past one page of files (F18)", async () => {
    for (let n = 0; n < 150; n += 1) put(`bar-1/photo-${n}.jpg`, new Uint8Array(1));
    await removeVenueBrandFiles("bar-1");
    expect(state.files.size).toBe(0);
  });
});

describe("removing and color", () => {
  it("removing a photo keeps the others in order", async () => {
    const paths = [(await upload("photo")).path, (await upload("photo")).path, (await upload("photo")).path];
    await patch({ type: "remove", path: paths[1] });
    expect(rows.get("bar-1")?.photo_paths).toEqual([paths[0], paths[2]]);
    expect(state.files.has(paths[1])).toBe(false);
  });

  it("saves a color, clears it, and refuses anything that isn't one", async () => {
    expect((await patch({ type: "color", color: "#1F6FEB" })).status).toBe(200);
    expect(rows.get("bar-1")?.color).toBe("#1f6feb");
    expect((await patch({ type: "color", color: "url(x)" })).status).toBe(400);
    await patch({ type: "color", color: null });
    expect(rows.get("bar-1")?.color).toBeNull();
    for (const change of [null, "color", {}, { type: "add", path: "x" }, { type: "remove" }]) expect((await patch(change)).status).toBe(400);
  });
});
