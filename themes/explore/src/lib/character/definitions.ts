// Fetches the text a character's effects are looked up in.
import { type Downloads, ifPresent } from "../scene/downloads.ts";

/** the texts of what a character's skins share, to look up objects in: see objects.ts */
export async function loadDefinitions(root: string, character: string, downloads: Downloads) {
  const folder = `${root}data/characters/${character}/${character}`;
  const texts = await Promise.all(
    ["_multi", ""].map((kind) => ifPresent(downloads.bytes(`${folder}${kind}.bin.json`))),
  );
  return texts.map((bytes) => (bytes ? new TextDecoder().decode(bytes) : ""));
}
