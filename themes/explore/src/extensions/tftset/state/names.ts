// What the kinds of items, the styles of traits and the tiers of augments are called.
import type { Translate } from "../../../lib/dict";
import { wordFor, wordIn } from "../../../lib/words";
import type { SetState } from "./tftset";

/** "Artifacts" of the kind "artifact", "Gold" of the style "gold"; an augment's tier is a style too */
export const nameOf = (
  t: Translate,
  { words }: Pick<SetState, "words">,
  kind: "kind" | "style",
  id: string,
) => wordFor(t, kind, id, wordIn(words.value, kind, id)?.name);
