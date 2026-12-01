// The version pill in the latest or pbe crumb (#version-menu-version). The last version known shows
// from the start (crumbs.ts writes it). When none is known, the crumb keeps room for
// one (the class "is-version-pending"), and gives that up if the version cannot be read. The
// current version replaces what was shown, once it is known. Called by initListing
// (page/listing/listing.ts) with the crumbs' refit.
import { $ } from "../../../shared/dom.ts";
import { pagePatch } from "../../../shared/page.ts";
import { shortVersion, versionOf } from "../../../shared/versions.ts";

/**
 * On latest and pbe, puts the version that the alias points at into the crumb.
 *
 * @param refit the crumbs' refit function (initCrumbs), called when the pill's text has changed
 */
export function initAliasPill(refit: (force?: boolean) => void) {
  if (pagePatch === "latest" || pagePatch === "pbe") {
    versionOf(pagePatch).then((meta) => {
      const pill = $("#version-menu-version");
      // still only the room that was kept (the crumbs wrote an invisible placeholder text, "00.00")
      const holdsRoom = pill.classList.contains("is-version-pending");

      // The version to show: the new one; with none, nothing (the room is given up) or what is
      // already there.
      let version: string | null;
      if (meta) {
        version = shortVersion(meta.v);
      } else {
        version = holdsRoom ? "" : pill.textContent;
      }
      if (version === pill.textContent && !holdsRoom) {
        return;
      }

      pill.textContent = version;
      pill.classList.remove("is-version-pending"); // fades in (parts/listing-crumbs.css)
      refit(true); // the text changed, so the crumbs have to fit again even at the same width
    });
  }
}
