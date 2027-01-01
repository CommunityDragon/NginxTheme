// A unit's tile, in the pool or on the board: its portrait in its cost's ring, the name over its
// foot and its cost and traits in the title. A click adds it to the team or takes it off.
import type { FunctionComponent } from "preact";
import { t, tn } from "../../../api";
import { gameUrl } from "../../../lib/game-data";
import { smallPicture } from "../../../lib/small-picture";
import { costColor } from "../../../lib/tft-costs";
import { softHyphenate, widthInLetters } from "../../../lib/view-tile-names";
import type { Unit } from "../../../workers/tftplan/protocol";

/** UnitTile's props */
export interface UnitTileProps {
  /** the page's patch ("" outside one) */
  patch: string;
  /** the unit */
  unit: Unit;
  /** in the pool: the unit is on the team */
  inTeam?: boolean;
  /** drawn in a board slot rather than the pool */
  slot?: boolean;
  /** adds the unit (by key) to the team or takes it off */
  onToggle: (key: string) => void;
}

/** a unit's portrait button, in the pool or on the board */
export const UnitTile: FunctionComponent<UnitTileProps> = ({
  patch,
  unit,
  inTeam,
  slot,
  onToggle,
}) => (
  <button
    type="button"
    class={`unit-tile${slot ? " unit-tile--slot" : ""}${inTeam ? " is-in-team" : ""}`}
    style={{ "--cc": costColor(unit[2]), "--w": widthInLetters(unit[1]) }}
    title={t("tftplan.tip", {
      name: unit[1],
      cost: tn("tftplan.gold", unit[6] ?? unit[2]),
      traits: formatList(unit[3]),
    })}
    aria-label={unit[1]}
    aria-pressed={slot ? undefined : inTeam === true}
    onClick={() => onToggle(unit[0])}
  >
    <img loading="lazy" src={smallPicture(gameUrl(patch, unit[4]), 160)} alt="" />
    <span>{softHyphenate(unit[1], 9.5)}</span>
  </button>
);

if (import.meta.env.MODE === "development") {
  UnitTile.displayName = "UnitTile";
}

/** the traits' formatter, made on first use */
let listFormat: Intl.ListFormat | undefined;

/** a unit's traits as a list in the UI language ("A, B, C" / "A、B、C"); joined by commas where
 *  the browser cannot format the language */
function formatList(names: string[]) {
  try {
    listFormat ||= new Intl.ListFormat(window.CD.lang, { type: "unit" });
    return listFormat.format(names);
  } catch {
    return names.join(", ");
  }
}
