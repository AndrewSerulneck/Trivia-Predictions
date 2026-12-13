import { describe, expect, it } from "vitest";
import { checkKeys, createKeyCheckAsk, type KeyCheckAsk } from "@/lib/liveTriviaKeyCheck";

// Writer-time answer keys (docs/admin-simplification-plan.md Phase 13 step 1, D14): a form stays only when the second,
// independent check confirms it; a form that would let a shorter answer score is dropped unasked.

type Proposal = { additions: string[]; key: "right" | "wrong" | "unsure"; ambiguous: boolean; note: string };

const dataOf = (prompt: string) => JSON.parse(prompt.slice(prompt.indexOf("DATA\n") + 5)) as { id: number; question: string; proposed?: string }[];

/** A fake OpenAI: proposals by question, confirmations by proposed form. Records every call. */
const fakeAsk = (proposals: Record<string, Proposal>, accept: Record<string, boolean>, fail: { propose?: boolean; confirm?: boolean } = {}) => {
  const calls: { name: string; data: ReturnType<typeof dataOf> }[] = [];
  const ask: KeyCheckAsk = async (prompt, _schema, name) => {
    const data = dataOf(prompt);
    calls.push({ name, data });
    if (fail[name]) return null;
    if (name === "propose") return { items: data.map((d) => ({ id: d.id, ...proposals[d.question]! })) };
    return { items: data.map((d) => ({ id: d.id, accept: accept[d.proposed!] ?? false })) };
  };
  return { ask, calls };
};

const right = (additions: string[] = []): Proposal => ({ additions, key: "right", ambiguous: false, note: "" });

describe("checkKeys", () => {
  it("keeps the confirmed forms, drops the rest, and passes the first check's view of the official answer", async () => {
    const { ask, calls } = fakeAsk(
      { "Which volcano buried Pompeii?": { additions: ["Mt. Vesuvius"], key: "unsure", ambiguous: false, note: "Some say Etna." } },
      { "Mt. Vesuvius": true, "Vesuvio": false },
    );
    const out = await checkKeys([{ id: "a", question: "Which volcano buried Pompeii?", answer: "Mount Vesuvius", forms: ["Vesuvio"] }], ask);
    expect(out.get("a")).toEqual({
      accepted: ["Mt. Vesuvius"], dropped: ["Vesuvio"], flag: "unsure", ambiguous: false, note: "Some say Etna.", model: "gpt-6.1-sol",
    });
    // The second check judges each form against the official answer alone, never the writer's unconfirmed forms.
    const confirm = calls.find((c) => c.name === "confirm")!;
    expect(confirm.data.map((d) => d.proposed).sort()).toEqual(["Mt. Vesuvius", "Vesuvio"]);
    expect(confirm.data.every((d) => JSON.stringify((d as { key?: string[] }).key) === '["Mount Vesuvius"]')).toBe(true);
  });

  it("drops a form that would let a shorter answer score without asking about it", async () => {
    const { ask, calls } = fakeAsk({ "Which NHL team plays in D.C.?": right() }, { "Washington Capitals": true });
    const out = await checkKeys([{ id: "a", question: "Which NHL team plays in D.C.?", answer: "Capitals", forms: ["Washington Capitals"] }], ask);
    expect(out.get("a")).toMatchObject({ accepted: [], dropped: ["Washington Capitals"], flag: null });
    expect(calls.some((c) => c.name === "confirm")).toBe(false);
  });

  // F-D8 (CR-D.3): a writer form the screen refuses outright (too long, control characters, a closest-guess question)
  // is listed as dropped, so the review row says it is gone; a repeat of the official answer is not.
  it("lists a writer form refused as invalid among the dropped, but not a repeat of the official answer", async () => {
    const long = "The Mount Vesuvius stratovolcano in the Campania region of Italy";
    expect(long.length).toBeGreaterThan(60);
    const { ask, calls } = fakeAsk({ "Which volcano buried Pompeii?": right(["MOUNT VESUVIUS"]) }, {});
    const out = await checkKeys([{ id: "a", question: "Which volcano buried Pompeii?", answer: "Mount Vesuvius", forms: [long] }], ask);
    expect(out.get("a")).toMatchObject({ accepted: [], dropped: [long] });
    expect(calls.some((c) => c.name === "confirm")).toBe(false);
  });

  it("leaves a candidate out when a call covering it fails, so its writer's forms stand", async () => {
    const input = [{ id: "a", question: "Which volcano buried Pompeii?", answer: "Mount Vesuvius", forms: ["Vesuvio"] }];
    const proposals = { "Which volcano buried Pompeii?": right() };
    expect((await checkKeys(input, fakeAsk(proposals, {}, { propose: true }).ask)).size).toBe(0);
    expect((await checkKeys(input, fakeAsk(proposals, {}, { confirm: true }).ask)).size).toBe(0);
  });

  it("stops asking once the night's budget refuses a reservation", async () => {
    const warnings: string[] = [];
    const budget = { reserve: () => { throw new Error("budget_exhausted"); }, settle: () => {} };
    const ask = createKeyCheckAsk({ apiKey: "test", budget, warn: (m) => warnings.push(m) });
    expect(await ask("prompt", {}, "propose")).toBeNull();
    expect(await ask("prompt", {}, "confirm")).toBeNull();
    expect(warnings).toEqual(["[question-writer] live: key check stopped at the night's budget"]);
  });
});
