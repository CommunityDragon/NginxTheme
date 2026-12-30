// The words for patches and groups, which several parts of the page say.
import type { Translate } from "../../../lib/dict";
import { currentVersion } from "../../../lib/stored-versions";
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
export function patchSentence(t: Translate, kind: Kind, since: string) {
  switch (since) {
    case COMING:
      return comingName(t);
    case OLDER:
      return t("orOlder", { n: oldestList(kind) });
    default:
      return t("patch", { n: since });
  }
}

/** the patch that the test server has, whose number the start page finds out */
function comingName(t: Translate) {
  const number = currentVersion(window.CD, "lol/pbe").match(/^\d+\.\d+/)?.[0];
  return number ? t("coming", { n: number }) : t("comingSoon");
}

/** a type of prize that came after the page was written */
const prizeType = (t: Translate, words: GameWord[], heading: string) => {
  const type = heading.replace("type_", "");
  return wordFor(t, "type", type, wordIn(words, "type", type)?.name);
};

/** the heading of a group (state/lists.ts) */
export function groupName(t: Translate, { versionName, words }: SkinsState, id: string) {
  switch (id) {
    case COMING:
      return comingName(t);
    case versionName.value:
      return t("newIn", { n: id });
    default:
      return /^\d/.test(id) ? id : (ownText(t, id) ?? prizeType(t, words.value, id));
  }
}
