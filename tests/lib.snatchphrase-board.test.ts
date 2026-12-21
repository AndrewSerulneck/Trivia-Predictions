import { describe, expect, it } from "vitest";
import {
  applyInput,
  applyReveal,
  diffInput,
  emptyBoard,
  eraseOne,
  INPUT_SENTINEL as S,
  isComplete,
  nextEditable,
  prevEditable,
  setCursor,
  toGuess,
  typeText,
} from "@/lib/snatchphraseBoard";

const reveal = (position: number, letter: string) => ({ position, letter });

describe("Snatchphrase board", () => {
  it("starts blank with the cursor on the first tile", () => {
    const board = emptyBoard(4);
    expect(board).toEqual({ revealed: [null, null, null, null], typed: [null, null, null, null], cursor: 0 });
    expect(isComplete(board)).toBe(false);
    expect(toGuess(board)).toBe("");
  });

  it("types forward, drops anything that isn't a letter and strips accents", () => {
    const board = typeText(emptyBoard(4), " c-a1fé!");
    expect(board.typed).toEqual(["C", "A", "F", "E"]);
    expect(board.cursor).toBe(3); // rests on the last tile
    expect(toGuess(board)).toBe("CAFE");
  });

  it("skips revealed tiles when typing and when moving", () => {
    const board = applyReveal(emptyBoard(5), [reveal(1, "B"), reveal(2, "C")]);
    expect(nextEditable(board, 0)).toBe(3);
    expect(prevEditable(board, 3)).toBe(0);
    expect(typeText(board, "ADE").typed).toEqual(["A", null, null, "D", "E"]);
    expect(toGuess(typeText(board, "ADE"))).toBe("ABCDE");
  });

  it("a revealed letter replaces what was typed there, and the cursor leaves it", () => {
    const typed = setCursor(typeText(emptyBoard(4), "ZZ"), 1);
    const board = applyReveal(typed, [reveal(1, "B")]);
    expect(board.revealed).toEqual([null, "B", null, null]);
    expect(board.typed).toEqual(["Z", null, null, null]);
    expect(board.cursor).toBe(2);
  });

  it("when the reveal takes the last free tile ahead, the cursor falls back", () => {
    const board = applyReveal(setCursor(emptyBoard(3), 2), [reveal(2, "C")]);
    expect(board.cursor).toBe(1);
  });

  it("returns the same board when nothing new is revealed, and never un-reveals", () => {
    const board = applyReveal(emptyBoard(3), [reveal(0, "A")]);
    expect(applyReveal(board, [reveal(0, "A")])).toBe(board);
    expect(applyReveal(board, [])).toBe(board);
    expect(applyReveal(board, [reveal(7, "A"), reveal(1, "ab")])).toBe(board);
  });

  it("a fully revealed board has no cursor and takes no typing", () => {
    const board = applyReveal(emptyBoard(2), [reveal(0, "H"), reveal(1, "I")]);
    expect(board.cursor).toBeNull();
    expect(typeText(board, "X")).toBe(board);
    expect(eraseOne(board)).toBe(board);
  });

  it("Backspace clears the tile under the cursor, else steps back over revealed tiles", () => {
    const base = applyReveal(emptyBoard(4), [reveal(2, "C")]);
    const full = typeText(base, "ABD"); // cursor rests on tile 3, which holds D
    const one = eraseOne(full);
    expect(one.typed).toEqual(["A", "B", null, null]);
    expect(one.cursor).toBe(3);
    const two = eraseOne(one); // tile 3 is empty: jump the revealed C to tile 1
    expect(two.typed).toEqual(["A", null, null, null]);
    expect(two.cursor).toBe(1);
    expect(eraseOne(eraseOne(eraseOne(two))).typed).toEqual([null, null, null, null]);
  });

  it("only an editable tile takes the cursor", () => {
    const board = applyReveal(emptyBoard(3), [reveal(1, "B")]);
    expect(setCursor(board, 1)).toBe(board);
    expect(setCursor(board, 9)).toBe(board);
    expect(setCursor(board, 2).cursor).toBe(2);
  });
});

describe("hidden field changes", () => {
  it("reads a typed letter, a Backspace on the empty field, and a rewritten word", () => {
    expect(diffInput(S, `${S}a`)).toEqual({ erase: 0, insert: "a" });
    expect(diffInput(S, "")).toEqual({ erase: 1, insert: "" });
    expect(diffInput(`${S}HEL`, `${S}HELP`)).toEqual({ erase: 0, insert: "P" });
    expect(diffInput(`${S}TEH`, `${S}THE`)).toEqual({ erase: 2, insert: "HE" });
    // A keyboard that replaces the whole field with the letter hasn't deleted anything.
    expect(diffInput(S, "q")).toEqual({ erase: 0, insert: "q" });
  });

  it("follows a composing (Android) keyboard letter by letter", () => {
    let board = emptyBoard(4);
    let last = S;
    for (const value of [`${S}c`, `${S}ca`, `${S}cat`, `${S}ca`, `${S}cap`]) {
      board = applyInput(board, last, value);
      last = value;
    }
    expect(board.typed).toEqual(["C", "A", "P", null]);
  });
});
