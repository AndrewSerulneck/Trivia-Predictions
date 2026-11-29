// The main-frame load in progress; the same state machine as native-tv's TvRecovery.kt `MainFrameLoad`. A failure lasts
// until the NEXT load starts: neither "started" nor "finished" may clear it, because their order isn't guaranteed.

const sameUrl = (a: string, b: string): boolean => a.replace(/\/$/, "") === b.replace(/\/$/, "");

export class MainFrameLoad {
  private failed = false;
  private started = false;
  private url = "";

  /** The shell starts a load (first page, retry, reload, change venue). */
  begin(url: string): void {
    this.url = url;
    this.failed = false;
    this.started = false;
  }

  /** The page moves on by itself (redirect, link, `location.replace`, Back). */
  follow(url: string): void {
    this.url = url;
    this.failed = false;
  }

  onStarted(url: string): void {
    this.started = true;
    if (!this.failed) this.url = url;
  }

  onFailed(): void {
    this.failed = true;
  }

  finishedOk(): boolean {
    return this.started && !this.failed;
  }

  /**
   * Vega's network and certificate errors don't say which frame they're for. Before the page has started nothing else
   * can be loading; after that only the page's own URL counts.
   */
  ownsError(errorUrl: string): boolean {
    return !this.started || !errorUrl || sameUrl(errorUrl, this.url);
  }
}
