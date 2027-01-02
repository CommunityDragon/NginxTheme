// The versions of a game that a view can show, and the way from one to another.

import { computed, signal } from "@preact/signals";
import { pageAddress } from "./page-address.ts";
import { pageUrl } from "./page-url.ts";
import { versionShown, versionsOf } from "./versions";
import { viewRoot } from "./view-root.ts";

/** `version` is the one the page is about ("lor/latest"), `isShown` says which have the view; `leaving`
 *  runs before the page goes to another one */
export function createVersionChoice(
  version: string,
  isShown: (version: string) => boolean,
  leaving: () => void,
  ended: AbortSignal,
) {
  const [game, channel] = version.split("/");
  const versions = signal<string[]>([]);
  versionsOf(game, ended).then(
    (all) => {
      versions.value = all.filter((name) => isShown(`${game}/${name}`));
    },
    () => undefined,
  );

  return {
    versions,
    /** the number of the one that shows, "" until it is known */
    versionInUse: computed(() => versionShown(versions.value, channel)),
    /** the same page in another version */
    toVersion(picked: string) {
      const newest = versionShown(versions.peek(), "latest");
      leaving();
      const folder = viewRoot(`${game}/${picked === newest ? "latest" : picked}`);
      window.location.assign(pageUrl(folder + pageAddress.now().search));
    },
  };
}
