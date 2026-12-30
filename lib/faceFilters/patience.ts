// Waiting for things that may never come. A phone stops a page's clocks while another app is in front, so time away never counts.

const isAway = (): boolean => document.visibilityState === "hidden";

/** Turned down by `within`; the work itself may still finish. */
export class TookTooLong extends Error {}

/** `work`, or TookTooLong after `ms`. The time starts again whenever the player comes back to the page. */
export const within = <T>(ms: number, work: Promise<T>): Promise<T> =>
  new Promise((resolve, reject) => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const done = (): void => {
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", start);
    };
    const start = (): void => {
      clearTimeout(timer);
      if (isAway()) return;
      timer = setTimeout(() => {
        done();
        reject(new TookTooLong("Took too long"));
      }, ms);
    };
    document.addEventListener("visibilitychange", start);
    start();
    work.finally(done).then(resolve, reject);
  });

/** Once the player is looking at the page. */
export const pageInFront = (): Promise<void> =>
  new Promise((resolve) => {
    const check = (): void => {
      if (isAway()) return;
      document.removeEventListener("visibilitychange", check);
      resolve();
    };
    document.addEventListener("visibilitychange", check);
    check();
  });
