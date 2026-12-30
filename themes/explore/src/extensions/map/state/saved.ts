// The finished .glb of a map, which the server makes: with the version that shows, and without the figures when they do
// not.
import type { Layers } from "./layers.ts";
import type { MapFacts } from "./way.ts";

/** the list of them, for a patch */
export interface Finished {
  maps: { key: string }[];
}

/** the texts of the pits begin with this, and their names in the address do not */
const PIT = /^pit_/;

/** the address of the file for what shows */
export function finishedFile(
  root: string,
  { id, choices: { layers: versions, pits, start } }: MapFacts,
  { layers: { layer, pit }, hasFigures }: { layers: Layers; hasFigures: boolean },
) {
  const query = new URLSearchParams();
  const version = versions.find(({ bit }) => bit === layer && bit !== start.layer);
  const picked = pits.find(({ bit }) => bit === pit && bit !== start.pit);
  if (version) {
    query.set("layer", version.text);
  }
  if (picked) {
    query.set("pit", picked.text.replace(PIT, ""));
  }
  if (!hasFigures) {
    query.set("figures", "none");
  }
  const text = query.toString();
  return `${root}cdragon/models/maps/${id}.glb${text ? `?${text}` : ""}`;
}
