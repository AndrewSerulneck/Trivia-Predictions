import { beforeEach, describe, expect, it, vi } from "vitest";

// The survey's question cache when an admin's write forgets it mid-read (docs/crowd-survey-question-admin-plan.md CR1.2,
// F2). The store is mocked: each crowd_survey_questions_read waits until the test answers it.
interface Pending { args: Record<string, unknown>; resolve: (value: unknown) => void }
const reads: Pending[] = [];

vi.mock("server-only", () => ({}));
vi.mock("@/lib/crowdSourced/server/store", () => ({
  StoreUnavailable: class StoreUnavailable extends Error {},
  rpc: (name: string, args: Record<string, unknown>) => {
    if (name !== "crowd_survey_questions_read") throw new Error(`unexpected rpc ${name}`);
    return new Promise((resolve) => reads.push({ args, resolve }));
  },
}));

const { forgetSurveyQuestions, readSurveyQuestions } = await import("@/lib/crowdSourced/server/survey");
const { SURVEY_RULES } = await import("@/lib/crowdSourced/survey/rules");

const OLD = [{ id: "cs-201", question: "Old wording?", style: "standard", tranche: 1 }];
const NEW = [{ id: "cs-201", question: "New wording?", style: "standard", tranche: 1 }];
/** A minute and a bit on: the version is due to be checked again. */
const later = (): number => Date.now() + SURVEY_RULES.questionsCacheMs + 1_000;
const settle = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, 0));

/** Loads OLD at version 1 and leaves it cached. */
const cacheOld = async (): Promise<void> => {
  const first = readSurveyQuestions();
  await settle();
  reads[0].resolve({ version: 1, questions: OLD });
  expect(await first).toEqual(OLD);
  reads.length = 0;
};

beforeEach(() => {
  forgetSurveyQuestions();
  reads.length = 0;
});

describe("forgetting the questions during a read", () => {
  it("a version-only reply after a forget still answers, and the next read asks for the whole list", async () => {
    await cacheOld();
    const inFlight = readSurveyQuestions(later());
    await settle();
    expect(reads[0].args).toEqual({ p_version: 1 });
    forgetSurveyQuestions();
    reads[0].resolve({ version: 1 });
    expect(await inFlight).toEqual(OLD);

    const next = readSurveyQuestions();
    await settle();
    expect(reads).toHaveLength(2);
    expect(reads[1].args).toEqual({ p_version: null });
    reads[1].resolve({ version: 2, questions: NEW });
    expect(await next).toEqual(NEW);
  });

  it("doesn't keep a list read before the forget", async () => {
    const inFlight = readSurveyQuestions();
    await settle();
    forgetSurveyQuestions();
    reads[0].resolve({ version: 1, questions: OLD });
    expect(await inFlight).toEqual(OLD);

    const next = readSurveyQuestions();
    await settle();
    expect(reads).toHaveLength(2);
    expect(reads[1].args).toEqual({ p_version: null });
    reads[1].resolve({ version: 2, questions: NEW });
    expect(await next).toEqual(NEW);
    // The new list is the one kept.
    expect(await readSurveyQuestions()).toEqual(NEW);
    expect(reads).toHaveLength(2);
  });

  it("an old read finishing doesn't clear a read started after the forget", async () => {
    const before = readSurveyQuestions();
    await settle();
    forgetSurveyQuestions();
    const after = readSurveyQuestions();
    await settle();
    expect(reads).toHaveLength(2);

    reads[0].resolve({ version: 1, questions: OLD });
    await before;
    const joining = readSurveyQuestions();
    await settle();
    expect(reads).toHaveLength(2);

    reads[1].resolve({ version: 2, questions: NEW });
    expect(await after).toEqual(NEW);
    expect(await joining).toEqual(NEW);
  });

  it("a version-only reply with no list to reuse reads the list once more", async () => {
    await cacheOld();
    // Another instance's edit changed the version, then a replica answered the check without the list.
    const inFlight = readSurveyQuestions(later());
    await settle();
    reads[0].resolve({ version: 2 });
    await settle();
    expect(reads).toHaveLength(2);
    expect(reads[1].args).toEqual({ p_version: null });
    reads[1].resolve({ version: 2, questions: NEW });
    expect(await inFlight).toEqual(NEW);
  });

  it("still fails when the database has no answer", async () => {
    const inFlight = readSurveyQuestions();
    await settle();
    reads[0].resolve(null);
    await expect(inFlight).rejects.toThrow("crowd_survey_questions_read");
    // A failure isn't cached: the next call asks again.
    const next = readSurveyQuestions();
    await settle();
    expect(reads).toHaveLength(2);
    reads[1].resolve({ version: 1, questions: OLD });
    expect(await next).toEqual(OLD);
  });

  it("checks the version at most once a minute, shared by everyone asking", async () => {
    await cacheOld();
    expect(await readSurveyQuestions()).toEqual(OLD);
    const a = readSurveyQuestions(later());
    const b = readSurveyQuestions(later());
    await settle();
    expect(reads).toHaveLength(1);
    reads[0].resolve({ version: 1 });
    expect(await a).toEqual(OLD);
    expect(await b).toEqual(OLD);
  });
});
