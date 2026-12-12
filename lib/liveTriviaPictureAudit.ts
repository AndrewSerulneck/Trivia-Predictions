import { acceptedByKey, ANSWER_AUDIT, type AuditItem } from "@/lib/liveTriviaAnswerAudit";

// Live Trivia picture questions checked by sight (docs/admin-simplification-plan.md Phase 11.2). Phase 11 sent text
// only, so it couldn't judge a question about a map or a painting. Here each picture goes with its question, and the AI
// answers BLIND (it never sees the key). A reply the key accepts confirms the question. Otherwise a second call shows
// the key and asks whether it is right for this picture. Report only: nothing changes in the JSON (11.3 / 11.4 do).
// Pure functions; scripts/live-trivia-picture-audit.cjs does the file and network reads, the calls and the ledger.

export const PICTURE_AUDIT = {
  model: ANSWER_AUDIT.model,
  promptVersion: 1,
  /** Reasoning tokens count as output. */
  maxOutputTokens: 4_000,
  /** A one-time run (plan §5). */
  capDollars: 3,
  /** Every picture is scaled to fit this square before sending: at most 1,024 patches. */
  maxSide: 1024,
} as const;

export interface PictureItem extends AuditItem {
  imageUrl: string;
}

interface Entry {
  slug?: unknown;
  imageUrl?: unknown;
}

/** The picture questions of the canonical files, with the key as Phase 11 reads it. */
export const pictureItems = (items: readonly AuditItem[], files: { file: string; json: { questions?: Entry[] } }[]): PictureItem[] => {
  const urls = new Map<string, string>();
  for (const { json } of files) {
    for (const entry of json.questions ?? []) {
      if (typeof entry.slug === "string" && typeof entry.imageUrl === "string" && entry.imageUrl.trim()) urls.set(entry.slug.trim(), entry.imageUrl.trim());
    }
  }
  return items.flatMap((item) => {
    const imageUrl = urls.get(item.slug);
    return imageUrl ? [{ ...item, imageUrl }] : [];
  });
};

export type PictureSource = { kind: "local"; path: string } | { kind: "remote"; url: string };

/** Where a picture comes from: a file under public/ (a site path) or an https URL. Anything else is unusable. */
export const pictureSource = (imageUrl: string): PictureSource | null => {
  if (imageUrl.startsWith("/") && !imageUrl.startsWith("//") && !imageUrl.split("/").includes("..")) return { kind: "local", path: imageUrl.slice(1) };
  try {
    const url = new URL(imageUrl);
    return url.protocol === "https:" ? { kind: "remote", url: url.toString() } : null;
  } catch {
    return null;
  }
};

export interface PictureIo {
  /** Bytes of a file under public/, or null when there is none. */
  readLocal: (relativePath: string) => Promise<Buffer | null>;
  /** Bytes at an https URL, or null on any failure (status, network, not a picture). */
  fetchRemote: (url: string) => Promise<Buffer | null>;
  /** The picture scaled to fit maxSide x maxSide, as a data URL the model takes. Throws when it can't be read. */
  toDataUrl: (bytes: Buffer, maxSide: number) => Promise<{ url: string; width: number; height: number }>;
}

export type LoadedPicture =
  | { ok: true; image: { url: string; width: number; height: number } }
  | { ok: false; reason: "bad-url" | "missing-file" | "fetch-failed" | "unreadable" };

/** Read a question's picture. A picture players can't see is a finding of its own and is never sent. */
export const loadPicture = async (imageUrl: string, io: PictureIo): Promise<LoadedPicture> => {
  const source = pictureSource(imageUrl);
  if (!source) return { ok: false, reason: "bad-url" };
  const bytes = source.kind === "local" ? await io.readLocal(source.path) : await io.fetchRemote(source.url);
  if (!bytes || bytes.length === 0) return { ok: false, reason: source.kind === "local" ? "missing-file" : "fetch-failed" };
  try {
    return { ok: true, image: await io.toDataUrl(bytes, PICTURE_AUDIT.maxSide) };
  } catch {
    return { ok: false, reason: "unreadable" };
  }
};

const BLIND_INSTRUCTIONS = `You are a player at a bar trivia night. The question below is shown on the TV with the picture attached. Answer it as a player would type it on a phone: the answer only, no explanation. Use the picture when the question refers to it. Also say in one short sentence what the picture shows (name the place, artwork, person or thing if you recognize it), and whether the question can be answered from the question and picture.`;

/** The blind prompt: the question only. It never carries the key (pinned in tests). */
export const blindPrompt = (item: Pick<PictureItem, "question" | "category">): string =>
  `${BLIND_INSTRUCTIONS}\n\nCategory: ${item.category}\nQuestion: ${item.question}`;

export const BLIND_SCHEMA: Record<string, unknown> = {
  type: "object",
  additionalProperties: false,
  required: ["answer", "saw", "answerable"],
  properties: {
    answer: { type: "string" },
    saw: { type: "string" },
    answerable: { type: "boolean" },
  },
};

const CHECK_INSTRUCTIONS = `You are checking the answer key of a write-in bar trivia question that comes with a picture. Look at the picture. Is the stored answer right for this question and this picture? Answer "yes" if it is right (a different player answer may also be right; that is not a problem), "no" if the picture or the facts don't support it, or "unsure". Give one short sentence why, and one short sentence on what the picture shows.`;

/** The second call, only after a blind answer the key didn't accept: it shows the key. */
export const checkPrompt = (item: Pick<PictureItem, "question" | "category" | "answers">, blindAnswer: string): string =>
  `${CHECK_INSTRUCTIONS}\n\nCategory: ${item.category}\nQuestion: ${item.question}\nStored answer: ${item.answers[0]}` +
  (item.answers.length > 1 ? `\nAlso accepted: ${item.answers.slice(1).join("; ")}` : "") +
  `\nA blind answer to the same question was: ${blindAnswer}`;

export const CHECK_SCHEMA: Record<string, unknown> = {
  type: "object",
  additionalProperties: false,
  required: ["verdict", "why", "saw"],
  properties: {
    verdict: { type: "string", enum: ["yes", "no", "unsure"] },
    why: { type: "string" },
    saw: { type: "string" },
  },
};

const clip = (value: unknown, max = 300): string | null => (typeof value === "string" && value.trim() ? value.trim().slice(0, max) : null);

export interface BlindReply {
  answer: string;
  saw: string;
  answerable: boolean;
}

export const readBlind = (value: unknown): BlindReply | null => {
  const v = value as Record<string, unknown> | null;
  const answer = clip(v?.answer, 120);
  const saw = clip(v?.saw);
  if (!answer || !saw || typeof v?.answerable !== "boolean") return null;
  return { answer, saw, answerable: v.answerable };
};

export interface CheckReply {
  verdict: "yes" | "no" | "unsure";
  why: string;
  saw: string;
}

export const readCheck = (value: unknown): CheckReply | null => {
  const v = value as Record<string, unknown> | null;
  const why = clip(v?.why);
  const saw = clip(v?.saw);
  const verdict = v?.verdict;
  if (!why || !saw || (verdict !== "yes" && verdict !== "no" && verdict !== "unsure")) return null;
  return { verdict, why, saw };
};

/** Does the key accept the blind answer? The grader players get (fuzzy rules included). */
export const blindMatches = (item: Pick<PictureItem, "answers">, answer: string): boolean => acceptedByKey(item.answers, answer);

export interface PictureLedger {
  blind: Map<string, BlindReply & { match: boolean }>;
  check: Map<string, CheckReply>;
  unusable: Map<string, string>;
}

const md = (value: string): string => value.replace(/\|/g, "\\|").replace(/\n/g, " ");

/** The "Picture questions" section of docs/live-trivia-answer-audit-2026-12.md. */
export const pictureSection = (items: readonly PictureItem[], state: PictureLedger): string => {
  const confirmed = items.filter((item) => state.blind.get(item.slug)?.match);
  const keyOk = items.filter((item) => state.blind.get(item.slug) && !state.blind.get(item.slug)?.match && state.check.get(item.slug)?.verdict === "yes");
  const flagged = items.filter((item) => {
    const verdict = state.check.get(item.slug)?.verdict;
    return verdict === "no" || verdict === "unsure";
  });
  const unusable = items.filter((item) => state.unusable.has(item.slug) && !state.blind.has(item.slug));
  const unchecked = items.filter((item) => !state.unusable.has(item.slug) && (!state.blind.has(item.slug)
    || (!state.blind.get(item.slug)?.match && !state.check.has(item.slug))));
  // "no" before "unsure", then by slug.
  flagged.sort((a, b) => (state.check.get(a.slug)?.verdict === "no" ? 0 : 1) - (state.check.get(b.slug)?.verdict === "no" ? 0 : 1) || a.slug.localeCompare(b.slug));
  const lines = [
    `## Picture questions (${items.length})`,
    "",
    "Checked by sight (plan Phase 11.2): each picture was sent with its question and the AI answered without seeing the key. " +
      `${confirmed.length} answered as the key says. ${keyOk.length} answered differently, but a second look with the key said the key is right. ` +
      `${flagged.length} the picture may not support (below; they go into Phase 11.3's fix list). Nothing was changed.`,
    "",
  ];
  if (flagged.length) {
    lines.push(`### Key the picture may not support (${flagged.length})`, "",
      "| Question | Picture | Key | Blind answer | Second look | What the AI saw | Why |", "|---|---|---|---|---|---|---|");
    for (const item of flagged) {
      const blind = state.blind.get(item.slug);
      const check = state.check.get(item.slug);
      lines.push(`| ${item.slug} | ${md(item.imageUrl)} | ${md(item.answers.join(" / "))} | ${md(blind?.answer ?? "")} | ${check?.verdict ?? ""} | ${md(check?.saw ?? blind?.saw ?? "")} | ${md(check?.why ?? "")} |`);
    }
    lines.push("");
  }
  if (unusable.length) {
    lines.push(`### Picture players can't see (${unusable.length})`, "", "| Question | Picture | Problem |", "|---|---|---|");
    for (const item of unusable) lines.push(`| ${item.slug} | ${md(item.imageUrl)} | ${state.unusable.get(item.slug)} |`);
    lines.push("");
  }
  if (unchecked.length) {
    lines.push(`### Not checked yet (${unchecked.length})`, "", unchecked.map((item) => item.slug).join(", "), "");
  }
  return lines.join("\n");
};

/**
 * Put the section into the Phase 11 report: drop the "Stored answer may be wrong" rows Phase 11 marked "unsure" for a
 * picture question (it couldn't see the picture), fix that heading's count, and replace any earlier picture section.
 */
export const withPictureSection = (report: string, section: string, pictureSlugs: ReadonlySet<string>): string => {
  const stripped = report.replace(/## Picture questions \(\d+\)\n[\s\S]*?(?=\n## )\n/, "");
  const lines = stripped.split("\n");
  const start = lines.findIndex((line) => /^## Stored answer may be wrong \(\d+\)$/.test(line));
  if (start < 0) throw new Error("The report has no \"Stored answer may be wrong\" section.");
  let end = lines.findIndex((line, i) => i > start && line.startsWith("## "));
  if (end < 0) end = lines.length;
  const kept: string[] = [];
  let rows = 0;
  for (let i = start + 1; i < end; i++) {
    const cells = lines[i].split(" | ");
    const isRow = lines[i].startsWith("| ") && !lines[i].startsWith("| Question |");
    if (isRow && pictureSlugs.has(cells[0].slice(2)) && cells[3] === "unsure") continue;
    if (isRow) rows++;
    kept.push(lines[i]);
  }
  return [
    ...lines.slice(0, start),
    section.trimEnd(),
    "",
    `## Stored answer may be wrong (${rows})`,
    ...kept,
    ...lines.slice(end),
  ].join("\n");
};
