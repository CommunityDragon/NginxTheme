// Where the history of a thing is among the changes (/changes/lor/history/). Those have two lists that are one here:
// the cards that only others make, and the powers of the foes.
import { placeOf } from "../../../lib/changes/files.ts";

/** "cards/06bc042", and "created/01bw001t1" and "foes/p2 azir" */
export function historyPlace(
  kind: string,
  thing: { id: string; isCollectible?: boolean; kind?: string | null },
) {
  const one = { key: thing.id };
  if (kind === "cards" && !thing.isCollectible) {
    return placeOf("created", one);
  }
  return placeOf(kind === "powers" && thing.kind === "foe" ? "foes" : kind, one);
}
