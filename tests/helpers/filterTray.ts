/** jsdom lays nothing out and can't scroll. This is a slide that arrives at once and says so. */
export const scrollLikeABrowser = (): void => {
  Element.prototype.scrollTo = function (this: Element, options?: ScrollToOptions | number) {
    if (typeof options === "object") this.scrollLeft = options.left ?? 0;
    this.dispatchEvent(new Event("scroll"));
  } as Element["scrollTo"];
};
