export type Timer = ReturnType<typeof setTimeout> | undefined;

export const stopTimer = (timer: Timer): void => {
  if (timer !== undefined) clearTimeout(timer);
};
