/**
 * `getCurrentPosition` that always answers (docs/instagram-growth-plan.md, Phase D1).
 *
 * The browser's own `timeout` only starts once the person has allowed location. A web view that never shows the question
 * (Instagram's can do that) therefore calls neither callback, and the button would say "Getting a fix…" forever. After
 * `NO_ANSWER_MS` this reports a timeout itself. A real answer that comes later is still delivered, so nobody loses a pin by
 * reading the question slowly: `onSuccess` must clear the error it showed.
 */
export const NO_ANSWER_MS = 25_000;

const TIMED_OUT = { code: 3, message: "No answer", PERMISSION_DENIED: 1, POSITION_UNAVAILABLE: 2, TIMEOUT: 3 } as const;

export const requestPosition = (
  geolocation: Pick<Geolocation, "getCurrentPosition">,
  onSuccess: PositionCallback,
  onError: PositionErrorCallback,
  options: PositionOptions,
): void => {
  let gaveUp = false;
  const timer = setTimeout(() => {
    gaveUp = true;
    onError(TIMED_OUT);
  }, NO_ANSWER_MS);
  geolocation.getCurrentPosition(
    (position) => {
      clearTimeout(timer);
      onSuccess(position);
    },
    (error) => {
      clearTimeout(timer);
      if (!gaveUp) onError(error);
    },
    options,
  );
};
