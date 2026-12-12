import fs from "node:fs";
import path from "node:path";
import { describe, expect, it, vi } from "vitest";
import {
  blindMatches, blindPrompt, checkPrompt, loadPicture, pictureItems, pictureSection, pictureSource, readBlind, readCheck,
  withPictureSection, type PictureIo, type PictureItem, type PictureLedger,
} from "@/lib/liveTriviaPictureAudit";

// Admin simplification Phase 11.2: Live picture questions checked by sight. Report only.
const item = (over: Partial<PictureItem> = {}): PictureItem => ({
  slug: "geography-map-texas", file: "geography.json", category: "Geography", question: "Which U.S. state is highlighted on this map?",
  answers: ["Texas", "TX"], picture: true, imageUrl: "/maps/geography-map-texas.png", ...over,
});

const io = (over: Partial<PictureIo> = {}): PictureIo => ({
  readLocal: vi.fn(async () => Buffer.from("png")),
  fetchRemote: vi.fn(async () => Buffer.from("jpg")),
  toDataUrl: vi.fn(async () => ({ url: "data:image/jpeg;base64,AAAA", width: 800, height: 600 })),
  ...over,
});

describe("picture questions", () => {
  it("takes every question with a picture from the canonical files", () => {
    const files = [{ file: "g.json", json: { questions: [{ slug: "a", imageUrl: " /maps/a.png " }, { slug: "b" }, { slug: "c", imageUrl: "" }] } }];
    const base = ["a", "b", "c"].map((slug) => item({ slug, imageUrl: undefined as unknown as string }));
    expect(pictureItems(base, files).map((i) => [i.slug, i.imageUrl])).toEqual([["a", "/maps/a.png"]]);
  });

  it("reads site paths from public/ and only https remotes", () => {
    expect(pictureSource("/maps/a.svg")).toEqual({ kind: "local", path: "maps/a.svg" });
    expect(pictureSource("https://upload.wikimedia.org/x.jpg")).toEqual({ kind: "remote", url: "https://upload.wikimedia.org/x.jpg" });
    expect(pictureSource("/maps/../../.env.local")).toBeNull();
    expect(pictureSource("//evil.example/a.png")).toBeNull();
    expect(pictureSource("http://example.com/a.png")).toBeNull();
    expect(pictureSource("maps/a.png")).toBeNull();
  });

  it("reports a missing file or a dead link, and never sends it", async () => {
    const missing = io({ readLocal: vi.fn(async () => null) });
    expect(await loadPicture("/maps/gone.png", missing)).toEqual({ ok: false, reason: "missing-file" });
    expect(missing.toDataUrl).not.toHaveBeenCalled();
    const dead = io({ fetchRemote: vi.fn(async () => null) });
    expect(await loadPicture("https://images.unsplash.com/photo-1", dead)).toEqual({ ok: false, reason: "fetch-failed" });
    const broken = io({ toDataUrl: vi.fn(async () => { throw new Error("bad"); }) });
    expect(await loadPicture("/maps/a.png", broken)).toEqual({ ok: false, reason: "unreadable" });
    expect(await loadPicture("ftp://x/a.png", io())).toEqual({ ok: false, reason: "bad-url" });
    const ok = io();
    expect(await loadPicture("/maps/a.png", ok)).toEqual({ ok: true, image: { url: "data:image/jpeg;base64,AAAA", width: 800, height: 600 } });
    expect(ok.toDataUrl).toHaveBeenCalledWith(Buffer.from("png"), 1024);
  });

  it("asks blind: the first prompt never carries the key", () => {
    const q = item({ answers: ["Vincent van Gogh", "Van Gogh"], question: "Who painted the work shown?", category: "Art" });
    const prompt = blindPrompt(q);
    expect(prompt).toContain(q.question);
    for (const answer of q.answers) expect(prompt.toLowerCase()).not.toContain(answer.toLowerCase());
    expect(prompt.toLowerCase()).not.toContain("gogh");
    // The second look shows it, with the blind answer.
    expect(checkPrompt(q, "Monet")).toContain("Stored answer: Vincent van Gogh");
    expect(checkPrompt(q, "Monet")).toContain("Also accepted: Van Gogh");
    expect(checkPrompt(q, "Monet")).toContain("Monet");
  });

  it("grades the blind answer with the players' grader", () => {
    expect(blindMatches(item(), "texas")).toBe(true);
    expect(blindMatches(item(), "Texsa")).toBe(true);
    expect(blindMatches(item(), "Oklahoma")).toBe(false);
  });

  it("refuses malformed replies", () => {
    expect(readBlind({ answer: "Texas", saw: "A map with Texas shaded", answerable: true })).toEqual({ answer: "Texas", saw: "A map with Texas shaded", answerable: true });
    expect(readBlind({ answer: "", saw: "x", answerable: true })).toBeNull();
    expect(readBlind({ answer: "Texas", saw: "x" })).toBeNull();
    expect(readCheck({ verdict: "no", why: "Shaded state is Oklahoma.", saw: "Map" })).toMatchObject({ verdict: "no" });
    expect(readCheck({ verdict: "maybe", why: "x", saw: "y" })).toBeNull();
  });
});

describe("the picture report", () => {
  const items = [
    item({ slug: "ok" }), item({ slug: "differs-but-right" }), item({ slug: "bad", imageUrl: "/maps/b.png" }),
    item({ slug: "doubt" }), item({ slug: "gone", imageUrl: "/maps/gone.png" }), item({ slug: "later" }),
  ];
  const state: PictureLedger = {
    blind: new Map([
      ["ok", { answer: "Texas", saw: "map", answerable: true, match: true }],
      ["differs-but-right", { answer: "Lone Star State", saw: "map", answerable: true, match: false }],
      ["bad", { answer: "Oklahoma", saw: "Oklahoma shaded", answerable: true, match: false }],
      ["doubt", { answer: "New Mexico", saw: "blurry map", answerable: false, match: false }],
    ]),
    check: new Map([
      ["differs-but-right", { verdict: "yes", why: "Nickname.", saw: "map" }],
      ["bad", { verdict: "no", why: "The shaded state is Oklahoma.", saw: "Oklahoma shaded" }],
      ["doubt", { verdict: "unsure", why: "Too blurry.", saw: "blurry map" }],
    ]),
    unusable: new Map([["gone", "missing-file"]]),
  };

  it("counts the confirmed, lists each key the picture doesn't support, missing pictures and what's unchecked", () => {
    const section = pictureSection(items, state);
    expect(section).toContain("## Picture questions (6)");
    expect(section).toContain("1 answered as the key says. 1 answered differently, but a second look with the key said the key is right. 2 the picture may not support");
    const bad = section.indexOf("| bad | /maps/b.png | Texas / TX | Oklahoma | no |");
    const doubt = section.indexOf("| doubt |");
    expect(bad).toBeGreaterThan(0);
    expect(doubt).toBeGreaterThan(bad);
    expect(section).toContain("| gone | /maps/gone.png | missing-file |");
    expect(section).toContain("### Not checked yet (1)\n\nlater");
  });

  it("replaces Phase 11's unsure picture rows, keeps every other row, and can be written again", () => {
    const report = [
      "# Report", "", "## Question may have two right answers (1)", "", "| Question | Text | Official answer | Why |", "|---|---|---|---|",
      "| ok | t | Texas | x |", "",
      "## Stored answer may be wrong (3)", "", "Your call.", "", "| Question | Text | Official answer | AI | Why |", "|---|---|---|---|---|",
      "| ok | Which state \\| shown? | Texas | unsure | Can't see the map. |",
      "| bad | t | Texas | wrong | Wrong. |",
      "| text-only | t | Paris | unsure | Unsure. |", "",
      "## Added to the key (0)", "",
    ].join("\n");
    const slugs = new Set(items.map((i) => i.slug));
    const once = withPictureSection(report, pictureSection(items, state), slugs);
    expect(once).toContain("## Stored answer may be wrong (2)");
    expect(once).not.toContain("Can't see the map.");
    expect(once).toContain("| bad | t | Texas | wrong | Wrong. |");
    expect(once).toContain("| text-only | t | Paris | unsure | Unsure. |");
    expect(once).toContain("| ok | t | Texas | x |");
    expect(once.indexOf("## Picture questions")).toBeLessThan(once.indexOf("## Stored answer may be wrong"));
    expect(withPictureSection(once, pictureSection(items, state), slugs)).toBe(once);
  });

  it("the paid script needs --run, uses the picture transport and the $3 cap", () => {
    const script = fs.readFileSync(path.join(process.cwd(), "scripts/live-trivia-picture-audit.cjs"), "utf8");
    expect(script).toMatch(/if \(args\.run\) return runPaid/);
    expect(script).toMatch(/images: \[image\]/);
    expect(script).toContain('feature: "live_answer_audit"');
    expect(fs.readFileSync(path.join(process.cwd(), "lib/liveTriviaPictureAudit.ts"), "utf8")).toMatch(/capDollars: 3,/);
  });
});
