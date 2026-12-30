// A champion in the picker grid: its portrait over its name on two lines. The view loads the
// portrait (state/portraits.ts) from data-src, so the <img> renders without a src.
import type { FunctionComponent } from "preact";
import { smallClientPicture } from "../../../lib/game-data";
import { softHyphenate, widthInLetters } from "../../../lib/view-tile-names";
import type { Summary } from "../state/types";

/** ChampionTile's props */
export interface ChampionTileProps {
  /** the page's patch ("" outside one) */
  patch: string;
  /** the champion */
  champion: Summary;
  /** whether its card is the one shown */
  current: boolean;
  /** runs on the tile's click, before the hash moves; gets the champion's name */
  onPick: (name: string) => void;
}

/** one champion of the picker, linking to its card */
export const ChampionTile: FunctionComponent<ChampionTileProps> = ({
  patch,
  champion,
  current,
  onPick,
}) => (
  <a
    href={`#${champion.id}`}
    class={`champion-grid__tile${current ? " is-current" : ""}`}
    aria-current={current ? "true" : undefined}
    title={champion.name}
    data-src={smallClientPicture(patch, champion.squarePortraitPath, 160)}
    onClick={() => onPick(champion.name)}
  >
    <img class="champion-grid__portrait" alt="" decoding="async" />
    <span class="champion-grid__name" style={`--w:${widthInLetters(champion.name)}`}>
      {softHyphenate(champion.name, 10)}
    </span>
  </a>
);

if (import.meta.env.MODE === "development") {
  ChampionTile.displayName = "ChampionTile";
}
