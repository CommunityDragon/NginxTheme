// What a version of VALORANT, 2XKO or Runeterra does not have any more, as the version before showed it.
import type { FunctionComponent } from "preact";
import { useState } from "preact/hooks";
import { folderOf } from "../../../lib/changes-url";
import type { Translate } from "../../../lib/dict";
import type { PatchChanges } from "../state/files";
import { goneThings } from "../state/fitting";
import { titleOf } from "../state/other-games";
import { ThingTile } from "./ThingTile";

/** GoneThings's props */
export interface GoneThingsProps {
  t: Translate;
  game: string;
  patch: PatchChanges;
  /** what the visitor filters with */
  word: string;
}

/** how many tiles there are before "Show all" */
const FEW = 12;

/** one card with everything that is gone, whatever it is */
export const GoneThings: FunctionComponent<GoneThingsProps> = ({ t, game, patch, word }) => {
  const [isAll, setIsAll] = useState(false);
  const gone = goneThings(patch, word);
  if (gone.length === 0) {
    return null;
  }

  const shown = isAll ? gone : gone.slice(0, FEW);
  return (
    <section class="changes-card" id="gone">
      <h3>
        {t("removed")} <span class="num">{gone.length.toLocaleString(window.CD.lang)}</span>
      </h3>
      <div class="changes-tiles">
        {shown.map(({ kind, thing }) => (
          <ThingTile
            key={`${kind}/${thing.key}`}
            t={t}
            folder={folderOf(game, patch.previous)}
            kind={kind}
            thing={thing}
            hint={titleOf(t, "changed", game, kind)}
          />
        ))}
      </div>
      {shown.length < gone.length && (
        <button type="button" class="btn changes-card__more" onClick={() => setIsAll(true)}>
          {t("showAll", { n: gone.length })}
        </button>
      )}
    </section>
  );
};

if (import.meta.env.MODE === "development") {
  GoneThings.displayName = "GoneThings";
}
