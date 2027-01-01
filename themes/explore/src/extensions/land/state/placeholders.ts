// What the placeholders before a first digest draw, so each is the shape of what replaces it
import GAMES from "virtual:cd-games-land";

/** what each game's row says before home's data, as ghost words: today's version lengths
 *  (home.ghost.version) */
export const ghostVersion = (game: string) => GAMES[game].ghostVersion || "8.8";

/** the feed's usual shape (what it shows before "more": five days, eight updates): a day line (0)
 *  above one or two updates, each a title bar's width and whether its subline wraps (home.css says
 *  where): an update's with file counts (long) does on a phone and in the two columns, a shipped
 *  patch's (medium) on a small phone and in the narrower two columns */
export const FEED_ROWS: [number, ("long" | "medium")?][] = [
  [0],
  [62, "long"],
  [0],
  [48, "long"],
  [56, "long"],
  [0],
  [70],
  [54],
  [0],
  [66, "medium"],
  [0],
  [44, "medium"],
  [58, "medium"],
];

/** n placeholders (a list of bars, A2-n7) */
export const bars = (count: number, bar: (i: number) => preact.JSX.Element) =>
  Array.from({ length: count }, (_, i) => bar(i));
