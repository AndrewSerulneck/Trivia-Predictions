import "server-only";

import { boardChanges, type PublishedBoard } from "@/lib/crowdSourced/content/boards";
import {
  type FoundWordings, canJoin, freshWordings, roundNow, waitingNow,
} from "@/lib/crowdSourced/content/refresh";
import { rawFromGroups } from "@/lib/crowdSourced/content/survey";
import { judgeSubmissions } from "@/lib/crowdSourced/judge";
import { boardProblems, importBoards, readBoards, readRoundRules, saveFound } from "@/lib/crowdSourced/server/boards";
import { judgeDeps } from "@/lib/crowdSourced/server/judging";
import { readSurveyGroups, readSurveyQuestions } from "@/lib/crowdSourced/server/survey";

// The daily update: new survey answers into the rounds (docs/crowd-sourced-plan.md D152). Run by the signup-sweep cron,
// once a day, and by hand with `npm run crowd-sourced:refresh`. Four small reads a day; each new wording goes to the
// AI judge once ever, inside the judge's own daily cap. A game in progress keeps the rounds it started with.

/** The hour (UTC) the update runs: early morning in the US, so a bar's evening never sees a round change. */
export const REFRESH_HOUR_UTC = 10;

/** One run's limits: a flood of new wordings is judged over several days, and the cron's other jobs aren't held up. */
export const REFRESH_LIMITS = { wordings: 200, atOnce: 10, ms: 60_000 } as const;

export interface Refreshed {
  changed: string[];
  joined: string[];
  /** New wordings counted for a listed answer, and new ones left for a person, this run. */
  matched: number;
  waiting: number;
  /** Not judged this run: the limit, the time or the AI. Tried again tomorrow. */
  unjudged: number;
  /** Reworded in the admin since the round was approved: left alone until a by-hand import. */
  reworded: string[];
  /** Everything waiting for a person, for the by-hand run. Never logged: these are survey answers. */
  toReview: Record<string, { text: string; people: number }[]>;
}

type Judged = { matched: { text: string; label: string }[]; waiting: string[]; unjudged: number };

const judgeWordings = async (board: PublishedBoard, texts: readonly string[]): Promise<Judged> => {
  const verdicts = await judgeSubmissions(
    board,
    {
      id: `refresh:${board.id}`, from: "turn", boardId: board.id, clockLeftMs: 0,
      submissions: texts.map((text, i) => ({ id: `w${i}`, seatId: "", team: "regulars", text, receivedAt: 0 })),
    },
    judgeDeps(),
  );
  const out: Judged = { matched: [], waiting: [], unjudged: 0 };
  texts.forEach((text, i) => {
    const verdict = verdicts[`w${i}`];
    const label = verdict?.kind === "match" ? board.answers.find((a) => a.id === verdict.answerId)?.label : undefined;
    if (label) out.matched.push({ text, label });
    // A "no" without the AI is only "not checked": it is asked again tomorrow.
    else if (!verdict || verdict.kind === "match" || (verdict.kind === "none" && verdict.degraded)) out.unjudged += 1;
    else out.waiting.push(text);
  });
  return out;
};

/** `write: false` changes nothing and asks no AI: it shows what the answers already recognised would change. */
export const updateRounds = async ({ write }: { write: boolean }): Promise<Refreshed> => {
  const result: Refreshed = { changed: [], joined: [], matched: 0, waiting: 0, unjudged: 0, reworded: [], toReview: {} };
  const rules = await readRoundRules();
  if (!Object.keys(rules).length) return result;

  // Only asked questions gain answers. One switched off or deleted keeps its round as it is (D112, D131).
  const asked = new Map((await readSurveyQuestions()).map((q) => [q.id, q.question]));
  const ids = Object.keys(rules).filter((id) => asked.has(id)).sort();
  result.reworded = ids.filter((id) => asked.get(id) !== rules[id].rule.question);
  const open = ids.filter((id) => !result.reworded.includes(id));
  const raw = rawFromGroups(await readSurveyGroups(open));

  const stopAt = Date.now() + REFRESH_LIMITS.ms;
  let left: number = REFRESH_LIMITS.wordings;
  const saves: Record<string, FoundWordings> = {};
  const now: PublishedBoard[] = [];
  for (const id of open) {
    const answers = raw[id] ?? [];
    if (!answers.length) continue;
    const { rule } = rules[id];
    const found: Required<FoundWordings> = { matched: rules[id].found.matched ?? [], waiting: rules[id].found.waiting ?? [] };
    const fresh = freshWordings(rule, found, answers);
    let board = roundNow(id, rule, found, answers);
    let done = 0;
    while (write && board && done < fresh.length && left > 0 && Date.now() < stopAt) {
      const batch = fresh.slice(done, done + Math.min(REFRESH_LIMITS.atOnce, left));
      const judged = await judgeWordings(board, batch);
      done += batch.length;
      left -= batch.length;
      found.matched = [...found.matched, ...judged.matched];
      found.waiting = [...found.waiting, ...judged.waiting];
      result.matched += judged.matched.length;
      result.waiting += judged.waiting.length;
      result.unjudged += judged.unjudged;
      if (judged.matched.length || judged.waiting.length) saves[id] = found;
    }
    result.unjudged += fresh.length - done;
    if (saves[id]) board = roundNow(id, rule, found, answers);
    if (board) now.push(board);
    const toReview = waitingNow(found, answers);
    if (toReview.length) result.toReview[id] = toReview;
  }
  if (write && Object.keys(saves).length) await saveFound(saves);

  const live = await readBoards();
  const inGame = new Set(live.map((b) => b.id));
  const fit = now.filter((b) => (inGame.has(b.id) || canJoin(b)) && !boardProblems([b]).length);
  const fresh = new Map(fit.map((b) => [b.id, b]));
  // The import switches off whatever it isn't given, so it always gets every round in the game.
  const next = [...live.map((b) => fresh.get(b.id) ?? b), ...fit.filter((b) => !inGame.has(b.id))];
  const changes = boardChanges(live, next);
  Object.assign(result, { changed: changes.changed, joined: changes.added });
  if (write && changes.changed.length + changes.added.length) await importBoards(next);
  return result;
};

/** For the cron: never throws, because it shares one with jobs that must not fail because this did. */
export const refreshRounds = async (): Promise<void> => {
  try {
    const { changed, joined, matched, waiting, unjudged, reworded } = await updateRounds({ write: true });
    console.log(
      `[CrowdSourced] rounds changed=${changed.length} joined=${joined.length} matched=${matched} waiting=${waiting} ` +
        `unjudged=${unjudged} reworded=${reworded.length}`,
    );
  } catch (error) {
    console.error("[CrowdSourced] rounds-failed", { message: error instanceof Error ? error.message : String(error) });
  }
};
