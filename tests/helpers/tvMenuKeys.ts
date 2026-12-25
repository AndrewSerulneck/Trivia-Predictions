import { TV_MENU_COLUMNS } from "@/components/venue-screen/useTvMenu";
import { TV_VIEWS, type TvView } from "@/lib/tvView";

/** The arrows that take the TV menu's focus from one channel's tile to another's: along the row, then up or down. */
export const tvMenuKeys = (from: TvView, to: TvView): string[] => {
  const [a, b] = [TV_VIEWS.indexOf(from), TV_VIEWS.indexOf(to)];
  const across = (b % TV_MENU_COLUMNS) - (a % TV_MENU_COLUMNS);
  const down = Math.floor(b / TV_MENU_COLUMNS) - Math.floor(a / TV_MENU_COLUMNS);
  return [
    ...Array<string>(Math.abs(across)).fill(across < 0 ? "ArrowLeft" : "ArrowRight"),
    ...Array<string>(Math.abs(down)).fill(down < 0 ? "ArrowUp" : "ArrowDown"),
  ];
};
