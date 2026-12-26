// @vitest-environment jsdom
import { createElement } from "react";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { SnatchphraseGame } from "@/components/snatchphrase/SnatchphraseGame";
import { createDevTransport } from "@/components/snatchphrase/devTransport";
import { saveUserId, saveUsername, saveVenueId } from "@/lib/storage";
import { INPUT_SENTINEL as S } from "@/lib/snatchphraseBoard";
import { ANSWER, fakeTransport, puzzle, room, solved, T0 } from "./helpers/snatchphrasePhone";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), prefetch: vi.fn() }),
  usePathname: () => "/snatchphrase",
}));

// The sheet itself is tested with the share tests; here, only that it opens and stays.
vi.mock("@/components/social-share/StoryCaptureModal", () => ({
  StoryCaptureModal: ({ onClose }: { onClose: () => void }) =>
    createElement("div", { "data-testid": "share-sheet" }, createElement("button", { type: "button", onClick: onClose }, "Close sheet")),
}));
vi.mock("@/components/social-share/useShareVenue", () => ({
  useShareVenue: () => ({ venue: { name: null, address: null, instagram: null, show: { name: true, address: true, instagram: true } }, ready: true }),
}));

const capturePresenceFailure = vi.fn();
vi.mock("@/components/venue/VenuePresenceBoundary", () => ({ useVenuePresence: () => ({ capturePresenceFailure }) }));

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(T0);
  vi.spyOn(Math, "random").mockReturnValue(0);
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
});

const settle = async (ms = 0) => {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(ms);
  });
};

const open = async (state = room()) => {
  const fake = fakeTransport(state);
  const view = render(createElement(SnatchphraseGame, { transport: fake.transport }));
  await settle();
  act(() => fake.box.status(true));
  const input = screen.getByTestId("snatchphrase-input") as HTMLInputElement;
  const type = (text: string) => {
    for (const ch of text) fireEvent.input(input, { target: { value: `${S}${ch}` } });
  };
  const backspace = () => fireEvent.input(input, { target: { value: "" } });
  const tiles = () =>
    [...view.container.querySelectorAll<HTMLElement>("[data-position]")]
      .sort((a, b) => Number(a.dataset.position) - Number(b.dataset.position))
      .map((tile) => tile.textContent || "_")
      .join("");
  const cursor = () => view.container.querySelector<HTMLElement>('[data-cursor="true"]')?.dataset.position;
  const submit = () => screen.getByRole("button", { name: "Submit" }) as HTMLButtonElement;
  return { ...fake, view, input, type, backspace, tiles, cursor, submit };
};

describe("typing", () => {
  it("fills tiles, and Submit stays off until the board is full: an incomplete board is never sent", async () => {
    const game = await open();
    game.type("PLAIDKAZO");
    expect(game.tiles()).toBe("PLAIDKAZO_");
    expect(game.submit().disabled).toBe(true);
    fireEvent.submit(game.input.form as HTMLFormElement); // Go on the keyboard
    await settle();
    expect(game.calls.guesses).toEqual([]);
    game.type("O");
    expect(game.submit().disabled).toBe(false);
  });

  it("drops digits and spaces, and Backspace on the empty field clears the tile before", async () => {
    const game = await open();
    game.type("p l4a");
    expect(game.tiles()).toBe("PLA_______");
    game.backspace();
    game.backspace();
    expect(game.tiles()).toBe("P_________");
    expect(game.cursor()).toBe("1");
  });

  it("a revealed letter overwrites the typed one under the cursor, and Backspace jumps over it", async () => {
    const game = await open();
    game.type("ZZ");
    fireEvent.click(game.view.container.querySelector('[data-position="2"]') as Element);
    act(() => game.box.emit("letters_revealed", { puzzleId: "puzzle-1", step: 2, revealed: puzzle([1, 2]).revealed }));
    expect(game.tiles()).toBe("ZLA_______");
    expect(game.cursor()).toBe("3");
    game.backspace();
    expect(game.tiles()).toBe("_LA_______");
    expect(game.cursor()).toBe("0");
  });

  it("a paste fills the editable tiles in order", async () => {
    const game = await open(room({ puzzle: puzzle([0]) }));
    fireEvent.paste(game.input, { clipboardData: { getData: () => "laid kazoo!" } });
    expect(game.tiles()).toBe(ANSWER);
    expect(game.submit().disabled).toBe(false);
  });

  it("starts the next puzzle with a blank board", async () => {
    const game = await open();
    game.type("PLA");
    act(() =>
      game.box.emit("puzzle_started", {
        matchId: "match-1",
        puzzle: puzzle([], { id: "puzzle-2", index: 2, startedAtMs: T0 + 1 }),
        serverNowMs: T0 + 1,
      }),
    );
    expect(game.tiles()).toBe("__________");
    expect(screen.getByText("2 / 5")).toBeTruthy();
  });
});

describe("a guess", () => {
  it("sends the whole board once; a wrong one puts the player out while letters keep coming", async () => {
    const game = await open();
    game.box.guessReply = {
      ok: true,
      outcome: "wrong",
      state: room({ serverNowMs: T0 + 1, viewer: { eliminated: true, solved: false, matchPoints: 0 } }),
    };
    game.type("PLAIDKAZOS");
    fireEvent.click(game.submit());
    await settle();
    expect(game.calls.guesses).toEqual([["puzzle-1", "PLAIDKAZOS"]]);
    expect(screen.getByText("Out this round.")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Submit" })).toBeNull();
    expect(game.input.disabled).toBe(true);
    expect(game.tiles()).toBe("__________"); // the wrong letters don't linger as if they were right
    act(() => game.box.emit("letters_revealed", { puzzleId: "puzzle-1", step: 1, revealed: puzzle([0]).revealed }));
    expect(game.tiles()).toBe("P_________");
  });

  it("shows the win and the points", async () => {
    const game = await open();
    game.box.guessReply = {
      ok: true,
      outcome: "solved",
      points: 18,
      state: room({ serverNowMs: T0 + 1, phase: "hold", puzzle: solved(true), phaseEndsAtMs: T0 + 13_000 }),
    };
    game.type(ANSWER);
    fireEvent.click(game.submit());
    await settle();
    expect(screen.getByText("You got it!")).toBeTruthy();
    expect(screen.getByText("+18")).toBeTruthy();
  });

  it("keeps the letters and says so when the guess never arrived", async () => {
    const game = await open();
    game.type(ANSWER);
    fireEvent.click(game.submit());
    await settle();
    expect(screen.getByText("Reconnecting")).toBeTruthy();
    expect(game.tiles()).toBe(ANSWER);
    expect(game.submit().disabled).toBe(false);
  });

  it("hands a not-at-the-venue refusal to the venue presence overlay", async () => {
    const game = await open();
    const payload = { ok: false, code: "VENUE_OUT_OF_RANGE", error: "Return to the venue." };
    game.box.guessReply = { ok: false, status: 403, payload };
    game.type(ANSWER);
    fireEvent.click(game.submit());
    await settle();
    expect(capturePresenceFailure).toHaveBeenCalledWith(payload);
  });
});

describe("the other screens", () => {
  it("another player's solve", async () => {
    const game = await open();
    act(() => game.box.emit("puzzle_solved", { puzzle: solved(false) }));
    expect(screen.getByText("Robin got it")).toBeTruthy();
    expect(game.tiles()).toBe(ANSWER);
    expect(screen.queryByRole("button", { name: "Submit" })).toBeNull();
  });

  it("nobody's solve", async () => {
    await open(room({ phase: "hold", puzzle: solved(false, { status: "unsolved", winner: null }) }));
    expect(screen.getByText("No one got it")).toBeTruthy();
  });

  it("the match standings, with the player's row", async () => {
    await open(
      room({
        phase: "standings",
        phaseEndsAtMs: T0 + 30_000,
        puzzle: solved(true, { index: 5 }),
        standings: [{ name: "me", solves: 1, points: 18, isMe: true }],
      }),
    );
    await settle(1);
    expect(screen.getByRole("heading", { name: "Standings" })).toBeTruthy();
    expect(screen.getByText("You")).toBeTruthy();
    expect(screen.getByText("Next match in 30s")).toBeTruthy();
  });

  describe("the share buttons", () => {
    const finished = (isMe: boolean) =>
      room({
        phase: "standings",
        phaseEndsAtMs: T0 + 30_000,
        puzzle: solved(isMe, { index: 5 }),
        standings: [
          { name: "Robin", solves: 2, points: 40, isMe },
          { name: "Sam", solves: 1, points: 18, isMe: !isMe },
        ],
      });
    beforeEach(() => {
      saveUserId("user-1");
      saveUsername("Robin");
      saveVenueId("venue-1");
    });

    it("is offered to the match winner only", async () => {
      await open(finished(false));
      await settle(1);
      expect(screen.queryByRole("button", { name: "Take a victory selfie" })).toBeNull();
      cleanup();
      await open(finished(true));
      await settle(1);
      expect(screen.getByRole("button", { name: "Take a victory selfie" })).toBeTruthy();
    });

    it("keeps the standings while the sheet is open, though the next match has started", async () => {
      const game = await open(finished(true));
      await settle(1);
      fireEvent.click(screen.getByRole("button", { name: "Take a victory selfie" }));
      expect(screen.getByTestId("share-sheet")).toBeTruthy();

      game.box.state = room({ matchId: "match-2", puzzle: puzzle([], { id: "puzzle-9" }), serverNowMs: T0 + 31_000, snapshotAtMs: T0 + 31_000, phaseEndsAtMs: T0 + 41_000 });
      await settle(33_000);
      expect(screen.getByTestId("share-sheet")).toBeTruthy();
      expect(screen.queryByRole("button", { name: "Submit" })).toBeNull();
      expect(game.input.disabled).toBe(true);

      fireEvent.click(screen.getByRole("button", { name: "Close sheet" }));
      expect(screen.queryByTestId("share-sheet")).toBeNull();
      expect(screen.getByRole("button", { name: "Submit" })).toBeTruthy();
      expect(game.input.disabled).toBe(false);
    });
  });

  it("waiting for a puzzle", async () => {
    await open(room({ phase: "idle", puzzle: null, phaseEndsAtMs: null, live: false }));
    await settle(1_000);
    expect(screen.getAllByText("Waiting for the next puzzle").length).toBeGreaterThan(0);
  });
});

describe("staying in step", () => {
  const hide = (hidden: boolean) => {
    vi.spyOn(document, "visibilityState", "get").mockReturnValue(hidden ? "hidden" : "visible");
    act(() => {
      document.dispatchEvent(new Event("visibilitychange"));
    });
  };

  it("kicks at the boundary only when the broadcast hasn't arrived", async () => {
    const game = await open();
    await settle(9_000);
    act(() => game.box.emit("letters_revealed", { puzzleId: "puzzle-1", step: 1, revealed: puzzle([0]).revealed }));
    await settle(2_000);
    expect(game.calls.kick).toBe(0);
    await settle(9_000); // the second letter's moment, with no broadcast
    expect(game.calls.kick).toBe(1);
    await settle(1_000);
    await settle(3_000);
    expect(game.calls.kick).toBe(3); // two retries, then the safety poll takes over
    await settle(4_000);
    expect(game.calls.kick).toBe(3);
  });

  it("polls every 20s while connected and every 3s while not, and reloads after a drop", async () => {
    const game = await open(room({ phaseEndsAtMs: null }));
    const start = game.calls.load;
    await settle(19_000);
    expect(game.calls.load).toBe(start);
    await settle(1_000);
    expect(game.calls.load).toBe(start + 1);
    act(() => game.box.status(false));
    await settle(3_000);
    expect(game.calls.load).toBe(start + 2);
    act(() => game.box.status(true));
    await settle();
    expect(game.calls.load).toBe(start + 3);
  });

  it("asks for nothing while hidden and reloads when shown again or back online", async () => {
    const game = await open();
    hide(true);
    const { load, kick } = game.calls;
    await settle(60_000);
    expect(game.calls.load).toBe(load);
    expect(game.calls.kick).toBe(kick);
    hide(false);
    await settle();
    expect(game.calls.load).toBe(load + 1);
    act(() => {
      window.dispatchEvent(new Event("online"));
    });
    await settle();
    expect(game.calls.load).toBe(load + 2);
  });

  it("comes back to the server's full list of letters, keeping what was typed elsewhere", async () => {
    const game = await open(room({ puzzle: puzzle([0]) }));
    game.type("ZZ"); // tiles 1 and 2
    hide(true);
    // Three letters came and went while the phone was in a pocket.
    game.box.state = room({ serverNowMs: T0 + 40_000, puzzle: puzzle([0, 1, 5, 9]), phaseEndsAtMs: T0 + 50_000 });
    hide(false);
    await settle();
    expect(game.tiles()).toBe("PLZ__K___O");

    // The same after a dropped channel: the missed broadcasts are never replayed, one read replaces them.
    act(() => game.box.status(false));
    game.box.state = room({ serverNowMs: T0 + 60_000, puzzle: puzzle([0, 1, 5, 9, 3, 7]), phaseEndsAtMs: T0 + 70_000 });
    act(() => game.box.status(true));
    await settle();
    expect(game.tiles()).toBe("PLZI_K_Z_O");
  });

  it("stops listening when the page goes", async () => {
    const game = await open();
    game.view.unmount();
    expect(game.calls.stopped).toBe(game.calls.subscriptions);
  });
});

describe("the made-up development game", () => {
  it("reveals on this phone's clock and can be solved", async () => {
    const transport = createDevTransport();
    await vi.advanceTimersByTimeAsync(9_000);
    const loaded = await transport.load();
    if (!loaded.ok || !loaded.state.puzzle) throw new Error("no puzzle");
    expect(loaded.state.puzzle.step).toBe(2);
    expect(loaded.state.puzzle.phrase).toBeNull();
    const reply = await transport.guess(loaded.state.puzzle.id, "APURPLETOASTER");
    expect(reply.ok && reply.outcome).toBe("solved");
    await vi.advanceTimersByTimeAsync(9_000);
    const next = await transport.kick();
    expect(next.ok && next.state.puzzle?.index).toBe(2);
  });
});
