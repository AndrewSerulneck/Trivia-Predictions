import { describe, expect, it } from "vitest";
import { clockFromMessage, clockFromRequest, clockText, CLOCK_MAX_AGE_MS, secondsLeft, serverNow } from "@/lib/crowdSourced/clock";
import { createGame, reduce } from "@/lib/crowdSourced/engine";
import { ADVANCE_STAGGER_MS } from "@/lib/crowdSourced/live";
import { hearMoments, MOMENT_FRESH_MS, momentsIn, openMoments } from "@/lib/crowdSourced/moments";
import { CROWD_SOURCED_RULES as RULES, endGraceMs } from "@/lib/crowdSourced/rules";
import { advanceStagger, askedBy, askKey, dueAt, hearIdeas, seatNow, type HeardIdea } from "@/lib/crowdSourced/seat";
import type { GameState } from "@/lib/crowdSourced/types";
import { publicView, seatView } from "@/lib/crowdSourced/view";
import { announcement, wordsFor } from "@/lib/crowdSourced/words";
import { makeGameBoards, playGame } from "./helpers/crowdSourcedSim";

// What a phone works out for itself (docs/crowd-sourced-plan.md Phase 7), in node and against the real engine.

describe("this phone's own view of the game", () => {
  it("is the server's, for every seat, in every state of 60 messy games", () => {
    let compared = 0;
    const wrong: string[] = [];
    for (let seed = 1; seed <= 60; seed += 1) {
      playGame({
        seed,
        sizes: [1 + (seed % 5), 1 + ((seed * 3) % 5)],
        chaos: seed % 2 === 0,
        onState: (state, log) => {
          const view = publicView(state);
          for (const seat of state.seats) {
            const server = seatView(state, seat.id, log);
            const heard: HeardIdea[] = (server?.suggestions ?? []).map((suggestion) => ({ turnKey: view.turnKey ?? "", suggestion }));
            // What it sent it knows, as it knows its own typing.
            const sent = server?.myAnswer ? { askKey: askKey(view), text: server.myAnswer } : null;
            const phone = seatNow(view, seat.id, heard, sent);
            compared += 1;
            if (JSON.stringify(phone) !== JSON.stringify(server)) wrong.push(`seed ${seed} ${view.phaseKey} ${seat.id}: ${JSON.stringify(phone)} ≠ ${JSON.stringify(server)}`);
          }
        },
      });
    }
    expect(wrong.slice(0, 3)).toEqual([]);
    expect(compared).toBeGreaterThan(20_000);
  });

  it("knows what is being judged, and calls it the same question before, during and after", () => {
    const seen = new Set<string>();
    let before: GameState | null = null;
    const wrong: string[] = [];
    for (let seed = 1; seed <= 20; seed += 1) {
      before = null;
      playGame({
        seed, sizes: [2, 2], chaos: true,
        onState: (state) => {
          const view = publicView(state);
          if (state.judging) {
            seen.add(state.judging.from);
            if (askedBy(view) !== state.judging.from) wrong.push(`${state.judging.from} taken for ${askedBy(view)}`);
            // The answer that closed the question and the judging it began are one commit, so compare with the one before.
            if (before && !before.judging && askKey(publicView(before)) !== askKey(view)) {
              const handedOver = before.board?.turn?.seatId !== state.board?.turn?.seatId || before.board?.swing?.seatId !== state.board?.swing?.seatId;
              if (!handedOver) wrong.push(`${askKey(publicView(before))} became ${askKey(view)}`);
            }
          }
          before = state;
        },
      });
    }
    expect(wrong).toEqual([]);
    expect([...seen].sort()).toEqual(["closing", "swing", "tip_off", "turn"]);
  });

  it("keeps an idea that outruns its turn, and never counts one twice", () => {
    const idea = (id: string, turnKey = "t9"): HeardIdea => ({ turnKey, suggestion: { id, seatId: "r2", text: id } });
    let heard = hearIdeas([], [idea("a"), idea("b", "t10")]);
    heard = hearIdeas(heard, [idea("a")]);
    expect(heard.map((h) => h.suggestion.id)).toEqual(["a", "b"]);
    for (let i = 0; i < 500; i += 1) heard = hearIdeas(heard, [idea(`n${i}`)]);
    expect(heard.length).toBeLessThanOrEqual(60);
  });
});

describe("no screen is blank", () => {
  const PLAIN = /undefined|null|NaN|\[object|Player/;

  it("every seat always has a headline or something to do, and the words never leak a hole", () => {
    const wrong: string[] = [];
    const phases = new Set<string>();
    for (let seed = 1; seed <= 40; seed += 1) {
      playGame({
        seed, sizes: [1 + (seed % 5), 1 + ((seed * 2) % 5)], chaos: seed % 3 === 0,
        onState: (state, log) => {
          const view = publicView(state);
          const people = Object.fromEntries(state.seats.map((s) => [s.id, { name: s.id.toUpperCase() }]));
          for (const seat of state.seats) {
            const game = { view, people, me: seatView(state, seat.id, log) };
            const words = wordsFor(game);
            const said = announcement(game);
            phases.add(view.phase);
            if (["lobby", "abandoned"].includes(view.phase)) continue;
            if (PLAIN.test(JSON.stringify(words ?? "")) || PLAIN.test(said)) wrong.push(`${view.phase}: ${JSON.stringify(words)} ${said}`);
            if (!said) wrong.push(`${view.phase}: nothing to say`);
            // A player who sent nothing to this Closing Time question has no answer of their own to hear about.
            if (view.phase === "closing_reveal") {
              const answered = view.closing?.result?.judged.some((j) => j.seatId === seat.id);
              if (Boolean(words?.headline) !== Boolean(answered)) wrong.push(`closing_reveal: ${answered} but "${words?.headline}"`);
            }
            if (words && !words.headline && view.phase !== "closing_reveal") wrong.push(`${view.phase}: no headline`);
          }
        },
      });
    }
    expect(wrong.slice(0, 3)).toEqual([]);
    expect(phases.size).toBe(15);
  });
});

describe("the clock", () => {
  const at = (offset: number, rtt: number, received = 1_000_000) => ({ serverNowMs: received - rtt / 2 + offset, sentAtMs: received - rtt, receivedAtMs: received });

  it.each([30_000, -30_000, 0])("finds a phone %i ms out", (offset) => {
    const guess = clockFromRequest(null, at(offset, 80));
    expect(serverNow(guess, 1_000_000)).toBe(1_000_000 + offset);
  });

  it("keeps the quickest answer, until it is old", () => {
    let guess = clockFromRequest(null, at(500, 60));
    guess = clockFromRequest(guess, at(900, 4_000, 1_010_000));
    expect(guess?.offsetMs).toBe(500);
    guess = clockFromRequest(guess, at(520, 400, 1_000_001 + CLOCK_MAX_AGE_MS));
    expect(guess?.offsetMs).toBe(520);
  });

  it("takes a quicker answer's word at once", () => {
    const guess = clockFromRequest(clockFromRequest(null, at(500, 400)), at(440, 40, 1_001_000));
    expect(guess).toMatchObject({ offsetMs: 440, rttMs: 40 });
  });

  it("believes the newer answer when the two can't both be right", () => {
    const guess = clockFromRequest(clockFromRequest(null, at(500, 60)), at(60_500, 200, 1_005_000));
    expect(guess?.offsetMs).toBe(60_500);
  });

  it("a message can only show that the server is further on", () => {
    const guess = clockFromRequest(null, at(500, 60));
    expect(clockFromMessage(guess, 1_000_300, 1_000_000)?.offsetMs).toBe(500);
    expect(clockFromMessage(guess, 1_000_700, 1_000_000)?.offsetMs).toBe(700);
    expect(clockFromMessage(null, 1_000_700, 1_000_000)?.offsetMs).toBe(700);
  });

  it("an answer that says nothing changes nothing", () => {
    const guess = clockFromRequest(null, at(500, 60));
    expect(clockFromRequest(guess, { ...at(1, 1), serverNowMs: Number.NaN })).toBe(guess);
    expect(clockFromMessage(guess, Number.NaN, 1)).toBe(guess);
  });

  it("counts whole seconds down to zero and stays there", () => {
    expect([secondsLeft(30_000, 0), secondsLeft(30_000, 1), secondsLeft(30_000, 29_999), secondsLeft(30_000, 31_000)]).toEqual([30, 30, 1, 0]);
    expect([clockText(75), clockText(9), clockText(0)]).toEqual(["1:15", "0:09", "0:00"]);
  });
});

const NOW = 1_000_000;
const started = (): GameState => {
  let state = createGame({ seed: 1, nowMs: NOW });
  for (const [seatId, team] of [["r1", "regulars"], ["w1", "walk_ins"], ["r2", "regulars"]] as const) {
    state = reduce(state, { type: "join", seatId, team }, NOW).state;
  }
  return reduce(state, { type: "start", seatId: "r1", ...makeGameBoards(1) }, NOW).state;
};
const next = (state: GameState): GameState =>
  reduce(state, { type: "deadline", phaseKey: `${state.phase}:${state.step}`, seen: { r1: 9e12, w1: 9e12, r2: 9e12 } }, (state.deadlineAt ?? 0) + endGraceMs(state.phase)).state;

describe("asking the server to move on", () => {
  it("waits for the grace where an answer may still be on its way, and only there", () => {
    const intro = started();
    expect(dueAt(publicView(intro))).toBe((intro.deadlineAt ?? 0));
    const tipOff = next(intro);
    expect(tipOff.phase).toBe("tip_off");
    expect(dueAt(publicView(tipOff))).toBe((tipOff.deadlineAt ?? 0) + RULES.collectGraceMs);
    for (const phase of ["turn", "swing"] as const) {
      expect(dueAt({ ...publicView(tipOff), phase })).toBe((tipOff.deadlineAt ?? 0) + RULES.submitGraceMs);
    }
    expect(dueAt({ ...publicView(tipOff), phase: "closing" })).toBe((tipOff.deadlineAt ?? 0) + RULES.collectGraceMs);
    expect(dueAt({ ...publicView(intro), phase: "complete" })).toBeNull();
    expect(dueAt({ ...publicView(intro), deadlineAt: null })).toBeNull();
  });

  it("is never before the engine agrees, nor later than it has to be", () => {
    const early: string[] = [];
    const visited = new Set<string>();
    playGame({
      seed: 3,
      sizes: [2, 2],
      onState: (state) => {
        const due = dueAt(publicView(state));
        if (due === null) return;
        visited.add(state.phase);
        const seen = Object.fromEntries(state.seats.map((s) => [s.id, due]));
        const at = (ms: number) => reduce(state, { type: "deadline", phaseKey: `${state.phase}:${state.step}`, seen }, ms).reason;
        if (at(due - 1) !== "not_due" || at(due) === "not_due") early.push(state.phase);
      },
    });
    expect(early).toEqual([]);
    expect([...visited]).toEqual(expect.arrayContaining(["tip_off", "turn", "judging", "turn_result", "closing", "closing_reveal"]));
  });

  it("goes in seat order, past the seats that aren't here", () => {
    const view = publicView(started());
    const staggers = (v: typeof view) => ["r1", "w1", "r2"].map((id) => advanceStagger(v, id) / ADVANCE_STAGGER_MS);
    expect(staggers(view)).toEqual([0, 1, 2]);
    const away = { ...view, seats: view.seats.map((s) => ({ ...s, here: s.id !== "r1" })) };
    expect(staggers(away)).toEqual([2, 0, 1]);
  });
});

describe("moments", () => {
  it("a phone that opens the game mid-way plays nothing it missed", () => {
    expect(openMoments(publicView(started())).now).toEqual([]);
  });

  it("each plays once, however often the same view arrives", () => {
    const state = started();
    let log = openMoments(publicView(state));
    const tipOff = publicView(next(state));
    log = hearMoments(log, tipOff, tipOff.phaseStartedAt + 50);
    expect(log.now).toEqual(["board:1:tip_off:1"]);
    expect(hearMoments(log, tipOff, tipOff.phaseStartedAt + 60)).toBe(log);
  });

  it("one heard of late has passed, and isn't played afterwards either", () => {
    const state = started();
    const tipOff = publicView(next(state));
    const log = hearMoments(openMoments(publicView(state)), tipOff, tipOff.phaseStartedAt + MOMENT_FRESH_MS + 1);
    expect(log.now).toEqual([]);
    expect(hearMoments(log, tipOff, tipOff.phaseStartedAt).now).toEqual([]);
  });

  it("are the engine's own, none missed and none invented, over 20 games", () => {
    for (let seed = 1; seed <= 20; seed += 1) {
      const played: string[] = [];
      let before: GameState | null = null;
      let log: ReturnType<typeof openMoments> | null = null;
      playGame({
        seed, sizes: [2, 2],
        onState: (state, _ideas, nowMs) => {
          const view = publicView(state);
          if (!log) log = openMoments(view);
          else {
            const heard = hearMoments(log, view, nowMs);
            if (heard !== log) played.push(...heard.now);
            log = heard;
          }
          before = state;
        },
      });
      expect(new Set(played).size).toBe(played.length);
      const count = (kind: RegExp) => played.filter((k) => kind.test(k)).length;
      expect(count(/:swing_result$/)).toBe(count(/:swing$/));
      expect(count(/:reveal$/)).toBe(5 + count(/^closing:\d:reveal$/));
      // A miss is a result too; every turn result is a hit or a miss.
      expect(count(/:miss:/)).toBeGreaterThan(0);
      expect(count(/:answer:/)).toBeGreaterThan(0);
      expect(played.at(-1)).toBe("complete");
      expect((before as GameState | null)?.phase).toBe("complete");
    }
  });

  it("count only answers somebody found", () => {
    let state = started();
    while (state.phase !== "board_reveal") state = next(state);
    expect(publicView(state).board?.answers.every((a) => a.shown)).toBe(true);
    expect(momentsIn(publicView(state)).filter((k) => k.includes(":answer:"))).toEqual([]);
  });
});
