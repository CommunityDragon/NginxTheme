// The words for patches and groups, which several parts of the page say.
import type { Translate } from "../../../lib/dict";
import { type GameWord, ownText, wordFor, wordIn } from "../../../lib/words";
import type { Kind } from "../state/address";
import { COMING, OLDER, oldestList } from "../state/patches";
import type { SkinsState } from "../state/skins";

/** a patch in a list or under a name: its number, but for what is not out yet and what is older than our
 *  files */
export const patchName = (t: Translate, since: string) => {
  switch (since) {
    case COMING:
      return "PBE";
    case OLDER:
      return t("older");
    default:
      return since;
  }
};

/** a patch in a sentence of its own; what our oldest files have can be older than they are */
export function patchSentence(t: Translate, state: SkinsState, of: { kind: Kind; since: string }) {
  const { kind, since } = of;
  switch (since) {
    case COMING:
      return comingName(t, state);
    case OLDER:
      return t("orOlder", { n: oldestList(kind) });
    default:
      // the shop can have it days later: that is in no file
      return t("since", { n: since });
  }
}

/** the patch that the test server has */
function comingName(t: Translate, { comingPatch }: SkinsState) {
  const number = comingPatch.value;
  return number ? t("coming", { n: number }) : t("comingSoon");
}

/** a type of prize that came after the page was written */
const prizeType = (t: Translate, words: GameWord[], heading: string) => {
  const type = heading.replace("type_", "");
  return wordFor(t, "type", type, wordIn(words, "type", type)?.name);
};

/** the heading of a group (state/lists.ts) */
export function groupName(t: Translate, state: SkinsState, id: string) {
  const { versionName, words } = state;
  switch (id) {
    case COMING:
      return comingName(t, state);
    case versionName.value:
      return t("newIn", { n: id });
    default:
      return /^\d/.test(id) ? id : (ownText(t, id) ?? prizeType(t, words.value, id));
  }
}
