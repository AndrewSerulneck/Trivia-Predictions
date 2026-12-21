"use client";

import { forwardRef, useImperativeHandle, useRef } from "react";
import { INPUT_SENTINEL } from "@/lib/snatchphraseBoard";

export type TileKeyboardHandle = {
  /** Opens the keyboard. iPhones allow it only from inside a tap. */
  focus: () => void;
};

/**
 * The one text field behind the tiles: invisible, but a real field, so the phone's own keyboard drives the board. It
 * reports what changed (`before` → `after`), never key codes. Android keyboards report every key as 229 and may keep a
 * word "in composition" while it is typed, so the field is only emptied between compositions; emptying it mid-word makes
 * some keyboards repeat letters.
 */
export const TileKeyboardInput = forwardRef<
  TileKeyboardHandle,
  {
    disabled: boolean;
    onChange: (before: string, after: string) => void;
    onPasteText: (text: string) => void;
    onEnter: () => void;
  }
>(function TileKeyboardInput({ disabled, onChange, onPasteText, onEnter }, ref) {
  const inputRef = useRef<HTMLInputElement>(null);
  const lastRef = useRef(INPUT_SENTINEL);

  const reset = () => {
    const input = inputRef.current;
    lastRef.current = INPUT_SENTINEL;
    if (!input) return;
    input.value = INPUT_SENTINEL;
    input.setSelectionRange(INPUT_SENTINEL.length, INPUT_SENTINEL.length);
  };

  useImperativeHandle(ref, () => ({
    focus: () => {
      const input = inputRef.current;
      if (!input || input.disabled) return;
      reset();
      input.focus({ preventScroll: true });
    },
  }));

  const read = (composing: boolean) => {
    const input = inputRef.current;
    if (!input) return;
    const after = input.value;
    if (after !== lastRef.current) {
      onChange(lastRef.current, after);
      lastRef.current = after;
    }
    if (!composing) reset();
  };

  return (
    <form
      className="contents"
      onSubmit={(event) => {
        event.preventDefault();
        onEnter();
      }}
    >
      <input
        ref={inputRef}
        data-testid="snatchphrase-input"
        aria-label="Your answer"
        type="text"
        inputMode="text"
        enterKeyHint="go"
        autoComplete="off"
        autoCorrect="off"
        autoCapitalize="characters"
        spellCheck={false}
        disabled={disabled}
        defaultValue={INPUT_SENTINEL}
        onInput={(event) => read(Boolean((event.nativeEvent as InputEvent).isComposing))}
        onCompositionEnd={() => read(false)}
        onFocus={reset}
        onPaste={(event) => {
          event.preventDefault();
          onPasteText(event.clipboardData.getData("text"));
        }}
        // 16px, or iPhones zoom the page in on focus. Kept on screen so they don't scroll to find it.
        className="pointer-events-none absolute left-1/2 top-0 h-px w-px !border-0 p-0 text-[16px] opacity-0 !shadow-none"
      />
    </form>
  );
});
