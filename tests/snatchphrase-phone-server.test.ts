import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { applyReveal, emptyBoard, toGuess, typeText } from "@/lib/snatchphraseBoard";
import { applySnatchphraseEvent, mergeSnatchphraseState, type SnatchphraseEvent } from "@/lib/snatchphraseLive";
import { MATCH_STANDINGS_MS, PUZZLES_PER_MATCH, REVEAL_INTERVAL_MS, SOLVED_HOLD_MS } from "@/lib/snatchphraseShared";
import { createSnatchphraseTransport } from "@/lib/snatchphraseTransport";
import type { SnatchphrasePublicState, SnatchphrasePuzzlePublic } from "@/types";
import { advance, answerOf, closeWorld, openWorld, uid, world, wrongFor } from "./helpers/snatchphraseServer";

// The phone's own request code and rules against the real routes on the real SQL (in-memory; nothing leaves the
// machine): what the phone builds from replies and broadcasts must be what the server says.

vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabaseAdmin", async () => ({ supabaseAdmin: (await import("./helpers/snatchphraseServer")).fakeAdmin }));
vi.mock("@/lib/challengeCampaigns", () => ({
  applyChallengeCampaignPoints: async ({ basePoints }: { basePoints: number }) => ({ finalPoints: basePoints }),
}));

const serve = async (url: string, init?: RequestInit): Promise<Response> => {
  const request = new Request(`http://test${url}`, init);
  const { pathname } = new URL(request.url);
  if (pathname === "/api/snatchphrase/state") return (await import("@/app/api/snatchphrase/state/route")).GET(request);
  if (pathname === "/api/snatchphrase/kick") return (await import("@/app/api/snatchphrase/kick/route")).POST(request);
  if (pathname === "/api/snatchphrase/guess") return (await import("@/app/api/snatchphrase/guess/route")).POST(request);
  throw new Error(`unexpected ${pathname}`);
};

beforeEach(async () => {
  vi.stubEnv("NEXT_PUBLIC_SNATCHPHRASE_ENABLED", "true");
  vi.stubEnv("SESSION_SECRET", "");
  vi.stubEnv("VENUE_PRESENCE_ENFORCEMENT", "");
  vi.spyOn(console, "info").mockImplementation(() => undefined);
  vi.stubGlobal("fetch", serve);
  await openWorld();
});
afterEach(async () => {
  await closeWorld();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const phone = (player: number) => {
  const transport = createSnatchphraseTransport("v1", uid(player));
  const self = {
    transport,
    state: null as SnatchphrasePublicState | null,
    heard: 0,
    take: async (reply: ReturnType<typeof transport.load>) => {
      const answer = await reply;
      if (!answer.ok) throw new Error(`refused: ${answer.status}`);
      self.state = mergeSnatchphraseState(self.state, answer.state);
      return answer;
    },
    /** Every broadcast sent since this phone last listened. */
    listen: () => {
      for (const sent of world.sent.slice(self.heard)) {
        self.state = applySnatchphraseEvent(self.state, sent.event as SnatchphraseEvent, sent.payload);
      }
      self.heard = world.sent.length;
    },
    puzzle: (): SnatchphrasePuzzlePublic => {
      if (!self.state?.puzzle) throw new Error("no puzzle");
      return self.state.puzzle;
    },
  };
  return self;
};

describe("two phones play a whole match", () => {
  it("stays in step with the server through reveals, a strike, solves, standings and the next match", async () => {
    const typist = phone(1);
    const watcher = phone(2);
    await typist.take(typist.transport.load());
    await watcher.take(watcher.transport.load());
    typist.heard = watcher.heard = world.sent.length;
    const firstMatch = watcher.state?.matchId;

    for (let index = 1; index <= PUZZLES_PER_MATCH; index += 1) {
      await advance(REVEAL_INTERVAL_MS);
      await typist.take(typist.transport.kick());
      typist.listen();
      watcher.listen(); // broadcasts only
      expect(watcher.puzzle().index).toBe(index);
      expect(watcher.puzzle().step).toBe(1);
      expect(watcher.puzzle().revealed).toEqual(typist.puzzle().revealed);
      expect(watcher.state?.phaseEndsAtMs).toBe(typist.state?.phaseEndsAtMs);

      const { answer } = await answerOf(typist.puzzle().id);
      // Typing takes a moment. With the database clock frozen, a reply could otherwise read a millisecond older than
      // the one before it, and the phone drops older replies.
      await advance(1_000);
      if (index === 1) {
        const miss = await watcher.take(watcher.transport.guess(watcher.puzzle().id, wrongFor(answer)));
        expect(miss.ok && "outcome" in miss && miss.outcome).toBe("wrong");
        expect(watcher.state?.viewer?.eliminated).toBe(true);
      }

      // Type only what isn't shown, as a player does.
      const board = applyReveal(emptyBoard(typist.puzzle().letterCount), typist.puzzle().revealed);
      const rest = [...answer].filter((_, i) => board.revealed[i] === null).join("");
      const guess = toGuess(typeText(board, rest));
      expect(guess).toBe(answer);
      const win = await typist.take(typist.transport.guess(typist.puzzle().id, guess));
      expect(win.ok && "outcome" in win && win.outcome).toBe("solved");
      expect(typist.puzzle().winner?.isMe).toBe(true);

      watcher.listen();
      expect(watcher.state?.phase).toBe("hold");
      expect(watcher.puzzle().winner).toMatchObject({ name: "player1", isMe: false });
      expect(watcher.state?.phaseEndsAtMs).toBe(typist.state?.phaseEndsAtMs);

      await advance(SOLVED_HOLD_MS);
      await typist.take(typist.transport.kick());
      typist.listen();
      watcher.listen();
      if (index < PUZZLES_PER_MATCH) {
        expect(watcher.puzzle()).toMatchObject({ index: index + 1, status: "open", step: 0 });
        expect(watcher.state?.viewer?.eliminated).toBe(false);
      }
    }

    expect(typist.state?.phase).toBe("standings");
    expect(watcher.state?.phase).toBe("standings");
    expect(watcher.state?.phaseEndsAtMs).toBe(typist.state?.phaseEndsAtMs);
    expect(typist.state?.standings).toMatchObject([{ name: "player1", solves: PUZZLES_PER_MATCH, isMe: true }]);
    expect(watcher.state?.standings.map((row) => [row.name, row.points])).toEqual(
      typist.state?.standings.map((row) => [row.name, row.points]),
    );

    await advance(MATCH_STANDINGS_MS);
    await typist.take(typist.transport.kick());
    watcher.listen();
    expect(watcher.state?.matchId).not.toBe(firstMatch);
    expect(watcher.state?.phase).toBe("open");
    expect(watcher.state?.standings).toEqual([]);
  });
});
